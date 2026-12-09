import type { Verdict } from "./decision";
import type { StatutRapport } from "./rapports";

/**
 * Calculs du tableau de bord de pilotage, sans accès à la base : ce sont eux
 * qui décident ce qu'on montre, donc ce sont eux qu'on teste.
 *
 * Module pur (pas de `server-only`) — les requêtes sont dans `lib/pilotage-db.ts`.
 */

/** Périodes proposées par le Pilotage et les Statistiques, dans cet ordre. */
export const PERIODES: { cle: string; libelle: string; jours: number | null }[] = [
  { cle: "30", libelle: "30 derniers jours", jours: 30 },
  { cle: "90", libelle: "3 derniers mois", jours: 90 },
  { cle: "365", libelle: "12 derniers mois", jours: 365 },
  { cle: "tout", libelle: "Depuis le début", jours: null },
];

/** Ce que le rapport attend pour avancer, du point de vue de celui qui pilote. */
export type Attente = "arbitrage" | "visa-tuteur" | "visa-pharmacien";

export const LIBELLES_ATTENTE: Record<Attente, string> = {
  arbitrage: "Arbitrage du tuteur",
  "visa-tuteur": "Visa du tuteur",
  "visa-pharmacien": "Visa du pharmacien",
};

/**
 * Ce qui bloque un rapport non clos. Un verdict brut indéterminé sans
 * arbitrage passe avant le visa : le tuteur doit trancher d'abord
 * (décision du 18/09/2026, question 4, choix c).
 */
export function attenteDe(
  statut: StatutRapport,
  verdictBrut: Verdict,
  arbitre: boolean,
): Attente | null {
  if (statut === "clos" || statut === "annule") return null;
  if (statut === "emis") return verdictBrut === "indetermine" && !arbitre ? "arbitrage" : "visa-tuteur";
  return "visa-pharmacien";
}

/** Part en pourcentage, arrondie. Un dénominateur nul rend 0, jamais NaN. */
export function part(n: number, total: number): number {
  return total > 0 ? Math.round((n / total) * 100) : 0;
}

export interface ComptageQuestion {
  question_id: string;
  posees: number;
  reussies: number;
}

/**
 * Seuil d'affichage des questions les plus manquées. Ce sont des conventions
 * de lecture, pas des normes : en dessous de `minPosees`, un taux ne veut rien
 * dire ; au-dessus de `tauxMax`, la question ne pose pas de problème visible.
 */
export const LECTURE_QUESTIONS = { minPosees: 5, tauxMax: 60, maximum: 12 } as const;

export function questionsDifficiles<T extends ComptageQuestion>(
  lignes: T[],
  { minPosees, tauxMax, maximum }: { minPosees: number; tauxMax: number; maximum: number } = LECTURE_QUESTIONS,
): (T & { taux: number })[] {
  return lignes
    .filter((q) => q.posees >= minPosees)
    .map((q) => ({ ...q, taux: part(q.reussies, q.posees) }))
    .filter((q) => q.taux <= tauxMax)
    .sort((a, b) => a.taux - b.taux || b.posees - a.posees || a.question_id.localeCompare(b.question_id))
    .slice(0, maximum);
}

export interface BilanCritere {
  cle: string;
  libelle: string;
  critere_id: string | null;
  /** Module évalué, pour ouvrir sa fiche statistique (question 78) ; absent des bilans construits à la main. */
  module_id?: string;
  n: number;
  acquis: number;
  non_acquis: number;
  indetermine: number;
  non_concluant: number;
  score_moyen: number | null;
}

/**
 * Les critères où ça coince d'abord : taux d'acquis croissant, puis volume
 * décroissant. Un critère sans rapport n'a pas de taux et ne se classe pas —
 * il est renvoyé à part pour être signalé comme non couvert, et non comme
 * mauvais.
 */
export function classerCriteres(l: BilanCritere[]): { couverts: (BilanCritere & { taux: number })[]; vides: BilanCritere[] } {
  const couverts = l
    .filter((c) => c.n > 0)
    .map((c) => ({ ...c, taux: part(c.acquis, c.n) }))
    .sort((a, b) => a.taux - b.taux || b.n - a.n || a.libelle.localeCompare(b.libelle));
  return { couverts, vides: l.filter((c) => c.n === 0) };
}

// ───────────────────────────────────────────────────── séries et graphiques

/**
 * Les graphiques sont tracés en SVG côté serveur : aucune bibliothèque, aucun
 * script au navigateur, et la page s'imprime telle quelle. Ce qui suit est la
 * géométrie ; les composants ne font que la mettre en forme.
 */

export interface PointMois {
  /** `AAAA-MM`. */
  mois: string;
  n: number;
  acquis: number;
  score_moyen: number | null;
}

/**
 * Série mensuelle continue entre le premier et le dernier mois observés : sans
 * cela, une courbe relierait janvier à mai comme s'ils étaient voisins, et
 * lirait un creux là où il n'y a rien eu.
 */
export function moisContinus(points: PointMois[]): PointMois[] {
  if (points.length === 0) return [];
  const tries = [...points].sort((a, b) => a.mois.localeCompare(b.mois));
  const [a0, m0] = tries[0].mois.split("-").map(Number);
  const [a1, m1] = tries[tries.length - 1].mois.split("-").map(Number);
  const connus = new Map(tries.map((p) => [p.mois, p]));
  const out: PointMois[] = [];
  for (let a = a0, m = m0; a < a1 || (a === a1 && m <= m1); m === 12 ? ((a += 1), (m = 1)) : (m += 1)) {
    const cle = `${a}-${String(m).padStart(2, "0")}`;
    out.push(connus.get(cle) ?? { mois: cle, n: 0, acquis: 0, score_moyen: null });
  }
  return out;
}

