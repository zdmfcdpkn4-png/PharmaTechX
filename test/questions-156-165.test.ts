import { BAREME_DEFAUT } from "../content/bareme";
import { test } from "node:test";
import assert from "node:assert/strict";
import { mkdtempSync, readFileSync, readdirSync, rmSync, statSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { pathToFileURL } from "node:url";
import { NOTE_VISAS, construireRapport, type ResultatRapport } from "../lib/rapport";
import { libelleStatutService, miseEnServiceAEmission, miseEnServiceDuRapport, statutScelleAEmission } from "../lib/statut";
import { mentionDePreuve } from "../lib/mention";
import { COLONNES_REGISTRE, csvRegistre, jsonArchive, ligneRegistre, statutServiceDuRapport } from "../lib/registre";
import { SCHEMA } from "../lib/schema";
import type { RapportComplet } from "../lib/rapports";

/**
 * Questions 156 à 165 (09/12/2026). Réalisées : 156 (tests dans
 * `test/profil-impose.test.ts`), 158 sous la contrainte de 165, 160, 161, 163
 * et 164. Inchangées : 157, 159, 162.
 */

const EMPREINTE = "0123456789abcdef".repeat(4);

function question(i: number, o: Partial<ResultatRapport["detail"][number]> = {}): ResultatRapport["detail"][number] {
  return {
    questionId: `q${i}`, enonce: `Énoncé ${i}`, type: "QCM", situation: null, note: 1, discordances: 0, nonJugees: 0,
    correct: true, eliminatoire: false, reservee: false, choixApprenant: ["B"], reponsesAttendues: ["B"],
    justification: "Parce que.", sources: ["Source"], ...o,
  };
}

const resultat: ResultatRapport = {
  moduleId: "comportement-zac",
  moduleTitre: "Comportement et habillage en ZAC",
  critereId: "B1-01",
  seuilReussite: 80,
  pointsObtenus: 4,
  pointsTotal: 5,
  score: 80,
  echecEliminatoire: false,
  reussi: true,
  verdict: "acquis",
  bande: 10,
  bandeBasse: 70,
  bandeHaute: 89,
  concluant: true,
  minQuestions: 5,
  bareme: BAREME_DEFAUT,
  horodatage: "9 décembre 2026 à 10:42",
  horodatageIso: "2026-12-09T09:42:00.000Z",
  tirage: "Habilitation · 5 questions",
  jeton: "x",
  reservees: { posees: 2, disponibles: 5, dejaVues: 1 },
  detail: [question(1), question(2, { reservee: true }), question(3), question(4, { reservee: true }), question(5, { note: 0, correct: false })],
};

const visas = [
  { qualite: "apprenant" as const, signataire: "AG-007", date: "9 décembre 2026 à 10:44", commentaire: "Atteste avoir lu le module et passé l'évaluation dans les conditions décrites." },
  { qualite: "tuteur" as const, signataire: "Tutorat · Tuteur test", date: "9 décembre 2026 à 14:10" },
  { qualite: "pharmacien" as const, signataire: "Administrateur initial", date: "10 décembre 2026 à 09:05", signatureDataUri: "data:image/png;base64,AAAA" },
];

const LOGOS = { hdv: "data:image/png;base64,SERVICE", pharmaco: "data:image/png;base64,UNITE", pharmacoP: "data:image/png;base64,UNITEP" };

const individuel = (o: { miseEnService?: string | null } = {}) =>
  construireRapport({ identifiant: "AG-007", nom: "", qualite: "", parcours: "" }, [resultat], {
    numero: "RAP-2026-0042",
    empreinte: EMPREINTE,
    visas,
    conservation: "pseudonyme",
    miseEnService: "miseEnService" in o ? o.miseEnService : "2026-10-01",
    procedure: "PR-01",
    logos: LOGOS,
    dateEdition: new Date("2026-12-10T08:05:00Z"),
  });

function parts(html: string): { page1: string; annexe: string } {
  const i = html.indexOf('<table class="page annexe">');
  assert.ok(i > 0, "une annexe suit la page 1");
  return { page1: html.slice(0, i), annexe: html.slice(i) };
}

const compter = (texte: string, motif: string) => texte.split(motif).length - 1;

const rapportEnregistre = (o: Partial<RapportComplet> = {}): RapportComplet => ({
  id: "abc",
  numero: "RAP-2026-0042",
  module_id: "comportement-zac",
  module_titre: "Comportement et habillage en ZAC",
  critere_id: "B1-01",
  agent_id: 7,
  agent_identifiant: "AG-007",
  tirage: "Habilitation · 5 questions",
  resultat,
  empreinte: EMPREINTE,
  statut: "clos",
  emis_le: "2026-11-02 10:00:00+00",
  annule_motif: null,
  annule_le: null,
  arbitrage: null,
  exclusions: [],
  procedure_reference: "",
  mise_en_service: "2026-10-01",
  visas: [],
  ...o,
});

/**
 * `lib/sceau.ts` tel qu'il est dans le dépôt, sans sa garde « server-only »
 * (qui refuse tout chargement hors du serveur Next) : copié dans un dossier
 * jetable puis chargé. Le calcul éprouvé est celui du dépôt, octet pour octet.
 */
async function chargerSceau(): Promise<{ empreinte(v: unknown): string; canonique(v: unknown): string }> {
  const source = readFileSync("lib/sceau.ts", "utf8");
  assert.ok(source.startsWith('import "server-only";\n'), "garde attendue en tête de lib/sceau.ts");
  const dossier = mkdtempSync(join(tmpdir(), "sceau-"));
  const fichier = join(dossier, "sceau.ts");
  writeFileSync(fichier, source.replace('import "server-only";\n', ""));
  try {
    return await import(pathToFileURL(fichier).href);
  } finally {
    rmSync(dossier, { recursive: true, force: true });
  }
}

/**
 * Empreinte du résultat de démonstration, calculée avant les questions 156 à
 * 165 (HEAD 3f628cb) comme l'émission la calcule (`app/actions-rapports.ts` :
 * le résultat sans son jeton, plus l'identifiant d'agent). Si elle changeait,
 * aucun rapport déjà émis ne se vérifierait plus.
 */
const EMPREINTE_AVANT_LOT = "7a2ceeb6bb560e42214c337366257b300d5cfc9cd58d0f6a5f058983c06e9869";

async function empreinteDuResultat(): Promise<string> {
  const { empreinte } = await chargerSceau();
  const { jeton: _jeton, ...sansJeton } = resultat;
  void _jeton;
  return empreinte({ ...sansJeton, agent: "AG-007" });
}

// ─────────────────────────────────────────────── question 158, sous la contrainte de 165

test("question 158 (choix c) : à l'émission, la date renseignée est scellée telle quelle, quel que soit le jour ; sans date, phase d'essai", () => {
  assert.equal(statutScelleAEmission("2026-10-01"), "2026-10-01");
  assert.equal(statutScelleAEmission("2099-01-01"), "2099-01-01", "date future : « en service » scellé quand même");
  assert.equal(statutScelleAEmission(null), "", "sans date : phase d'essai");
  assert.equal(statutScelleAEmission("2026-13-45"), "2026-13-45", "valeur au bon format mais impossible : scellée telle quelle");
  // Ce que le rendu, la mention et le registre en lisent : « en service » dès qu'une date est scellée.
  for (const v of ["2026-10-01", "2099-01-01", "2026-13-45"]) {
    assert.equal(miseEnServiceDuRapport(statutScelleAEmission(v), "2026-11-02 10:00:00+00", v), v);
    assert.equal(libelleStatutService(miseEnServiceDuRapport(statutScelleAEmission(v), "2026-11-02 10:00:00+00", v)), "en service");
  }
  assert.equal(libelleStatutService(miseEnServiceDuRapport(statutScelleAEmission(null), "2026-11-02 10:00:00+00", null)), "phase d'essai");
});

test("question 158 : l'émission ne compare plus de dates et ne convertit plus la mise en service en date", () => {
  const source = readFileSync("lib/rapports.ts", "utf8");
  const emission = source.slice(source.indexOf("export async function emettreRapport"), source.indexOf("// ───", source.indexOf("export async function emettreRapport")));
  assert.match(emission, /const statutScelle = statutScelleAEmission\(e\.miseEnService\);/);
  assert.match(emission, /procedure_reference, mise_en_service\)[\s\S]*\$\{statutScelle\}\)/);
  assert.doesNotMatch(emission, /::date|NOW\(\)|CASE WHEN/, "plus de comparaison ni de conversion en date");
  // Aucune requête du site ne convertit la mise en service en date : une valeur impossible ne casse rien.
  const fichiers: string[] = [];
  const parcourir = (d: string) => {
    for (const n of readdirSync(d)) {
      const f = join(d, n);
      if (statSync(f).isDirectory()) parcourir(f);
      else if (/\.(ts|tsx)$/.test(n)) fichiers.push(f);
    }
  };
  for (const d of ["lib", "app", "components", "content"]) parcourir(d);
  for (const f of fichiers) {
    const texte = readFileSync(f, "utf8");
    assert.doesNotMatch(texte, /(mise_en_service|miseEnService|\bmes\b|statutScelle)\}?\s*::\s*date/i, `${f} : aucune conversion en date`);
  }
});

