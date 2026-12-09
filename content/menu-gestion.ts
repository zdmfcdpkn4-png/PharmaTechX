/**
 * Menu du tutorat et de l'administration, composé hors du gabarit racine pour
 * se vérifier par des tests (09/12/2026). Le gabarit lui passe ce qu'il sait
 * de la session ; ce module ne lit rien.
 *
 * Menu d'administration allégé (question 128, choix a), pour les seuls codes
 * d'administration (question 105) : le groupe Formation quitte le menu,
 * Questions passe de six liens à quatre (Banque, À vérifier, Déposer, Mises en
 * situation), Squelette et Réglages se fondent en un sous-menu « Paramétrage ».
 * Les liens retirés restent trouvables par la recherche « Aller à » de l'accès
 * rapide (`rechercheSeule`) : ni le volet ni le panneau ne les montrent hors
 * d'une recherche. Le tutorat garde son menu, lien pour lien.
 *
 * Module pur : les types viennent de `components/Navigation.tsx`.
 */
import type { GroupeRail, LienRail, SousGroupeRail } from "../components/Navigation";

export interface EtatMenuGestion {
  /** null : hors du tutorat et de l'administration (site sans base, avant connexion). */
  role: "tuteur" | "admin" | null;
  conservation: boolean;
  /** Progression rattachée lisible (conservation et base) : « Ma progression ». */
  progressionVisible: boolean;
  /** Identifiant d'agent rattaché à la session, s'il y en a un. */
  identifiant?: string;
  comptes: { signalements: number; contenusAVerifier: number; actesRapports: number };
}

/**
 * Intitulé de l'accueil au menu : le circuit pour le tutorat ; « Accueil » pour l'administration (question 149,
 * choix b), le titre de sa page. Égal à l'intitulé du groupe, il n'est pas répété en sous-titre : le volet et
 * l'accès rapide montrent alors « Accueil » seul (`sousTitreOnglet`, `lib/rail.ts`).
 */
export function libelleAccueilGestion(role: "tuteur" | "admin"): string {
  return role === "admin" ? "Accueil" : "Le circuit";
}

const caches = (liens: LienRail[]): LienRail[] => liens.map((l) => ({ ...l, rechercheSeule: true }));

/**
 * Les groupes du volet hors administration : accueil, formation, repères, RGPD.
 * Hors de la vue de l'agent (`groupesPoste` du gabarit), pour toute session.
 */
export function groupesGestion(e: EtatMenuGestion): GroupeRail[] {
  const admin = e.role === "admin";
  const formation: LienRail[] = [
    { href: "/#modules", libelle: "Mes modules" },
    // Hors de la vue de l'agent, la session compose son programme.
    { href: "/#composer", libelle: "Composer le programme" },
    ...(e.progressionVisible ? [{ href: "/#progression", libelle: "Ma progression", indice: e.identifiant }] : []),
    { href: "/#rapport", libelle: e.conservation ? "Mes évaluations" : "Rapport de session" },
  ];
  return [
    // Accueil en tête du menu (question 91, choix a).
    {
      id: "accueil",
      titre: "Accueil",
      tete: true,
      liens: [{ href: "/accueil", libelle: e.role ? libelleAccueilGestion(e.role) : "Mon habilitation" }],
    },
    // Question 128 : le groupe Formation quitte le menu de l'administration ; la recherche le trouve encore.
    { id: "formation", titre: "Formation", liens: admin ? caches(formation) : formation },
    {
      id: "reperes",
      titre: "Repères",
      liens: [
        { href: "/reperes#dispositif", libelle: "Le dispositif" },
        { href: "/reperes#evaluation", libelle: "L'évaluation et son barème" },
        { href: "/reperes#programme", libelle: "Programme complet" },
        { href: "/reperes#niveaux", libelle: "Conditions des niveaux" },
        // Schémas du rattachement des questions (question 87, choix a), rangés dans les Repères
        // le 02/10/2026 : la page reste réservée au tutorat et à l'administration, l'entrée aussi.
        // Espace insécable : le « ? » ne passe pas seul à la ligne.
        ...(e.role ? [{ href: "/admin/rattachement-questions", libelle: "Comment sont rattachées les questions\u00a0?" }] : []),
        { href: "/reperes#questions", libelle: "Questions fréquentes" },
      ],
    },
    // Onglet RGPD (22/09/2026) : toute l'information sur les données tient dans cette page.
    { id: "rgpd", titre: "RGPD", onglet: true, liens: [{ href: "/donnees-personnelles", libelle: "Vos données et vos droits" }] },
  ];
}

