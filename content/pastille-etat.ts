/**
 * Pastille d'état d'un module (08/12/2026, question 106, choix a, et question
 * 107, choix a) — la règle, sans navigateur ni serveur.
 *
 * Un même module se disait de dix façons chez l'agent (`content/tableau.ts`),
 * de sept sur sa fiche côté tutorat (`content/avancement-agent.ts`), avec des
 * couleurs qui se contredisaient (« non concluant » gris ici, ambre là, et du
 * même gris que « fermé par le tutorat »). Une seule pastille, servie aux trois
 * rôles, à six états : chacun porte ensemble un pictogramme, un mot court et
 * une couleur (`components/PastilleEtat.tsx`) — la couleur n'est jamais le
 * seul signal.
 *
 * Le détail fin (« non concluant », « entraîné », « arbitrage en attente »,
 * « par le tutorat »…) n'est pas perdu : il s'écrit en texte court visible
 * dans la pastille, à la suite du mot, et entre dans son nom accessible —
 * jamais dans une infobulle seule, qui ne s'ouvre pas au doigt.
 *
 * Inchangés : les verdicts (`lib/decision.ts`) et le rapport. « À rédiger »
 * reste hors des six : un état réservé au tutorat et à l'administration (un
 * apprenant ne voit jamais un module sans texte ni question, `etatModule`).
 *
 * Testé dans `test/pastille-etat.test.ts`.
 */
import { LIBELLES_ETAT, type EtatModule } from "./tableau";
import type { EtatAvancement } from "./avancement-agent";
import type { Verdict } from "@/lib/decision";

// ───────────────────────────────────────────────────────── les six états

export const ETATS_PASTILLE = ["a-faire", "en-cours", "en-attente", "acquis", "a-revoir", "ferme"] as const;

export type EtatPastille = (typeof ETATS_PASTILLE)[number];

/**
 * Les six mots, et nulle part ailleurs. « Acquis » est confirmé par la
 * question 107 (choix a) : « Validé » entretiendrait l'idée que le site
 * habilite.
 */
export const MOTS_PASTILLE: Record<EtatPastille, string> = {
  "a-faire": "À faire",
  "en-cours": "En cours",
  "en-attente": "En attente du tuteur",
  acquis: "Acquis",
  "a-revoir": "À revoir",
  ferme: "Fermé",
};

/** Hors des six : réservé au tutorat et à l'administration. */
export type EtatReserve = "a-rediger";

/** Ce qu'une pastille peut montrer : l'un des six, ou l'état réservé. */
export type EtatAffiche = EtatPastille | EtatReserve;

export function motPastille(e: EtatAffiche): string {
  return e === "a-rediger" ? LIBELLES_ETAT["a-rediger"] : MOTS_PASTILLE[e];
}

export interface Pastille {
  etat: EtatAffiche;
  /** Détail fin, en minuscules, écrit à la suite du mot ; vide quand le mot suffit. */
  detail: string;
}

// ─────────────────────────────────────── état d'un module, écran de l'agent

/**
 * Chaque état de `content/tableau.ts` dans l'un des six. Le type exige une
 * entrée par état : un état ajouté là-bas ne compile pas tant qu'il n'est pas
 * rangé ici.
 */
const PASTILLE_DU_MODULE: Record<EtatModule, Pastille> = {
  "a-faire": { etat: "a-faire", detail: "" },
  "lecture-seule": { etat: "a-faire", detail: "lecture seule" },
  "en-lecture": { etat: "en-cours", detail: "lecture en cours" },
  "non-concluant": { etat: "en-cours", detail: "non concluant" },
  arbitrage: { etat: "en-attente", detail: "arbitrage en attente" },
  acquis: { etat: "acquis", detail: "" },
  "non-acquis": { etat: "a-revoir", detail: "" },
  ferme: { etat: "ferme", detail: "pas encore ouvert" },
  // Question 103, choix a : « par le tutorat » reste écrit en clair.
  verrouille: { etat: "ferme", detail: "par le tutorat" },
  "a-rediger": { etat: "a-rediger", detail: "" },
};

export function pastilleDuModule(e: EtatModule): Pastille {
  return PASTILLE_DU_MODULE[e];
}

/**
 * Accueil de l'agent : un module dont le tirage de son niveau ne peut pas
 * encore conclure (question 173, choix a). La raison est écrite en clair,
 * comme « par le tutorat ».
 */
export const PASTILLE_BANQUE_EN_COURS: Pastille = { etat: "ferme", detail: "banque en cours" };

// ─────────────────────────────── avancement d'un agent, vu du tutorat

/** Chaque état de `content/avancement-agent.ts` dans l'un des six — jamais l'état réservé. */
const PASTILLE_DE_L_AVANCEMENT: Record<EtatAvancement, EtatPastille> = {
  vierge: "a-faire",
  lu: "en-cours",
  entraine: "en-cours",
  non_concluant: "en-cours",
  indetermine: "en-attente",
  acquis: "acquis",
  non_acquis: "a-revoir",
};

/**
 * Pastille d'une ligne de la fiche de l'agent. Le détail est le libellé daté
 * du serveur (`libelleAvancement` : « Lu le 05/10/2026 », « Non concluant le
 * 06/10/2026 · 40 % »), en minuscule initiale, sans redire le mot de la
 * pastille quand il l'ouvre déjà (« Acquis le … » donne « le … »).
 */
export function pastilleDeLAvancement(etat: EtatAvancement, libelle: string): Pastille {
  const e = PASTILLE_DE_L_AVANCEMENT[etat];
  return { etat: e, detail: detailSansMot(MOTS_PASTILLE[e], libelle) };
}

/** Le libellé, sans le mot de la pastille s'il l'ouvre, en minuscule initiale. */
export function detailSansMot(mot: string, libelle: string): string {
  const l = libelle.trim();
  const reste = l === mot ? "" : l.startsWith(`${mot} `) ? l.slice(mot.length + 1).trim() : l;
  return reste ? reste.charAt(0).toLowerCase() + reste.slice(1) : "";
}

// ─────────────────────────────────────────────── verdict d'un corrigé

/**
 * État de pastille d'un verdict (question 179, choix a, 10/12/2026) : le titre
 * du corrigé prend la couleur et le pictogramme de cet état, comme les
 * pastilles — vert « Acquis », rouge « À revoir », ambre « En attente du
 * tuteur » pour l'indéterminé, bleu « En cours » pour le non concluant
 * (question 106). Le mot du verdict porte toujours le sens.
 */
const ETAT_DU_VERDICT: Record<Verdict, EtatPastille> = {
  acquis: "acquis",
  non_acquis: "a-revoir",
  indetermine: "en-attente",
  non_concluant: "en-cours",
};

export function etatDuVerdict(v: Verdict): EtatPastille {
  return ETAT_DU_VERDICT[v];
}

// ──────────────────────────────────────────────────────────── nom accessible

/** « Fermé — par le tutorat », « Acquis » : ce que lit un lecteur d'écran, ce que montre l'écran. */
export function nomAccessible(p: Pastille): string {
  const mot = motPastille(p.etat);
  return p.detail ? `${mot} — ${p.detail}` : mot;
}