test("question 158 : une valeur au bon format mais impossible (2026-13-45) ne casse ni le rendu, ni la mention, ni le registre, ni le JSON", () => {
  const precedent = process.env.MISE_EN_SERVICE;
  process.env.MISE_EN_SERVICE = "2026-13-45";
  try {
    const html = individuel({ miseEnService: "2026-13-45" });
    assert.ok(html.includes("en service depuis le 45/13/2026"), "imprimée telle quelle, sans erreur");
    const m = mentionDePreuve({ numero: "RAP-2026-0042", moduleTitre: "M", emisLe: "2026-11-02T10:00:00Z", statut: "clos", score: 90, verdict: "acquis" }, { miseEnService: "2026-13-45" });
    assert.ok("texte" in m && m.texte.startsWith("PharmaTechX — "));
    const r = rapportEnregistre({ mise_en_service: "2026-13-45" });
    assert.equal(ligneRegistre(r).statut_service, "en service");
    assert.equal(JSON.parse(jsonArchive(r)).statut_service, "en service");
    // Repli d'un rapport ancien sous cette valeur : comparaison de chaînes, aucune conversion.
    assert.equal(miseEnServiceDuRapport(null, "2026-11-02 10:00:00+00", "2026-13-45"), null);
    assert.equal(statutServiceDuRapport(rapportEnregistre({ mise_en_service: null }), "2026-13-45"), "phase d'essai");
  } finally {
    if (precedent === undefined) delete process.env.MISE_EN_SERVICE;
    else process.env.MISE_EN_SERVICE = precedent;
  }
});

