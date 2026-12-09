/**
 * Présentation guidée au premier passage (demande du 19/09/2026).
 *
 * Trois profils ouvrent trois sites différents : le poste de travail ne voit
 * ni la banque de questions ni les visas, le tutorat ne voit ni le journal ni
 * le barème. Une visite unique et commune n'aurait donc rien à dire à
 * personne ; chaque profil a la sienne, courte, et qui ne montre que des
 * écrans auxquels il a accès.
 *
 * Module pur — aucune dépendance au serveur, à la base ni à Next : le contenu
 * se vérifie par des tests (`test/tutoriel.test.ts`), notamment que toutes les
 * adresses citées existent dans le site.
 *
 * Les étapes marquées `conservation` ne paraissent qu'en mode
 * `CONSERVATION_RAPPORTS=pseudonyme` : sans lui, les identifiants d'agents,
 * les rapports enregistrés et le circuit de visas n'existent pas, et la
 * visite montrerait des écrans absents du volet.
 */

/**
 * Les trois profils. Volontairement redéclaré ici plutôt qu'importé de
 * `lib/db.ts`, qui est `server-only` : ce module doit rester lisible par un
 * test et par un composant client. La concordance avec `Role` est tenue à la
 * compilation — `app/layout.tsx` indexe `TUTORIEL` avec `session.role`, ce
 * qui échoue si les deux ensembles divergent.
 */
export type ProfilTutoriel = "poste" | "tuteur" | "admin";

export interface EtapeTutoriel {
  titre: string;
  texte: string;
  /** Écran concerné. Absent sur l'étape d'accueil, qui n'en désigne aucun. */
  href?: string;
  /** Libellé du lien, quand `href` est renseigné. */
  lien?: string;
  /** L'étape n'a de sens que si les rapports sont conservés. */
  conservation?: boolean;
}

/**
 * Version du contenu, par profil. L'incrémenter fait reparaître la visite de
 * ce profil à tous ceux qui l'ont vue : c'est un acte délibéré, réservé à une
 * refonte des écrans, pas à une correction de formulation.
 *
 * Poste en version 2 (09/12/2026, question 154, choix b) : la visite corrigée
 * au lot 2 (question 134), dont l'ancienne version portait une phrase devenue
 * fausse, revient une fois à chaque agent. Tutorat et administration restent
 * en version 1 : leur clé ne change pas, leur visite ne reparaît pas.
 */
export const VERSIONS_TUTORIEL: Readonly<Record<ProfilTutoriel, number>> = { poste: 2, tuteur: 1, admin: 1 };

/** Clé de mémorisation sur le poste. Ne désigne personne : un profil, pas un agent. */
export function cleTutoriel(profil: ProfilTutoriel): string {
  return `fp-tutoriel-${profil}-v${VERSIONS_TUTORIEL[profil]}`;
}

const POSTE: EtapeTutoriel[] = [
  {
    titre: "Vous êtes entré avec un code de poste",
    texte:
      "Ce code ouvre un profil, pas un compte. La visite qui suit montre les quatre écrans que vous utiliserez.",
  },
  // Textes revus le 09/12/2026 (question 134) : modules en pastilles sur l'accueil (109), pastille qui ouvre le
  // quiz (112), entraînement permis par le tuteur (140), « Mes résultats » (127), identifiant exigé (121).
  {
    titre: "Vos modules",
    texte:
      "L'accueil montre vos modules en pastilles, dans l'ordre de votre parcours, chacune avec son état. Toucher une pastille ouvre le quiz du module ; « Revoir le module » y mène au cours, que le site reprend, sur ce poste, à la section où vous vous êtes arrêté.",
    href: "/accueil",
    lien: "Mes modules",
  },
  // Profil imposé (05/10/2026) : le poste ne compose plus son programme, il le reçoit de son code.
  {
    titre: "Votre programme",
    texte:
      "Votre filière et votre niveau viennent de votre code d'accès, votre parcours de votre tuteur : c'est lui qui les fixe. « M'évaluer » lance l'évaluation ; « M'entraîner » ne paraît que sur les modules où votre tuteur a permis l'entraînement.",
    href: "/reperes#programme",
    lien: "Programme complet",
  },
  {
    titre: "L'évaluation et son rapport",
    texte:
      "Le seuil et la règle des questions éliminatoires sont annoncés avant de commencer ; la bande de garde et le reste du barème, dans « Détails ». Une évaluation terminée produit un rapport détaillé, question par question.",
    href: "/reperes#evaluation",
    lien: "Lire le barème",
  },
  {
    titre: "Votre progression",
    texte:
      "Elle est conservée sous l'identifiant d'agent remis par votre tuteur, avec le code personnel que vous choisissez : sans eux, aucun module ne s'ouvre. « Mes résultats » la montre, avec le rapport à émettre ; « Ce n'est pas moi : me détacher » ramène à l'écran de l'identifiant.",
    href: "/#progression",
    lien: "Mes résultats",
    conservation: true,
  },
];

