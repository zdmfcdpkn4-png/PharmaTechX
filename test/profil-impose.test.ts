import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import {
  LIBELLES_FERMETURE,
  aDesQuestions,
  entrainementPermis,
  accesLibre,
  documentDuProfil,
  fermetureDeLaPage,
  filtreDocuments,
  fichierOuvert,
  motifFermeture,
  refusDuPoste,
  modulesDuCode,
  profilConnu,
  profilDeLaPage,
  profilImpose,
  programmeVise,
  vueDeLAgent,
  type SessionProfil,
} from "../lib/profil-impose";

const poste = { role: "poste" as const, filiere: "chimiotherapie", niveau: "N2R" };

test("profil imposé : un code de poste reçoit le profil de son code", () => {
  assert.deepEqual(profilImpose(poste, true), { filiere: "chimiotherapie", niveau: "N2R" });
  // Un code sans filière ni niveau impose quand même : le socle, à tous les niveaux.
  assert.deepEqual(profilImpose({ role: "poste", filiere: null, niveau: null }, true), { filiere: null, niveau: null });
});

test("profil imposé : la gestion, le mode test et le site sans base choisissent leur profil", () => {
  assert.equal(profilImpose({ ...poste, role: "tuteur" }, true), null);
  assert.equal(profilImpose({ ...poste, role: "admin" }, true), null);
  assert.equal(profilImpose({ ...poste, essai: { role: "admin" } }, true), null, "mode test");
  assert.equal(profilImpose(poste, false), null, "sans base, le site est ouvert");
  assert.equal(profilImpose(null, true), null);
});

test("vue de l'agent (question 142) : toute session de poste avec base, mode test compris", () => {
  assert.equal(vueDeLAgent(poste, true), true, "code de poste");
  assert.equal(vueDeLAgent({ role: "poste", filiere: null, niveau: null }, true), true, "code sans profil");
  assert.equal(vueDeLAgent({ ...poste, essai: { role: "admin" } }, true), true, "mode test de l'administration");
  assert.equal(vueDeLAgent({ ...poste, essai: { role: "tuteur" } }, true), true, "mode test du tutorat");
  assert.equal(vueDeLAgent({ ...poste, role: "tuteur" }, true), false, "tutorat");
  assert.equal(vueDeLAgent({ ...poste, role: "admin" }, true), false, "administration");
  assert.equal(vueDeLAgent(poste, false), false, "site sans base : les anciens écrans");
  assert.equal(vueDeLAgent(null, true), false, "sans session");
});

test("vue de l'agent et profil imposé : la vue couvre le profil imposé, le mode test n'en reçoit aucun contrôle", () => {
  const sessions: (SessionProfil | null)[] = [
    poste,
    { role: "poste" as const, filiere: null, niveau: null },
    { ...poste, essai: { role: "admin" } },
    { ...poste, essai: { role: "tuteur" } },
    { ...poste, role: "tuteur" as const },
    { ...poste, role: "admin" as const },
    null,
  ];
  for (const base of [true, false]) {
    for (const s of sessions) {
      const impose = profilImpose(s, base);
      // Tout profil imposé a la vue de l'agent : la question 142 ne retire aucun écran à l'agent.
      if (impose) assert.equal(vueDeLAgent(s, base), true);
      // Le mode test a la vue, jamais les contrôles : ni programme du code, ni entraînement refusé.
      if (s?.essai) {
        assert.equal(impose, null);
        assert.equal(entrainementPermis(Boolean(impose), null, "m1"), true, "mode test : entraînement inchangé");
        assert.equal(fermetureDeLaPage(impose, { libre: accesLibre(s), moduleId: "m1", nbQuestions: 2 }), null);
        assert.equal(fermetureDeLaPage(impose, { libre: accesLibre(s), moduleId: "m1", nbQuestions: 0 }), "sans-question");
      }
    }
  }
});

