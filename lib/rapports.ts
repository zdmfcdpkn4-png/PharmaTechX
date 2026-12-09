import "server-only";
import { randomBytes } from "node:crypto";
import type { PoolClient, QueryResultRow } from "pg";
import { requete, sql, sqlSur, transaction, type Role } from "./db";
import { formaterNumeroRapport } from "./schema";
import { motifCible } from "./journal-filtre";
import { decider, verdictFinal, type Decision, type Verdict } from "./decision";
import { DECISION_RAPPORT, ETAPE_RAPPORT, INSTANT_CURSEUR, VERDICT_RETENU_RAPPORT } from "./verdict-sql";
import { PAGE_RAPPORTS, type Curseur, type EtapeRapport } from "@/content/filtres-listes";
import type { ResultatEvaluation } from "@/app/api/evaluation/route";

/**
 * Rapports d'évaluation enregistrés — actifs seulement quand
 * `CONSERVATION_RAPPORTS=pseudonyme` (voir `lib/config.ts`).
 *
 * Un rapport est émis par l'apprenant à partir d'un résultat scellé par le
 * serveur ; il reçoit un numéro, une empreinte, et entre dans le circuit de
 * visas. Son contenu ne change plus : une correction passe par l'annulation
 * (motivée) et une nouvelle émission.
 *
 * Aucun nom n'entre ici (décision du 18/09/2026, question 6, choix a) : le
 * rapport se rattache à un identifiant d'agent généré (`lib/agents.ts`), et
 * chaque visa ou arbitrage porte le rôle et le libellé du code de session,
 * jamais un nom saisi. Le nom n'est porté qu'à l'édition du rapport.
 *
 * Décision (modèle de la console métrologique, `lib/decision.ts`) :
 *   - le verdict brut se recalcule à la lecture, à partir du résultat scellé
 *     et des questions exclues ;
 *   - une question retirée de la banque après signalement est exclue du
 *     calcul ; les exclusions sont fixées au premier acte de décision
 *     (arbitrage ou visa du tuteur) et ne bougent plus ensuite ;
 *   - un verdict indéterminé est tranché par un arbitrage explicite et
 *     motivé du tuteur, conservé à côté du verdict brut ;
 *   - un signalement ouvert sur une question du tirage verrouille les visas.
 */

export type StatutRapport = "emis" | "vise_tuteur" | "clos" | "annule";
export type QualiteVisaBase = "apprenant" | "tuteur" | "pharmacien";

export interface ArbitrageRapport {
  verdict: "acquis" | "non_acquis";
  motif: string;
  role_session: string;
  libelle_session: string;
  /** ISO 8601. */
  le: string;
  /** Score et verdict brut au moment de l'arbitrage, après exclusions. */
  score: number;
  verdictBrut: Verdict;
}

export interface ExclusionQuestion {
  questionId: string;
  motif: string;
  /** ISO 8601. */
  le: string;
}

/** Question du tirage retirée de la banque après la fixation des exclusions (question 19, choix b). */
export interface RetraitPosterieur {
  questionId: string;
  /** Date du retrait, ISO 8601. */
  le: string;
}

export interface LigneRapport {
  id: string;
  numero: string;
  module_id: string;
  module_titre: string;
  critere_id: string | null;
  agent_id: number;
  /** Identifiant d'agent à l'émission (`AG-001`), tel qu'il est scellé. */
  agent_identifiant: string;
  tirage: string;
  resultat: ResultatEvaluation;
  empreinte: string;
  statut: StatutRapport;
  emis_le: string;
  annule_motif: string | null;
  annule_le: string | null;
  arbitrage: ArbitrageRapport | null;
  /** NULL tant que les exclusions ne sont pas fixées. */
  exclusions: ExclusionQuestion[] | null;
  /** Procédure en vigueur à l'émission ; vide : aucune ; NULL : rapport émis avant le 02/10/2026. */
  procedure_reference: string | null;
  /**
   * Statut scellé à l'émission (question 136) : date de mise en service (AAAA-MM-JJ) si émis en service ;
   * vide : phase d'essai ; NULL : rapport émis avant le 09/12/2026 (`miseEnServiceDuRapport`).
   */
  mise_en_service: string | null;
}

export interface LigneVisa {
  id: number;
  rapport_id: string;
  qualite: QualiteVisaBase;
  role_session: string;
  libelle_session: string;
  commentaire: string;
  empreinte: string;
  signe_le: string;
  /** Image de signature incrustée (visa du pharmacien). */
  signature_id: string | null;
}

