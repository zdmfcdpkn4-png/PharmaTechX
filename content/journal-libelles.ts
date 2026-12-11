/**
 * Journal des actions en mots simples (question 185, choix a, 11/12/2026).
 * L'action se lit en mots ; son code technique reste dessous, en légende, pour
 * la recherche et le filtre. La cible se lit sans son préfixe technique ; les
 * détails, en liste « clé : valeur » dans un repli.
 *
 * La table se tient à la main, une ligne par action écrite au journal :
 * `test/lot-b-design.test.ts` relève toutes les actions passées à
 * `journaliser` et exige un libellé pour chacune. Une action inconnue (ancienne
 * ligne, action ajoutée sans libellé) s'affiche par son code, jamais vide.
 */

export const LIBELLES_ACTIONS: Record<string, string> = {
  // Sessions et codes d'accès
  connexion: "Connexion",
  deconnexion: "Déconnexion",
  "creation-code": "Code d'accès créé",
  "liaison-code": "Code relié à un identifiant d'agent",
  "deliaison-code": "Code délié de son identifiant d'agent",
  "liaison-code-refusee": "Liaison d'un code refusée",
  "bascule-code-refusee": "Activation d'un code refusée",
  "revocation-code": "Code d'accès révoqué",
  "revocation-code-refusee": "Révocation d'un code refusée",
  "reactivation-code": "Code d'accès réactivé",
  "suppression-code": "Code d'accès supprimé",
  "suppression-code-refusee": "Suppression d'un code refusée",
  "reinitialisation-code": "Code d'accès réinitialisé",
  "reinitialisation-code-refusee": "Réinitialisation d'un code refusée",
  "signature:depot": "Signature déposée",
  "signature:retrait": "Signature retirée",
  // Agents et progression
  "agent:creation": "Identifiant d'agent créé",
  "agent:cloture": "Identifiant d'agent clos",
  "agent:reouverture": "Identifiant d'agent rouvert",
  "progression:rattachement": "Progression rattachée",
  "progression:rattachement-refuse": "Rattachement refusé",
  "progression:code-defini": "Code personnel défini",
  "progression:code-reinitialise": "Code personnel réinitialisé",
  "progression:purge": "Progression purgée",
  "parcours:agent": "Parcours de l'agent fixé",
  "parcours:agent-retire": "Parcours de l'agent retiré",
  "formation:entree": "Entrée en formation",
  "formation:sortie": "Sortie de formation",
  "export:repertoire": "Répertoire du personnel exporté",
  // Rapports
  "emission-rapport": "Rapport émis",
  "visa:tuteur": "Visa du tuteur",
  "visa:pharmacien": "Visa du pharmacien",
  "visa-refuse": "Visa refusé",
  "arbitrage-rapport": "Verdict arbitré",
  "arbitrage-refuse": "Arbitrage refusé",
  "annulation-rapport": "Rapport annulé",
  "purge-rapport": "Rapport supprimé",
  "purge-rapports": "Rapports purgés par date",
  "export:impression": "Rapport imprimé",
  "export:paquet": "Paquet d'archivage exporté",
  "export:registre": "Registre des rapports exporté",
  "evaluation:jugement-tuteur": "Caches jugés par le tuteur",
  // Banque de questions
  "creation-question": "Question créée",
  "modification-question": "Question modifiée",
  "suppression-question": "Question supprimée",
  "statut-question:valide": "Question validée",
  "statut-question:valide-par-auteur": "Question validée par son auteur",
  "statut-question:a_verifier": "Question remise à vérifier",
  "statut-question:retire": "Question retirée",
  "statut-question:refus-quatre-yeux": "Validation refusée (quatre yeux)",
  "reclassement-question": "Question reclassée",
  "rattachement-question:ajout": "Question rattachée à un module",
  "rattachement-question:retrait": "Rattachement de question retiré",
  "niveau-question": "Niveau de question changé",
  "import-questions": "Questions importées",
  "creation-situation": "Mise en situation créée",
  "modification-situation": "Mise en situation modifiée",
  "suppression-situation": "Mise en situation supprimée",
  "signalement:traite": "Signalement traité",
  "signalement:rejete": "Signalement rejeté",
  "depot-fiche": "Fiche de synthèse déposée",
  "depot-document": "Document déposé",
  "suppression-document": "Document supprimé",
  "fiche-corrigee": "Fiche corrigée",
  "statut-fiche:valide": "Fiche validée",
  "statut-fiche:valide-par-auteur": "Fiche validée par son auteur",
  "statut-fiche:retire": "Fiche retirée",
  "statut-fiche:a_verifier": "Fiche remise à vérifier",
  // Modules et programmes
  "module:creation": "Module créé",
  "module:modification": "Module modifié",
  "module:suppression": "Module supprimé",
  "module:brouillon": "Module repassé en brouillon",
  "module:publication": "Module publié",
  "module:retrait": "Module retiré",
  "module:reglage": "Réglage du module",
  "complement:renseigne": "Complément renseigné",
  "complement:efface": "Complément effacé",
  ordonnancement: "Ordre des modules",
  "ordonnancement:profil": "Ordre fixé pour un profil",
  "ordonnancement:profil-retire": "Ordre d'un profil retiré",
  "ordonnancement:apprenant": "Ordre propre à un agent",
  "ordonnancement:apprenant-retire": "Ordre propre à un agent retiré",
  "programme:creation": "Programme à la carte créé",
  "programme:modification": "Programme à la carte modifié",
  "programme:validation": "Programme à la carte validé",
  "programme:retrait": "Programme à la carte retiré",
  "filiere:programme": "Programme de la filière",
  // Paramétrage
  "bareme:modification": "Barème modifié",
  "bareme:defaut": "Barème remis par défaut",
  "bareme:tirage-niveaux": "Tirage par niveaux réglé",
  "bareme:tirage-niveaux-defaut": "Tirage par niveaux remis par défaut",
  "niveaux-questions:noms": "Noms des niveaux de questions",
  "niveaux-questions:defaut": "Niveaux de questions remis par défaut",
  "referentiel:bloc": "Bloc du référentiel enregistré",
  "referentiel:bloc-supprime": "Bloc du référentiel supprimé",
  "referentiel:filiere": "Filière enregistrée",
  "referentiel:filiere-supprimee": "Filière supprimée",
  "referentiel:niveau": "Niveau enregistré",
  "referentiel:niveau-supprime": "Niveau supprimé",
  "statistiques:action": "Action d'amélioration notée",
  "statistiques:action-supprimee": "Action d'amélioration supprimée",
  "export:statistiques": "Statistiques exportées",
};