test("page de module : le profil de l'adresse pour qui choisit, celui du code pour un poste", () => {
  const adresse = { parcours: "maintien", filiere: "sterilisation", niveau: "N1a" };
  assert.deepEqual(profilDeLaPage(null, adresse), { parcours: "maintien", filiere: "sterilisation", niveau: "N1a" });
  // Le poste garde le parcours de l'adresse, jamais sa filière ni son niveau.
  assert.deepEqual(profilDeLaPage({ filiere: "chimiotherapie", niveau: "N2R" }, adresse), {
    parcours: "maintien",
    filiere: "chimiotherapie",
    niveau: "N2R",
  });
  assert.deepEqual(profilDeLaPage({ filiere: "chimiotherapie", niveau: "N2R" }, {}), {
    parcours: "integration",
    filiere: "chimiotherapie",
    niveau: "N2R",
  });
  // Un code sans niveau n'a pas de profil de page : l'adresse ne lui en prête pas un.
  assert.equal(profilDeLaPage({ filiere: "chimiotherapie", niveau: null }, adresse), null);
  assert.equal(profilDeLaPage({ filiere: null, niveau: "N2R" }, adresse), null);
});

test("programme à la carte : celui du code pour un poste, quelle que soit l'adresse", () => {
  assert.equal(programmeVise(true, 7, 3, false), 3, "un autre programme demandé est ignoré");
  assert.equal(programmeVise(true, 7, null, false), null, "sans programme au code, aucun");
  assert.equal(programmeVise(true, null, 3, true), 3, "un parcours demandé ne fait pas quitter le programme du code");
  // Qui choisit : l'adresse d'abord, sinon le code quand aucun parcours n'est demandé (question 50).
  assert.equal(programmeVise(false, 7, 3, false), 7);
  assert.equal(programmeVise(false, null, 3, false), 3);
  assert.equal(programmeVise(false, null, 3, true), null);
});

test("documents généraux : la règle de l'écran du programme", () => {
  const pourTous = { filieres: [], niveaux: [] };
  const chimioN2R = { filieres: ["chimiotherapie"], niveaux: ["N2R"] };
  assert.equal(documentDuProfil(pourTous, "", ""), true);
  assert.equal(documentDuProfil(chimioN2R, "chimiotherapie", "N2R"), true);
  assert.equal(documentDuProfil(chimioN2R, "chimiotherapie", ""), true, "niveau non précisé : tous les niveaux");
  assert.equal(documentDuProfil(chimioN2R, "chimiotherapie", "N1a"), false);
  assert.equal(documentDuProfil(chimioN2R, "sterilisation", "N2R"), false);
  assert.equal(documentDuProfil(chimioN2R, "", "N2R"), false, "sans filière, un document de filière n'est pas proposé");
});

test("question 156 (choix b) : en mode test, « Mes résultats » montre tous les documents ; un poste réel reste filtré à son profil", () => {
  assert.equal(filtreDocuments(poste, true), "profil", "vraie session de poste : documents de son profil");
  assert.equal(filtreDocuments({ role: "poste", filiere: null, niveau: null }, true), "profil", "code sans profil : filtré aussi");
  assert.equal(filtreDocuments({ ...poste, essai: { role: "admin" } }, true), "tous", "mode test de l'administration");
  assert.equal(filtreDocuments({ ...poste, essai: { role: "tuteur" } }, true), "tous", "mode test du tutorat");
  assert.equal(filtreDocuments({ ...poste, role: "tuteur" }, true), "choisi", "tutorat : inchangé");
  assert.equal(filtreDocuments({ ...poste, role: "admin" }, true), "choisi", "administration : inchangé");
  assert.equal(filtreDocuments(poste, false), "choisi", "site sans base : inchangé");
  // Seul le filtre des documents change : le mode test garde la vue de l'agent, sans aucun contrôle de plus.
  const essai = { ...poste, essai: { role: "admin" as const } };
  assert.equal(vueDeLAgent(essai, true), true);
  assert.equal(profilImpose(essai, true), null);
  // La page sert au poste réel les seuls documents de son profil, et à l'écran du mode test tous les documents.
  const page = readFileSync("app/page.tsx", "utf8");
  assert.match(page, /filtreDocs !== "profil" \|\| documentDuProfil\(d, filiereInitiale, niveauInitial\)/);
  assert.match(page, /documentsTous=\{filtreDocs === "tous"\}/);
  const tableau = readFileSync("components/TableauDeBord.tsx", "utf8");
  assert.match(tableau, /const documentsVisibles = documentsTous\s*\? documents\s*:/);
});