export interface RapportComplet extends LigneRapport {
  visas: LigneVisa[];
}

export interface SignalementOuvert {
  question_id: string;
  motif: string;
  cree_le: string;
}

/** Décision d'un rapport, telle qu'elle se lit et s'imprime. */
export interface DecisionRapport {
  decision: Decision;
  verdictFinal: Verdict;
  arbitrage: ArbitrageRapport | null;
  exclusions: ExclusionQuestion[];
  /** `false` : les exclusions affichées sont calculées à l'instant, pas encore fixées. */
  exclusionsFixees: boolean;
  signalementsOuverts: SignalementOuvert[];
  /** Un arbitrage est attendu avant le visa du tuteur. */
  arbitrageRequis: boolean;
  /**
   * Questions du tirage retirées de la banque après la fixation des
   * exclusions (décision du 18/09/2026, question 19, choix b) : signalées au
   * pharmacien et sur le rapport, jamais appliquées ; vides tant que les
   * exclusions ne sont pas fixées, puisqu'elles sont alors calculées à l'instant.
   */
  retraitsPosterieurs: RetraitPosterieur[];
  /** Décision qu'auraient donnée ces retraits en exclusions, à titre indicatif ; null sans retrait postérieur. */
  decisionSiExclues: Decision | null;
}

export const LIBELLES_STATUT_RAPPORT: Record<StatutRapport, string> = {
  emis: "Émis — en attente du visa du tuteur",
  vise_tuteur: "Visé par le tuteur — en attente du pharmacien",
  clos: "Clos — visé par le pharmacien responsable",
  annule: "Annulé",
};

const COLONNES_RAPPORT = `id, numero, module_id, module_titre, critere_id, agent_id, agent_identifiant,
  tirage, resultat, empreinte, statut, emis_le::text, annule_motif, annule_le::text, arbitrage, exclusions,
  procedure_reference, mise_en_service`;

const COLONNES_VISA = `id, rapport_id, qualite, role_session, libelle_session, commentaire, empreinte,
  signe_le::text, signature_id`;

/** Requête en texte clair (`$1`…), hors transaction ou sur un client de transaction. */
type Requeteur = <T extends QueryResultRow = QueryResultRow>(
  texte: string,
  valeurs?: unknown[],
) => Promise<{ rows: T[]; rowCount: number }>;

const direct: Requeteur = (texte, valeurs = []) => requete(texte, valeurs);

function sur(client: PoolClient): Requeteur {
  return async (texte, valeurs = []) => {
    const r = await client.query(texte, valeurs);
    return { rows: r.rows, rowCount: r.rowCount ?? 0 };
  };
}

// ──────────────────────────────────────────────────────────────── émission

export async function emettreRapport(e: {
  resultat: ResultatEvaluation;
  empreinte: string;
  agentId: number;
  agentIdentifiant: string;
  roleSession: Role | "aucun";
  libelleSession: string;
  /** Procédure de référence en vigueur, scellée avec le rapport ; `null` : aucune. */
  procedure: string | null;
  /** `MISE_EN_SERVICE` en vigueur ; le statut scellé suit `miseEnServiceAEmission`, sur l'horloge de la base. */
  miseEnService: string | null;
}): Promise<{ id: string; numero: string; emisLe: Date }> {
  return transaction(async (client) => {
    const s = sqlSur(client);
    const seq = await s<{ n: string }>`SELECT nextval('rapports_numero_seq')::text AS n`;
    const numero = formaterNumeroRapport(new Date().getFullYear(), Number(seq.rows[0].n));
    const id = randomBytes(9).toString("base64url");
    const r = e.resultat;
    // Statut scellé (question 136) : même règle que `miseEnServiceAEmission`, jugée sur `NOW()`, l'instant
    // même d'`emis_le` (début de la transaction) ; l'empreinte, elle, ne change pas.
    const mes = e.miseEnService;
    const emis = await s<{ emis_le: Date }>`
      INSERT INTO rapports (id, numero, module_id, module_titre, critere_id, agent_id,
        agent_identifiant, tirage, resultat, empreinte, procedure_reference, mise_en_service)
      VALUES (${id}, ${numero}, ${r.moduleId}, ${r.moduleTitre}, ${r.critereId}, ${e.agentId},
        ${e.agentIdentifiant}, ${r.tirage}, ${JSON.stringify(r)}::jsonb, ${e.empreinte}, ${e.procedure ?? ""},
        CASE WHEN ${mes}::text IS NULL THEN ''
             WHEN (NOW() AT TIME ZONE 'Europe/Paris')::date >= ${mes}::date THEN ${mes}::text
             ELSE '' END)
      RETURNING emis_le`;
    await s`
      INSERT INTO visas (rapport_id, qualite, role_session, libelle_session, commentaire, empreinte)
      VALUES (${id}, 'apprenant', ${e.roleSession}, ${e.libelleSession},
        'Atteste avoir lu le module et passé l''évaluation dans les conditions décrites.', ${e.empreinte})`;
    return { id, numero, emisLe: emis.rows[0].emis_le };
  });
}