const TUTEUR: EtapeTutoriel[] = [
  {
    titre: "Vous êtes entré avec un code de tutorat",
    texte:
      "Vous gardez tout ce que voit un poste de travail, et vous ouvrez en plus la banque de questions, les dépôts et le suivi de l'équipe. Voici les écrans à connaître.",
  },
  {
    titre: "La banque de questions",
    texte:
      "Écrire, déposer en lot, relire et valider. Une question ne se valide jamais par le code qui l'a écrite : il en faut un second, c'est la règle des quatre yeux.",
    href: "/admin/questions",
    lien: "Ouvrir la banque",
  },
  {
    titre: "Modules et documents",
    texte:
      "Déposer un module, lui rattacher ses documents, choisir son illustration ; l'ordre dans lequel il paraît se règle dans le sous-menu Squelette. La publication demande elle aussi un second code.",
    href: "/admin/modules",
    lien: "Ouvrir les modules",
  },
  {
    titre: "Les signalements",
    texte:
      "Un apprenant qui conteste une question la signale pendant l'évaluation. Le signalement verrouille la question et attend votre décision : la corriger, la retirer du tirage, ou écarter la remarque.",
    href: "/admin/signalements",
    lien: "Voir les signalements",
  },
  {
    titre: "Le personnel et les visas",
    texte:
      "Créez ici les identifiants d'agents (AG-001…) à remettre aux apprenants ; chaque identifiant ouvre la fiche de l'agent, où se compose son parcours. C'est aussi d'ici que vous posez le visa du tutorat sur un rapport émis.",
    href: "/admin/personnel",
    lien: "Ouvrir le personnel",
    conservation: true,
  },
  {
    titre: "Le pilotage",
    texte:
      "Vue d'ensemble des résultats : verdicts, courbe mensuelle, réussite par critère, questions les plus manquées, rapports en attente. Filtrable par filière, niveau, bloc, module et période.",
    href: "/admin/pilotage",
    lien: "Ouvrir le pilotage",
  },
];

const ADMIN: EtapeTutoriel[] = [
  {
    titre: "Vous êtes entré avec un code d'administration",
    texte:
      "Ce code vaut pharmacien responsable : il ouvre tout ce que voit le tutorat, plus les réglages du dispositif et ce qui engage sa valeur de preuve. Voici ceux qui vous appartiennent en propre.",
  },
  // Textes revus le 09/12/2026 (lot 4, question 134) : l'accueil montre d'abord les rapports à viser (113) ; le
  // Pilotage de l'administration renvoie les questions manquées aux Statistiques et compte les rapports en attente
  // (132) ; Squelette et Réglages forment le sous-menu Paramétrage (128).
  {
    titre: "Le pilotage",
    texte:
      "Vue d'ensemble des résultats : verdicts, courbe mensuelle, répartition des scores, réussite par critère ; les rapports en attente y sont comptés, chaque nombre ouvre les Rapports. L'accueil montre d'abord les rapports qui attendent votre visa.",
    href: "/admin/pilotage",
    lien: "Ouvrir le pilotage",
  },
  {
    titre: "Les codes d'accès",
    texte:
      "Créer, révoquer et supprimer les codes de tous les rôles, sous Équipe. Un code se remplace, il ne se retrouve pas : la base les conserve hachés. Révoquer un code ferme aussitôt les sessions qu'il avait ouvertes.",
    href: "/admin",
    lien: "Gérer les codes d'accès",
  },
  {
    titre: "Le squelette de la formation et le barème",
    texte:
      "Filières, niveaux, blocs et critères, niveaux des questions et rattachement des modules, avec le barème et la signature : le sous-menu Paramétrage. Le barème règle la décision : seuil, bande de garde, points par type de question.",
    href: "/admin/bareme",
    lien: "Ouvrir le barème",
  },
  {
    titre: "Les rapports",
    texte:
      "Visa du pharmacien responsable, arbitrage d'un verdict indéterminé, annulation et purge. Un rapport ne se modifie pas : il s'annule, et un nouveau est émis.",
    href: "/admin/rapports",
    lien: "Ouvrir les rapports",
    conservation: true,
  },
  {
    titre: "La signature et le journal",
    texte:
      "Déposez l'image de signature incrustée à la clôture des rapports. Le journal garde toute action d'administration, par rôle et libellé de profil.",
    href: "/admin/journal",
    lien: "Ouvrir le journal",
  },
];

export const TUTORIEL: Record<ProfilTutoriel, EtapeTutoriel[]> = {
  poste: POSTE,
  tuteur: TUTEUR,
  admin: ADMIN,
};

/** Les étapes d'un profil, amputées de celles que le mode de conservation ne permet pas. */
export function etapesTutoriel(profil: ProfilTutoriel, conservation: boolean): EtapeTutoriel[] {
  return TUTORIEL[profil].filter((e) => !e.conservation || conservation);
}
