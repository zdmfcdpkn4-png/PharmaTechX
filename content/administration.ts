/**
 * Écrans propres à l'administration (lot 4, 09/12/2026) : la variante des
 * codes d'administration voulue par la question 105, sans laquelle le tutorat
 * garde ses écrans. Ce module pur dit ce qu'ils montrent ; les pages lisent la
 * base et exigent le rôle d'administration côté serveur.
 *
 * - Arrivée du pharmacien (question 113, choix a) : « À viser », quatre
 *   chiffres sur 30 jours, un lien « Tous les tests », le circuit replié.
 * - Personnel (questions 110, 118 et 132) : le Répertoire, la Grille, les
 *   Tests et l'Ancienneté des quiz, en onglets.
 */

/** Les onglets de Personnel pour l'administration, dans cet ordre. */
export const ONGLETS_PERSONNEL = [
  { href: "/admin/personnel", libelle: "Répertoire" },
  { href: "/admin/personnel/grille", libelle: "Grille" },
  { href: "/admin/personnel/tests", libelle: "Tests" },
  { href: "/admin/personnel/anciennete", libelle: "Ancienneté" },
] as const;

/** Écrans de Personnel réservés à l'administration : le serveur les refuse au tutorat. */
export const ECRANS_ADMINISTRATION = ["/admin/personnel/grille", "/admin/personnel/tests", "/admin/personnel/anciennete"] as const;

// ───────────────────────────────────────────── arrivée du pharmacien (113)

/** Fenêtre des quatre chiffres de l'accueil. */
export const JOURS_ACCUEIL = 30;

/** Au plus autant de rapports « À viser » sur l'accueil ; au-delà, le lien vers la liste filtrée. */
export const PLAFOND_A_VISER = 10;

/** Ce qu'il faut d'un rapport en attente (`rapportsEnAttente`). */
export interface RapportAttente {
  id: string;
  statut: string;
  emis_le: string;
}

/**
 * « À viser » : les rapports qui attendent le visa du pharmacien — visés par
 * le tuteur —, du plus ancien au plus récent : le premier attend depuis le
 * plus longtemps.
 */
export function rapportsAViser<R extends RapportAttente>(attente: readonly R[]): R[] {
  return attente.filter((r) => r.statut === "vise_tuteur").sort((a, b) => (a.emis_le < b.emis_le ? -1 : a.emis_le > b.emis_le ? 1 : 0));
}

/** Comptes du Pilotage (`comptesPilotage`) : verdict retenu après arbitrage. */
export interface ComptesAccueil {
  n: number;
  acquis: number;
  score_moyen: number | null;
  agents: number;
}

export interface ChiffreAccueil {
  valeur: number | string;
  unite?: string;
  libelle: string;
  precision: string;
}

/**
 * Les quatre chiffres sur 30 jours, lus comme le Pilotage les lit : rapports
 * émis (non annulés), part des critères acquis au verdict retenu, score moyen,
 * agents évalués. Sans rapport, « — » plutôt qu'un 0 % trompeur.
 */
export function chiffresAccueil(c: ComptesAccueil): ChiffreAccueil[] {
  const part = c.n > 0 ? Math.round((c.acquis / c.n) * 100) : null;
  return [
    { valeur: c.n, libelle: "Rapports émis", precision: `sur ${JOURS_ACCUEIL} jours` },
    {
      valeur: part ?? "—",
      ...(part === null ? {} : { unite: " %" }),
      libelle: "Critères acquis",
      precision: `${c.acquis} sur ${c.n}, après arbitrage`,
    },
    {
      valeur: c.score_moyen ?? "—",
      ...(c.score_moyen === null ? {} : { unite: " %" }),
      libelle: "Score moyen",
      precision: `sur ${JOURS_ACCUEIL} jours`,
    },
    { valeur: c.agents, libelle: "Agents évalués", precision: `sur ${JOURS_ACCUEIL} jours` },
  ];
}