// ───────────────────────────────────────────────────────────────── lecture

/** Au plus autant de rapports à l'écran, les plus récents ; le registre, lui, les donne tous. */
export const PLAFOND_RAPPORTS = 300;

export interface FiltreListeRapports {
  statut?: StatutRapport;
  moduleId?: string;
  /** Partie du numéro ou de l'identifiant d'agent, sans casse (question 91, lot 3). */
  q?: string;
  /** Premier et dernier jour d'émission, inclus, à l'heure de Paris. */
  du?: string;
  au?: string;
}

export async function listerRapports(filtre: FiltreListeRapports = {}): Promise<LigneRapport[]> {
  // `%`, `_` et `\` cherchés valent pour eux-mêmes, comme la cible du journal.
  const motif = filtre.q ? motifCible(filtre.q) : null;
  const r = await direct<LigneRapport>(
    `SELECT ${COLONNES_RAPPORT} FROM rapports
     WHERE ($1::text IS NULL OR statut = $1)
       AND ($2::text IS NULL OR module_id = $2)
       AND ($3::text IS NULL OR numero ILIKE $3 OR agent_identifiant ILIKE $3)
       AND ($4::date IS NULL OR emis_le >= ($4::date::timestamp AT TIME ZONE 'Europe/Paris'))
       AND ($5::date IS NULL OR emis_le < (($5::date + 1)::timestamp AT TIME ZONE 'Europe/Paris'))
     ORDER BY emis_le DESC LIMIT ${PLAFOND_RAPPORTS}`,
    [filtre.statut ?? null, filtre.moduleId ?? null, motif, filtre.du ?? null, filtre.au ?? null],
  );
  return r.rows;
}

/**
 * Une page de la liste des rapports (question 133, choix b) : tous les filtres
 * dans la requête — l'étape fine et le verdict retenu compris, calculés en base
 * comme la page les affiche (`lib/verdict-sql.ts`) —, des plus récents aux plus
 * anciens, `taille` lignes après le curseur. Le nombre total retenu se compte
 * sous les mêmes filtres. Toutes les valeurs passent en paramètres.
 */
export interface FiltrePageRapports extends FiltreListeRapports {
  etape?: EtapeRapport;
  verdict?: Verdict;
}

export interface PageRapports {
  rapports: LigneRapport[];
  /** Rapports retenus par les filtres, toutes pages confondues. */
  total: number;
  /** Curseur de la page suivante ; null sur la dernière. */
  suite: Curseur | null;
}

/** `WITH` commun : chaque rapport avec son étape et son verdict retenu, sous les filtres. `$1`…`$7`. */
const RAPPORTS_FILTRES = `WITH x AS (
    SELECT r.*, ${ETAPE_RAPPORT} AS etape, ${VERDICT_RETENU_RAPPORT} AS verdict_retenu
    FROM rapports r ${DECISION_RAPPORT}
    WHERE ($1::text IS NULL OR r.module_id = $1)
      AND ($2::text IS NULL OR r.numero ILIKE $2 OR r.agent_identifiant ILIKE $2)
      AND ($3::date IS NULL OR r.emis_le >= ($3::date::timestamp AT TIME ZONE 'Europe/Paris'))
      AND ($4::date IS NULL OR r.emis_le < (($4::date + 1)::timestamp AT TIME ZONE 'Europe/Paris'))
      AND ($5::text IS NULL OR r.statut = $5)
  ), retenus AS (
    SELECT * FROM x WHERE ($6::text IS NULL OR etape = $6) AND ($7::text IS NULL OR verdict_retenu = $7)
  )`;

