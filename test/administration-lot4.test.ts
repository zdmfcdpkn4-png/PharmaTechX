import { test } from "node:test";
import assert from "node:assert/strict";
import { existsSync, readFileSync } from "node:fs";
import { SCHEMA } from "../lib/schema";
import { decisionEnregistree } from "../lib/registre";
import { DECISION_RAPPORT, ETAPE_RAPPORT, INSTANT_CURSEUR, VERDICT_RETENU_RAPPORT } from "../lib/verdict-sql";
import {
  ETAPES_TEST,
  PAGE_RAPPORTS,
  PAGE_TESTS,
  ecrireCurseur,
  etapeRapport,
  lireCurseur,
  lireFiltreTests,
} from "../content/filtres-listes";
import {
  ECRANS_ADMINISTRATION,
  JOURS_ACCUEIL,
  ONGLETS_PERSONNEL,
  chiffresAccueil,
  rapportsAViser,
} from "../content/administration";
import { groupesGestion, liensVisibles, sousMenusAdministration, type EtatMenuGestion } from "../content/menu-gestion";
import { DETAIL_RAPPORT, MENTION_GRILLE, casesGrille, modulesDeLaGrille, perimetreChoisi } from "../content/grille-agents";
import { AUCUN_COMPTE, itemsAFaire } from "../content/acces-rapide";
import { arretsCircuit } from "../content/accueil";
import { TUTORIEL } from "../content/tutoriel";
import type { Module } from "../content/types";

/**
 * Lot 4 de l'audit des quatre chantiers (administration, 09/12/2026) :
 * variante propre à l'administration (question 105), écran « Tests » (110),
 * arrivée du pharmacien (113), grille agents × modules (118), notices
 * retirées (123), menu allégé (128), Pilotage resserré (132), liste des
 * rapports paginée et filtrée en base (133).
 */

const lire = (f: string) => readFileSync(f, "utf8");

// ───────────────────────────────────────────────────────── contrôles d'accès

test("écrans réservés : chacun exige le rôle d'administration côté serveur, avant toute lecture", () => {
  assert.deepEqual(
    [...ECRANS_ADMINISTRATION],
    ONGLETS_PERSONNEL.map((o) => o.href).filter((h) => h !== "/admin/personnel"),
    "les trois onglets réservés",
  );
  for (const ecran of ECRANS_ADMINISTRATION) {
    const fichier = `app${ecran}/page.tsx`;
    assert.ok(existsSync(fichier), fichier);
    const source = lire(fichier);
    const corps = source.slice(source.indexOf("export default async function"));
    const premierAwait = /await\s+([^;]+);/.exec(corps)?.[1];
    // `sessionRequise("admin")` renvoie à la connexion sans session, à « / » pour le tutorat et le poste
    // (`lib/auth.ts`) : la même porte que les écrans réservés existants.
    assert.equal(premierAwait, 'sessionRequise("admin")', `${ecran} : la porte avant tout`);
    assert.match(corps, /if \(!conservationActive\(\)\) notFound\(\);/, `${ecran} : disparaît sans conservation`);
  }
  const auth = lire("lib/auth.ts");
  assert.match(auth, /const RANG: Record<Role, number> = \{ poste: 0, tuteur: 1, admin: 2 \};/);
  assert.match(auth, /if \(!auMoins\(s\.role, minimum\)\) redirect\("\/"\);/, "rôle insuffisant : refus");
});

