/**
 * Composition de la file d'attente de l'accès rapide (paquet A, 21/09/2026).
 *
 * Module **pur** : `lib/*` est `server-only`, et l'ordre des items doit se
 * vérifier par un test unitaire, sans base ni session — c'est le critère 7 de
 * `docs/ACCES-RAPIDE.md` (« l'ordre des items ne dépend d'aucun historique »).
 * Les profils sont donc redéclarés ici ; leur concordance avec `Role`
 * (`lib/db.ts`) est tenue à la compilation par l'indexation de `ORDRE` avec
 * `session.role` dans le gabarit racine.
 *
 * Deux écarts assumés par rapport à la spécification du 19/09/2026, tous deux
 * consignés au § 9 de ce document :
 *
 *   1. « Identifiants d'agents » et « Codes d'accès » n'y figurent plus. Ce
 *      sont des écrans, pas des files d'attente : le nombre qu'on leur
 *      accolerait (l'effectif, le nombre de codes) n'appelle aucun acte. Or
 *      c'est le compteur qui informe. Ils restent dans « Aller à ».
 *   2. « Verdicts à arbitrer » passe du profil d'administration au tutorat :
 *      l'arbitrage est l'acte du tuteur (`app/admin/rapports/[id]/page.tsx`,
 *      `peutArbitrer`), et l'administration l'exerce aussi. Les deux profils
 *      portent donc la même liste, dans le même ordre ; seuls les compteurs
 *      diffèrent, parce que le visa du pharmacien demande un code
 *      d'administration — et, depuis la question 132 (09/12/2026), l'adresse
 *      des quiz anciens : Personnel pour l'administration, le Pilotage pour
 *      le tutorat.
 */
export type ProfilAcces = "poste" | "tuteur" | "admin";

/** Compteurs bruts, calculés côté serveur par `lib/attente.ts`. */
export interface ComptesAttente {
  signalements: number;
  /** Questions et fiches de synthèse à vérifier (question 59, 23/09/2026) : une seule file de relecture. */
  contenusAVerifier: number;
  rapportsAViser: number;
  verdictsAArbitrer: number;
  /** Quiz validés depuis plus longtemps que la périodicité de réévaluation. */
  quizAnciens: number;
}

export const AUCUN_COMPTE: ComptesAttente = {
  signalements: 0,
  contenusAVerifier: 0,
  rapportsAViser: 0,
  verdictsAArbitrer: 0,
  quizAnciens: 0,
};

export interface ItemAttente {
  cle: keyof ComptesAttente;
  libelle: string;
  /** Libellé court de la pastille, sur écran tactile ou étroit (question 167) ; le nom lu garde `libelle`. */
  court?: string;
  href: string;
  nombre: number;
}

/**
 * « À faire » en grille de pastilles sur deux colonnes, sur écran tactile ou
 * étroit (question 167, choix c, 10/12/2026) : le libellé court tient dans une
 * demi-largeur de téléphone ; le libellé entier reste le nom lu et le texte
 * filtré par la recherche.
 */
export const LIBELLES_COURTS: Record<keyof ComptesAttente, string> = {
  rapportsAViser: "À viser",
  verdictsAArbitrer: "À arbitrer",
  signalements: "Signalés",
  contenusAVerifier: "À vérifier",
  quizAnciens: "Quiz > 24 mois",
};

/** Au-delà, ce n'est plus un raccourci (§ 6.3 de la spécification). */
export const PLAFOND_A_FAIRE = 5;

interface DefinitionItem {
  cle: keyof ComptesAttente;
  libelle: string;
  href: string;
  /** L'écran n'existe que si la conservation des rapports est active. */
  conservation?: boolean;
}

/**
 * L'ordre de ces tableaux **est** l'ordre affiché. Il ne dépend ni des
 * compteurs, ni de l'usage, ni de l'heure : c'est ce qui permet à la main
 * d'aller au deuxième item sans lire. Ne pas le trier.
 */