function valeursFiltres(f: FiltrePageRapports): unknown[] {
  return [
    f.moduleId ?? null,
    f.q ? motifCible(f.q) : null,
    f.du ?? null,
    f.au ?? null,
    f.statut ?? null,
    f.etape ?? null,
    f.verdict ?? null,
  ];
}

export async function pageRapports(
  filtre: FiltrePageRapports,
  curseur: Curseur | null,
  taille: number = PAGE_RAPPORTS,
): Promise<PageRapports> {
  // Bornes : une page d'au moins une ligne, jamais plus que la page de l'écran.
  const n = Math.min(Math.max(1, Math.floor(taille) || 1), PAGE_RAPPORTS);
  const valeurs = valeursFiltres(filtre);
  const [lignes, total] = await Promise.all([
    direct<LigneRapport & { curseur: string }>(
      `${RAPPORTS_FILTRES}
       SELECT ${COLONNES_RAPPORT}, ${INSTANT_CURSEUR("emis_le")} AS curseur FROM retenus
       WHERE ($8::timestamptz IS NULL OR (emis_le, id) < ($8::timestamptz, $9::text))
       ORDER BY emis_le DESC, id DESC LIMIT $10`,
      [...valeurs, curseur?.le ?? null, curseur?.cle ?? null, n + 1],
    ),
    direct<{ n: number }>(`${RAPPORTS_FILTRES} SELECT COUNT(*)::int AS n FROM retenus`, valeurs),
  ]);
  const page = lignes.rows.slice(0, n);
  const derniere = page[page.length - 1];
  return {
    rapports: page,
    total: total.rows[0]?.n ?? 0,
    suite: lignes.rows.length > n && derniere ? { le: derniere.curseur, cle: derniere.id } : null,
  };
}

/**
 * Rapports à chaque étape, sous les filtres de la liste (module, recherche,
 * période) : les nombres de son filtre « Statut », et le lien chiffré du
 * Pilotage (question 132), qui mène à la liste filtrée qu'il compte.
 */
export async function comptesParEtape(filtre: FiltreListeRapports = {}): Promise<Record<EtapeRapport, number>> {
  const r = await direct<{ etape: EtapeRapport; n: number }>(
    `${RAPPORTS_FILTRES} SELECT etape, COUNT(*)::int AS n FROM retenus GROUP BY etape`,
    valeursFiltres({ ...filtre, statut: undefined }),
  );
  const out: Record<EtapeRapport, number> = { a_arbitrer: 0, a_viser_tuteur: 0, a_viser_pharmacien: 0, clos: 0, annule: 0 };
  for (const l of r.rows) out[l.etape] = l.n;
  return out;
}

/** Les modules qui ont des rapports, avec leur nombre : la liste du filtre « Module » (question 91, lot 3). */
export async function modulesDesRapports(): Promise<{ module_id: string; titre: string; n: number }[]> {
  const r = await sql<{ module_id: string; titre: string; n: number }>`
    SELECT module_id, MAX(module_titre) AS titre, COUNT(*)::int AS n FROM rapports GROUP BY module_id ORDER BY 2`;
  return r.rows;
}

export async function lireRapport(id: string): Promise<RapportComplet | null> {
  const r = await direct<LigneRapport>(`SELECT ${COLONNES_RAPPORT} FROM rapports WHERE id = $1`, [id]);
  const ligne = r.rows[0];
  if (!ligne) return null;
  const v = await direct<LigneVisa>(
    `SELECT ${COLONNES_VISA} FROM visas WHERE rapport_id = $1 ORDER BY signe_le`,
    [id],
  );
  return { ...ligne, visas: v.rows };
}

/** Tous les rapports avec leurs visas, du plus récent au plus ancien — registre. */
export async function listerRapportsComplets(): Promise<RapportComplet[]> {
  const r = await direct<LigneRapport>(`SELECT ${COLONNES_RAPPORT} FROM rapports ORDER BY emis_le DESC`);
  if (r.rows.length === 0) return [];
  const v = await direct<LigneVisa>(`SELECT ${COLONNES_VISA} FROM visas ORDER BY signe_le`);
  const parRapport = new Map<string, LigneVisa[]>();
  for (const visa of v.rows) {
    const liste = parRapport.get(visa.rapport_id) ?? [];
    liste.push(visa);
    parRapport.set(visa.rapport_id, liste);
  }
  return r.rows.map((l) => ({ ...l, visas: parRapport.get(l.id) ?? [] }));
}

