import { libelleBande, libelleBaremeCourt } from "../content/bareme";
import type { DetailQuestion, ResultatEvaluation } from "@/app/api/evaluation/route";
import {
  LIBELLES_COURTS_VERDICT,
  LIBELLES_VERDICT,
  decider,
  type Decision,
  type Verdict,
} from "./decision";
import { STATUT_DISPOSITIF, STATUT_ESSAI, dateMiseEnServiceLisible, libelleProcedure } from "./statut";
import { MENTION_ESSAI } from "./essai";
import { mentionValidation } from "../content/fiches";
import { libelleCible, libelleEcartees } from "../content/cible";
import type { SyntheseDocument } from "../content/types";
import { TEXTE_ETABLISSEMENT } from "../content/etablissement";

/**
 * Rapport d'évaluation — document A4 imprimable, repris de la maquette
 * « Rapport evaluation - A4 imprimable » de la passation de design.
 *
 * Le même constructeur sert :
 *   - sur le poste de l'apprenant, pour le rapport de session téléchargé
 *     (`telechargerRapport`), sans qu'aucune donnée ne transite par le serveur ;
 *   - sur le serveur, pour rendre un rapport enregistré (`/admin/rapports/[id]`)
 *     avec son numéro, son empreinte et ses visas électroniques.
 *
 * Il ne contient que ce qui est fourni : sans conservation, le nom n'apparaît
 * que si l'apprenant l'a saisi au moment du téléchargement, et
 * l'identification se complète à la main. En conservation pseudonyme, le
 * rapport porte l'identifiant d'agent ; le nom, s'il est saisi à l'édition,
 * est imprimé avec la mention qu'il est hors sceau et non enregistré.
 *
 * Mise en page (lot 3 de l'audit des quatre chantiers, 09/12/2026) : une
 * page 1 de synthèse — en-tête complet, phrase de statut, cadre de la
 * décision, identification sur deux lignes, une pastille par question avec
 * sa légende, les trois visas, la note qui dit la portée du visa du
 * pharmacien et l'empreinte complète (questions 111, 119, 124, 125, 160) ; un
 * rapport de session à plusieurs critères y réunit tous ses critères, chacun
 * avec sa ligne des réservées, sous une seule zone de signatures (questions
 * 131 et 164). Puis l'annexe, sur une page neuve, sous un en-tête d'une ligne
 * qui reprend les trois logos (question 163) : lignes scellées,
 * synthèse par question, détail compact, barème, sources numérotées et
 * phrase de conservation (questions 114, 119). Un seul rendu pour tous les
 * rapports, sans mention de version de modèle (question 135). Seule la mise
 * en page change : l'empreinte porte sur le résultat scellé, pas sur le rendu.
 */

export type QualiteVisa = "apprenant" | "tuteur" | "pharmacien";

export interface VisaRapport {
  qualite: QualiteVisa;
  /** Qui signe : le libellé du profil de session (tuteur, pharmacien) ou l'identifiant d'agent. */
  signataire: string;
  /** Date lisible (« 18 septembre 2026 à 14:02 »). */
  date: string;
  commentaire?: string;
  /** Image de signature incrustée (adresse `data:`), visa du pharmacien. */
  signatureDataUri?: string;
}

/** Décision telle qu'elle s'imprime : verdict brut, arbitrage, exclusions. */
export interface DecisionImprimable {
  decision: Decision;
  verdictFinal: Verdict;
  arbitrage?: { verdict: "acquis" | "non_acquis"; motif: string; par: string; date: string } | null;
  exclusions?: { questionId: string; motif: string }[];
  /** Retraits de la banque postérieurs à la fixation des exclusions (question 19, choix b) : signalés, non appliqués. */
  retraitsPosterieurs?: { questionId: string; date: string }[];
  /** Score et verdict brut qu'auraient donnés ces retraits en exclusions, à titre indicatif. */
  decisionSiExclues?: { score: number; verdictBrut: Verdict } | null;
}

export interface EnTeteRapport {
  /** Identifiant d'agent (conservation pseudonyme) ; absent sinon. */
  identifiant?: string;
  /** Saisi par l'apprenant (téléchargement) ou porté à l'édition ; vide = à compléter à la main. */
  nom: string;
  qualite: string;
  parcours: string;
}

export interface OptionsRapport {
  /** Numéro attribué à l'enregistrement (RAP-2026-0001). */
  numero?: string;
  /** Empreinte SHA-256 du résultat scellé : entière en page 1, ses 12 premiers caractères ailleurs (question 124). */
  empreinte?: string;
  visas?: VisaRapport[];
  /** Préfixe des adresses de logos (origine du site) ; vide pour un rendu serveur. */
  baseUrl?: string;
  /**
   * Logos encodés en data URI (décision du 18/09/2026, question 20, choix c) :
   * le fichier reste lisible hors du site. Absents, l'adresse `baseUrl` sert.
   */
  logos?: { hdv?: string; pharmaco?: string; pharmacoP?: string };
  /**
   * Inter latin, graisse variable, en data URI (question 189, choix a) : le
   * rapport s'imprime dans la police où sa mise en page a été mesurée, même
   * hors du site. Absente, l'adresse du fichier sous `baseUrl` sert.
   */
  police?: string;
  conservation?: "aucune" | "pseudonyme";
  dureeConservationMois?: number | null;
  /** Date d'édition, sinon maintenant. */
  dateEdition?: Date;
  /** Décision enregistrée ; sinon elle est recalculée du résultat seul, sans exclusion ni arbitrage. */
  decision?: DecisionImprimable;
  /** Référence de la procédure interne (`PROCEDURE_HABILITATION`) ; absente, le marqueur [à compléter] est imprimé. */
  procedure?: string | null;
  /**
   * Date de mise en service (AAAA-MM-JJ) ; absente, le rapport porte « Phase d'essai — ne vaut pas preuve ».
   * Pour un rapport enregistré, celle scellée à son émission (question 136, `miseEnServiceDuRapport`).
   */
  miseEnService?: string | null;
  /**
   * Mode test (23/09/2026) : rapport d'un « Utilisateur test », numéroté hors
   * séquence et jamais enregistré. Filigrane sur chaque page imprimée, y
   * compris après la mise en service, quand le bandeau de phase d'essai a disparu.
   */
  essai?: boolean;
}

function decisionParDefaut(r: ResultatRapport): DecisionImprimable {
  const decision = decider(r.detail, r.seuilReussite, { minQuestions: r.minQuestions, bande: r.bareme?.bande });
  return { decision, verdictFinal: decision.verdictBrut, arbitrage: null, exclusions: [] };
}

function couleurVerdict(v: Verdict): string {
  return v === "acquis" ? "#1f6b45" : v === "non_acquis" ? "#99271f" : v === "indetermine" ? "#8a5a00" : "#566370";
}

export type ResultatRapport = ResultatEvaluation & { tentative?: number };

/**
 * Qualités de visa. `objet` : la phrase entière, à l'écran de l'administration
 * et dans l'attestation enregistrée de l'apprenant. `objetImprime` : ce que
 * porte le rapport (question 119, choix a) — l'attestation de l'apprenant
 * telle qu'elle est enregistrée, les objets du tuteur et du pharmacien en
 * quatre mots ; celui du pharmacien reste une réception, jamais une
 * habilitation (question 9).
 */