const ORDRE: Record<ProfilAcces, DefinitionItem[]> = {
  // Un apprenant n'a pas de file d'attente ; lui en montrer une vide lui
  // apprendrait seulement qu'il est surveillé.
  poste: [],
  tuteur: [
    { cle: "rapportsAViser", libelle: "Rapports à viser", href: "/admin/rapports", conservation: true },
    { cle: "verdictsAArbitrer", libelle: "Verdicts à arbitrer", href: "/admin/rapports", conservation: true },
    { cle: "signalements", libelle: "Signalements ouverts", href: "/admin/signalements" },
    { cle: "contenusAVerifier", libelle: "Questions et fiches à vérifier", href: "/admin/questions?statut=a_verifier" },
    { cle: "quizAnciens", libelle: "Quiz de plus de 24 mois", href: "/admin/pilotage#anciennete", conservation: true },
  ],
  admin: [
    // Le libellé dit ce qu'il compte (question 183, choix a) : les visas du tuteur et du pharmacien ; la pastille
    // courte reste « À viser ». L'accueil de l'administration ne compte, lui, que ceux du pharmacien.
    { cle: "rapportsAViser", libelle: "Rapports à viser (tuteur et pharmacien)", href: "/admin/rapports", conservation: true },
    { cle: "verdictsAArbitrer", libelle: "Verdicts à arbitrer", href: "/admin/rapports", conservation: true },
    { cle: "signalements", libelle: "Signalements ouverts", href: "/admin/signalements" },
    { cle: "contenusAVerifier", libelle: "Questions et fiches à vérifier", href: "/admin/questions?statut=a_verifier" },
    // Pilotage resserré (question 132, choix a) : pour l'administration, l'ancienneté des quiz est dans Personnel.
    { cle: "quizAnciens", libelle: "Quiz de plus de 24 mois", href: "/admin/personnel/anciennete", conservation: true },
  ],
};

/**
 * La file d'attente d'un profil. Un item à zéro **reste dans la liste** : un
 * item qui va et vient détruit la mémoire spatiale, et « 0 » est justement le
 * renseignement qui évite le déplacement.
 */
export function itemsAFaire(
  profil: ProfilAcces,
  comptes: ComptesAttente,
  conservation: boolean,
): ItemAttente[] {
  return ORDRE[profil]
    .filter((d) => !d.conservation || conservation)
    .slice(0, PLAFOND_A_FAIRE)
    .map((d) => ({ cle: d.cle, libelle: d.libelle, court: LIBELLES_COURTS[d.cle], href: d.href, nombre: comptes[d.cle] }));
}

/** Vrai si au moins un item est non nul : c'est ce qui allume la pastille du déclencheur. */
export function fileNonVide(items: ItemAttente[]): boolean {
  return items.some((i) => i.nombre > 0);
}

/**
 * Total de la file, que porte l'intitulé « À faire » replié (question 75,
 * choix a, 25/09/2026) : ses lignes ne s'affichent plus, mais il dit encore
 * s'il y a quelque chose à faire — « 0 » compris.
 */
export function totalEnAttente(items: ItemAttente[]): number {
  return items.reduce((n, i) => n + i.nombre, 0);
}

/**
 * Nom accessible d'un item : le compteur doit être dans le nom, pas seulement
 * à côté (WCAG 4.1.2). « Signalements ouverts, 3 en attente », « …, aucun ».
 */
export function nomAccessible(item: { libelle: string; nombre: number }): string {
  return `${item.libelle}, ${item.nombre === 0 ? "aucun" : `${item.nombre} en attente`}`;
}

/**
 * Le caractère qu'une touche ajoute à la recherche quand elle est frappée sur
 * la barre de l'en-tête (02/10/2026, question 93, choix b) : une lettre, un
 * chiffre, une ponctuation, majuscules comprises. `null` pour une touche de
 * commande (« Tab », « Enter », « Dead »…), un raccourci (Ctrl, ⌘, Alt — donc
 * aussi AltGr), l'espace, qui actionne le bouton, et « / », qui ouvre le
 * panneau sans rien filtrer.
 */
export function caractereDeRecherche(t: { key: string; ctrlKey: boolean; metaKey: boolean; altKey: boolean }): string | null {
  if (t.ctrlKey || t.metaKey || t.altKey) return null;
  if ([...t.key].length !== 1 || t.key === " " || t.key === "/") return null;
  return t.key;
}