export async function comptesRapports(): Promise<Record<StatutRapport, number>> {
  const r = await sql<{ statut: StatutRapport; n: number }>`
    SELECT statut, COUNT(*)::int AS n FROM rapports GROUP BY statut`;
  const out: Record<StatutRapport, number> = { emis: 0, vise_tuteur: 0, clos: 0, annule: 0 };
  for (const l of r.rows) out[l.statut] = l.n;
  return out;
}

// ──────────────────────────────────────────────────────────────── décision

function idsDuTirage(r: LigneRapport): string[] {
  return r.resultat.detail.map((d) => d.questionId);
}

/** Questions retirées de la banque parmi celles du tirage, avec la date du retrait (ISO 8601 UTC). */
async function questionsRetireesParmi(q: Requeteur, ids: string[]): Promise<{ id: string; le: string }[]> {
  if (ids.length === 0) return [];
  const r = await q<{ id: string; le: string }>(
    `SELECT id, to_char(edite_le AT TIME ZONE 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS.MS"Z"') AS le
       FROM questions WHERE statut = 'retire' AND id = ANY($1::text[])`,
    [ids],
  );
  return r.rows;
}

async function signalementsOuvertsParmi(q: Requeteur, ids: string[]): Promise<SignalementOuvert[]> {
  if (ids.length === 0) return [];
  const r = await q<SignalementOuvert>(
    `SELECT question_id, motif, cree_le::text FROM signalements
     WHERE statut = 'ouvert' AND question_id = ANY($1::text[]) ORDER BY cree_le`,
    [ids],
  );
  return r.rows;
}

/** Exclusions fixées si elles le sont, sinon celles qui le seraient à l'instant. */
async function exclusionsDe(
  q: Requeteur,
  r: LigneRapport,
): Promise<{ liste: ExclusionQuestion[]; fixees: boolean }> {
  if (r.exclusions) return { liste: r.exclusions, fixees: true };
  const retirees = await questionsRetireesParmi(q, idsDuTirage(r));
  const le = new Date().toISOString();
  return {
    liste: retirees.map(({ id: questionId }) => ({
      questionId,
      motif: "question retirée de la banque après signalement",
      le,
    })),
    fixees: false,
  };
}

/** Décision d'un rapport à partir de son résultat scellé et d'exclusions données. */
export function decisionDe(
  r: Pick<LigneRapport, "resultat" | "arbitrage">,
  exclusions: ExclusionQuestion[],
): { decision: Decision; verdictFinal: Verdict } {
  const decision = decider(r.resultat.detail, r.resultat.seuilReussite, {
    exclues: exclusions.map((e) => e.questionId),
    minQuestions: r.resultat.minQuestions,
    bande: r.resultat.bareme?.bande,
  });
  return { decision, verdictFinal: verdictFinal(decision, r.arbitrage) };
}

/** Décision lisible d'un rapport, avec ce qui verrouille encore ses visas. */
export async function contexteDecision(r: RapportComplet): Promise<DecisionRapport> {
  const { liste, fixees } = await exclusionsDe(direct, r);
  const { decision, verdictFinal: vf } = decisionDe(r, liste);
  const enCours = r.statut === "emis" || r.statut === "vise_tuteur";
  const signalementsOuverts = enCours ? await signalementsOuvertsParmi(direct, idsDuTirage(r)) : [];
  // Retraits postérieurs à la fixation des exclusions : signalés, jamais appliqués.
  const dejaExclues = new Set(liste.map((e) => e.questionId));
  const retraitsPosterieurs: RetraitPosterieur[] = fixees
    ? (await questionsRetireesParmi(direct, idsDuTirage(r)))
        .filter((x) => !dejaExclues.has(x.id))
        .map((x) => ({ questionId: x.id, le: x.le }))
    : [];
  const decisionSiExclues =
    retraitsPosterieurs.length > 0
      ? decisionDe(r, [
          ...liste,
          ...retraitsPosterieurs.map((x) => ({ questionId: x.questionId, motif: "retrait postérieur à la décision", le: x.le })),
        ]).decision
      : null;
  return {
    decision,
    verdictFinal: vf,
    arbitrage: r.arbitrage,
    exclusions: liste,
    exclusionsFixees: fixees,
    signalementsOuverts,
    arbitrageRequis: r.statut === "emis" && decision.verdictBrut === "indetermine" && !r.arbitrage,
    retraitsPosterieurs,
    decisionSiExclues,
  };
}