test("question 165 (choix a) : un rapport ancien (colonne NULL) garde la comparaison de sa date d'émission, rendu inchangé", () => {
  // Les deux règles coexistent : une émission nouvelle sous une date future est « en service » ; un rapport
  // ancien, émis avant le jour de mise en service, reste en phase d'essai.
  assert.equal(miseEnServiceDuRapport(statutScelleAEmission("2099-01-01"), "2026-11-02 10:00:00+00", "2099-01-01"), "2099-01-01");
  assert.equal(miseEnServiceDuRapport(null, "2026-11-02 10:00:00+00", "2099-01-01"), null, "ancien, émis avant le jour : essai");
  assert.equal(miseEnServiceDuRapport(null, "2026-09-20 08:00:00+00", "2026-10-01"), null, "ancien, émis avant le jour : essai");
  assert.equal(miseEnServiceDuRapport(null, "2026-09-30 22:30:00+00", "2026-10-01"), "2026-10-01", "ancien, émis le jour même à Paris : en service");
  assert.equal(miseEnServiceDuRapport(null, "2026-11-02 10:00:00+00", null), null, "ancien, sans date : essai");
  // Le repli est exactement l'ancienne règle d'émission, au rendu : même rapport imprimé, à l'octet près.
  for (const [emisLe, mes] of [
    ["2026-09-20 08:00:00+00", "2026-10-01"],
    ["2026-11-02 10:00:00+00", "2026-10-01"],
    ["2026-11-02 10:00:00+00", "2099-01-01"],
    ["2026-11-02 10:00:00+00", null],
  ] as const) {
    assert.equal(miseEnServiceDuRapport(null, emisLe, mes), miseEnServiceAEmission(emisLe, mes), `${emisLe} / ${mes}`);
    assert.equal(
      individuel({ miseEnService: miseEnServiceDuRapport(null, emisLe, mes) }),
      individuel({ miseEnService: miseEnServiceAEmission(emisLe, mes) }),
    );
  }
  const ancienEssai = individuel({ miseEnService: miseEnServiceDuRapport(null, "2026-11-02 10:00:00+00", "2099-01-01") });
  assert.ok(ancienEssai.includes("Phase d'essai : ce rapport ne vaut pas preuve.") && !ancienEssai.includes("Document qualité"));
  // Le rendu lit toujours `miseEnServiceDuRapport`, qui applique ce repli au seul NULL.
  for (const f of ["app/admin/rapports/[id]/rendu.ts", "app/admin/rapports/[id]/page.tsx", "app/admin/rapports/page.tsx"]) {
    assert.match(readFileSync(f, "utf8"), /miseEnServiceDuRapport\(r\.mise_en_service, r\.emis_le,/, f);
  }
  // Aucune migration ne remplit la colonne des rapports anciens.
  assert.ok(!SCHEMA.some((i) => /UPDATE\s+rapports/i.test(i)), "aucune réécriture des rapports");
});

/**
 * Preuve sur une vraie base locale (jamais distante) : l'instruction INSERT de
 * `emettreRapport`, lue dans `lib/rapports.ts`, jouée dans un schéma jetable
 * avec une date future, sans date et avec une date impossible.
 */
test("question 158 : sur une base réelle, l'émission scelle la date future, la chaîne vide sans date, et ne casse pas sur 2026-13-45", async (t) => {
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
  const schema = `essai_q158_${process.pid}`;
  try {
    await client.query(`CREATE SCHEMA ${schema}`);
    await client.query(`SET search_path TO ${schema}`);
    for (const i of SCHEMA.filter((x) => !/REVOKE|ROW LEVEL SECURITY/.test(x))) await client.query(i);
    const agent = (await client.query(`INSERT INTO agents (identifiant) VALUES ('AG-901') RETURNING id`)).rows[0].id;
    // L'instruction de l'émission telle qu'elle est écrite ; chaque `${…}` devient un paramètre, dans l'ordre.
    const source = readFileSync("lib/rapports.ts", "utf8");
    const gabarit = /INSERT INTO rapports \(id, numero[\s\S]*?RETURNING emis_le/.exec(source)?.[0];
    assert.ok(gabarit, "instruction d'émission trouvée");
    const expressions: string[] = [];
    const texte = gabarit!.replace(/\$\{([^}]+(?:\}[^}$]*)?)\}/g, (_m, x: string) => {
      expressions.push(x.trim());
      return `$${expressions.length}`;
    });
    assert.ok(expressions.includes("statutScelle"), "la valeur scellée est un paramètre, sans calcul SQL");
    let n = 0;
    for (const mes of ["2099-01-01", null, "2026-13-45"]) {
      n++;
      const valeurs: Record<string, unknown> = {
        id: `r${n}`,
        numero: `RAP-2099-000${n}`,
        "r.moduleId": "m",
        "r.moduleTitre": "M",
        "r.critereId": "B1-01",
        "e.agentId": agent,
        "e.agentIdentifiant": "AG-901",
        "r.tirage": "Habilitation · 5 questions",
        "JSON.stringify(r)": JSON.stringify(resultat),
        "e.empreinte": EMPREINTE,
        'e.procedure ?? ""': "",
        statutScelle: statutScelleAEmission(mes),
      };
      for (const x of expressions) assert.ok(x in valeurs, `valeur connue pour \${${x}}`);
      const emis = await client.query(texte, expressions.map((x) => valeurs[x]));
      assert.equal(emis.rowCount, 1, `émission sous ${mes}`);
      const lu = (await client.query(`SELECT mise_en_service, empreinte, emis_le::text FROM rapports WHERE id = $1`, [`r${n}`])).rows[0];
      assert.equal(lu.mise_en_service, mes ?? "", `statut scellé sous ${mes}`);
      assert.equal(lu.empreinte, EMPREINTE, "empreinte telle qu'émise");
      assert.equal(libelleStatutService(miseEnServiceDuRapport(lu.mise_en_service, lu.emis_le, mes)), mes ? "en service" : "phase d'essai");
    }
  } finally {
    await client.query(`DROP SCHEMA IF EXISTS ${schema} CASCADE`).catch(() => undefined);
    await client.end();
  }
});