// Question 101 (choix b) : un code de poste n'ouvre que les modules de son programme.
const m = (id: string, niveaux: string[] = []) => ({ id, niveaux });
const fiche = {
  troncCommun: [m("socle-tous"), m("socle-n1c", ["N1c"]), m("socle-n2", ["N2"])],
  parFiliere: {
    chimiotherapie: [m("chimio-tous"), m("chimio-n1c", ["N1c"]), m("chimio-n2", ["N2"])],
    sterilisation: [m("steri-tous")],
  },
};
const ids = (l: { id: string }[]) => l.map((x) => x.id);

test("programme du code : socle puis filière, au niveau du code", () => {
  assert.deepEqual(ids(modulesDuCode(fiche, { filiere: "chimiotherapie", niveau: "N1c" })), [
    "socle-tous",
    "socle-n1c",
    "chimio-tous",
    "chimio-n1c",
  ]);
  // Sans niveau : tous les niveaux ; sans filière : le socle seul.
  assert.deepEqual(ids(modulesDuCode(fiche, { filiere: "chimiotherapie", niveau: null })), [
    "socle-tous",
    "socle-n1c",
    "socle-n2",
    "chimio-tous",
    "chimio-n1c",
    "chimio-n2",
  ]);
  assert.deepEqual(ids(modulesDuCode(fiche, { filiere: null, niveau: "N2" })), ["socle-tous", "socle-n2"]);
  // Une filière que la fiche ne connaît pas n'ajoute rien.
  assert.deepEqual(ids(modulesDuCode(fiche, { filiere: "inconnue", niveau: "N2" })), ["socle-tous", "socle-n2"]);
});

test("programme du code : un module présent deux fois n'y paraît qu'une fois", () => {
  const double = { troncCommun: [m("a")], parFiliere: { f: [m("a"), m("b")] } };
  assert.deepEqual(ids(modulesDuCode(double, { filiere: "f", niveau: null })), ["a", "b"]);
});

test("profil du code ramené au référentiel servi", () => {
  assert.deepEqual(profilConnu({ filiere: "chimiotherapie", niveau: "N1c" }, ["chimiotherapie"], ["N1c"]), {
    filiere: "chimiotherapie",
    niveau: "N1c",
  });
  assert.deepEqual(profilConnu({ filiere: "retiree", niveau: "N9" }, ["chimiotherapie"], ["N1c"]), { filiere: null, niveau: null });
});

test("fichier servi à un code de poste : un document validé de son programme", () => {
  const ouverts = new Set(["chimio-n1c"]);
  const profil = { filiere: "chimiotherapie", niveau: "N1c" };
  const doc = (o: Partial<{ module_id: string | null; filieres: string[]; niveaux: string[]; statut: string }>) => ({
    module_id: null,
    filieres: [],
    niveaux: [],
    statut: "valide",
    ...o,
  });
  assert.equal(fichierOuvert([doc({ module_id: "chimio-n1c" })], ouverts, profil), true, "document d'un module ouvert");
  assert.equal(fichierOuvert([doc({ module_id: "chimio-n2" })], ouverts, profil), false, "document d'un module fermé");
  assert.equal(fichierOuvert([doc({ module_id: "chimio-n1c", statut: "a_verifier" })], ouverts, profil), false, "fiche à vérifier");
  assert.equal(fichierOuvert([doc({})], ouverts, profil), true, "document général pour tous");
  assert.equal(fichierOuvert([doc({ filieres: ["sterilisation"] })], ouverts, profil), false, "document général d'une autre filière");
  assert.equal(fichierOuvert([doc({ filieres: ["chimiotherapie"], niveaux: ["N2"] })], ouverts, profil), false, "d'un autre niveau");
  assert.equal(fichierOuvert([], ouverts, profil), false, "fichier qu'aucun document ne porte");
  // Un fichier porté par deux documents est servi si l'un des deux est ouvert.
  assert.equal(fichierOuvert([doc({ module_id: "chimio-n2" }), doc({ module_id: "chimio-n1c" })], ouverts, profil), true);
});