export const QUALITES_VISA: { qualite: QualiteVisa; libelle: string; objet: string; objetImprime: string }[] = [
  {
    qualite: "apprenant",
    libelle: "Apprenant",
    objet: "Atteste avoir lu le module et passé l'évaluation dans les conditions décrites.",
    objetImprime: "Atteste avoir lu le module et passé l'évaluation dans les conditions décrites.",
  },
  {
    qualite: "tuteur",
    libelle: "Tuteur (N3)",
    objet: "Prend connaissance du résultat avant l'entrée en compagnonnage au poste.",
    objetImprime: "Prend connaissance du résultat",
  },
  {
    qualite: "pharmacien",
    libelle: "Pharmacien responsable",
    objet: "Réception de la preuve de l'étape 2 pour le dossier d'habilitation.",
    objetImprime: "Réception de la preuve",
  },
];

/**
 * Note sous les visas, en page 1 (question 160, choix b, 09/12/2026) : retirée
 * par le lot 3 (question 119), elle revient entière, mot pour mot. Elle est
 * dans le bloc des visas, qui ne se coupe pas : visas, note et empreinte
 * restent ensemble (règle de repli de la question 111).
 */
export const NOTE_VISAS =
  "Le visa du pharmacien responsable ne prononce pas l'habilitation : il accuse réception de la preuve de l'étape 2. L'habilitation finale se prononce au chapitre IV de la fiche d'habilitation.";

/** Phrase de statut de la page 1 (question 119, choix a) : la mention de la question 7, en version courte. */
export const PHRASE_STATUT_RAPPORT = "Preuve de l'étape 2 seulement, ne vaut pas habilitation (chapitre IV de la fiche)";

/**
 * Longueur de l'empreinte hors de la page 1 (question 124, choix a) : pied de
 * chaque page et visas. L'empreinte complète, elle, est imprimée une fois, en
 * page 1, sous les visas. Seul l'affichage change : le calcul (`lib/sceau.ts`)
 * reste celui de l'émission.
 */
export const LONGUEUR_EMPREINTE_COURTE = 12;

export function empreinteCourte(empreinte: string): string {
  return empreinte.slice(0, LONGUEUR_EMPREINTE_COURTE);
}