// ─────────────────────────────────────────────── question 160

test("question 160 (choix b) : la note entière sous les visas, en page 1, dans le bloc qui ne se coupe pas", () => {
  // Le texte d'avant le lot 3 (`git show 4816b01^:lib/rapport.ts`), mot pour mot.
  assert.equal(
    NOTE_VISAS,
    "Le visa du pharmacien responsable ne prononce pas l'habilitation : il accuse réception de la preuve de l'étape 2. L'habilitation finale se prononce au chapitre IV de la fiche d'habilitation.",
  );
  const html = individuel();
  const { page1, annexe } = parts(html);
  assert.equal(compter(html, NOTE_VISAS), 1, "une fois");
  assert.ok(page1.includes(`<p class="note-visas">${NOTE_VISAS}</p>`) && !annexe.includes(NOTE_VISAS), "en page 1");
  // Sous le tableau des visas, au-dessus de l'empreinte, dans le même bloc que la règle de repli garde entier.
  const bloc = page1.slice(page1.indexOf('<div class="bloc-visas">'), page1.indexOf("</div>", page1.indexOf('<div class="bloc-visas">')));
  const ordre = ["</table>", NOTE_VISAS, "Empreinte SHA-256 du résultat scellé"].map((m) => bloc.indexOf(m));
  assert.ok(ordre.every((x) => x > 0) && ordre[0] < ordre[1] && ordre[1] < ordre[2], `ordre : ${ordre.join(", ")}`);
  assert.match(html, /\.bloc-visas[^{]*\{ break-inside: avoid; \}/, "visas, note et empreinte jamais séparés");
  // Le rapport de session, sans empreinte, la porte aussi sous sa zone de visas.
  const session = construireRapport({ nom: "", qualite: "", parcours: "" }, [resultat, { ...resultat, critereId: "B1-02" }], { conservation: "aucune" });
  assert.equal(compter(parts(session).page1, NOTE_VISAS), 1);
  // Rien n'est tronqué : le texte est rendu entier, sans hauteur bornée ni débordement masqué.
  assert.doesNotMatch(html, /\.note-visas \{[^}]*(max-height|overflow|text-overflow|line-clamp)/);
});

test("questions 160 à 164 : l'empreinte (forme canonique) ne change pas — calcul du dépôt, résultat intact après chaque rendu", async () => {
  const avant = await empreinteDuResultat();
  assert.equal(avant, EMPREINTE_AVANT_LOT, "empreinte identique à celle d'avant le lot");
  // Aucun des rendus touchés (rapport imprimé, rapport de session, CSV, JSON) ne modifie le résultat scellé.
  const copie = JSON.stringify(resultat);
  individuel();
  construireRapport({ nom: "", qualite: "", parcours: "" }, [resultat, resultat, resultat], { conservation: "aucune" });
  csvRegistre([rapportEnregistre()]);
  jsonArchive(rapportEnregistre({ mise_en_service: null }));
  assert.equal(JSON.stringify(resultat), copie, "résultat non modifié");
  assert.equal(await empreinteDuResultat(), EMPREINTE_AVANT_LOT);
  // Le rendu imprime l'empreinte reçue, sans la recalculer.
  const html = individuel();
  assert.equal(compter(html, EMPREINTE), 1);
  assert.equal(readFileSync("lib/sceau.ts", "utf8").includes("canonique(valeur)"), true);
});

// ─────────────────────────────────────────────── question 161

test("question 161 (choix b) : colonne « statut_service » en fin de registre CSV, lue sur la valeur scellée, repli compris", () => {
  assert.equal(COLONNES_REGISTRE.at(-1), "statut_service", "en dernière colonne : aucune colonne existante décalée");
  assert.equal(COLONNES_REGISTRE.indexOf("empreinte"), COLONNES_REGISTRE.length - 2, "l'empreinte garde sa place");
  assert.equal(COLONNES_REGISTRE.filter((c) => c === "statut").length, 1, "`statut` reste l'étape du circuit");
  assert.equal(statutServiceDuRapport(rapportEnregistre({ mise_en_service: "2026-10-01" }), null), "en service", "scellé en service");
  assert.equal(statutServiceDuRapport(rapportEnregistre({ mise_en_service: "" }), "2026-10-01"), "phase d'essai", "scellé en essai, malgré la date du moment");
  assert.equal(statutServiceDuRapport(rapportEnregistre({ mise_en_service: null, emis_le: "2026-09-20 08:00:00+00" }), "2026-10-01"), "phase d'essai", "repli : émis avant");
  assert.equal(statutServiceDuRapport(rapportEnregistre({ mise_en_service: null, emis_le: "2026-11-02 10:00:00+00" }), "2026-10-01"), "en service", "repli : émis après");
  const texte = csvRegistre(
    [rapportEnregistre({ numero: "RAP-2026-0001", mise_en_service: "2026-10-01" }), rapportEnregistre({ numero: "RAP-2026-0002", mise_en_service: "" })],
    "2026-10-01",
  );
  const lignes = texte.split("\r\n");
  assert.ok(lignes[0].endsWith(";empreinte;statut_service"), "entête");
  assert.ok(lignes[1].startsWith("RAP-2026-0001;clos;") && lignes[1].endsWith(`;${EMPREINTE};en service`));
  // « phase d'essai » : ni point-virgule, ni guillemet, ni formule — l'échappement existant le laisse tel quel.
  assert.ok(lignes[2].endsWith(`;${EMPREINTE};phase d'essai`));
  assert.equal(lignes[1].split(";").length, COLONNES_REGISTRE.length, "autant de champs que de colonnes");
});

test("question 161 (choix b) : champ « statut_service » au JSON du paquet, hors du contenu scellé ; l'empreinte ne change pas", () => {
  const r = rapportEnregistre({ mise_en_service: "" });
  const j = JSON.parse(jsonArchive(r, null, "2026-10-01"));
  assert.equal(j.statut_service, "phase d'essai");
  assert.equal(JSON.parse(jsonArchive(rapportEnregistre(), null, null)).statut_service, "en service");
  assert.equal(JSON.parse(jsonArchive(rapportEnregistre({ mise_en_service: null, emis_le: "2026-09-20 08:00:00+00" }), null, "2026-10-01")).statut_service, "phase d'essai");
  // Le champ est au premier niveau, à côté du statut du circuit, jamais dans le résultat que couvre l'empreinte.
  assert.equal(j.statut, "clos");
  assert.equal("statut_service" in j.resultat, false);
  assert.deepEqual(j.resultat, JSON.parse(JSON.stringify(resultat)), "résultat tel qu'émis");
  assert.equal(j.empreinte, EMPREINTE, "empreinte telle qu'émise");
  assert.equal(j.format, "formation-pharmacotechnie/rapport/2");
  // Le paquet et le registre passent par ces deux fonctions, qui lisent la valeur scellée.
  assert.match(readFileSync("app/admin/rapports/[id]/paquet/route.ts", "utf8"), /csvRegistre\(\[r\]\)[\s\S]*jsonArchive\(r, edition\)/);
  assert.match(readFileSync("app/admin/rapports/registre.csv/route.ts", "utf8"), /csvRegistre\(rapports\)/);
});

// ─────────────────────────────────────────────── question 163

test("question 163 (choix b) : les trois logos de la page 1 dans l'en-tête d'une ligne de l'annexe, à une hauteur commune", () => {
  const html = individuel();
  const { page1, annexe } = parts(html);
  const enteteAnnexe = annexe.slice(annexe.indexOf("<thead>"), annexe.indexOf("</thead>"));
  const logos = [...enteteAnnexe.matchAll(/<img class="([a-z-]+)" src="([^"]+)"/g)].map((m) => [m[1], m[2]]);
  assert.deepEqual(logos, [
    ["hdv", LOGOS.hdv],
    ["pharmaco", LOGOS.pharmaco],
    ["pharmaco-p", LOGOS.pharmacoP],
  ], "les trois logos, incorporés, le second logo d'unité à l'extrémité droite comme en page 1");
  for (const src of Object.values(LOGOS)) assert.ok(page1.includes(`src="${src}"`), "les mêmes qu'en page 1");
  // Une hauteur réduite commune, 22 px, pour les logos d'unité ; le logo HdV à 10 mm, minimum de la charte
  // (question 186, choix a, qui revient sur la hauteur commune).
  assert.match(html, /\.entete-annexe img \{ display: block; height: 22px; \}/);
  assert.match(html, /\.entete-annexe img\.hdv \{ height: 10mm;/);
  assert.doesNotMatch(html, /\.entete-annexe img\.(pharmaco|pharmaco-p) \{/, "aucune hauteur propre à un logo d'unité");
  // L'en-tête est répété sur chaque page d'annexe (thead).
  assert.ok(annexe.startsWith('<table class="page annexe">\n  <thead><tr><td>\n    <div class="entete-annexe">'));
  // Sans logos incorporés, les adresses du site servent, pour les trois.
  const sansLogos = construireRapport({ nom: "", qualite: "", parcours: "" }, [resultat], { baseUrl: "https://exemple.invalid" });
  const enteteSans = parts(sansLogos).annexe.slice(0, parts(sansLogos).annexe.indexOf("</thead>"));
  assert.ok(enteteSans.includes('src="https://exemple.invalid/pharmaco-p.png"'));
});

// ─────────────────────────────────────────────── question 164

test("question 164 (choix b) : rapport de session — la ligne des réservées de chaque critère en page 1, plus en tête d'annexe", () => {
  const b = { ...resultat, moduleId: "hygiene", moduleTitre: "Hygiène des mains", critereId: "B1-02", reservees: { posees: 1, disponibles: 3, dejaVues: 0 } };
  const c = { ...resultat, moduleId: "isolateur", moduleTitre: "Transfert vers l'isolateur", critereId: "B2-04", reservees: { posees: 0, disponibles: 4 } };
  const html = construireRapport({ nom: "", qualite: "", parcours: "" }, [resultat, b, c], { conservation: "aucune" });
  const { page1, annexe } = parts(html);
  const blocs = page1.split('<section class="critere-synthese">').slice(1).map((b) => b.slice(0, b.indexOf("</section>")));
  assert.equal(blocs.length, 3);
  assert.ok(blocs[0].includes("2 questions réservées à l’évaluation sur 5, dont 1 déjà vue par l’agent"), "critère A");
  assert.ok(blocs[1].includes("1 question réservée à l’évaluation sur 3</p>"), "critère B");
  assert.ok(!blocs[2].includes("réservée"), "critère C : rien de posé ni de vu, pas de ligne, comme au rapport individuel");
  // Sur la ligne de contexte du critère, avant son cadre de décision.
  assert.ok(blocs[0].indexOf("réservées à l’évaluation") < blocs[0].indexOf('class="cadre-compact"'));
  assert.ok(!annexe.includes("réservée à l’évaluation sur") && !annexe.includes("réservées à l’évaluation sur"), "plus en tête d'annexe");
  // La tête d'annexe garde la passation à l'horloge du serveur, sans les réservées.
  assert.ok(annexe.includes("Passation le 9 décembre 2026 à 10:42 (horloge du serveur, 2026-12-09T09:42:00.000Z)."));
  // Le rapport individuel ne change pas : la ligne de contexte porte les réservées, l'annexe non plus.
  const seul = individuel();
  assert.equal(compter(parts(seul).page1, "2 questions réservées à l’évaluation sur 5, dont 1 déjà vue par l’agent"), 1);
  assert.ok(!parts(seul).annexe.includes("réservées à l’évaluation"));
});