test("accès libre aux modules sans question : le tutorat et l'administration seuls", () => {
  assert.equal(accesLibre({ role: "tuteur" }), true);
  assert.equal(accesLibre({ role: "admin" }), true);
  assert.equal(accesLibre({ role: "poste" }), false, "code de poste, et mode test (session de rôle poste)");
  assert.equal(accesLibre(null), false, "site sans base : le visiteur est un apprenant");
});

test("un module a des questions : celles du code, des mises en situation, ou validées en banque", () => {
  const m = (o: Partial<{ id: string; questions: unknown[]; misesEnSituation: { questions: unknown[] }[] }>) => ({
    id: "mod",
    questions: [],
    misesEnSituation: [],
    ...o,
  });
  assert.equal(aDesQuestions(m({}), {}), false);
  assert.equal(aDesQuestions(m({ questions: [1] }), {}), true, "question du code");
  assert.equal(aDesQuestions(m({ misesEnSituation: [{ questions: [1] }] }), {}), true, "mise en situation");
  assert.equal(aDesQuestions(m({ misesEnSituation: [{ questions: [] }] }), {}), false, "mise en situation vide");
  assert.equal(aDesQuestions(m({}), { mod: 2 }), true, "questions validées en banque");
  assert.equal(aDesQuestions(m({}), { autre: 2, mod: 0 }), false, "celles d'un autre module ne comptent pas");
});

test("motif de fermeture : programme d'abord, puis questions ; rien pour la gestion", () => {
  assert.equal(motifFermeture({ libre: false, auProgramme: true, nbQuestions: 3 }), null);
  assert.equal(motifFermeture({ libre: false, auProgramme: true, nbQuestions: 0 }), "sans-question");
  assert.equal(motifFermeture({ libre: false, auProgramme: false, nbQuestions: 0 }), "hors-programme", "le programme d'abord");
  assert.equal(motifFermeture({ libre: false, auProgramme: false, nbQuestions: 5 }), "hors-programme");
  assert.equal(motifFermeture({ libre: true, auProgramme: true, nbQuestions: 0 }), null, "tutorat et administration");
});

test("refus d'une route pour un code de poste : hors programme, ou sans question", () => {
  const p = { auProgramme: new Set(["a", "b"]), ouverts: new Set(["a"]) };
  assert.equal(refusDuPoste(p, "a"), null);
  assert.equal(refusDuPoste(p, "b"), "sans-question");
  assert.equal(refusDuPoste(p, "z"), "hors-programme");
});

// Question 103 (choix a) : le parcours fixé par le tutorat passe après le programme, avant les questions.
test("motif de fermeture avec un parcours : hors parcours, puis fermé par le tutorat, puis questions", () => {
  const base = { libre: false, auProgramme: true, nbQuestions: 3 };
  assert.equal(motifFermeture({ ...base, auParcours: false }), "hors-parcours");
  assert.equal(motifFermeture({ ...base, auParcours: false, auProgramme: false }), "hors-programme", "le programme d'abord");
  assert.equal(motifFermeture({ ...base, auParcours: true, fermeParLeTutorat: true }), "ferme-tutorat");
  assert.equal(motifFermeture({ ...base, auParcours: true, fermeParLeTutorat: true, nbQuestions: 0 }), "ferme-tutorat", "le verrou avant les questions");
  assert.equal(motifFermeture({ ...base, auParcours: true, nbQuestions: 0 }), "sans-question");
  assert.equal(motifFermeture({ ...base, auParcours: true }), null);
  assert.equal(motifFermeture({ ...base, libre: true, auParcours: false, fermeParLeTutorat: true }), null, "la gestion ouvre tout");
});