/** Fixe les exclusions d'un rapport si elles ne le sont pas encore ; rend la liste retenue. */
async function fixerExclusions(q: Requeteur, r: LigneRapport): Promise<ExclusionQuestion[]> {
  const { liste, fixees } = await exclusionsDe(q, r);
  if (!fixees) {
    await q(`UPDATE rapports SET exclusions = $1::jsonb WHERE id = $2`, [JSON.stringify(liste), r.id]);
  }
  return liste;
}

async function verrouiller(q: Requeteur, id: string): Promise<LigneRapport> {
  const r = await q<LigneRapport>(`SELECT ${COLONNES_RAPPORT} FROM rapports WHERE id = $1 FOR UPDATE`, [id]);
  const ligne = r.rows[0];
  if (!ligne || ligne.statut === "annule") throw new Error("rapport-indisponible");
  return ligne;
}

/**
 * Arbitrage du tuteur : ne s'applique qu'à un rapport émis dont le verdict
 * brut, exclusions fixées, est indéterminé. Le verdict brut reste conservé.
 */
export async function arbitrer(
  id: string,
  a: { verdict: "acquis" | "non_acquis"; motif: string; roleSession: Role; libelleSession: string },
): Promise<void> {
  await transaction(async (client) => {
    const q = sur(client);
    const r = await verrouiller(q, id);
    if (r.statut !== "emis") throw new Error("rapport-deja-vise");
    if (r.arbitrage) throw new Error("deja-arbitre");
    // Un signalement ouvert peut encore retirer une question du calcul.
    if ((await signalementsOuvertsParmi(q, idsDuTirage(r))).length > 0) throw new Error("signalement-ouvert");
    const exclusions = await fixerExclusions(q, r);
    const { decision } = decisionDe(r, exclusions);
    if (decision.verdictBrut !== "indetermine") throw new Error("arbitrage-inutile");
    const arbitrage: ArbitrageRapport = {
      verdict: a.verdict,
      motif: a.motif,
      role_session: a.roleSession,
      libelle_session: a.libelleSession,
      le: new Date().toISOString(),
      score: decision.score,
      verdictBrut: decision.verdictBrut,
    };
    await q(`UPDATE rapports SET arbitrage = $1::jsonb WHERE id = $2`, [JSON.stringify(arbitrage), id]);
  });
}

/**
 * Visa du tuteur puis du pharmacien. Chacun est refusé tant qu'un signalement
 * est ouvert sur une question du tirage ; celui du tuteur exige en outre que
 * le verdict soit tranché (arbitrage si indéterminé). Le visa du pharmacien
 * incruste sa signature (`signatureId`) et clôt le rapport.
 */
export async function viser(
  id: string,
  v: {
    qualite: "tuteur" | "pharmacien";
    commentaire: string;
    roleSession: Role;
    libelleSession: string;
    signatureId?: string | null;
  },
): Promise<void> {
  await transaction(async (client) => {
    const q = sur(client);
    const r = await verrouiller(q, id);
    const attendu: StatutRapport = v.qualite === "tuteur" ? "emis" : "vise_tuteur";
    if (r.statut !== attendu) throw new Error(v.qualite === "tuteur" ? "deja-vise" : "tuteur-d-abord");
    const ouverts = await signalementsOuvertsParmi(q, idsDuTirage(r));
    if (ouverts.length > 0) throw new Error("signalement-ouvert");
    if (v.qualite === "tuteur") {
      const exclusions = await fixerExclusions(q, r);
      const { decision } = decisionDe(r, exclusions);
      if (decision.verdictBrut === "indetermine" && !r.arbitrage) throw new Error("arbitrage-requis");
      if (decision.verdictBrut === "non_concluant") throw new Error("non-concluant");
    }
    await q(
      `INSERT INTO visas (rapport_id, qualite, role_session, libelle_session, commentaire, empreinte, signature_id)
       VALUES ($1, $2, $3, $4, $5, $6, $7)`,
      [
        id,
        v.qualite,
        v.roleSession,
        v.libelleSession,
        v.commentaire,
        r.empreinte,
        v.qualite === "pharmacien" ? (v.signatureId ?? null) : null,
      ],
    );
    const statut: StatutRapport = v.qualite === "pharmacien" ? "clos" : "vise_tuteur";
    await q(`UPDATE rapports SET statut = $1 WHERE id = $2`, [statut, id]);
  });
}

