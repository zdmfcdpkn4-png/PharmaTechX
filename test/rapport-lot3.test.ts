import { BAREME_DEFAUT } from "../content/bareme";
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { construireRapport, etatPastille, LONGUEUR_EMPREINTE_COURTE, type ResultatRapport } from "../lib/rapport";
import { jourDeParis, miseEnServiceAEmission, miseEnServiceDuRapport } from "../lib/statut";
import { mentionDePreuve } from "../lib/mention";
import { SCHEMA } from "../lib/schema";

/**
 * Lot 3 de l'audit des quatre chantiers (rapports, 09/12/2026) : page 1 de
 * synthèse et annexe (questions 111, 114, 119, 125), empreinte entière une
 * fois (124), synthèse commune d'un rapport de session (131), aucune mention
 * de version de modèle (135), statut d'essai scellé à l'émission (136).
 */

const EMPREINTE = "0123456789abcdef".repeat(4);

function question(i: number, o: Partial<ResultatRapport["detail"][number]> = {}): ResultatRapport["detail"][number] {
  return {
    questionId: `q${i}`, enonce: `Énoncé ${i}`, type: "QCM", situation: null, note: 1, discordances: 0, nonJugees: 0,
    correct: true, eliminatoire: false, reservee: false, choixApprenant: ["B"], reponsesAttendues: ["B"],
    justification: "Parce que.", sources: [i % 2 ? "Source impaire" : "Source paire"], ...o,
  };
}

const resultat: ResultatRapport = {
  moduleId: "comportement-zac",
  moduleTitre: "Comportement et habillage en ZAC",
  critereId: "B1-01",
  seuilReussite: 80,
  pointsObtenus: 3.5,
  pointsTotal: 5,
  score: 70,
  echecEliminatoire: true,
  reussi: false,
  verdict: "non_acquis",
  bande: 20,
  bandeBasse: 60,
  bandeHaute: 99,
  concluant: true,
  minQuestions: 5,
  bareme: BAREME_DEFAUT,
  horodatage: "9 décembre 2026 à 10:42",
  horodatageIso: "2026-12-09T09:42:00.000Z",
  tirage: "Habilitation · 5 questions",
  jeton: "x",
  tentative: 1,
  fiches: [],
  jugement: { par: "Tutorat · Tuteur test", role: "tuteur", le: "2026-12-09T09:41:00.000Z" },
  detail: [
    question(1, { eliminatoire: true }),
    question(2, { reservee: true, obligatoire: true }),
    question(3, { type: "QIM", note: 0.5, correct: false, discordances: 1 }),
    question(4, { note: 0, correct: false, eliminatoire: true }),
    question(5, { note: 0, correct: false }),
  ],
};

const visas = [
  { qualite: "apprenant" as const, signataire: "AG-007", date: "9 décembre 2026 à 10:44", commentaire: "Atteste avoir lu le module et passé l'évaluation dans les conditions décrites." },
  { qualite: "tuteur" as const, signataire: "Tutorat · Tuteur test", date: "9 décembre 2026 à 14:10" },
];

const individuel = () =>
  construireRapport({ identifiant: "AG-007", nom: "", qualite: "", parcours: "" }, [resultat], {
    numero: "RAP-2026-0042",
    empreinte: EMPREINTE,
    visas,
    conservation: "pseudonyme",
    miseEnService: "2026-10-01",
    procedure: "PR-01",
  });

/** Page 1 : ce qui précède la table de l'annexe ; annexe : ce qui la suit. */
function parts(html: string): { page1: string; annexe: string } {
  const i = html.indexOf('<table class="page annexe">');
  assert.ok(i > 0, "une annexe suit la page 1");
  return { page1: html.slice(0, i), annexe: html.slice(i) };
}

const compter = (texte: string, motif: string) => texte.split(motif).length - 1;