const MOIS_COURTS = ["janv.", "févr.", "mars", "avr.", "mai", "juin", "juil.", "août", "sept.", "oct.", "nov.", "déc."];

/** `2026-09` → `sept. 26`. */
export function libelleMois(cle: string): string {
  const [a, m] = cle.split("-").map(Number);
  return `${MOIS_COURTS[m - 1] ?? "?"} ${String(a).slice(2)}`;
}

export interface Tranche {
  /** Borne basse incluse. */
  de: number;
  /** Borne haute incluse. */
  a: number;
  n: number;
}

/**
 * Répartition des scores par tranches de dix points, de 0 à 100. Les tranches
 * vides sont conservées : un histogramme dont on retire les creux ment.
 */
export function tranchesScores(scores: number[], pas = 10): Tranche[] {
  const tranches: Tranche[] = [];
  for (let de = 0; de < 100; de += pas) tranches.push({ de, a: de + pas - 1, n: 0 });
  tranches[tranches.length - 1].a = 100;
  for (const s of scores) {
    const i = Math.min(tranches.length - 1, Math.max(0, Math.floor(s / pas)));
    tranches[i].n += 1;
  }
  return tranches;
}

/**
 * Points d'une ligne dans une boîte de `largeur` × `hauteur`, ordonnée de 0 à
 * `max`. Un point sans valeur coupe la ligne : `null` signale la rupture.
 */
export function pointsCourbe(
  valeurs: (number | null)[],
  largeur: number,
  hauteur: number,
  max = 100,
  marge = 0,
): ({ x: number; y: number } | null)[] {
  const n = valeurs.length;
  const pas = n > 1 ? (largeur - 2 * marge) / (n - 1) : 0;
  return valeurs.map((v, i) =>
    v === null ? null : { x: marge + i * pas, y: hauteur - (Math.max(0, Math.min(max, v)) / max) * hauteur },
  );
}

/** Segments continus d'une ligne à trous, prêts à devenir des `polyline`. */
export function segments(points: ({ x: number; y: number } | null)[]): { x: number; y: number }[][] {
  const out: { x: number; y: number }[][] = [];
  let courant: { x: number; y: number }[] = [];
  for (const p of points) {
    if (p) {
      courant.push(p);
    } else if (courant.length > 0) {
      out.push(courant);
      courant = [];
    }
  }
  if (courant.length > 0) out.push(courant);
  return out;
}

/** Longueurs d'arc d'un anneau (`stroke-dasharray`) pour une circonférence donnée. */
export function arcs(valeurs: number[], circonference: number): { longueur: number; debut: number }[] {
  const total = valeurs.reduce((s, v) => s + v, 0);
  let debut = 0;
  return valeurs.map((v) => {
    const longueur = total > 0 ? (v / total) * circonference : 0;
    const a = { longueur, debut };
    debut += longueur;
    return a;
  });
}

/**
 * Ancienneté du dernier quiz **validé** (rapport clos) d'un agent sur un
 * module.
 *
 * Tranché le 22/09/2026 (question 49, choix b). Les quatre fiches
 * d'habilitation demandent une réévaluation tous les 2 ans, et la fiche
 * pharmacien fait de « Validation ou réalisation des quiz de formation » un
 * critère obligatoire de son bloc Réhabilitation. Le site sait dire depuis
 * combien de mois le dernier quiz a été validé.
 *
 * Ce qu'il ne dit **pas**, et c'est délibéré : la date d'échéance. Les deux
 * ans courent depuis l'habilitation prononcée par le pharmacien — étape 5,
 * hors du site. Une échéance calculée depuis le dernier quiz serait un
 * approchant, pas la date réglementaire ; l'afficher sur un outil adossé à un
 * dossier qualité créerait une assurance fausse. On énonce un fait
 * vérifiable, on ne prononce rien.
 */
export interface AncienneteQuiz {
  agent_identifiant: string;
  module_id: string;
  module_titre: string;
  critere_id: string | null;
  /** Émission du dernier rapport clos, en ISO. */
  dernier_le: string;
  /** Mois calendaires écoulés depuis. */
  mois: number;
}

/** Ceux dont le dernier passage validé atteint ou dépasse la périodicité. */
export function quizAnciens(lignes: AncienneteQuiz[], seuilMois: number): AncienneteQuiz[] {
  return lignes.filter((l) => l.mois >= seuilMois);
}

/** « il y a 3 mois », « ce mois-ci » — jamais une date d'échéance. */
export function libelleAnciennete(mois: number): string {
  if (mois <= 0) return "ce mois-ci";
  if (mois === 1) return "il y a 1 mois";
  return `il y a ${mois} mois`;
}

/**
 * Les liens « En attente d'un acte » de l'administration (question 132) mènent
 * à Rapports, qui n'a de filtre ni par filière, ni par niveau, ni par bloc.
 * Sous l'un de ces trois filtres, leur nombre compterait au-delà du périmètre
 * du reste du Pilotage : il disparaît, le lien garde sa cible (question 146,
 * choix a). Sans eux, le nombre reste, celui de la liste ouverte.
 */
export function perimetreHorsRapports(f: { filiere: string; niveau: string; bloc: number | null }): boolean {
  return Boolean(f.filiere || f.niveau || f.bloc !== null);
}

/**
 * Texte d'un de ces liens, qui en est aussi le nom accessible : « 2 à viser
 * par le pharmacien » avec un nombre, « À viser par le pharmacien » sans
 * (`null` : périmètre hors de Rapports, `perimetreHorsRapports`).
 */
export function libelleLienAttente(libelle: string, n: number | null): string {
  return n === null ? libelle : `${n} ${libelle.toLowerCase()}`;
}
