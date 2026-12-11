/**
 * Phrases des états vides (question 184, choix a, 11/12/2026) : une phrase
 * d'une ligne par écran, qui dit pourquoi c'est vide et quoi faire ; le lien,
 * s'il y en a un, suit la phrase (`components/EtatVide.tsx`). Une phrase
 * suivie d'un lien finit par « : » et sans point.
 *
 * Longueur bornée à `LONGUEUR_MAX_ETAT_VIDE` caractères, lien compris : une
 * ligne sur poste dans la colonne de contenu (question 123).
 */
export const LONGUEUR_MAX_ETAT_VIDE = 90;

export const ETATS_VIDES = {
  /** Agent sans module à son programme : le seul cas qui disait déjà quoi faire. */
  programme: "Aucun module à votre programme : voyez votre tuteur.",
  /** « Ma progression » de l'agent. */
  traces: "Aucune trace pour l'instant : lisez un module ou passez une évaluation.",
  /** Fiche d'un agent, côté gestion. */
  tracesAgent: "Aucune trace : l'agent n'a encore lu aucun module ni passé d'évaluation.",
  /** Accueil de l'administration, carte « À viser par le pharmacien ». */
  aViser: "Aucun rapport n'attend votre visa : rien à faire pour l'instant.",
  /** Liste des rapports. */
  rapports: "Aucun rapport émis : il en naît un quand un agent émet son évaluation.",
  rapportsFiltres: "Aucun rapport pour ces filtres :",
  /** Personnel, « Derniers rapports par agent et critère ». */
  rapportsAgents: "Aucun rapport enregistré : la ligne d'un agent paraît à sa première émission.",
  rapportsAgentsFiltres: "Aucune ligne pour ces filtres :",
  /** Écran « Tests ». */
  tests: "Aucun test : un agent rattaché à son identifiant y verse ses évaluations.",
  testsFiltres: "Aucun test pour ces filtres :",
  /** Signalements. */
  signalements: "Aucun signalement : un agent en dépose depuis le corrigé d'une question.",
  signalementsFiltres: "Aucun signalement pour ces filtres :",
  /** Journal. */
  journal: "Journal vide : chaque action d'administration y écrira une ligne.",
  journalFiltres: "Aucune ligne pour ces filtres :",
  /** Pilotage, à la place des graphiques quand aucun rapport n'est au périmètre. */
  pilotage: "Aucun rapport sur ce périmètre : les graphiques paraîtront au premier rapport émis.",
} as const;

/** Lien des états vides filtrés : tout afficher, filtres effacés. */
export const LIEN_TOUT_AFFICHER = "Tout afficher";