test("question 111 : page 1 de synthèse (en-tête, statut, décision, identification, pastilles, visas, empreinte), puis l'annexe sur une page neuve", () => {
  const html = individuel();
  const { page1, annexe } = parts(html);
  // Ordre de la page 1.
  const ordre = [
    'class="entete-page"',
    "Comportement et habillage en ZAC",
    "Preuve de l'étape 2 seulement",
    'class="verdict"',
    'class="ident"',
    'class="pastilles"',
    'class="legende-pastilles"',
    "Objet du visa",
    "Empreinte SHA-256 du résultat scellé",
  ].map((m) => page1.indexOf(m));
  assert.ok(ordre.every((n) => n >= 0), `éléments de la page 1 : ${ordre.join(", ")}`);
  assert.deepEqual([...ordre].sort((a, b) => a - b), ordre, "dans l'ordre de la décision");
  // Une pastille par question, mot et symbole ; la marque éliminatoire, réservée, obligatoire.
  assert.equal(compter(page1, '<li class="pastille'), 5);
  assert.ok(page1.includes("✓ juste") && page1.includes("½ partiel") && page1.includes("✗ faux") && page1.includes("✗ élim."));
  assert.ok(page1.includes("<sup>E</sup>") && page1.includes("<sup>RO</sup>"));
  assert.ok(page1.includes("Échec sur une question éliminatoire : n° 4."));
  // L'identification sur deux lignes.
  assert.equal(compter(page1.slice(page1.indexOf('class="ident"'), page1.indexOf("</table>", page1.indexOf('class="ident"'))), "<tr>"), 2);
  // Les lignes scellées et le tableau par question passent en annexe.
  assert.ok(!page1.includes("Synthèse par question") && annexe.includes("Synthèse par question"));
  assert.ok(!page1.includes("jugés par") && annexe.includes("Caches des schémas à découvrir jugés par"));
  assert.ok(!page1.includes("Fiche de synthèse") && annexe.includes("Aucune fiche de synthèse validée"));
  assert.ok(!page1.includes("Barème appliqué") && annexe.includes("Barème appliqué"));
  // Saut de page forcé avant l'annexe, à l'impression.
  assert.match(html, /table\.annexe \{[^}]*break-before: page/);
  // Règle de repli : visas et empreinte ensemble, jamais séparés.
  assert.match(html, /\.bloc-visas[^{]*\{ break-inside: avoid; \}/);
});

test("question 114 : annexe compacte — tout gardé, sources par numéro, corps en 9,5 pt, métadonnées sur deux colonnes", () => {
  const { annexe } = parts(individuel());
  assert.equal(compter(annexe, '<div class="detail"'), 5, "le détail de chaque question reste");
  assert.ok(annexe.includes("<dt>Source</dt><dd>[1]</dd>") && annexe.includes("<dt>Source</dt><dd>[2]</dd>"));
  assert.ok(!annexe.includes("Source : "), "la source n'est plus répétée en toutes lettres sous la question");
  assert.equal(compter(annexe, "<li>Source impaire</li>") + compter(annexe, "<li>Source paire</li>"), 2, "liste finale, chaque source une fois");
  assert.ok(annexe.indexOf("<li>Source impaire</li>") < annexe.indexOf("<li>Source paire</li>"), "numérotée dans l'ordre d'apparition");
  const html = individuel();
  assert.match(html, /\.annexe \{ font-size: 9\.5pt;/);
  assert.match(html, /\.meta \{ display: grid; grid-template-columns: 1fr 1fr;/);
  assert.ok(annexe.includes("<dt>Format</dt><dd>QCM · réservée · obligatoire</dd>"));
});

test("question 119 : une phrase de statut, objets de visa courts, légende au lieu de la notice, conservation et numéro une fois", () => {
  const html = individuel();
  const { page1, annexe } = parts(html);
  assert.equal(compter(html, "Preuve de l'étape 2 seulement, ne vaut pas habilitation (chapitre IV de la fiche)"), 1);
  assert.ok(!html.includes("Il documente la seule étape 2"), "encadré retiré");
  assert.ok(!html.includes("Le visa du pharmacien responsable ne prononce pas l'habilitation"), "note sous les visas retirée");
  assert.ok(!html.includes("Chaque justification renvoie au texte applicable"), "notice du détail retirée");
  assert.ok(page1.includes("Prend connaissance du résultat</td>") && page1.includes("Réception de la preuve</td>"));
  assert.ok(page1.includes("Atteste avoir lu le module et passé l'évaluation dans les conditions décrites."), "attestation imprimée telle qu'elle est enregistrée");
  // La légende explique éliminatoire, réservée et obligatoire.
  const legende = page1.slice(page1.indexOf('class="legende-pastilles"'));
  assert.match(legende, /éliminatoire : une erreur invalide le critère/);
  assert.match(legende, /réservée à l'évaluation, jamais posée en entraînement/);
  assert.match(legende, /obligatoire, posée à chaque évaluation qui peut conclure/);
  // Conservation une fois, en annexe ; numéro une fois en tête de page 1.
  assert.equal(compter(html, "Rapport enregistré par l'application"), 1);
  assert.ok(annexe.includes("Rapport enregistré par l'application"));
  const tete = page1.slice(page1.indexOf('class="entete-page"'), page1.indexOf('class="verdict"'));
  assert.equal(compter(tete, "RAP-2026-0042"), 1, "numéro écrit une seule fois en tête");
});

test("question 124 : empreinte entière une fois, en page 1 sous les visas ; 12 caractères dans les visas et le pied", () => {
  const html = individuel();
  const { page1 } = parts(html);
  assert.equal(LONGUEUR_EMPREINTE_COURTE, 12);
  assert.equal(compter(html, EMPREINTE), 1, "une seule fois en entier");
  assert.ok(page1.indexOf(EMPREINTE) > page1.indexOf("Objet du visa"), "sous les visas");
  assert.match(page1, new RegExp(`Empreinte SHA-256 du résultat scellé : <span class="mono">${EMPREINTE}</span>`));
  const courte = EMPREINTE.slice(0, 12);
  // Toute autre occurrence : exactement 12 caractères (deux visas signés, le pied de la page 1 et celui de l'annexe).
  const autres = html.replaceAll(EMPREINTE, "");
  assert.equal(compter(autres, courte), 4);
  assert.equal(compter(autres, EMPREINTE.slice(0, 13)), 0, "jamais plus de 12 caractères hors de la page 1");
  assert.ok(autres.includes(`visa électronique · <span class="mono">${courte}</span>`));
  assert.ok(autres.includes(`empreinte ${courte}</span>`));
});

test("question 125 : en-tête complet en page 1, une ligne en annexe ; pied réduit au statut et au numéro sur chaque page", () => {
  const html = individuel();
  const { page1, annexe } = parts(html);
  assert.ok(page1.includes('<img class="pharmaco-p"') && page1.includes("Rapport d'évaluation des connaissances — fiche d'habilitation, chapitre III"));
  assert.ok(!page1.includes("<thead><tr><td>"), "la page 1 ne répète pas d'en-tête");
  const enteteAnnexe = annexe.slice(annexe.indexOf("<thead>"), annexe.indexOf("</thead>"));
  assert.ok(enteteAnnexe.includes("<strong>Annexe — RAP-2026-0042</strong>") && enteteAnnexe.includes("édité le"));
  assert.ok(!enteteAnnexe.includes("chapitre III") && !enteteAnnexe.includes("pharmaco-p"), "une ligne, logos réduits");
  assert.match(html, /\.entete-annexe img\.hdv \{ height: 14px; \}/);
  // Le pied, porteur du statut, est dans la page 1 et répété en annexe ; il ne porte que statut, numéro, empreinte courte.
  const pied = '<strong>Document qualité — preuve de l\'étape 2</strong> · <span class="mono">RAP-2026-0042</span>';
  assert.ok(page1.includes(`<tfoot><tr><td><div class="pied-page">\n      <span>${pied}`));
  assert.ok(annexe.includes(`<tfoot><tr><td><div class="pied-page">\n      <span>${pied}`));
  assert.ok(!html.includes("Dates à l'horloge du serveur, heure de Paris.</span>"), "plus de phrase de conservation au pied");
});

test("pastilles : le mot porte l'état, exclue barrée, éliminatoire en échec distinguée", () => {
  const q = resultat.detail;
  assert.equal(etatPastille(q[0], false), "juste");
  assert.equal(etatPastille(q[2], false), "partiel");
  assert.equal(etatPastille(q[3], false), "elim");
  assert.equal(etatPastille(q[4], false), "faux");
  assert.equal(etatPastille(q[3], true), "exclue", "une question exclue ne compte plus, même éliminatoire");
  const html = construireRapport({ nom: "", qualite: "", parcours: "" }, [resultat], {
    decision: {
      decision: {
        nbQuestions: 4, nbExclues: 1, pointsObtenus: 3.5, pointsTotal: 4, score: 88, seuil: 80, bande: 25,
        bandeBasse: 55, bandeHaute: 100, echecEliminatoire: false, concluant: false, minQuestions: 5, verdictBrut: "non_concluant",
      },
      verdictFinal: "non_concluant",
      exclusions: [{ questionId: "q4", motif: "question retirée de la banque après signalement" }],
    },
  });
  assert.ok(html.includes('<li class="pastille p-exclue"><span class="n">4<sup>E</sup></span><span class="m"><s>exclue</s></span></li>'));
  assert.ok(html.includes("1 question exclue du calcul (n° 4, retirée de la banque après signalement)"));
});

test("question 131 : rapport de session à plusieurs critères — une synthèse commune, une zone de signatures, puis une annexe par critère", () => {
  const b = { ...resultat, moduleId: "hygiene", moduleTitre: "Hygiène des mains", critereId: "B1-02" };
  const c = { ...resultat, moduleId: "isolateur", moduleTitre: "Transfert vers l'isolateur", critereId: "B2-04", reservees: { posees: 1, disponibles: 3 } };
  const html = construireRapport({ nom: "", qualite: "", parcours: "Intégration" }, [resultat, b, c], { conservation: "aucune" });
  const { page1, annexe } = parts(html);
  assert.ok(page1.includes("<h1>Rapport de session — 3 critères</h1>"));
  assert.equal(compter(page1, '<section class="critere-synthese">'), 3, "chaque critère dans la synthèse commune");
  for (const [l, t] of [["A", "Critère B1-01 — Comportement"], ["B", "Critère B1-02 — Hygiène"], ["C", "Critère B2-04 — Transfert"]]) {
    assert.ok(page1.includes(`<h2>${l}. ${t}`), `synthèse ${l}`);
  }
  assert.equal(compter(page1, 'class="pastilles"'), 3, "une rangée de pastilles par critère");
  assert.equal(compter(page1, 'class="cadre-compact"'), 3, "verdict, score et seuil par critère");
  assert.equal(compter(html, "Objet du visa"), 1, "une seule zone de signatures");
  assert.equal(compter(page1, 'class="legende-pastilles"'), 1, "une seule légende");
  assert.equal(compter(html, "Preuve de l'étape 2 seulement"), 1);
  // Annexes à la suite, chacune titrée par son critère, chacune sur une page neuve après la première.
  const titres = ["Annexe A — critère B1-01", "Annexe B — critère B1-02", "Annexe C — critère B2-04"].map((t) => annexe.indexOf(t));
  assert.ok(titres.every((n) => n > 0) && titres[0] < titres[1] && titres[1] < titres[2]);
  assert.equal(compter(annexe, '<section class="annexe-critere nouvelle-page">'), 2);
  assert.equal(compter(annexe, "Synthèse par question"), 3);
  // Les réservées d'un critère, hors de la synthèse commune, en tête de son annexe.
  assert.ok(!page1.includes("réservée à l’évaluation sur") && annexe.includes("1 question réservée à l’évaluation sur 3"));
  // Un seul critère : la page 1 individuelle, sans synthèse commune.
  const seul = construireRapport({ nom: "", qualite: "", parcours: "" }, [resultat]);
  assert.equal(compter(seul, '<section class="critere-synthese">'), 0);
  assert.ok(seul.includes("Annexe — détail du critère B1-01"));
});

test("question 135 : aucune mention de version du modèle de rapport, un seul rendu", () => {
  const actuel = individuel();
  // Un rapport « ancien » (sans procédure scellée, sans réservées ni justifications) sort au même modèle.
  const ancien = construireRapport({ identifiant: "AG-007", nom: "", qualite: "", parcours: "" }, [{ ...resultat, fiches: undefined, jugement: undefined }], {
    numero: "RAP-2026-0001",
    empreinte: EMPREINTE,
    conservation: "pseudonyme",
  });
  for (const html of [actuel, ancien]) {
    assert.doesNotMatch(html, /mod[èe]le de rapport|version du mod[èe]le|gabarit|rapport\/\d/i);
    assert.doesNotMatch(html.replace(/<style>[\s\S]*<\/style>/, ""), /\bversion\b/i);
    assert.ok(html.includes('<table class="page page1">') && html.includes('<table class="page annexe">'));
  }
  const source = readFileSync("lib/rapport.ts", "utf8");
  assert.doesNotMatch(source, /modeleRapport|versionModele|ancienRendu/, "aucun second chemin de rendu");
});

test("question 136 : statut scellé à l'émission — règle de repli pour les rapports déjà émis, à l'heure de Paris", () => {
  assert.equal(jourDeParis("2026-09-30T21:59:59.000Z"), "2026-09-30");
  assert.equal(jourDeParis("2026-09-30T22:00:00.000Z"), "2026-10-01", "minuit à Paris, heure d'été");
  assert.equal(jourDeParis("2026-12-31T23:30:00.000Z"), "2027-01-01", "heure d'hiver");
  assert.equal(jourDeParis("illisible"), null);
  // Émission : la mise en service s'applique à partir de son jour.
  assert.equal(miseEnServiceAEmission("2026-09-30T21:30:00.000Z", "2026-10-01"), null);
  assert.equal(miseEnServiceAEmission("2026-09-30T22:30:00.000Z", "2026-10-01"), "2026-10-01");
  assert.equal(miseEnServiceAEmission("2026-11-02T10:00:00.000Z", null), null);
  // Valeur scellée : elle seule compte, quel que soit MISE_EN_SERVICE du moment.
  assert.equal(miseEnServiceDuRapport("", "2026-11-02 10:00:00+00", "2026-10-01"), null, "émis en essai, reste en essai");
  assert.equal(miseEnServiceDuRapport("2026-10-01", "2026-11-02 10:00:00+00", null), "2026-10-01", "émis en service, le reste");
  assert.equal(miseEnServiceDuRapport("2026-10-01", "2026-11-02 10:00:00+00", "2027-01-15"), "2026-10-01");
  // Repli : rapport d'avant le scellement (NULL), déduit de sa date d'émission.
  assert.equal(miseEnServiceDuRapport(null, "2026-09-20 08:00:00+00", "2026-10-01"), null, "émis avant : phase d'essai");
  assert.equal(miseEnServiceDuRapport(null, "2026-10-01 05:00:00+00", "2026-10-01"), "2026-10-01", "émis le jour même : en service");
  assert.equal(miseEnServiceDuRapport(null, "2026-11-02 10:00:00+00", null), null);
  // Le rapport et la mention lisent la même valeur.
  const essai = miseEnServiceDuRapport("", "2026-11-02 10:00:00+00", "2026-10-01");
  const html = construireRapport({ identifiant: "AG-007", nom: "", qualite: "", parcours: "" }, [resultat], { miseEnService: essai, conservation: "pseudonyme" });
  assert.ok(html.includes("Phase d'essai : ce rapport ne vaut pas preuve.") && !html.includes("Document qualité"));
  const m = mentionDePreuve({ numero: "RAP-2026-0001", moduleTitre: "M", emisLe: "2026-11-02T10:00:00Z", statut: "clos", score: 90, verdict: "acquis" }, { miseEnService: essai });
  assert.ok("texte" in m && m.texte.startsWith("Phase d'essai — ne vaut pas preuve — "));
});

test("question 136 : le rendu, la mention et les écrans de l'administration lisent le statut scellé, jamais MISE_EN_SERVICE seul", () => {
  for (const f of ["app/admin/rapports/[id]/rendu.ts", "app/admin/rapports/[id]/page.tsx", "app/admin/rapports/page.tsx"]) {
    const source = readFileSync(f, "utf8");
    assert.match(source, /miseEnServiceDuRapport\(r\.mise_en_service, r\.emis_le,/, f);
    assert.doesNotMatch(source, /miseEnService: (miseEnService\(\)|enService) ?[,}]/, `${f} : plus de lecture du moment`);
  }
  const emission = readFileSync("lib/rapports.ts", "utf8");
  assert.match(emission, /procedure_reference, mise_en_service\)/, "colonne écrite à l'émission");
  assert.match(readFileSync("app/actions-rapports.ts", "utf8"), /miseEnService: miseEnService\(\),/);
});

test("question 136 : migration idempotente, sans valeur par défaut qui réécrirait les rapports déjà émis", () => {
  const ajouts = SCHEMA.filter((i) => /ALTER TABLE rapports ADD COLUMN IF NOT EXISTS mise_en_service\b/.test(i));
  assert.deepEqual(ajouts, ["ALTER TABLE rapports ADD COLUMN IF NOT EXISTS mise_en_service TEXT DEFAULT NULL"]);
  const position = SCHEMA.indexOf(ajouts[0]);
  assert.ok(position > SCHEMA.findIndex((i) => i.includes("CREATE TABLE IF NOT EXISTS rapports")));
  assert.ok(position < SCHEMA.findIndex((i) => i.includes("ENABLE ROW LEVEL SECURITY")));
});

/**
 * Preuve sur une vraie base, si `DATABASE_URL` désigne une base locale (jamais
 * une base distante) : dans un schéma jetable, un rapport émis avant la migration
 * garde sa ligne telle quelle (NULL, même emplacement, même fichier de table),
 * le schéma rejoué deux fois ne change rien, et la règle SQL de l'émission
 * donne le même statut que `miseEnServiceAEmission`.
 */
test("question 136 : sur une base réelle, migration rejouée sans réécriture et règle SQL identique à la règle du rendu", async (t) => {
  const url = process.env.DATABASE_URL;
  if (!url) return t.skip("DATABASE_URL absente");
  // Jamais ailleurs que sur une base locale : le test crée puis supprime un schéma.
  if (!["localhost", "127.0.0.1", "[::1]"].includes(new URL(url).hostname)) return t.skip("base non locale : test non joué");
  const { Client } = await import("pg");
  const client = new Client({ connectionString: url, ssl: process.env.DATABASE_SSL === "disable" ? false : undefined });
  try {
    await client.connect();
  } catch {
    return t.skip("base injoignable");
  }
  const schema = `essai_lot3_${process.pid}`;
  try {
    await client.query(`CREATE SCHEMA ${schema}`);
    await client.query(`SET search_path TO ${schema}`);
    const migration = "ALTER TABLE rapports ADD COLUMN IF NOT EXISTS mise_en_service TEXT DEFAULT NULL";
    for (const i of SCHEMA.filter((x) => x !== migration && !/REVOKE|ROW LEVEL SECURITY/.test(x))) await client.query(i);
    const agent = (await client.query(`INSERT INTO agents (identifiant) VALUES ('AG-901') RETURNING id`)).rows[0].id;
    await client.query(
      `INSERT INTO rapports (id, numero, module_id, module_titre, agent_id, agent_identifiant, resultat, empreinte, emis_le)
       VALUES ('ancien', 'RAP-2026-0001', 'm', 'M', $1, 'AG-901', '{}'::jsonb, $2, '2026-09-20T08:00:00Z')`,
      [agent, EMPREINTE],
    );
    const avant = (await client.query(`SELECT ctid::text, pg_relation_filenode('rapports') AS f FROM rapports`)).rows[0];
    for (let passe = 0; passe < 2; passe++) {
      for (const i of SCHEMA.filter((x) => !/REVOKE|ROW LEVEL SECURITY/.test(x))) await client.query(i);
    }
    const apres = (await client.query(`SELECT ctid::text, pg_relation_filenode('rapports') AS f, mise_en_service, empreinte FROM rapports`)).rows[0];
    assert.equal(apres.mise_en_service, null, "le rapport déjà émis n'a pas de valeur scellée : repli au rendu");
    assert.equal(apres.ctid, avant.ctid, "ligne non réécrite");
    assert.equal(apres.f, avant.f, "table non réécrite");
    assert.equal(apres.empreinte, EMPREINTE, "empreinte intacte");
    const colonnes = await client.query(
      `SELECT count(*)::int AS n FROM information_schema.columns WHERE table_schema = $1 AND table_name = 'rapports' AND column_name = 'mise_en_service'`,
      [schema],
    );
    assert.equal(colonnes.rows[0].n, 1);
    // La règle SQL de l'émission (lib/rapports.ts), NOW() remplacé par l'instant éprouvé.
    const source = readFileSync("lib/rapports.ts", "utf8");
    const regle = /CASE WHEN \$\{mes\}::text IS NULL[\s\S]*?ELSE '' END/.exec(source)?.[0];
    assert.ok(regle, "règle SQL trouvée");
    const sqlRegle = regle!.replaceAll("${mes}", "$1").replace("NOW()", "$2::timestamptz");
    for (const [instant, mes] of [
      ["2026-09-30T21:30:00Z", "2026-10-01"],
      ["2026-09-30T22:30:00Z", "2026-10-01"],
      ["2026-12-31T23:30:00Z", "2027-01-01"],
      ["2027-03-01T10:00:00Z", "2026-10-01"],
      ["2026-11-02T10:00:00Z", null],
    ] as const) {
      const r = await client.query(`SELECT ${sqlRegle} AS v`, [mes, instant]);
      assert.equal(r.rows[0].v, miseEnServiceAEmission(instant, mes) ?? "", `${instant} / ${mes}`);
    }
  } finally {
    await client.query(`DROP SCHEMA IF EXISTS ${schema} CASCADE`).catch(() => undefined);
    await client.end();
  }
});