test("variante de l'administration (question 105) : le tutorat garde ses écrans, le partage se fait sur le rôle de la session", () => {
  // Ce qui reste propre à l'administration (questions 110, 113, 118, 128, 132 ; la purge) tranche sur le rôle.
  const cas: [string, RegExp][] = [
    ["app/admin/personnel/page.tsx", /\{admin && <OngletsPersonnel courant="\/admin\/personnel" \/>\}/],
    ["app/admin/rapports/page.tsx", /const admin = session\?\.role === "admin";/],
    ["app/admin/rapports/[id]/page.tsx", /session\.role === "admin"/],
    ["app/admin/pilotage/page.tsx", /const admin = session\?\.role === "admin";/],
    ["app/accueil/page.tsx", /if \(role === "admin"\)\s*return \(\s*<AccueilAdministration/],
  ];
  for (const [f, motif] of cas) assert.match(lire(f), motif, f);
  // Le Pilotage du tutorat garde ses sections (question 132 pour l'administration seule).
  const pilotage = lire("app/admin/pilotage/page.tsx");
  assert.match(pilotage, /<h2>Questions les plus manquées<\/h2>/, "Pilotage du tutorat : questions manquées");
  assert.match(pilotage, /<section className="carte" id="anciennete">/, "Pilotage du tutorat : ancienneté");
  assert.match(pilotage, /<ul className="liens-attente">/, "Pilotage de l'administration : liens chiffrés");
});

test("notices retirées pour l'administration (question 123) ; restent les mentions exigées ailleurs", () => {
  // La correspondance tenue hors du site (question 28) et la phrase d'ancienneté (question 49).
  assert.match(lire("app/admin/personnel/page.tsx"), /<p className="legende">\s*Le site génère l&apos;identifiant \(AG-001, AG-002…\) ; la correspondance avec les personnes est tenue par le\s*pharmacien responsable, hors du site\.\s*<\/p>/);
  assert.match(lire("app/admin/rapports/[id]/page.tsx"), /Reportez-vous à la correspondance tenue par le pharmacien responsable\.<\/p>/);
  assert.match(lire("app/admin/personnel/anciennete/page.tsx"), /Aucune échéance n&apos;est prononcée ici/);
  // L'explication du verdict (question 108) reste, sans condition.
  assert.match(lire("app/admin/rapports/[id]/page.tsx"), /<p className="legende">Verdict brut : \{LIBELLES_COURTS_VERDICT\[d\.verdictBrut\]\} — \{expliquerVerdict\(d\)\}<\/p>/);
  // Les notices de purge toujours visibles disparaissent ; l'avertissement du moment d'agir reste.
  const rapports = lire("app/admin/rapports/page.tsx");
  assert.doesNotMatch(rapports, /Aucune purge automatique \(décision du 18\/09\/2026\)/);
  assert.match(rapports, /Téléchargez les paquets d&apos;archivage nécessaires avant\./);
  // Aucune notice de remplacement : pas d'aide repliée ajoutée sur ces écrans.
  for (const f of ["app/admin/personnel/page.tsx", "app/admin/rapports/page.tsx", "app/admin/pilotage/page.tsx", "app/admin/page.tsx"]) {
    assert.doesNotMatch(lire(f), /<Aide\b/, `${f} : pas de repli`);
  }
});

// ─────────────────────────────────────────────── aussi pour le tutorat (143)

/** Les six écrans de la question 123, que la question 143 (choix b) étend au tutorat. */
const ECRANS_NOTICES = [
  "app/admin/personnel/page.tsx",
  "app/admin/personnel/[id]/page.tsx",
  "app/admin/rapports/page.tsx",
  "app/admin/rapports/[id]/page.tsx",
  "app/admin/pilotage/page.tsx",
  "app/admin/page.tsx",
] as const;

test("question 143 : les notices retirées par la question 123 le sont aussi pour le tutorat", () => {
  // Chaque notice retirée, écran par écran : plus écrite du tout, pour aucun rôle.
  const retirees: Record<(typeof ECRANS_NOTICES)[number], string[]> = {
    "app/admin/personnel/page.tsx": [
      "Pour chaque agent, désigné par son seul identifiant",
      "Un identifiant se clôt au départ de",
      "L&apos;identifiant ouvre la fiche de l&apos;agent",
    ],
    "app/admin/personnel/[id]/page.tsx": [
      "Traces conservées sous cet identifiant",
      "La liste propose les modules que ce code lui ouvre",
      "Rangez-les et enregistrez",
    ],
    "app/admin/rapports/page.tsx": [
      "Les rapports scellés des apprenants",
      "Dans ce mode, le rapport est construit sur le poste",
      "lus parmi les",
      "Aucune purge automatique",
    ],
    "app/admin/rapports/[id]/page.tsx": [
      "Le paquet se classe au dossier d&apos;habilitation",
      "À recopier dans la cellule du critère concerné",
      "Le site ne connaît l&apos;agent que par l&apos;identifiant",
      "en connaissance de cause",
      "l&apos;outil ne tranche pas seul",
      "Prend connaissance du résultat avant",
      "Accuse réception de la preuve",
      "Un rapport annulé reste en base",
    ],
    "app/admin/pilotage/page.tsx": [
      "Où en est l&apos;unité",
      "Lu sur les rapports émis",
      "Les résultats ne sont pas enregistrés",
      "Le détail par agent et par critère",
      "La purge et le journal sont réservés",
    ],
    "app/admin/page.tsx": [
      "Un code ouvre un profil, pas un compte",
      "Le site nomme le code",
      "Un code de poste prend la filière et le niveau du métier de son type —",
      "Le poste s&apos;ouvre alors sur ce programme",
      "L&apos;agent ne saisira que son code personnel",
      "Révoquer ou supprimer un code ferme",
    ],
  };
  for (const f of ECRANS_NOTICES) {
    const source = lire(f);
    for (const t of retirees[f]) assert.ok(!source.includes(t), `${f} : « ${t} » retiré pour les deux rôles`);
    // Plus aucune branche « notice du tutorat » : ni variable `notices`, ni texte gardé par `!admin` / `!estAdmin`.
    assert.doesNotMatch(source, /const notices\b/, `${f} : pas de variable notices`);
    assert.doesNotMatch(source, /\{!(admin|estAdmin) && \(\s*<(p|small)\b/, `${f} : pas de notice réservée au tutorat`);
  }
});

test("question 143 : les mentions que garde la question 123 restent, pour les deux rôles", () => {
  // La correspondance tenue hors du site (question 28), sans condition de rôle.
  const personnel = lire("app/admin/personnel/page.tsx");
  assert.match(personnel, /<section className="carte">\s*\{\/\*[^*]*\*\/\}\s*<p className="legende">\s*Le site génère l&apos;identifiant/);
  assert.doesNotMatch(personnel, /\{admin \? \(\s*<p className="legende">/, "Personnel : une seule phrase, sans branche");
  const fiche = lire("app/admin/rapports/[id]/page.tsx");
  assert.match(fiche, /\*\/\}\s*<p className="legende">Reportez-vous à la correspondance tenue par le pharmacien responsable\.<\/p>/);
  // L'avertissement du visa du tuteur, sans condition de rôle (le tuteur vise).
  assert.match(fiche, /\*\/\}\s*<p className="legende">\s*<strong>Vérifiez que l&apos;identifiant \{r\.agent_identifiant\} est bien celui de l&apos;agent évalué<\/strong>/);
  // L'explication du verdict (question 108).
  assert.match(fiche, /<p className="legende">Verdict brut : \{LIBELLES_COURTS_VERDICT\[d\.verdictBrut\]\} — \{expliquerVerdict\(d\)\}<\/p>/);
  // Les refus restent : visa du pharmacien demandé au tutorat, rôles de codes hors de sa portée.
  assert.match(fiche, /session\.role !== "admin" && \(\s*<p className="encart">Le visa du pharmacien responsable demande un code d&apos;administration\.<\/p>/);
  assert.match(lire("app/admin/page.tsx"), /\{!estAdmin && \(\s*<span className="legende">Les codes d&apos;administration et de tutorat ne vous sont pas accessibles\.<\/span>/);
  // La phrase d'ancienneté (question 49) : au Pilotage du tutorat et dans l'onglet de l'administration.
  assert.match(lire("app/admin/pilotage/page.tsx"), /<strong>Aucune échéance n&apos;est prononcée ici<\/strong>/);
  assert.match(lire("app/admin/personnel/anciennete/page.tsx"), /Aucune échéance n&apos;est prononcée ici/);
  // L'explication du verdict retenu au Pilotage (question 108), pour les deux rôles.
  assert.match(lire("app/admin/pilotage/page.tsx"), /Verdict retenu : celui de l&apos;arbitrage du tuteur/);
  // Les avertissements de la purge et des formulaires des codes, au moment d'agir.
  assert.match(lire("app/admin/rapports/page.tsx"), /Téléchargez les paquets d&apos;archivage nécessaires avant\./);
  assert.match(lire("app/admin/page.tsx"), /L&apos;ancien code cesse de valoir, les sessions ouvertes avec lui se ferment/);
});

test("question 143 : la liste des rapports paginée pour les deux rôles ; la purge reste à l'administration", () => {
  const page = lire("app/admin/rapports/page.tsx");
  const corps = page.slice(page.indexOf("export default async function"));
  // Une seule lecture, pour tous les rôles : la page, le curseur et les nombres du filtre Statut.
  assert.match(corps, /const curseur = lireCurseur\(p\.suite\);/, "curseur lu pour les deux rôles");
  assert.equal([...corps.matchAll(/pageRapports\(/g)].length, 1, "une seule lecture de la liste");
  assert.doesNotMatch(corps, /admin\s*\?\s*pageRapports|admin\s*\?\s*comptesParEtape|admin\s*\?\s*lireCurseur/, "aucune lecture réservée");
  assert.doesNotMatch(page, /listerRapports|PLAFOND_RAPPORTS|rapportsEnAttente|rapportRetenu/, "plus de liste des 300 ni de filtre après lecture");
  assert.match(corps, /\{\(curseur \|\| lu\.suite\) && \(\s*<nav className="pages-journal"/, "pages pour les deux rôles");
  assert.match(corps, /retenus=\{lu\.total\}/);
  // La purge : section montrée à l'administration seule, action refusée par le serveur aux autres.
  assert.match(corps, /\{admin && \(\s*<section className="carte" style=\{\{ marginTop: "1\.5rem" \}\}>\s*<h2[^>]*>Purge manuelle<\/h2>/);
  const actions = lire("app/admin/rapports/actions.ts");
  assert.match(actions, /export async function actionPurgerAvant\(formData: FormData\) \{\s*const s = await sessionRequise\("admin"\);/);
  // `pageRapports` ne reçoit ni session ni rôle : aucun périmètre propre au rôle, comme la liste qu'elle remplace.
  const lib = lire("lib/rapports.ts");
  assert.match(lib, /export async function pageRapports\(\s*filtre: FiltrePageRapports,\s*curseur: Curseur \| null,\s*taille: number = PAGE_RAPPORTS,\s*\): Promise<PageRapports>/);
  assert.doesNotMatch(lib.slice(lib.indexOf("const RAPPORTS_FILTRES"), lib.indexOf("export async function comptesParEtape")), /role|session|acces/i, "aucun critère de rôle dans la requête");
  // L'accès à l'écran, lui, ne change pas : tutorat ou administration, le poste renvoyé.
  assert.match(lire("app/admin/layout.tsx"), /if \(session\.role === "poste"\) redirect\(/);
});

// ─────────────────────────────────────────────── pagination et filtres (133)

test("curseur de page : lu seulement bien formé et réel, jamais du texte libre", () => {
  const c = { le: "2026-12-09T10:11:12.123456Z", cle: "AbC_d-12" };
  assert.deepEqual(lireCurseur(ecrireCurseur(c)), c, "aller-retour");
  assert.deepEqual(lireCurseur([ecrireCurseur(c), "x"]), c, "premier paramètre d'une liste");
  for (const mauvais of [
    undefined,
    "",
    "2026-12-09T10:11:12.123456Z",
    "2026-12-09T10:11:12Z~abc",
    "2026-02-30T10:11:12.123456Z~abc",
    "2026-12-09T25:11:12.123456Z~abc",
    "2026-12-09T10:11:12.123456Z~a'b",
    "2026-12-09T10:11:12.123456Z~a b",
    "2026-12-09T10:11:12.123456Z~x'); DROP TABLE rapports;--",
    `2026-12-09T10:11:12.123456Z~${"a".repeat(41)}`,
    "1' OR '1'='1",
  ]) {
    assert.equal(lireCurseur(mauvais), null, String(mauvais));
  }
  assert.equal(PAGE_RAPPORTS, 100);
  assert.equal(PAGE_TESTS, 100);
});

test("pages des rapports et des tests : valeurs en paramètres, taille bornée, aucune valeur dans le texte SQL", () => {
  for (const f of ["lib/rapports.ts", "lib/tests-db.ts"]) {
    const s = lire(f);
    // Les seules interpolations dans les requêtes paginées sont des fragments constants.
    const requetes = [...s.matchAll(/`(\$\{(?:RAPPORTS_FILTRES|TESTS)\}[\s\S]*?)`/g)].map((m) => m[1]);
    assert.ok(requetes.length >= 2, `${f} : requêtes trouvées`);
    for (const q of requetes) {
      for (const [, expr] of q.matchAll(/\$\{([^}]+)\}/g)) {
        assert.ok(
          ["RAPPORTS_FILTRES", "TESTS", "COLONNES_RAPPORT", 'INSTANT_CURSEUR("emis_le")', 'INSTANT_CURSEUR("le")'].includes(expr),
          `${f} : interpolation ${expr}`,
        );
      }
      assert.match(q, /LIMIT \$10|COUNT\(\*\)|GROUP BY etape/, `${f} : bornée`);
    }
    assert.match(s, /const n = Math\.min\(Math\.max\(1, Math\.floor\(taille\) \|\| 1\), PAGE_(RAPPORTS|TESTS)\);/, `${f} : taille bornée`);
  }
});

test("index de la liste des rapports : idempotent, avant la sécurité des lignes, sans réécriture", () => {
  const index = SCHEMA.filter((i) => /rapports_emis\b/.test(i));
  assert.deepEqual(index, ["CREATE INDEX IF NOT EXISTS rapports_emis ON rapports (emis_le DESC, id DESC)"]);
  assert.ok(SCHEMA.indexOf(index[0]) < SCHEMA.findIndex((i) => i.includes("ENABLE ROW LEVEL SECURITY")));
});

// ─────────────────────────────────────────────────────── écran « Tests » (110)

test("écran « Tests » : filtres lus de l'adresse, étape « non émis », entraînements sous le seul filtre Nature", () => {
  const f = lireFiltreTests(
    { agent: " ag 1 ", module: "m1", du: "2026-12-31", au: "2026-01-01", verdict: "acquis", etape: "non_emis", nature: "entrainement" },
    ["m1"],
  );
  assert.deepEqual(f, { agent: "ag 1", module: "m1", du: "2026-01-01", au: "2026-12-31", verdict: "acquis", etape: "non_emis", nature: "entrainement" });
  const vide = lireFiltreTests({ module: "inconnu", verdict: "habilite", etape: "x", nature: "lecture" }, ["m1"]);
  assert.deepEqual(vide, { agent: "", module: "", du: "", au: "", verdict: "", etape: "", nature: "" }, "valeurs hors liste ignorées : les évaluations seules");
  assert.deepEqual(
    ETAPES_TEST.map((e) => e.valeur),
    ["non_emis", "a_arbitrer", "a_viser_tuteur", "a_viser_pharmacien", "clos", "annule"],
  );
  const page = lire("app/admin/personnel/tests/page.tsx");
  for (const colonne of ["Date", "Agent", "Module", "Nature", "Score", "Verdict", "Étape"]) assert.match(page, new RegExp(`<th>${colonne}</th>`));
  assert.match(page, /t\.rapport_id \? `\/admin\/rapports\/\$\{t\.rapport_id\}` : `\/admin\/personnel\/\$\{t\.agent_id\}`/, "la ligne ouvre le rapport, sinon la fiche");
  assert.match(page, /\{t\.sorte_verdict\}/, "« brut » ou « retenu » écrit");
  assert.match(page, /valider un module à l&apos;écran ne vaut pas habilitation/, "phrase d'habilitation visible");
});

// ───────────────────────────────────────────── arrivée du pharmacien (113)

test("arrivée du pharmacien : « À viser » = visés par le tuteur, du plus ancien ; quatre chiffres sur 30 jours", () => {
  const attente = [
    { id: "b", statut: "vise_tuteur", emis_le: "2026-12-05" },
    { id: "a", statut: "emis", emis_le: "2026-12-01" },
    { id: "c", statut: "vise_tuteur", emis_le: "2026-12-02" },
  ];
  assert.deepEqual(rapportsAViser(attente).map((r) => r.id), ["c", "b"]);
  assert.equal(JOURS_ACCUEIL, 30);
  const chiffres = chiffresAccueil({ n: 8, acquis: 6, score_moyen: 81, agents: 5 });
  assert.deepEqual(
    chiffres.map((c) => [c.libelle, c.valeur, c.unite ?? ""]),
    [
      ["Rapports émis", 8, ""],
      ["Critères acquis", 75, " %"],
      ["Score moyen", 81, " %"],
      ["Agents évalués", 5, ""],
    ],
  );
  assert.deepEqual(chiffresAccueil({ n: 0, acquis: 0, score_moyen: null, agents: 0 }).map((c) => c.valeur), [0, "—", "—", 0], "sans rapport, pas de 0 % trompeur");
  const accueil = lire("app/accueil/page.tsx");
  const admin = accueil.slice(accueil.indexOf("async function AccueilAdministration"));
  const ordre = ["À viser", "chiffresAccueil(comptes)", 'href="/admin/personnel/tests">Tous les tests', '<details className="carte accueil-carte accueil-repli">'].map((x) =>
    admin.indexOf(x),
  );
  assert.ok(ordre.every((i) => i > 0), "les quatre blocs");
  assert.deepEqual([...ordre].sort((a, b) => a - b), ordre, "dans l'ordre de la décision");
  assert.match(admin, /Valider un module à l&apos;écran ne vaut pas habilitation\./, "phrase d'habilitation");
  assert.doesNotMatch(admin, /Stockage des/, "stockage et conservation passés dans Réglages");
  assert.match(admin, /comptesPilotage\(\{ modules: null, criteres: null, depuis \}\)/, "lus comme le Pilotage");
  assert.match(admin, /const \[attente, comptes, modules\] = conservation\s*\?/, "sans conservation, pas de chiffres");
  assert.match(lire("app/admin/bareme/page.tsx"), /Stockage des documents :/);
});

// ───────────────────────────────────────────────────────────── menu (128)

const ETAT: EtatMenuGestion = {
  role: "admin",
  conservation: true,
  progressionVisible: true,
  comptes: { signalements: 1, contenusAVerifier: 2, actesRapports: 3 },
};
const hrefs = (liens: { href: string }[]) => liens.map((l) => l.href);

test("menu de l'administration allégé : sans Formation, Questions à quatre liens, Paramétrage ; la recherche trouve tout", () => {
  const admin = sousMenusAdministration({ ...ETAT, role: "admin" });
  assert.deepEqual(admin.map((s) => s.titre), ["Suivi", "Équipe", "Questions", "Modules", "Paramétrage"]);
  const questions = admin.find((s) => s.titre === "Questions")!;
  assert.deepEqual(liensVisibles(questions.liens).map((l) => l.libelle), ["Banque de questions", "À vérifier", "Déposer des questions", "Mises en situation"]);
  assert.deepEqual(
    questions.liens.filter((l) => l.rechercheSeule).map((l) => l.libelle),
    ["Signalées", "Écrire une question"],
    "les doublons restent dans la recherche",
  );
  assert.deepEqual(hrefs(admin.find((s) => s.titre === "Paramétrage")!.liens), [
    "/admin/filieres",
    "/admin/niveaux",
    "/admin/blocs",
    "/admin/niveaux-questions",
    "/admin/rattachement",
    "/admin/ordonnancement",
    "/admin/programmes",
    "/admin/bareme",
    "/admin/signature",
    "/admin/complements",
  ]);
  const groupes = groupesGestion(ETAT);
  const formation = groupes.find((g) => g.id === "formation")!;
  assert.equal(liensVisibles(formation.liens ?? []).length, 0, "Formation hors du menu");
  assert.deepEqual(hrefs(formation.liens ?? []), ["/#modules", "/#composer", "/#progression", "/#rapport"], "mais dans la recherche");
  assert.equal(groupes.find((g) => g.id === "accueil")!.liens![0].libelle, "Accueil", "question 149 : l'accueil du pharmacien s'appelle « Accueil »");
  // Rien ne se perd : 26 liens d'administration avant, autant trouvables après.
  assert.equal(admin.flatMap((s) => s.liens).length, 26);
  const tous = [...groupes.flatMap((g) => g.liens ?? []), ...admin.flatMap((s) => s.liens)];
  assert.equal(new Set(tous.map((l) => l.href)).size, tous.length, "aucun doublon");
});

test("menu du tutorat inchangé, lien pour lien", () => {
  const tuteur = sousMenusAdministration({ ...ETAT, role: "tuteur" });
  assert.deepEqual(tuteur.map((s) => s.titre), ["Suivi", "Équipe", "Questions", "Modules", "Squelette"]);
  assert.deepEqual(
    tuteur.map((s) => hrefs(s.liens)),
    [
      ["/admin/pilotage", "/admin/statistiques", "/admin/rapports", "/admin/signalements"],
      ["/admin", "/admin/personnel"],
      [
        "/admin/questions",
        "/admin/questions?statut=a_verifier",
        "/admin/questions?signalees=1",
        "/admin/questions/import",
        "/admin/questions/nouvelle",
        "/admin/questions/situations",
      ],
      ["/admin/modules", "/admin/documents", "/admin/essai"],
      ["/admin/filieres", "/admin/ordonnancement", "/admin/programmes"],
    ],
  );
  assert.ok(tuteur.every((s) => s.liens.every((l) => !l.rechercheSeule)), "rien de caché au tutorat");
  const groupes = groupesGestion({ ...ETAT, role: "tuteur" });
  assert.equal(liensVisibles(groupes.find((g) => g.id === "formation")!.liens ?? []).length, 4, "le tutorat garde Formation");
  assert.equal(groupes.find((g) => g.id === "accueil")!.liens![0].libelle, "Le circuit");
  // Hors gestion (site sans base) : le volet générique, sans écran réservé.
  const libre = groupesGestion({ ...ETAT, role: null });
  assert.equal(libre.find((g) => g.id === "accueil")!.liens![0].libelle, "Mon habilitation");
  assert.ok(!libre.flatMap((g) => g.liens ?? []).some((l) => l.href.startsWith("/admin")));
});

test("le volet et l'accès rapide écartent les liens de la recherche seule, sauf pendant une recherche", () => {
  const nav = lire("components/Navigation.tsx");
  assert.match(nav, /const montres = \(liens: LienRail\[\] \| undefined\) => \(liens \?\? \[\]\)\.filter\(\(l\) => !l\.rechercheSeule\);/);
  const ar = lire("components/AccesRapide.tsx");
  assert.match(ar, /if \(!q\) return toutes\.filter\(\(e\) => !e\.rechercheSeule\);/);
  assert.match(ar, /return toutes\.filter\(\(e\) => sansAccent\(`\$\{e\.libelle\} \$\{e\.groupe \?\? ""\}`\)\.includes\(q\)\);/, "la recherche lit tout");
});

// ────────────────────────────────────────────── Pilotage resserré (132)

test("Pilotage de l'administration : questions manquées aux Statistiques, liens chiffrés vers Rapports, ancienneté dans Personnel", () => {
  const p = lire("app/admin/pilotage/page.tsx");
  assert.match(p, /<Link href="\/admin\/statistiques">Questions les plus manquées : les Statistiques<\/Link>/);
  assert.match(p, /adresseFiltree\("\/admin\/rapports", params\)/);
  assert.match(p, /admin \? Promise\.resolve\(\[\]\) : questionsManquees\(filtre\)/);
  assert.match(p, /admin \? Promise\.resolve\(\[\]\) : anciennetesQuiz\(filtre\)/);
  const admin = itemsAFaire("admin", AUCUN_COMPTE, true).find((i) => i.cle === "quizAnciens")!;
  const tuteur = itemsAFaire("tuteur", AUCUN_COMPTE, true).find((i) => i.cle === "quizAnciens")!;
  assert.equal(admin.href, "/admin/personnel/anciennete");
  assert.equal(tuteur.href, "/admin/pilotage#anciennete", "le tutorat garde son Pilotage");
  const infos = { banque: null, brouillons: 0, modules: null };
  const suivre = (profil: "admin" | "tuteur", conservation: boolean) =>
    arretsCircuit(profil, AUCUN_COMPTE, conservation, infos).find((a) => a.cle === "suivre")!.autres.map((l) => l.href);
  assert.deepEqual(suivre("admin", true), ["/admin/signalements", "/admin/personnel/anciennete"]);
  assert.deepEqual(suivre("admin", false), ["/admin/signalements"]);
  assert.deepEqual(suivre("tuteur", true), ["/admin/signalements"]);
});

test("visite de l'administration : textes devenus faux corrigés, toujours six étapes", () => {
  const textes = TUTORIEL.admin.map((e) => e.texte).join(" ");
  assert.equal(TUTORIEL.admin.length, 6);
  assert.doesNotMatch(textes, /C'est l'écran à ouvrir en premier/);
  assert.doesNotMatch(textes, /questions les plus manquées/);
  assert.doesNotMatch(textes, /sous-menu Squelette/);
  assert.match(textes, /sous-menu Paramétrage/);
  assert.match(textes, /L'accueil montre d'abord les rapports qui attendent votre visa\./);
  assert.match(TUTORIEL.tuteur.map((e) => e.texte).join(" "), /questions les plus manquées/, "la visite du tutorat ne change pas");
});

// ─────────────────────────────────────────────── grille agents × modules (118)

const mod = (id: string, o: Partial<Pick<Module, "affectation" | "postes" | "bloc" | "origine" | "statut">> = {}) => ({
  id,
  affectation: "poste" as Module["affectation"],
  postes: ["chimiotherapie"],
  bloc: 1 as Module["bloc"],
  origine: "code" as Module["origine"],
  statut: undefined as Module["statut"],
  ...o,
});

test("grille : un périmètre obligatoire, modules au programme de la filière (tronc commun compris) ou du bloc", () => {
  const modules = [
    mod("chimio"),
    mod("tronc", { affectation: "tronc-commun", postes: [], bloc: 2 }),
    mod("autre", { postes: ["radiopharmacie"], bloc: 2 }),
    mod("brouillon", { origine: "base", statut: "brouillon" }),
    mod("publie", { origine: "base", statut: "publie", bloc: 2 }),
  ];
  assert.equal(perimetreChoisi({ filiere: "", bloc: "" }), false);
  assert.deepEqual(modulesDeLaGrille(modules, { filiere: "", bloc: "" }), [], "sans filtre, pas de grille");
  assert.deepEqual(modulesDeLaGrille(modules, { filiere: "chimiotherapie", bloc: "" }).map((m) => m.id), ["chimio", "tronc", "publie"]);
  assert.deepEqual(modulesDeLaGrille(modules, { filiere: "", bloc: "2" }).map((m) => m.id), ["tronc", "autre", "publie"]);
  assert.deepEqual(modulesDeLaGrille(modules, { filiere: "chimiotherapie", bloc: "2" }).map((m) => m.id), ["tronc", "publie"]);
});

test("grille : pastille et mot de chaque case ; un agent non rattaché n'est jamais « pas commencé » s'il a émis", () => {
  const cases = casesGrille(
    [1, 2],
    ["m1", "m2", "m3"],
    [
      { agent_id: 1, module_id: "m1", nature: "evaluation", verdict: "acquis", score: 90, cree_le: "2026-12-01" },
      { agent_id: 1, module_id: "m2", nature: "lecture", verdict: null, score: null, cree_le: "2026-12-01" },
      { agent_id: 1, module_id: "hors", nature: "evaluation", verdict: "acquis", score: 90, cree_le: "2026-12-01" },
    ],
    [
      // Agent 2, non rattaché : ses rapports suppléent l'absence de trace ; le plus récent l'emporte.
      { agent_id: 2, module_id: "m1", verdict: "non_acquis", score: 40, emis_le: "2026-11-01" },
      { agent_id: 2, module_id: "m1", verdict: "acquis", score: 85, emis_le: "2026-12-01" },
      // Agent 1 a une évaluation conservée sur m1 : son rapport ne la remplace pas.
      { agent_id: 1, module_id: "m1", verdict: "non_acquis", score: 40, emis_le: "2026-12-05" },
    ],
  );
  const de = (a: number, m: string) => cases.get(a)!.get(m)!;
  assert.deepEqual(de(1, "m1"), { pastille: { etat: "acquis", detail: "" }, depuisRapport: false });
  assert.deepEqual(de(1, "m2").pastille, { etat: "en-cours", detail: "lu" });
  assert.deepEqual(de(1, "m3").pastille, { etat: "a-faire", detail: "pas commencé" });
  assert.deepEqual(de(2, "m1"), { pastille: { etat: "acquis", detail: DETAIL_RAPPORT }, depuisRapport: true });
  assert.deepEqual(de(2, "m2").pastille, { etat: "a-faire", detail: "pas commencé" });
  assert.equal(cases.get(1)!.has("hors"), false, "un module hors des colonnes n'a pas de case");
  assert.equal(MENTION_GRILLE, "Avant arbitrage : ne vaut pas habilitation.");
  assert.match(lire("app/admin/personnel/grille/page.tsx"), /<strong>\{MENTION_GRILLE\}<\/strong>/, "mention visible");
  assert.match(lire("app/admin/personnel/grille/page.tsx"), /href=\{`\/admin\/personnel\/\$\{a\.id\}`\} className="grille-agents-case"/, "un clic ouvre la fiche");
});

test("Personnel à 1 024 px : les cellules courtes ne se coupent plus, la carte défile", () => {
  const css = lire("app/globals.css");
  assert.match(css, /\.tableau-agents th, \.tableau-agents td:not\(\.tableau-agents-codes\) \{ white-space: nowrap; \}/);
  assert.match(css, /\.carte:has\(> table\.tableau\) \{ overflow-x: auto; \}/);
  assert.match(lire("app/admin/personnel/page.tsx"), /<table className="tableau tableau-agents"/);
});

// ───────────────────────────────────────────── preuve sur une base locale

const EMPREINTE = "0123456789abcdef".repeat(4);

/** Générateur pseudo-aléatoire déterministe (mulberry32). */
function hasard(graine: number) {
  let a = graine >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Le texte d'un gabarit `const NOM = \`…\`;` d'un fichier, ses fragments remplacés. */
function gabarit(source: string, nom: string, fragments: Record<string, string>): string {
  const debut = source.indexOf(`const ${nom} = \``);
  assert.ok(debut >= 0, `gabarit ${nom}`);
  const texte = source.slice(source.indexOf("`", debut) + 1, source.indexOf("`;", debut));
  return texte.replace(/\$\{([^}]+)\}/g, (_, expr: string) => {
    assert.ok(expr in fragments, `fragment ${expr}`);
    return fragments[expr];
  });
}

const FRAGMENTS = {
  DECISION_RAPPORT,
  ETAPE_RAPPORT,
  VERDICT_RETENU_RAPPORT,
  'INSTANT_CURSEUR("emis_le")': INSTANT_CURSEUR("emis_le"),
  'INSTANT_CURSEUR("le")': INSTANT_CURSEUR("le"),
};

/**
 * Preuve sur une vraie base, si `DATABASE_URL` désigne une base locale (jamais
 * une base distante), dans un schéma jetable : le verdict, le score et l'étape
 * calculés en SQL (`lib/verdict-sql.ts`) sont ceux de `decisionEnregistree` sur
 * 400 rapports tirés au hasard (barèmes, exclusions, éliminatoires, notes
 * fractionnaires, arbitrages) ; la liste paginée parcourt tous les rapports
 * retenus une fois chacun, filtres verdict et étape compris ; l'écran « Tests »
 * compte une évaluation émise une fois, montre les annulés et les rapports sans
 * trace, et les entraînements sous le seul filtre Nature.
 */
test("questions 110 et 133 : sur une base réelle, verdict SQL identique à la page, pages complètes, tests sans double compte", async (t) => {
  const url = process.env.DATABASE_URL;
  if (!url) return t.skip("DATABASE_URL absente");
  if (!["localhost", "127.0.0.1", "[::1]"].includes(new URL(url).hostname)) return t.skip("base non locale : test non joué");
  const { Client } = await import("pg");
  const client = new Client({ connectionString: url, ssl: process.env.DATABASE_SSL === "disable" ? false : undefined });
  try {
    await client.connect();
  } catch {
    return t.skip("base injoignable");
  }
  const schema = `essai_lot4_${process.pid}`;
  try {
    await client.query(`CREATE SCHEMA ${schema}`);
    await client.query(`SET search_path TO ${schema}`);
    for (const i of SCHEMA.filter((x) => !/REVOKE|ROW LEVEL SECURITY/.test(x))) await client.query(i);
    const agents: number[] = [];
    for (let i = 1; i <= 4; i++) {
      agents.push((await client.query(`INSERT INTO agents (identifiant) VALUES ($1) RETURNING id`, [`AG-90${i}`])).rows[0].id);
    }
    const alea = hasard(20261209);
    const choisir = <T,>(l: readonly T[]): T => l[Math.floor(alea() * l.length)];
    const NOTES = [0, 0.25, 0.5, 1, 1 / 3, 2 / 3, 0.75, 0.2];
    const STATUTS = ["emis", "vise_tuteur", "clos", "annule"] as const;
    const attendus = new Map<string, { brut: string; retenu: string; score: number; etape: string }>();
    for (let k = 0; k < 400; k++) {
      const n = 3 + Math.floor(alea() * 12);
      const detail = Array.from({ length: n }, (_, i) => {
        const max = choisir([undefined, 1, 1, 0.5, 2]);
        const note = Math.min(choisir(NOTES) * (max ?? 1), max ?? 1);
        return {
          questionId: `q${i}`,
          note,
          ...(max === undefined ? {} : { max }),
          eliminatoire: alea() < 0.08,
          correct: note === (max ?? 1),
        };
      });
      const bareme = choisir([
        undefined,
        { bande: { mode: "question", points: 5 } },
        { bande: { mode: "demi_question", points: 5 } },
        { bande: { mode: "fixe", points: choisir([2.5, 5, 10]) } },
        {},
      ]);
      const resultat = {
        moduleId: `m${k % 3}`,
        moduleTitre: `Module ${k % 3}`,
        seuilReussite: choisir([70, 80, 85]),
        ...(alea() < 0.8 ? { minQuestions: choisir([5, 8, 10]) } : {}),
        ...(bareme ? { bareme } : {}),
        verdict: "acquis",
        score: 0,
        horodatageIso: `2026-11-${String(1 + (k % 28)).padStart(2, "0")}T08:00:${String(k % 60).padStart(2, "0")}.000Z`,
        detail,
      };
      const exclusions = choisir([null, [], [{ questionId: "q0", motif: "retirée", le: "2026-12-01T00:00:00Z" }], [{ questionId: "q1", motif: "retirée", le: "x" }, { questionId: "q2", motif: "retirée", le: "x" }]]);
      const arbitrage = alea() < 0.4 ? { verdict: choisir(["acquis", "non_acquis"]), motif: "m", role_session: "tuteur", libelle_session: "T", le: "x", score: 0, verdictBrut: "indetermine" } : null;
      const statut = choisir(STATUTS);
      const id = `r${String(k).padStart(4, "0")}`;
      // Des émissions au même instant, pour éprouver le départage par l'identifiant.
      const emisLe = new Date(Date.UTC(2026, 10, 1) + Math.floor(k / 3) * 3_600_000).toISOString();
      await client.query(
        `INSERT INTO rapports (id, numero, module_id, module_titre, agent_id, agent_identifiant, resultat, empreinte, statut, emis_le, arbitrage, exclusions)
         VALUES ($1, $2, $3, $4, $5, $6, $7::jsonb, $8, $9, $10, $11::jsonb, $12::jsonb)`,
        [id, `RAP-2026-${String(k + 1).padStart(4, "0")}`, resultat.moduleId, resultat.moduleTitre, agents[k % 4], `AG-90${(k % 4) + 1}`,
          JSON.stringify(resultat), EMPREINTE, statut, emisLe, arbitrage ? JSON.stringify(arbitrage) : null, exclusions ? JSON.stringify(exclusions) : null],
      );
      const { decision, verdictFinal } = decisionEnregistree({ resultat: resultat as never, arbitrage: arbitrage as never, exclusions: exclusions as never });
      attendus.set(id, {
        brut: decision.verdictBrut,
        retenu: verdictFinal,
        score: decision.score,
        etape: etapeRapport({ statut, verdictBrut: decision.verdictBrut, arbitre: Boolean(arbitrage) }),
      });
    }
    // 1. Verdict, score et étape : la page et la base disent la même chose, rapport par rapport.
    const lus = await client.query(
      `SELECT r.id, dr.verdict_brut, dr.score, ${VERDICT_RETENU_RAPPORT} AS retenu, ${ETAPE_RAPPORT} AS etape
       FROM rapports r ${DECISION_RAPPORT}`,
    );
    assert.equal(lus.rows.length, 400);
    const vus = new Set<string>();
    for (const l of lus.rows) {
      const a = attendus.get(l.id)!;
      vus.add(a.brut);
      assert.deepEqual({ brut: l.verdict_brut, retenu: l.retenu, score: Number(l.score), etape: l.etape }, a, l.id);
    }
    assert.deepEqual([...vus].sort(), ["acquis", "indetermine", "non_acquis", "non_concluant"], "les quatre verdicts éprouvés");

    // 2. La liste paginée (requêtes de `lib/rapports.ts`) : chaque rapport retenu une fois, dans l'ordre.
    const source = readFileSync("lib/rapports.ts", "utf8");
    const filtres = gabarit(source, "RAPPORTS_FILTRES", FRAGMENTS);
    const colonnes = /const COLONNES_RAPPORT = `([\s\S]*?)`;/.exec(source)![1];
    const page = /`\$\{RAPPORTS_FILTRES\}\s*(SELECT \$\{COLONNES_RAPPORT\}[\s\S]*?LIMIT \$10)`/.exec(source)![1]
      .replace("${COLONNES_RAPPORT}", colonnes)
      .replace('${INSTANT_CURSEUR("emis_le")}', INSTANT_CURSEUR("emis_le"));
    const parcourir = async (etape: string | null, verdict: string | null, taille: number) => {
      const ids: string[] = [];
      let curseur: { le: string; cle: string } | null = null;
      for (let garde = 0; garde < 1000; garde++) {
        const r = await client.query(`${filtres} ${page}`, [null, null, null, null, null, etape, verdict, curseur?.le ?? null, curseur?.cle ?? null, taille + 1]);
        const lignes = r.rows.slice(0, taille);
        ids.push(...lignes.map((x: { id: string }) => x.id));
        if (r.rows.length <= taille) break;
        const d = lignes[lignes.length - 1];
        // Le curseur fait l'aller-retour par l'adresse.
        curseur = lireCurseur(ecrireCurseur({ le: d.curseur, cle: d.id }));
        assert.ok(curseur, "curseur relu");
      }
      const total = (await client.query(`${filtres} SELECT COUNT(*)::int AS n FROM retenus`, [null, null, null, null, null, etape, verdict])).rows[0].n;
      return { ids, total };
    };
    const tri = (await client.query(`SELECT id FROM rapports ORDER BY emis_le DESC, id DESC`)).rows.map((x: { id: string }) => x.id);
    assert.equal(tri.length, 400);
    for (const [etape, verdict] of [[null, null], [null, "acquis"], ["a_arbitrer", null], ["a_viser_tuteur", "non_acquis"], ["clos", "indetermine"]] as const) {
      const attendu = tri.filter((id) => (!etape || attendus.get(id)!.etape === etape) && (!verdict || attendus.get(id)!.retenu === verdict));
      const { ids, total } = await parcourir(etape, verdict, 7);
      assert.deepEqual(ids, attendu, `pages : ${etape} / ${verdict}`);
      assert.equal(total, attendu.length, `total : ${etape} / ${verdict}`);
    }
    // Question 143 : le tutorat lit désormais ces pages. La liste des 300 qu'il lisait (`listerRapports`, retirée de
    // `lib/rapports.ts`, recopiée ici telle qu'elle était) n'avait aucune restriction de rôle ni de périmètre : sous
    // les mêmes filtres, les pages retiennent exactement les mêmes rapports — ni un de plus, ni un de moins.
    const LISTE_DES_300 = `SELECT id FROM rapports
     WHERE ($1::text IS NULL OR statut = $1)
       AND ($2::text IS NULL OR module_id = $2)
       AND ($3::text IS NULL OR numero ILIKE $3 OR agent_identifiant ILIKE $3)
       AND ($4::date IS NULL OR emis_le >= ($4::date::timestamp AT TIME ZONE 'Europe/Paris'))
       AND ($5::date IS NULL OR emis_le < (($5::date + 1)::timestamp AT TIME ZONE 'Europe/Paris'))
     ORDER BY emis_le DESC LIMIT 300`;
    const toutesLesPages = async (f: { statut: string | null; module: string | null; q: string | null; du: string | null; au: string | null }) => {
      const ids: string[] = [];
      let curseur: { le: string; cle: string } | null = null;
      for (let garde = 0; garde < 1000; garde++) {
        const r: { rows: { id: string; curseur: string }[] } = await client.query(`${filtres} ${page}`, [f.module, f.q, f.du, f.au, f.statut, null, null, curseur?.le ?? null, curseur?.cle ?? null, 101]);
        const lignes = r.rows.slice(0, 100);
        ids.push(...lignes.map((x) => x.id));
        if (r.rows.length <= 100) break;
        const d = lignes[lignes.length - 1];
        curseur = { le: d.curseur, cle: d.id };
      }
      return ids;
    };
    for (const f of [
      { statut: "emis", module: null, q: null, du: null, au: null },
      { statut: "vise_tuteur", module: "m1", q: null, du: null, au: null },
      { statut: null, module: "m2", q: "%AG-902%", du: null, au: null },
      { statut: "clos", module: null, q: null, du: "2026-11-03", au: "2026-11-10" },
      { statut: "annule", module: "m0", q: "%RAP-2026-0%", du: "2026-11-01", au: null },
    ]) {
      const avant = (await client.query(LISTE_DES_300, [f.statut, f.module, f.q, f.du, f.au])).rows.map((x: { id: string }) => x.id);
      assert.ok(avant.length > 0 && avant.length < 300, `filtre éprouvé sous le plafond : ${JSON.stringify(f)} (${avant.length})`);
      const pages = await toutesLesPages(f);
      assert.deepEqual([...pages].sort(), [...avant].sort(), `mêmes rapports que la liste des 300 : ${JSON.stringify(f)}`);
    }
    // Sans filtre, la liste des 300 s'arrêtait aux plus récents ; les pages vont jusqu'au plus ancien.
    const sansFiltre = { statut: null, module: null, q: null, du: null, au: null };
    const anciens = (await client.query(LISTE_DES_300, [null, null, null, null, null])).rows.map((x: { id: string }) => x.id);
    const parPages = await toutesLesPages(sansFiltre);
    assert.equal(anciens.length, 300);
    assert.equal(parPages.length, 400, "les pages lisent tous les rapports");
    assert.ok(anciens.every((id: string) => parPages.includes(id)), "rien de ce que lisait le tutorat ne disparaît");

    // Un curseur hors de toute ligne rend une page vide, sans erreur.
    const vide = await client.query(`${filtres} ${page}`, [null, null, null, null, null, null, null, "1990-01-01T00:00:00.000000Z", "a", 8]);
    assert.equal(vide.rows.length, 0);

    // 3. L'écran « Tests » (requête de `lib/tests-db.ts`).
    await client.query(`DELETE FROM rapports`);
    const [a1, a2] = agents;
    const evaluation = (agent: number, horo: string, verdict: string, score: number) =>
      client.query(
        `INSERT INTO progression (agent_id, module_id, nature, resultat, score, verdict) VALUES ($1, 'm1', 'evaluation', $2::jsonb, $3, $4)`,
        [agent, JSON.stringify({ moduleTitre: "Module 1", horodatageIso: horo, verdict, score }), score, verdict],
      );
    const rapport = (id: string, agent: number, horo: string, statut: string, emisLe: string) =>
      client.query(
        `INSERT INTO rapports (id, numero, module_id, module_titre, agent_id, agent_identifiant, resultat, empreinte, statut, emis_le)
         VALUES ($1, $1, 'm1', 'Module 1', $2, $7, $3::jsonb, $4, $5, $6)`,
        [id, agent, JSON.stringify({ horodatageIso: horo, seuilReussite: 80, minQuestions: 2, bareme: { bande: { mode: "fixe", points: 0 } }, verdict: "acquis", detail: [{ questionId: "a", note: 1, correct: true }, { questionId: "b", note: 1, correct: true }] }), EMPREINTE, statut, emisLe, `AG-${agent}`],
      );
    await evaluation(a1, "h1", "acquis", 90); // émise, rapport en circuit (et un annulé avant)
    await rapport("annule-h1", a1, "h1", "annule", "2026-12-01T09:00:00Z");
    await rapport("emis-h1", a1, "h1", "emis", "2026-12-01T10:00:00Z");
    await evaluation(a1, "h2", "non_acquis", 40); // non émise : verdict brut
    await evaluation(a1, "h3", "acquis", 95); // seul rapport annulé : montré, étape annulé
    await rapport("annule-h3", a1, "h3", "annule", "2026-12-02T10:00:00Z");
    await rapport("sans-trace", a2, "h9", "clos", "2026-12-03T10:00:00Z"); // agent non rattaché
    await client.query(`INSERT INTO progression (agent_id, module_id, nature, resultat, score) VALUES ($1, 'm1', 'entrainement', '{"justes":1,"total":2}', 50)`, [a1]);
    const tests = gabarit(readFileSync("lib/tests-db.ts", "utf8"), "TESTS", FRAGMENTS);
    const lireTests = async (nature: string | null, etape: string | null = null) =>
      (await client.query(`${tests} SELECT cle, nature, verdict, sorte_verdict, etape, rapport_id FROM retenus ORDER BY cle`, [nature, null, null, null, null, null, etape])).rows;
    const evaluations = await lireTests(null);
    assert.equal(evaluations.length, 4, "trois évaluations conservées et un rapport sans trace, une fois chacun");
    const parRapport = Object.fromEntries(evaluations.map((x) => [x.rapport_id ?? `brut-${x.verdict}`, x]));
    assert.deepEqual([parRapport["emis-h1"].sorte_verdict, parRapport["emis-h1"].etape], ["retenu", "a_viser_tuteur"], "le rapport en circuit plutôt que l'annulé");
    assert.deepEqual([parRapport["brut-non_acquis"].sorte_verdict, parRapport["brut-non_acquis"].etape], ["brut", "non_emis"]);
    assert.equal(parRapport["annule-h3"].etape, "annule", "annulé montré");
    assert.deepEqual([parRapport["sans-trace"].cle, parRapport["sans-trace"].etape], ["rsans-trace", "clos"], "rapport sans trace");
    assert.ok(evaluations.every((x) => x.nature === "evaluation"), "pas d'entraînement sans le filtre Nature");
    const entrainements = await lireTests("entrainement");
    assert.deepEqual(entrainements.map((x) => [x.nature, x.verdict, x.etape]), [["entrainement", null, null]]);
    assert.deepEqual((await lireTests(null, "non_emis")).map((x) => x.verdict), ["non_acquis"]);
  } finally {
    await client.query(`DROP SCHEMA IF EXISTS ${schema} CASCADE`).catch(() => undefined);
    await client.end();
  }
});