/** L'action en mots ; à défaut de libellé, son code. */
export function libelleAction(action: string): string {
  return LIBELLES_ACTIONS[action] ?? action;
}

/** Préfixes techniques des cibles, et le mot qui les remplace (vide : la valeur se lit seule). */
const PREFIXES_CIBLE: Record<string, string> = {
  agent: "",
  rapport: "",
  acces: "Code d'accès n° ",
  fiche: "Fiche n° ",
  depot: "Dépôt n° ",
  signalement: "Signalement n° ",
  programme: "Programme ",
  module: "Module ",
  avant: "Émis avant le ",
};

/**
 * La cible lisible : « agent:AG-020 » → « AG-020 », « acces:3 » → « Code
 * d'accès n° 3 ». Une cible sans préfixe connu se lit telle quelle.
 */
export function cibleLisible(cible: string): string {
  const i = cible.indexOf(":");
  if (i <= 0) return cible;
  const prefixe = cible.slice(0, i);
  if (!(prefixe in PREFIXES_CIBLE)) return cible;
  return `${PREFIXES_CIBLE[prefixe]}${cible.slice(i + 1)}`;
}

function valeurLisible(v: unknown): string {
  if (v === null || v === undefined || v === "") return "—";
  if (typeof v === "boolean") return v ? "oui" : "non";
  if (typeof v === "string" || typeof v === "number") return String(v);
  if (Array.isArray(v) && v.every((x) => typeof x === "string" || typeof x === "number")) return v.join(", ");
  if (typeof v === "object" && !Array.isArray(v)) {
    return Object.entries(v as Record<string, unknown>)
      .map(([k, x]) => `${k} : ${typeof x === "object" && x !== null ? JSON.stringify(x) : valeurLisible(x)}`)
      .join(" · ");
  }
  return JSON.stringify(v);
}

/** Détails d'une ligne en paires « clé : valeur », dans l'ordre où ils ont été écrits. */
export function detailsLisibles(details: Record<string, unknown>): [string, string][] {
  return Object.entries(details).map(([k, v]) => [k, valeurLisible(v)]);
}