export function echapper(s: string): string {
  return s
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

function nombre(n: number): string {
  return String(Math.round(n * 100) / 100).replace(".", ",");
}

function etatDe(d: ResultatRapport["detail"][number]): string {
  if (d.correct) {
    if (d.type === "QIM") return "Aucune discordance";
    if (d.type === "SCH") return d.decouverte ? "Tous les caches jugés justes" : "Toutes les légendes justes";
    return "Réponse exacte";
  }
  if (d.type === "QIM") {
    return `${d.discordances} discordance${d.discordances > 1 ? "s" : ""}${d.nonJugees > 0 ? ` — dont ${d.nonJugees} sans réponse` : ""}`;
  }
  if (d.type === "SCH" && d.decouverte) {
    const faux = d.discordances - d.nonJugees;
    return `${faux} cache${faux > 1 ? "s" : ""} jugé${faux > 1 ? "s" : ""} faux${d.nonJugees > 0 ? `, ${d.nonJugees} non jugé${d.nonJugees > 1 ? "s" : ""}` : ""}`;
  }
  if (d.type === "SCH") {
    const fausses = d.discordances - d.nonJugees;
    return `${fausses} légende${fausses > 1 ? "s" : ""} fausse${fausses > 1 ? "s" : ""}${d.nonJugees > 0 ? `, ${d.nonJugees} vide${d.nonJugees > 1 ? "s" : ""}` : ""}`;
  }
  return "Réponse erronée";
}

function couleurDe(d: ResultatRapport["detail"][number]): string {
  return d.note >= 1 ? "#1f6b45" : d.note > 0 ? "#8a5a00" : "#99271f";
}

function formatDe(d: ResultatRapport["detail"][number]): string {
  if (d.type === "QIM") return "QIM";
  if (d.type === "SCH") return d.decouverte ? "Schéma à découvrir" : "Schéma";
  // Séquence et texte à trous (19/09/2026) sortaient jusqu'ici en « QCM
  // multiple » : ils ont plusieurs réponses attendues, c'est tout.
  if (d.type === "ORD") return "Séquence";
  if (d.type === "TAT") return "Texte à trous";
  return d.reponsesAttendues.length > 1 ? "QCM multiple" : "QCM";
}

function marquesDe(d: ResultatRapport["detail"][number]): string {
  return `${d.eliminatoire ? " · éliminatoire" : ""}${d.reservee ? " · réservée" : ""}${d.obligatoire ? " · obligatoire" : ""}`;
}

function objetDe(d: ResultatRapport["detail"][number]): string {
  const e = d.enonce.replace(/\s+/g, " ").trim();
  return e.length > 90 ? `${e.slice(0, 87)}…` : e;
}

// ───────────────────────────────────────────── pastilles de la page 1

/** État d'une question sur sa pastille (question 111, choix a). */
export type EtatPastille = "juste" | "partiel" | "faux" | "elim" | "exclue";

/** Le mot porte le sens ; le symbole et la couleur le doublent (règle du 05/10/2026). */
export const PASTILLES: Record<EtatPastille, { symbole: string; mot: string; legende: string }> = {
  juste: { symbole: "✓", mot: "juste", legende: "réponse exacte" },
  partiel: { symbole: "½", mot: "partiel", legende: "une partie des points" },
  faux: { symbole: "✗", mot: "faux", legende: "aucun point" },
  elim: { symbole: "✗", mot: "élim.", legende: "éliminatoire en échec, critère non acquis quel que soit le score" },
  exclue: { symbole: "", mot: "exclue", legende: "hors du calcul, retirée de la banque après signalement" },
};

export function etatPastille(d: ResultatRapport["detail"][number], exclue: boolean): EtatPastille {
  if (exclue) return "exclue";
  if (d.eliminatoire && !d.correct) return "elim";
  if (d.correct) return "juste";
  return d.note > 0 ? "partiel" : "faux";
}

function pastilles(r: ResultatRapport, exclues: Map<string, string>): string {
  return `<ol class="pastilles">${r.detail
    .map((d, i) => {
      const etat = etatPastille(d, exclues.has(d.questionId));
      const p = PASTILLES[etat];
      const marques = `${d.eliminatoire ? "E" : ""}${d.reservee ? "R" : ""}${d.obligatoire ? "O" : ""}`;
      const mot = etat === "exclue" ? `<s>${p.mot}</s>` : `${p.symbole} ${p.mot}`;
      return `<li class="pastille p-${etat}"><span class="n">${i + 1}${marques ? `<sup>${marques}</sup>` : ""}</span><span class="m">${mot}</span></li>`;
    })
    .join("")}</ol>`;
}

/**
 * Légende des pastilles en deux lignes (question 177, choix a) : les états sur
 * la première, les marques sur la seconde. Elle remplace la notice du détail
 * (question 119) ; « juste » et « faux » se lisent seuls.
 */
export const LEGENDE_ETATS: Record<EtatPastille, string> = {
  juste: "",
  partiel: "une partie des points",
  faux: "",
  elim: "éliminatoire en échec, critère non acquis",
  exclue: "hors du calcul",
};
export const LEGENDE_MARQUES =
  "<strong>E</strong> éliminatoire : une erreur invalide le critère · <strong>R</strong> réservée à l'évaluation · <strong>O</strong> obligatoire, posée à chaque évaluation · détail en annexe.";

function legendePastilles(): string {
  const etats = (Object.keys(PASTILLES) as EtatPastille[])
    .map((e) => `<strong>${e === "exclue" ? "<s>exclue</s>" : `${PASTILLES[e].symbole} ${PASTILLES[e].mot}`}</strong>${LEGENDE_ETATS[e] ? ` ${LEGENDE_ETATS[e]}` : ""}`)
    .join(" · ");
  return `<p class="legende-pastilles"><span>${etats}</span><span>${LEGENDE_MARQUES}</span></p>`;
}

// ──────────────────────────────────────────────────────────────── visas

function tableauVisas(visas: VisaRapport[], empreinte?: string): string {
  const lignes = QUALITES_VISA.map((q) => {
    const v = visas.find((x) => x.qualite === q.qualite);
    if (v) {
      const signature = v.signatureDataUri
        ? `<img class="signature" src="${v.signatureDataUri}" alt="Signature — ${echapper(v.signataire)}">`
        : "";
      // Le visa de l'apprenant porte l'attestation en commentaire : ne pas la répéter.
      const commentaire = v.commentaire && v.commentaire !== q.objet ? v.commentaire : "";
      return `<tr>
        <td class="q">${q.libelle}</td>
        <td>${echapper(q.objetImprime)}${commentaire ? `<br><em>${echapper(commentaire)}</em>` : ""}</td>
        <td>${echapper(v.date)}</td>
        <td>${signature}<strong>${echapper(v.signataire)}</strong><br><span class="petit">visa électronique${empreinte ? ` · <span class="mono">${empreinteCourte(empreinte)}</span>` : ""}</span></td>
      </tr>`;
    }
    return `<tr>
      <td class="q">${q.libelle}</td>
      <td>${echapper(q.objetImprime)}</td>
      <td class="vide"></td>
      <td class="vide"></td>
    </tr>`;
  }).join("");
  return `<div class="bloc-visas">
  <h2>Visas</h2>
  <table class="visas">
    <thead><tr><th style="width:17%">Qualité</th><th>Objet du visa</th><th style="width:17%">Date</th><th style="width:30%">Signature</th></tr></thead>
    <tbody>${lignes}</tbody>
  </table>
  <p class="note-visas">${NOTE_VISAS}</p>
  ${empreinte ? `<p class="empreinte-complete">Empreinte SHA-256 du résultat scellé : <span class="mono">${echapper(empreinte)}</span></p>` : ""}
  </div>`;
}

/**
 * Fiches de synthèse montrées en fin de test (question 59, choix a,
 * 23/09/2026), telles que le résultat les scelle : titre et validation.
 */
export function ligneFichesRemises(fiches: SyntheseDocument[]): string {
  if (fiches.length === 0) return "Aucune fiche de synthèse validée pour ce module au moment de l'évaluation.";
  const pluriel = fiches.length > 1 ? "s" : "";
  return `Fiche${pluriel} de synthèse remise${pluriel} en fin de test : ${fiches
    .map((f) => `${f.titre} (${mentionValidation(f)})`)
    .join(" ; ")}.`;
}

// ──────────────────────────────────────────────── un critère, en deux parts

interface PartsCritere {
  /** Ligne de contexte : critère, tirage, date, seuil, réservées. */
  contexte: string;
  /** Cadre de la décision (question 111). */
  cadre: string;
  /** Le même cadre en deux lignes, pour la synthèse commune d'un rapport de session (question 131). */
  cadreCompact: string;
  /** Ligne de contexte sans le critère, déjà porté par le titre de la synthèse commune ; réservées comprises (question 164). */
  contexteCompact: string;
  pastilles: string;
  /** Annexe du critère : lignes scellées, synthèse, détail, barème, sources. */
  annexe: string;
}

function partsCritere(r: ResultatRapport, o: OptionsRapport, titreAnnexe: string): PartsCritere {
  const dec = o.decision ?? decisionParDefaut(r);
  const d = dec.decision;
  const vf = dec.verdictFinal;
  const exclues = new Map((dec.exclusions ?? []).map((e) => [e.questionId, e.motif]));
  const numeroDe = (questionId: string) => r.detail.findIndex((q) => q.questionId === questionId) + 1;

  // Verdict brut et motif seulement en cas d'arbitrage (questions 4, 26 et 111).
  const arbitrage = dec.arbitrage
    ? `<div>Arbitrage du tuteur : <strong>${LIBELLES_COURTS_VERDICT[dec.arbitrage.verdict]}</strong> — ${echapper(dec.arbitrage.motif)} <span class="petit">(${echapper(dec.arbitrage.par)}, ${echapper(dec.arbitrage.date)})</span></div>
          <div class="petit">Verdict brut : ${LIBELLES_COURTS_VERDICT[d.verdictBrut]} (score ${d.score} %), conservé avec l'arbitrage.</div>`
    : "";
  const eliminatoires = r.detail
    .map((q, i) => (q.eliminatoire && !q.correct && !exclues.has(q.questionId) ? i + 1 : 0))
    .filter((n) => n > 0);
  const echec = !dec.arbitrage && d.echecEliminatoire && eliminatoires.length > 0
    ? `<div class="petit">Échec sur une question éliminatoire : n° ${eliminatoires.join(", ")}.</div>`
    : "";
  // Exclusions et retraits sur une ligne (question 111) ; contenu des questions 19 et 26 gardé.
  const exclusionsTexte =
    d.nbExclues > 0
      ? `${d.nbExclues} question${d.nbExclues > 1 ? "s" : ""} exclue${d.nbExclues > 1 ? "s" : ""} du calcul (n° ${[...exclues.keys()].map(numeroDe).filter((n) => n > 0).join(", ")}, retirée${d.nbExclues > 1 ? "s" : ""} de la banque après signalement) ; score initial ${r.score} % sur ${r.pointsTotal} questions.`
      : "";
  // Question 19 (choix b) : un retrait postérieur à la décision est signalé, jamais appliqué.
  const retraits = dec.retraitsPosterieurs ?? [];
  const retireesApres = new Set(retraits.map((x) => x.questionId));
  const retraitTexte =
    retraits.length > 0
      ? `Retrait postérieur à la décision : question${retraits.length > 1 ? "s" : ""} ${retraits
          .map((x) => `n° ${numeroDe(x.questionId)} (retirée de la banque le ${echapper(x.date)})`)
          .join(", ")} ; score et verdict inchangés.${
          dec.decisionSiExclues
            ? ` À titre indicatif, ${retraits.length > 1 ? "exclues aussi" : "exclue aussi"}, le score serait de ${dec.decisionSiExclues.score} % (verdict brut ${LIBELLES_COURTS_VERDICT[dec.decisionSiExclues.verdictBrut]}).`
            : ""
        }`
      : "";
  const ligneExclusions = [exclusionsTexte, retraitTexte].filter(Boolean).join(" ");

  // Ce qui accompagne le verdict (arbitrage, échec éliminatoire, tirage trop court, exclusions et retraits)
  // court sous les deux colonnes, sur toute la largeur : un motif d'arbitrage de 1 000 caractères y tient.
  const suite = [
    arbitrage,
    echec,
    d.concluant ? "" : `<div class="petit">Tirage non concluant : ${d.minQuestions} questions requises.</div>`,
    ligneExclusions ? `<div class="petit">${ligneExclusions}</div>` : "",
  ].filter(Boolean).join("");
  const cadre = `<table class="verdict">
      <tbody><tr>
        <td class="v">
          <div class="lib">Verdict</div>
          <div class="grand" style="color:${couleurVerdict(vf)}">${LIBELLES_VERDICT[vf]}</div>
        </td>
        <td class="s">
          <div class="lib">Score</div>
          <div><span class="score">${d.score} %</span> <span class="petit">${nombre(d.pointsObtenus)} / ${d.pointsTotal} points${d.nbExclues > 0 ? " comptés" : ""}</span></div>
          <div>Seuil <strong>${d.seuil} %</strong> <span class="petit">· Bande de garde : ${d.bandeBasse} à ${d.bandeHaute} %</span></div>
        </td>
      </tr>${suite ? `<tr><td class="suite" colspan="2">${suite}</td></tr>` : ""}</tbody>
    </table>`;

  const cadreCompact = `<div class="cadre-compact" style="border-left-color:${couleurVerdict(vf)}">
      <div class="ligne-verdict"><strong class="verdict-court" style="color:${couleurVerdict(vf)}">${LIBELLES_VERDICT[vf]}</strong>
        <span class="score-court">${d.score} %</span>
        <span class="petit">${nombre(d.pointsObtenus)} / ${d.pointsTotal} points${d.nbExclues > 0 ? " comptés" : ""} · seuil ${d.seuil} % · bande de garde : ${d.bandeBasse} à ${d.bandeHaute} %</span></div>
      ${arbitrage}
      ${echec}
      ${d.concluant ? "" : `<div class="petit">Tirage non concluant : ${d.minQuestions} questions requises.</div>`}
      ${ligneExclusions ? `<div class="petit">${ligneExclusions}</div>` : ""}
    </div>`;

  const reservees = r.reservees && (r.reservees.posees > 0 || (r.reservees.dejaVues ?? 0) > 0)
    ? ` · ${r.reservees.posees} question${r.reservees.posees > 1 ? "s" : ""} réservée${r.reservees.posees > 1 ? "s" : ""} à l’évaluation sur ${r.reservees.disponibles}${r.reservees.dejaVues ? `, dont ${r.reservees.dejaVues} déjà vue${r.reservees.dejaVues > 1 ? "s" : ""} par l’agent` : ""}`
    : "";
  const contexte = `<p class="contexte">${r.critereId ? `Critère <strong>${echapper(r.critereId)}</strong> · ` : ""}${r.tirage ? `${echapper(r.tirage)} · ` : ""}passée le ${echapper(r.horodatage)} · seuil de réussite ${r.seuilReussite}&nbsp;%${reservees}</p>`;
  // Synthèse commune : les réservées de chaque critère en page 1, comme au rapport individuel (question 164,
  // choix b) ; si la page 1 déborde, la règle de repli de la question 111 s'applique.
  const contexteCompact = `<p class="contexte">${r.tirage ? `${echapper(r.tirage)} · ` : ""}passée le ${echapper(r.horodatage)}${reservees}</p>`;

  // ── annexe
  const synthese = r.detail
    .map((q, i) => {
      const exclue = exclues.has(q.questionId);
      return `<tr${exclue ? ' class="exclue"' : ""}>
      <td class="mono">${i + 1}</td>
      <td>${formatDe(q)}${marquesDe(q)}</td>
      <td>${echapper(objetDe(q))}</td>
      <td><strong>${etatDe(q)}</strong>${exclue ? '<br><span class="petit">exclue du calcul</span>' : ""}${retireesApres.has(q.questionId) ? '<br><span class="petit">retirée de la banque après la décision</span>' : ""}</td>
      <td class="mono droite">${exclue ? "—" : `${nombre(q.note)} / 1`}</td>
    </tr>`;
    })
    .join("");

  // Justification de chaque proposition, sous son texte (question 85, choix a) ; absente des résultats antérieurs.
  const justificationsPropositions = (q: DetailQuestion): string => {
    const justifs = q.justificationsPropositions;
    if (!q.propositions || !justifs || !justifs.some((j) => j.trim())) return "";
    const verdict = (t: string) =>
      q.reponsesAttendues.includes(t) ? (q.type === "QIM" ? "vraie" : "attendue") : q.type === "QIM" ? "fausse" : "non attendue";
    return `<ul class="justifs">${q.propositions
      .map((t, k) =>
        justifs[k]?.trim()
          ? `<li>${echapper(t)} <span class="petit">(${verdict(t)})</span><span class="justif-prop">${echapper(justifs[k]).replace(/\n/g, "<br>")}</span></li>`
          : "",
      )
      .join("")}</ul>`;
  };

  // Sources : une seule liste numérotée en fin d'annexe ; chaque question y renvoie par son numéro (question 114).
  const sources = [...new Set(r.detail.flatMap((q) => q.sources))];
  const renvoiSources = (q: DetailQuestion) =>
    q.sources.length
      ? `<div><dt>Source${q.sources.length > 1 ? "s" : ""}</dt><dd>${[...new Set(q.sources)].map((s) => `[${sources.indexOf(s) + 1}]`).join(", ")}</dd></div>`
      : "";

  const details = r.detail
    .map((q, i) => {
      const exclusion = exclues.get(q.questionId);
      const legendes = q.legendes && q.decouverte
        ? `<table class="legendes"><thead><tr><th>N°</th><th>Sous le cache</th><th>Jugement</th></tr></thead><tbody>${q.legendes
            .map(
              (l) =>
                `<tr><td class="mono">${l.numero}</td><td>${echapper(l.attendu)}</td><td>${l.verdict === "juste" ? "jugé juste" : l.verdict === "fausse" ? "jugé faux" : "non jugé"}</td></tr>`,
            )
            .join("")}</tbody></table>`
        : q.legendes
        ? `<table class="legendes"><thead><tr><th>N°</th><th>Réponse donnée</th><th>Attendu</th><th>Verdict</th></tr></thead><tbody>${q.legendes
            .map(
              (l) =>
                `<tr><td class="mono">${l.numero}</td><td>${echapper(l.reponse || "—")}</td><td>${echapper(l.attendu)}</td><td>${l.verdict === "juste" ? "juste" : l.verdict === "fausse" ? "fausse" : "sans réponse"}</td></tr>`,
            )
            .join("")}</tbody></table>`
        : "";
      // Métadonnées sur deux colonnes (question 114) : format et marques, source, réponse donnée, attendu.
      const reponses = q.legendes
        ? ""
        : `<div><dt>Réponse donnée</dt><dd>${q.choixApprenant.length ? echapper(q.choixApprenant.join(" · ")) : "aucune"}</dd></div>
           <div><dt>Attendu</dt><dd><strong>${echapper(q.reponsesAttendues.join(" · "))}</strong></dd></div>`;
      return `<div class="detail" style="border-left-color:${couleurDe(q)}">
        <div class="detail-tete">
          <span class="mono num">Question ${i + 1}</span>
          <span class="etat" style="color:${couleurDe(q)}">${etatDe(q)}</span>
          <span class="mono points">${nombre(q.note)} / 1 point</span>
        </div>
        ${q.situation ? `<p class="petit">Mise en situation — ${echapper(q.situation)}</p>` : ""}
        <p class="enonce">${echapper(q.enonce)}</p>
        <dl class="meta">
          <div><dt>Format</dt><dd>${formatDe(q)}${marquesDe(q)}</dd></div>
          ${renvoiSources(q)}
          ${exclusion ? `<div><dt>Exclue du calcul</dt><dd>${echapper(exclusion)}</dd></div>` : ""}
          ${reponses}
        </dl>
        ${legendes}
        ${q.legendes ? "" : justificationsPropositions(q)}
        ${q.justification ? `<p class="justif">${echapper(q.justification)}</p>` : ""}
      </div>`;
    })
    .join("");

  // Lignes scellées en tête d'annexe (questions 52, 59, 62-63) et passation à l'horloge du serveur.
  const scellees = [
    // Les réservées ne sont plus reprises ici : la page 1 les porte pour chaque critère (question 164).
    `Passation le ${echapper(r.horodatage)} (horloge du serveur, ${echapper(r.horodatageIso)})${r.tentative ? `, tentative n°${r.tentative} dans la session` : ""}.`,
    r.fiches ? echapper(ligneFichesRemises(r.fiches)) : "",
    r.cible ? echapper(`${libelleCible(r.cible)}${libelleEcartees(r.cible) ? ` ${libelleEcartees(r.cible)}` : ""}`) : "",
    r.jugement && r.jugement.role !== "apprenant"
      ? `Caches des schémas à découvrir jugés par <strong>${echapper(r.jugement.par)}</strong>, qui l'a confirmé par son propre code d'accès au moment de la correction (question 52) ; mention scellée avec le résultat.`
      : "",
  ].filter(Boolean);

  const annexe = `<h2 class="titre-annexe">${titreAnnexe}</h2>
    ${scellees.map((l) => `<p class="petit">${l}</p>`).join("")}
    <h3>Synthèse par question</h3>
    <table class="synthese">
      <thead><tr><th class="etroit">N°</th><th style="width:20%">Format</th><th>Objet de la question</th><th style="width:22%">Résultat</th><th class="droite etroit">Points</th></tr></thead>
      <tbody>${synthese}</tbody>
    </table>
    <h3>Détail des questions</h3>
    ${details}
    <h3>Barème</h3>
    <p class="bareme">Barème appliqué : ${echapper(libelleBaremeCourt(r.bareme))}. Bande de garde : ${d.bandeBasse} à ${d.bandeHaute} % — seuil de ${d.seuil} % à plus ou moins ${libelleBande(r.bareme)}.</p>
    ${sources.length ? `<h3>Sources citées</h3><ol class="sources">${sources.map((s) => `<li>${echapper(s)}</li>`).join("")}</ol>` : ""}`;

  return { contexte, contexteCompact, cadre, cadreCompact, pastilles: pastilles(r, exclues), annexe };
}

export function construireRapport(
  entete: EnTeteRapport,
  resultats: ResultatRapport[],
  options: OptionsRapport = {},
): string {
  const date = (options.dateEdition ?? new Date()).toLocaleString("fr-FR", {
    dateStyle: "long",
    timeStyle: "short",
    timeZone: "Europe/Paris",
  });
  const base = options.baseUrl ?? "";
  const plusieurs = resultats.length > 1;
  const titre = resultats.length === 1
    ? `Rapport d'évaluation — ${resultats[0].critereId ?? resultats[0].moduleTitre}`
    : `Rapport de session — ${resultats.length} critères`;
  // Décisions du 18/09/2026 : pas de purge automatique, conservation jusqu'à
  // purge manuelle par l'administrateur ; aucun nom enregistré, rattachement
  // par identifiant d'agent, nom porté à l'édition seulement. Imprimée une
  // fois, en fin d'annexe (question 119) ; le numéro n'y est pas repris.
  const conservation = options.essai
    ? "Rapport d'essai émis en mode test, sans enregistrement : l'application n'en conserve rien."
    : options.conservation === "pseudonyme"
      ? `Rapport enregistré par l'application sous l'identifiant d'agent${entete.identifiant ? ` ${echapper(entete.identifiant)}` : ""}, sans nom — ${
          options.dureeConservationMois
            ? `conservation ${options.dureeConservationMois} mois, purge manuelle par l'administrateur`
            : "conservé jusqu'à purge manuelle par l'administrateur, sans purge automatique"
        }.`
      : "Preuve sur signatures manuscrites : l'identité est portée par l'apprenant, aucun résultat n'est conservé par l'application.";
  // Décision du 18/09/2026 (question 7, choix b) : document qualité, preuve
  // opposable de l'étape 2 ; la procédure de référence est portée, ou le
  // marqueur [à compléter] tant qu'elle ne l'est pas. Pour un rapport
  // enregistré, `miseEnService` est le statut scellé à l'émission (question 136).
  const enService = options.miseEnService ? dateMiseEnServiceLisible(options.miseEnService) : null;
  const procedure = echapper(libelleProcedure(options.procedure));
  // Un rapport de test ne se dit jamais « document qualité », même après la
  // mise en service : le pied de chaque page reprend la mention du filigrane.
  const statutCourt = options.essai ? echapper(MENTION_ESSAI) : enService ? STATUT_DISPOSITIF.court : STATUT_ESSAI.court;
  const statutComplet = options.essai
    ? `${echapper(MENTION_ESSAI)}`
    : enService
      ? `${STATUT_DISPOSITIF.court}, en service depuis le ${echapper(enService)}`
      : STATUT_ESSAI.court;
  const bandeauEssai = enService
    ? ""
    : `<div class="essai">Phase d'essai : ce rapport ne vaut pas preuve. La mise en service du dispositif n'est pas prononcée.</div>`;
  const bandeauTest = options.essai
    ? `<div class="essai">Mode test : rapport émis par un tuteur ou un administrateur pour éprouver le parcours. Il ne vaut pas preuve et rien n'a été enregistré.</div>`
    : "";
  const filigrane = options.essai ? `<div class="filigrane" aria-hidden="true">${echapper(MENTION_ESSAI)}</div>` : "";

  // Pied de chaque page (questions 124 et 125) : statut court, numéro, 12 caractères de l'empreinte.
  const pied = `<div class="pied-page">
      <span><strong>${statutCourt}</strong>${options.numero ? ` · <span class="mono">${echapper(options.numero)}</span>` : ""}</span>
      <span class="mono">${options.empreinte ? `empreinte ${empreinteCourte(options.empreinte)}` : ""}</span>
    </div>`;

  const logoHdv = options.logos?.hdv ?? `${base}/hdv.png`;
  const logoPharmaco = options.logos?.pharmaco ?? `${base}/pharmaco-web.png`;
  const logoPharmacoP = options.logos?.pharmacoP ?? `${base}/pharmaco-p.png`;
  const police = options.police ?? `${base}/polices/inter/inter-latin-wght-normal.woff2`;

  // ── page 1 : synthèse (questions 111, 119, 124, 125, 131)
  const pseudonyme = options.conservation === "pseudonyme";
  const nomCellule = entete.nom
    ? `<strong>${echapper(entete.nom)}</strong>${pseudonyme ? ' <span class="petit">porté à l\'édition, hors sceau, non enregistré par l\'application</span>' : ""}`
    : pseudonyme
      ? '<span class="aide">à compléter à la main, d\'après la correspondance tenue par le pharmacien responsable</span>'
      : '<span class="aide">à renseigner par l\'apprenant</span>';
  // Identification sur une ligne (question 177, choix a) : agent, nom, fonction côte à côte.
  const identification = `<table class="ident">
    <tbody>
      <tr>${entete.identifiant ? `<td class="q">Identifiant d'agent</td><td class="id"><strong class="mono">${echapper(entete.identifiant)}</strong></td>` : ""}<td class="q">Nom et prénom</td><td class="nom">${nomCellule}</td><td class="q">Fonction et unité</td><td class="fonction">${entete.qualite ? echapper(entete.qualite) : '<span class="aide">préparateur en pharmacie, interne, pharmacien — unité de production</span>'}${entete.parcours ? ` <span class="petit">· parcours : ${echapper(entete.parcours)}</span>` : ""}</td></tr>
    </tbody>
  </table>`;

  const lettre = (i: number) => String.fromCharCode(65 + (i % 26));
  const parts = resultats.map((r, i) =>
    partsCritere(
      r,
      options,
      plusieurs
        ? `Annexe ${lettre(i)} — ${r.critereId ? `critère ${echapper(r.critereId)} · ` : ""}${echapper(r.moduleTitre)}`
        : `Annexe — détail ${r.critereId ? `du critère ${echapper(r.critereId)}` : "de l'évaluation"}`,
    ),
  );

  // Plusieurs critères (question 131, choix c) : une synthèse commune, chaque critère avec son verdict,
  // son score, son seuil et sa rangée de pastilles ; une seule zone de signatures ; puis les annexes.
  // Règle de repli (question 177, choix a) : la fin de la synthèse — le dernier critère, ou la rangée de
  // pastilles d'un rapport individuel — et sa légende ne quittent jamais les visas (`.fin-page1`, insécable) :
  // au-delà de la page, ils passent ensemble en page 2, jamais les visas seuls.
  const blocCritere = (r: ResultatRapport, i: number) => `<section class="critere-synthese">
      <h2>${lettre(i)}. ${r.critereId ? `Critère ${echapper(r.critereId)} — ` : ""}${echapper(r.moduleTitre)}</h2>
      ${parts[i].contexteCompact}
      ${parts[i].cadreCompact}
      ${parts[i].pastilles}
    </section>`;
  const debutSynthese = plusieurs
    ? `<h1>Rapport de session — ${resultats.length} critères</h1>
    <p class="statut-p1"><strong>${PHRASE_STATUT_RAPPORT}.</strong> Procédure ${procedure}.</p>
    ${identification}
    ${resultats.slice(0, -1).map(blocCritere).join("")}`
    : `<h1>${echapper(resultats[0]?.moduleTitre ?? "")}</h1>
    ${parts[0]?.contexte ?? ""}
    <p class="statut-p1"><strong>${PHRASE_STATUT_RAPPORT}.</strong> Procédure ${procedure}.</p>
    ${parts[0]?.cadre ?? ""}
    ${identification}`;
  const finSynthese = plusieurs
    ? `${blocCritere(resultats[resultats.length - 1], resultats.length - 1)}
    ${legendePastilles()}`
    : `<h2>Résultat par question</h2>
    ${parts[0]?.pastilles ?? ""}
    ${legendePastilles()}`;

  // En-tête d'une ligne, celui de l'annexe (questions 125 et 163) ; logo HdV à 10 mm de haut, 5 mm de blanc
  // autour (question 186, choix a). `libelle` dit de quelle page il est la tête.
  const enTeteUneLigne = (libelle: string, alt: string) => `<div class="entete-annexe">
      <img class="hdv" src="${logoHdv}" alt="Hôpitaux de Vendée">
      <img class="pharmaco" src="${logoPharmaco}" alt="${alt}">
      <strong>${libelle}</strong>
      <span class="date">édité le ${echapper(date)}</span>
      <img class="pharmaco-p" src="${logoPharmacoP}" alt="">
    </div>`;
  const reference = options.numero ? echapper(options.numero) : echapper(titre.replace(/^Rapport d'évaluation — /, ""));

  // Page 1. Toute page de repli de la synthèse reçoit l'en-tête d'une ligne de l'annexe (question 177, choix a) :
  // il est l'en-tête répété de la table (thead) ; sur la page 1 même, l'en-tête complet le recouvre
  // (`.tete-page1`, opaque, remonté de la hauteur fixe du thead).
  const page1 = `<table class="page page1">
  <thead><tr><td>
    ${enTeteUneLigne(`${reference} — suite de la synthèse`, "Pharmacotechnie")}
  </td></tr></thead>
  <tfoot><tr><td>${pied}</td></tr></tfoot>
  <tbody><tr><td>
    <div class="tete-page1">
    ${bandeauTest}
    ${bandeauEssai}
    <div class="entete-page">
      <img class="hdv" src="${logoHdv}" alt="Hôpitaux de Vendée">
      <span class="sep"></span>
      <img class="pharmaco" src="${logoPharmaco}" alt="Pharmacotechnie — unité de production des chimiothérapies">
      <div class="t"><strong>CHD Vendée — Pharmacie à usage intérieur, unité de pharmacotechnie</strong><span>Rapport d'évaluation des connaissances — fiche d'habilitation, chapitre III</span></div>
      <span class="ref">${options.numero ? `<strong class="mono">${echapper(options.numero)}</strong><br>` : ""}édité le ${echapper(date)}</span>
      <div class="coin">
        <span class="chd" title="Emplacement du logo de l'établissement">${echapper(TEXTE_ETABLISSEMENT)}</span>
        <img class="pharmaco-p" src="${logoPharmacoP}" alt="">
      </div>
    </div>
    <p class="sur-titre">Étape 2 sur 6 — évaluation des connaissances</p>
    </div>
    ${debutSynthese}
    <div class="fin-page1">
    ${finSynthese}
    ${tableauVisas(options.visas ?? [], options.empreinte)}
    </div>
  </td></tr></tbody>
</table>`;

  // ── annexe : une ligne d'en-tête répétée, le pied répété (question 125) ; les trois logos de la page 1, à une
  // hauteur réduite commune (question 163, choix b), le second logo d'unité à l'extrémité droite comme en page 1.
  const annexe = `<table class="page annexe">
  <thead><tr><td>
    ${enTeteUneLigne(`Annexe — ${reference}`, "Pharmacotechnie")}
  </td></tr></thead>
  <tfoot><tr><td>${pied}</td></tr></tfoot>
  <tbody><tr><td>
    ${parts.map((p, i) => `<section class="annexe-critere${i > 0 ? " nouvelle-page" : ""}">${p.annexe}</section>`).join("")}
    <p class="conservation">${statutComplet} · procédure ${procedure}. ${conservation} Dates à l'horloge du serveur, heure de Paris.</p>
  </td></tr></tbody>
</table>`;

  return `<!DOCTYPE html>
<html lang="fr">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${echapper(titre)}</title>
<style>
  /* Inter latin, graisse variable, embarquée (question 189, choix a) : Aptos garde la tête de la pile. */
  @font-face { font-family: "Inter"; font-style: normal; font-weight: 100 900; font-display: block; src: url("${police}") format("woff2"); }
  @page { size: A4; margin: 12mm 14mm 12mm; }
  * { box-sizing: border-box; }
  html { background: #f0f2f4; }
  body { margin: 0; font-family: Aptos, Inter, ui-sans-serif, system-ui, -apple-system, "Segoe UI", Roboto, sans-serif; color: #16202a; font-size: 11pt; line-height: 1.45; overflow-wrap: break-word; }
  .feuille { max-width: 210mm; margin: 0 auto; background: #fff; padding: 12mm 14mm; }
  table.page { width: 100%; border-collapse: collapse; }
  table.page > thead > tr > td, table.page > tfoot > tr > td, table.page > tbody > tr > td { padding: 0; border: 0; vertical-align: top; }
  thead { display: table-header-group; }
  tfoot { display: table-footer-group; }
  /* Page 1 : en-tête complet (question 125). Logo HdV à 10 mm de haut, minimum de la charte, et 5 mm de
     blanc autour (question 186, choix a) : la marge de la page au-dessus et à gauche, 5 mm jusqu'au filet
     et jusqu'au trait de séparation. Il n'allonge pas le bandeau : celui-ci prend déjà la hauteur du coin
     de droite (question 177, page 1 compacte). */
  .entete-page { display: flex; align-items: flex-end; gap: 8px 12px; padding-bottom: 6px; margin-bottom: 8px; border-bottom: 2pt solid #E82A63; }
  .entete-page img { display: block; }
  .entete-page img.hdv { height: 10mm; align-self: flex-start; margin-bottom: calc(5mm - 6px); }
  .entete-page img.pharmaco { height: 48px; }
  .entete-page .sep { width: 1px; height: 10mm; align-self: flex-start; margin-left: calc(5mm - 12px); background: #d8dde2; }
  .entete-page .t { flex: 1 1 auto; min-width: 0; font-size: 9.5pt; line-height: 1.3; }
  .entete-page .t strong { display: block; }
  .entete-page .t span { color: #566370; font-size: 9pt; }
  /* La référence peut passer à la ligne (question 125) ; police du texte, le numéro seul en chasse fixe,
     parce qu'il se recopie (question 190). */
  .entete-page .ref { flex: 0 1 auto; margin-left: auto; font-size: 8pt; color: #566370; text-align: right; }
  .entete-page .ref strong { color: #16202a; font-size: 9.5pt; }
  /* Coin de l'établissement (question 187, choix a) : le logo du CHD Vendée en haut à droite, le monogramme
     « P » dessous. Faute de fichier, l'emplacement porte le nom, sans imitation du logo. */
  .entete-page .coin { display: flex; flex-direction: column; align-items: center; gap: 2px; margin-left: 4px; }
  .entete-page .chd { font-size: 9pt; font-weight: 700; line-height: 1.2; color: #005586; white-space: nowrap; }
  .entete-page img.pharmaco-p { height: 40px; }
  /* Annexe, et toute page de repli de la synthèse : une ligne (questions 125, 163, 177). Logo HdV à 10 mm,
     5 mm de blanc jusqu'au filet et jusqu'au logo voisin (question 186) ; les deux logos d'unité gardent la
     hauteur commune de 22 px (question 163). Hauteur fixe : la page 1 en recouvre l'exemplaire du haut. */
  .entete-annexe { display: flex; align-items: center; gap: 4px 10px; height: 16mm; padding-bottom: 5mm; margin-bottom: 2mm; border-bottom: 1pt solid #E82A63; font-size: 9pt; overflow: hidden; }
  .entete-annexe img { display: block; height: 22px; }
  .entete-annexe img.hdv { height: 10mm; margin-right: calc(5mm - 10px); }
  .entete-annexe .date { margin-left: auto; color: #566370; font-size: 8.5pt; }
  .tete-page1 { position: relative; z-index: 1; margin-top: -18mm; background: #fff; }
  .pied-page { display: flex; flex-wrap: wrap; justify-content: space-between; gap: 4px 14px; align-items: baseline; padding-top: 6px; margin-top: 10px; border-top: 1px solid #d8dde2; font-size: 8.5pt; line-height: 1.35; color: #566370; }
  .pied-page strong { color: #16202a; }
  /* Sur-titre en police du texte, demi-gras, capitales espacées (question 190) ; rose foncé, petit texte (191). */
  .sur-titre { margin: 0 0 2px; font-size: 9pt; font-weight: 600; letter-spacing: .06em; text-transform: uppercase; color: #b41f4d; }
  h1 { margin: 0 0 3px; font-size: 18pt; line-height: 1.15; letter-spacing: -.01em; color: #005586; }
  h2 { margin: 8px 0 4px; font-size: 12pt; line-height: 1.25; color: #005586; }
  h3 { margin: 12px 0 5px; font-size: 11pt; line-height: 1.25; color: #005586; }
  .contexte { margin: 0 0 5px; color: #566370; font-size: 10.5pt; }
  .contexte strong { color: #16202a; }
  .statut-p1 { margin: 0 0 6px; padding: 4px 10px; border-left: 3pt solid #8a5a00; background: #fdf3e0; font-size: 10pt; }
  table { width: 100%; border-collapse: collapse; }
  .verdict td { padding: 6px 10px; border: 1.5pt solid #005586; vertical-align: top; }
  .verdict td.v { width: 55%; border-right: 0; }
  .verdict td.s { border-left: 0; }
  .verdict td.suite { border-top: 0; padding-top: 0; font-size: 10pt; }
  .lib { font-size: 9pt; font-weight: 700; letter-spacing: .06em; text-transform: uppercase; color: #566370; }
  .grand { font-size: 16pt; font-weight: 700; line-height: 1.2; margin: 2px 0; }
  .score { font-size: 22pt; font-weight: 700; line-height: 1.1; letter-spacing: -.02em; margin-top: 2px; }
  .ident { margin-top: 6px; }
  .ident td, .synthese td, .synthese th, .visas td, .visas th, .legendes td, .legendes th { padding: 5px 8px; border: 1px solid #d8dde2; vertical-align: top; font-size: 10.5pt; }
  .ident td { height: 8mm; font-size: 10pt; }
  /* Identification sur une ligne (question 177) : intitulés étroits, nom et fonction se partagent le reste. */
  .ident td.q { width: 1%; }
  .ident .aide { font-size: 9pt; }
  .visas td { padding: 4px 6px; font-size: 9.5pt; line-height: 1.3; }
  .ident td.q, .visas td.q { background: #f0f2f4; font-weight: 600; }
  .ident td.id { width: 1%; white-space: nowrap; }
  .synthese th, .legendes th { text-align: left; background: #005586; color: #fff; font-size: 8.5pt; letter-spacing: .04em; text-transform: uppercase; border-color: #005586; }
  .visas th { text-align: left; background: #f0f2f4; font-size: 9pt; letter-spacing: .04em; text-transform: uppercase; }
  /* Cases de visa de 30 px, 8 mm (question 177, choix a). */
  .visas td.vide { height: 30px; }
  .visas img.signature { display: block; max-height: 36px; max-width: 160px; margin-bottom: 2px; }
  .visas .petit { font-size: 8pt; }
  .note-visas { margin: 3px 0 0; font-size: 8.5pt; line-height: 1.3; color: #566370; }
  .empreinte-complete { margin: 4px 0 0; font-size: 8pt; color: #566370; }
  .empreinte-complete .mono { color: #16202a; word-break: break-all; }
  /* Rangée de pastilles (question 111) : numéro, symbole et mot ; la couleur double. */
  .pastilles { display: flex; flex-wrap: wrap; gap: 3px; list-style: none; margin: 3px 0; padding: 0; }
  .pastille { display: flex; flex-direction: column; align-items: center; min-width: 12.6mm; padding: 1px 3px; border: 1.2pt solid currentColor; border-radius: 5px; font-size: 8.5pt; line-height: 1.2; }
  .pastille { break-inside: avoid; }
  .pastille .n { font-family: ui-monospace, Menlo, Consolas, monospace; font-weight: 700; color: #16202a; }
  .pastille sup { font-size: 6.5pt; margin-left: 1px; }
  .pastille .m { font-weight: 700; white-space: nowrap; }
  .p-juste { color: #1f6b45; }
  .p-partiel { color: #8a5a00; }
  .p-faux { color: #99271f; }
  .p-elim { color: #fff; background: #99271f; border-color: #99271f; }
  .p-elim .n { color: #fff; }
  .p-exclue { color: #566370; border-style: dashed; }
  /* Deux lignes : les états, puis les marques (question 177). */
  .legende-pastilles { margin: 2px 0 0; font-size: 8pt; line-height: 1.35; color: #566370; }
  .legende-pastilles > span { display: block; }
  .legende-pastilles strong { color: #16202a; }
  .critere-synthese { margin-top: 6px; padding-top: 4px; border-top: 1px solid #d8dde2; }
  .critere-synthese h2 { margin: 2px 0 1px; font-size: 11pt; }
  .critere-synthese .contexte { margin: 0 0 2px; font-size: 9.5pt; }
  .cadre-compact { padding: 2px 0 2px 10px; border-left: 4pt solid #005586; }
  .ligne-verdict { display: flex; flex-wrap: wrap; align-items: baseline; gap: 2px 12px; }
  .verdict-court { font-size: 12pt; }
  .score-court { font-size: 14pt; font-weight: 700; }
  .synthese tr.exclue td { color: #566370; background: #f7f8f9; }
  .aide { color: #566370; }
  .mono { font-family: ui-monospace, Menlo, Consolas, monospace; }
  .droite { text-align: right; }
  .etroit, .synthese td.mono { width: 1%; white-space: nowrap; }
  .petit { font-size: 9pt; color: #566370; }
  .essai { border: 2pt solid #99271f; color: #99271f; font-weight: 700; text-align: center; padding: 6px 10px; margin: 0 0 8px; font-size: 10.5pt; }
  /* Filigrane du mode test : en position fixe, il se répète sur chaque page imprimée. */
  .filigrane { position: fixed; top: 50%; left: 50%; transform: translate(-50%, -50%) rotate(-32deg); font-size: 44pt; font-weight: 800; letter-spacing: .04em; white-space: nowrap; color: rgba(153, 39, 31, .14); pointer-events: none; z-index: 10; }
  /* Annexe compacte (question 114) : corps en 9,5 pt, métadonnées sur deux colonnes. */
  .annexe { font-size: 9.5pt; line-height: 1.4; }
  .annexe .petit { font-size: 8.5pt; }
  .annexe h2.titre-annexe { margin-top: 0; font-size: 12pt; }
  .annexe .synthese td, .annexe .synthese th, .annexe .legendes td, .annexe .legendes th { font-size: 9pt; padding: 3px 6px; }
  .annexe p { margin: 0 0 4px; }
  .detail { margin: 0 0 8px; padding: 0 0 6px 10px; border-left: 3px solid #7b8792; border-bottom: 1px solid #d8dde2; }
  .detail-tete { display: flex; flex-wrap: wrap; gap: 8px; align-items: baseline; margin-bottom: 2px; }
  .detail-tete .num { font-size: 9.5pt; font-weight: 700; color: #003f65; }
  .detail-tete .etat { font-size: 8.5pt; font-weight: 700; letter-spacing: .05em; text-transform: uppercase; }
  .detail-tete .points { margin-left: auto; font-size: 9pt; font-weight: 700; }
  .enonce { font-size: 10pt; font-weight: 650; line-height: 1.35; }
  .meta { display: grid; grid-template-columns: 1fr 1fr; gap: 1px 14px; margin: 2px 0 4px; }
  .meta div { display: flex; gap: 6px; min-width: 0; }
  .meta dt { flex: none; color: #566370; }
  .meta dt::after { content: " :"; }
  .meta dd { margin: 0; min-width: 0; }
  .justif { margin: 3px 0 3px; }
  .justifs { list-style: none; margin: 3px 0 3px; padding: 0; }
  .justifs li { margin: 0 0 3px; break-inside: avoid; }
  .justif-prop { display: block; margin-top: 1px; padding-left: 8px; border-left: 2px solid #d8dde2; color: #566370; }
  .legendes { margin: 3px 0 4px; }
  .bareme { color: #566370; }
  .sources { margin: 0; padding-left: 22px; font-size: 9pt; line-height: 1.45; color: #566370; }
  .sources li { margin-bottom: 3px; }
  .conservation { margin-top: 12px !important; padding-top: 6px; border-top: 1px solid #d8dde2; font-size: 8.5pt; color: #566370; }
  .actions { display: flex; gap: 10px; margin: 0 auto 12px; max-width: 210mm; }
  .actions button { font: inherit; padding: 10px 18px; border-radius: 10px; border: 1px solid #005586; background: #005586; color: #fff; cursor: pointer; }
  table.annexe { margin-top: 18mm; }
  @media screen and (max-width: 600px) {
    body { overflow-wrap: anywhere; }
    .feuille { padding: 6mm 4mm; }
    .entete-page { flex-wrap: wrap; }
    .entete-page .t { flex-basis: 100%; order: 5; }
    .ident td { display: block; width: auto !important; }
    .verdict td { display: block; width: auto !important; border-left: 1.5pt solid #005586 !important; }
    .verdict td.s, .verdict td.suite { border-top: 0; }
    .meta { grid-template-columns: 1fr; }
  }
  @media print {
    html { background: #fff; }
    .feuille { max-width: none; padding: 0; }
    .actions { display: none; }
    /* Page 1 à hauteur de page : son pied, porteur du statut, tombe en bas (question 125). Règle de
       repli (question 111) : une synthèse trop longue se poursuit sur la page suivante, pied repris ;
       les visas et l'empreinte ne se séparent jamais ; l'annexe commence toujours sur une page neuve. */
    table.page1 { height: 270mm; }
    table.page1 > tbody > tr > td { height: 100%; }
    table.annexe { margin-top: 0; break-before: page; }
    .nouvelle-page { break-before: page; }
    .bloc-visas, .verdict, .ident, .critere-synthese, .visas tr, .synthese tr, .legendes tr { break-inside: avoid; }
    /* Question 177 (choix a) : le dernier critère (ou la rangée de pastilles) et sa légende accompagnent les visas. */
    .fin-page1 { break-inside: avoid; }
    .detail-tete, .enonce, h2, h3 { break-after: avoid; }
    p, li { orphans: 3; widows: 3; }
  }
</style>
</head>
<body>
<div class="actions"><button type="button" onclick="window.print()">Imprimer ou enregistrer en PDF</button></div>
${filigrane}
<div class="feuille">
${page1}
${annexe}
</div>
</body>
</html>`;
}

export function nomFichierRapport(nom: string, numero?: string): string {
  const jour = new Date().toISOString().slice(0, 10);
  const propre = (nom || "apprenant")
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .replace(/[^a-zA-Z0-9]+/g, "-")
    .replace(/^-|-$/g, "")
    .toLowerCase();
  return `rapport-evaluation-${numero ? `${numero.toLowerCase()}-` : ""}${propre}-${jour}.html`;
}

/** Un fichier du site encodé en data URI ; à défaut, `undefined` et son adresse sert. */
async function lireEnDataUri(origine: string, nom: string): Promise<string | undefined> {
  try {
      const reponse = await fetch(`${origine}/${nom}`);
      if (!reponse.ok) return undefined;
      const blob = await reponse.blob();
      return await new Promise<string>((resoudre, rejeter) => {
        const lecteur = new FileReader();
        lecteur.onload = () => resoudre(String(lecteur.result));
        lecteur.onerror = () => rejeter(lecteur.error);
        lecteur.readAsDataURL(blob);
      });
  } catch {
    return undefined;
  }
}

/** Logos lus depuis le site et encodés en data URI, pour un fichier téléchargé autoportant ; à défaut, leur adresse sert. */
async function logosDepuisLeSite(origine: string): Promise<{ hdv?: string; pharmaco?: string; pharmacoP?: string }> {
  const [hdv, pharmaco, pharmacoP] = await Promise.all([
    lireEnDataUri(origine, "hdv.png"),
    lireEnDataUri(origine, "pharmaco-web.png"),
    lireEnDataUri(origine, "pharmaco-p.png"),
  ]);
  return {
    ...(hdv ? { hdv } : {}),
    ...(pharmaco ? { pharmaco } : {}),
    ...(pharmacoP ? { pharmacoP } : {}),
  };
}

/** Construit et télécharge le rapport sur le poste, sans passer par le serveur ; logos incorporés (question 20, choix c). */
export async function telechargerRapport(
  entete: EnTeteRapport,
  resultats: ResultatRapport[],
  options: OptionsRapport = {},
): Promise<void> {
  const origine = typeof window !== "undefined" ? window.location.origin : "";
  const [logos, police] = origine
    ? await Promise.all([logosDepuisLeSite(origine), lireEnDataUri(origine, "polices/inter/inter-latin-wght-normal.woff2")])
    : [{}, undefined];
  const html = construireRapport(entete, resultats, {
    baseUrl: origine,
    logos,
    // Question 189 (choix a) : Inter latin embarquée, comme les logos.
    ...(police ? { police } : {}),
    ...options,
  });
  const blob = new Blob([html], { type: "text/html;charset=utf-8" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = nomFichierRapport(entete.nom || entete.identifiant || "", options.numero);
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}