/** Sous-menus du groupe Administration, par usage (19/09/2026, choix b). */
export function sousMenusAdministration(e: EtatMenuGestion & { role: "tuteur" | "admin" }): SousGroupeRail[] {
  const admin = e.role === "admin";
  const suivi: SousGroupeRail = {
    titre: "Suivi",
    // Pictogramme de l'intitulé, dans le volet et dans « Aller à » (question 77, choix a).
    picto: "suivi",
    liens: [
      { href: "/admin/pilotage", libelle: "Pilotage" },
      // Statistiques de réussite (question 78, choix a) : sans conservation, aucun essai à analyser.
      ...(e.conservation ? [{ href: "/admin/statistiques", libelle: "Statistiques" }] : []),
      ...(e.conservation ? [{ href: "/admin/rapports", libelle: "Rapports", compte: e.comptes.actesRapports }] : []),
      { href: "/admin/signalements", libelle: "Signalements", compte: e.comptes.signalements },
      // Le journal se lit comme le pilotage ; il ne règle rien (question 91, choix a).
      ...(admin ? [{ href: "/admin/journal", libelle: "Journal" }] : []),
    ],
  };
  // Équipe (question 91, choix a) : créer le code d'un nouvel arrivant revient chaque semaine.
  const equipe: SousGroupeRail = {
    titre: "Équipe",
    picto: "equipe",
    liens: [
      { href: "/admin", libelle: "Codes d'accès" },
      ...(e.conservation ? [{ href: "/admin/personnel", libelle: "Personnel" }] : []),
    ],
  };
  // La banque filtrée (question 89, lot 2) : le compteur va à ce qu'il compte. « Signalées » n'en porte pas :
  // Suivi › Signalements compte déjà les signalements ouverts. Question 128 : pour l'administration,
  // « Signalées » et « Écrire une question » (doublons de Signalements et du bouton « Nouvelle question »)
  // ne restent que dans la recherche.
  const signalees: LienRail = { href: "/admin/questions?signalees=1", libelle: "Signalées" };
  const ecrire: LienRail = { href: "/admin/questions/nouvelle", libelle: "Écrire une question" };
  const questions: SousGroupeRail = {
    titre: "Questions",
    picto: "questions",
    liens: [
      { href: "/admin/questions", libelle: "Banque de questions" },
      { href: "/admin/questions?statut=a_verifier", libelle: "À vérifier", compte: e.comptes.contenusAVerifier },
      ...(admin ? [] : [signalees]),
      { href: "/admin/questions/import", libelle: "Déposer des questions" },
      ...(admin ? [] : [ecrire]),
      { href: "/admin/questions/situations", libelle: "Mises en situation" },
      ...(admin ? caches([signalees, ecrire]) : []),
    ],
  };
  const modules: SousGroupeRail = {
    titre: "Modules",
    picto: "modules",
    liens: [
      { href: "/admin/modules", libelle: "Modules" },
      { href: "/admin/documents", libelle: "Documents" },
      // Mode test (24/09/2026), sur sa page depuis la question 91 : il essaie le programme, pas une question.
      { href: "/admin/essai", libelle: "Tester en apprenant" },
    ],
  };
  // Squelette de la formation (question 81, choix a) : droits inchangés, le tutorat garde l'ordre et les
  // programmes et lit les filières.
  const squelette: LienRail[] = [
    { href: "/admin/filieres", libelle: "Filières" },
    ...(admin
      ? [
          { href: "/admin/niveaux", libelle: "Niveaux" },
          { href: "/admin/blocs", libelle: "Blocs et critères" },
          { href: "/admin/niveaux-questions", libelle: "Niveaux des questions" },
          { href: "/admin/rattachement", libelle: "Rattachement des modules" },
        ]
      : []),
    { href: "/admin/ordonnancement", libelle: "Ordre" },
    { href: "/admin/programmes", libelle: "Programmes à la carte" },
  ];
  if (!admin) {
    // Réglages, réservé à l'administration, est vide pour le tutorat : il quitte son menu (question 91).
    return [suivi, equipe, questions, modules, { titre: "Squelette", picto: "squelette", liens: squelette }];
  }
  // Question 128 : Squelette et Réglages fondus en « Paramétrage ».
  const parametrage: SousGroupeRail = {
    titre: "Paramétrage",
    picto: "reglages",
    liens: [
      ...squelette,
      { href: "/admin/bareme", libelle: "Barème" },
      { href: "/admin/signature", libelle: "Signature" },
      // Les encadrés jaunes du site, renseignés depuis le site (02/10/2026).
      { href: "/admin/complements", libelle: "À compléter" },
    ],
  };
  return [suivi, equipe, questions, modules, parametrage];
}

/** Liens que le volet montre (ceux de la recherche seule écartés). */
export function liensVisibles(liens: readonly LienRail[]): LienRail[] {
  return liens.filter((l) => !l.rechercheSeule);
}