test("refus d'une route avec un parcours : ses seuls modules, les fermés refusés", () => {
  const p = {
    auProgramme: new Set(["a", "b", "c", "d"]),
    // `ouverts` est déjà le résultat du parcours (`appliquerAuProgramme`) : a et d seulement.
    ouverts: new Set(["a"]),
    parcours: { ids: new Set(["a", "b", "c"]), fermes: new Set(["c"]) },
  };
  assert.equal(refusDuPoste(p, "a"), null);
  assert.equal(refusDuPoste(p, "b"), "sans-question", "au parcours, ouvert par le tutorat, mais sans question");
  assert.equal(refusDuPoste(p, "c"), "ferme-tutorat");
  assert.equal(refusDuPoste(p, "d"), "hors-parcours", "au programme du code, pas au parcours");
  assert.equal(refusDuPoste(p, "z"), "hors-programme");
  assert.equal(refusDuPoste({ ...p, parcours: null }, "d"), "sans-question", "sans parcours : la règle d'avant");
});

test("fermeture d'une page : le programme du code quand il y en a un, sinon les seules questions", () => {
  const poste = { auProgramme: new Set(["a", "b", "c"]), parcours: { ids: new Set(["a", "b"]), fermes: new Set(["b"]) } };
  assert.equal(fermetureDeLaPage(poste, { libre: false, moduleId: "a", nbQuestions: 2 }), null);
  assert.equal(fermetureDeLaPage(poste, { libre: false, moduleId: "a", nbQuestions: 0 }), "sans-question");
  assert.equal(fermetureDeLaPage(poste, { libre: false, moduleId: "b", nbQuestions: 2 }), "ferme-tutorat");
  assert.equal(fermetureDeLaPage(poste, { libre: false, moduleId: "c", nbQuestions: 2 }), "hors-parcours");
  assert.equal(fermetureDeLaPage(poste, { libre: false, moduleId: "z", nbQuestions: 2 }), "hors-programme");
  assert.equal(fermetureDeLaPage(poste, { libre: true, moduleId: "z", nbQuestions: 0 }), null, "tutorat et administration");
  // Mode test, site sans base : pas de programme imposé, les questions seules décident.
  assert.equal(fermetureDeLaPage(null, { libre: false, moduleId: "z", nbQuestions: 0 }), "sans-question");
  assert.equal(fermetureDeLaPage(null, { libre: false, moduleId: "z", nbQuestions: 1 }), null);
  assert.equal(fermetureDeLaPage({ ...poste, parcours: null }, { libre: false, moduleId: "c", nbQuestions: 2 }), null, "sans parcours");
});

test("chaque motif de fermeture a sa phrase pour les routes", () => {
  for (const motif of ["hors-programme", "hors-parcours", "ferme-tutorat", "sans-question"] as const) {
    assert.match(LIBELLES_FERMETURE[motif], /\S/, motif);
  }
  assert.match(LIBELLES_FERMETURE["ferme-tutorat"], /tuteur/);
  assert.match(LIBELLES_FERMETURE["hors-parcours"], /parcours/);
});

test("entraînement fermé par défaut (question 140) : un code de poste, sur les seuls modules permis de son parcours", () => {
  const parcours = { entrainement: new Set(["permis"]) };
  assert.equal(entrainementPermis(true, parcours, "permis"), true, "case cochée par le tutorat");
  assert.equal(entrainementPermis(true, parcours, "autre"), false, "case décochée : refusé");
  assert.equal(entrainementPermis(true, null, "permis"), false, "sans parcours : jamais");
  assert.equal(entrainementPermis(true, undefined, "permis"), false, "sans parcours : jamais");
  assert.equal(entrainementPermis(false, null, "permis"), true, "tutorat, administration, mode test : comme avant");
});