export async function annulerRapport(id: string, motif: string): Promise<void> {
  await sql`UPDATE rapports SET statut = 'annule', annule_motif = ${motif}, annule_le = NOW() WHERE id = ${id}`;
}

// ────────────────────────────────────────────────────────── purge manuelle
//
// Décision du 18/09/2026 : aucune purge automatique ; un rapport n'est
// supprimé que par décision de l'administrateur, et seulement s'il est clos ou
// annulé — jamais un rapport en circuit. Les visas suivent (clé étrangère en
// cascade) ; l'image de signature reste si un autre visa l'incruste encore.

/** Supprime définitivement un rapport clos ou annulé ; rend son numéro, ou null s'il n'était pas purgeable. */
export async function purgerRapport(id: string): Promise<string | null> {
  const r = await sql<{ numero: string }>`
    DELETE FROM rapports WHERE id = ${id} AND statut IN ('clos','annule') RETURNING numero`;
  return r.rows[0]?.numero ?? null;
}

/** Supprime les rapports clos ou annulés émis avant une date ; rend leurs numéros. */
export async function purgerRapportsAvant(date: Date): Promise<string[]> {
  const r = await sql<{ numero: string }>`
    DELETE FROM rapports WHERE statut IN ('clos','annule') AND emis_le < ${date.toISOString()}::timestamptz
    RETURNING numero`;
  return r.rows.map((l) => l.numero).sort();
}

/** Rapports clos ou annulés émis avant une date : ce qu'une purge supprimerait. */
export async function compterPurgeables(date: Date): Promise<number> {
  const r = await sql<{ n: number }>`
    SELECT COUNT(*)::int AS n FROM rapports
    WHERE statut IN ('clos','annule') AND emis_le < ${date.toISOString()}::timestamptz`;
  return r.rows[0]?.n ?? 0;
}

// ─────────────────────────────────────────────────────── répertoire personnel

export interface LigneRepertoire {
  agent_identifiant: string;
  agent_actif: boolean;
  critere: string;
  module_titre: string;
  id: string;
  numero: string;
  emis_le: string;
  statut: StatutRapport;
  resultat: ResultatEvaluation;
  arbitrage: ArbitrageRapport | null;
  exclusions: ExclusionQuestion[] | null;
  nb_rapports: number;
  nb_clos: number;
}

/**
 * Une ligne par agent et par critère : le dernier rapport non annulé, avec le
 * nombre de rapports émis et clos. Équivalent de « Parc & historique » de la
 * console métrologique, le parc étant ici le personnel — désigné par ses
 * identifiants, jamais par un nom.
 */
export async function repertoirePersonnel(): Promise<LigneRepertoire[]> {
  const r = await direct<LigneRepertoire>(`
    WITH actifs AS (
      SELECT r.agent_id, r.agent_identifiant, COALESCE(r.critere_id, r.module_id) AS critere,
             r.module_titre, r.id, r.numero, r.emis_le, r.statut, r.resultat, r.arbitrage, r.exclusions,
             COUNT(*) OVER (PARTITION BY r.agent_id, COALESCE(r.critere_id, r.module_id))::int AS nb_rapports,
             SUM(CASE WHEN r.statut = 'clos' THEN 1 ELSE 0 END)
               OVER (PARTITION BY r.agent_id, COALESCE(r.critere_id, r.module_id))::int AS nb_clos,
             ROW_NUMBER() OVER (PARTITION BY r.agent_id, COALESCE(r.critere_id, r.module_id) ORDER BY r.emis_le DESC) AS rang
      FROM rapports r WHERE r.statut <> 'annule'
    )
    SELECT a.agent_identifiant, COALESCE(ag.actif, FALSE) AS agent_actif, a.critere, a.module_titre, a.id, a.numero,
           a.emis_le::text, a.statut, a.resultat, a.arbitrage, a.exclusions, a.nb_rapports, a.nb_clos
    FROM actifs a LEFT JOIN agents ag ON ag.id = a.agent_id
    WHERE a.rang = 1
    ORDER BY a.agent_identifiant, a.critere`);
  return r.rows;
}
