import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync, readdirSync, statSync } from "node:fs";
import path from "node:path";
import { BAREME_DEFAUT } from "../content/bareme";
import { ETATS_VIDES, LIEN_TOUT_AFFICHER, LONGUEUR_MAX_ETAT_VIDE } from "../content/etats-vides";
import { LIBELLES_ACTIONS, cibleLisible, detailsLisibles, libelleAction } from "../content/journal-libelles";
import { TEXTE_ETABLISSEMENT } from "../content/etablissement";
import { construireRapport, type ResultatRapport } from "../lib/rapport";

/**
 * Lot B de la sous-session de design (questions 176 à 178, 184 à 187, 189 à
 * 191, réalisées le 11/12/2026 ; 188 : rien à faire). Le parcours de bout en
 * bout mesure le rendu ; ces tests tiennent les règles et les textes.
 */

const racine = new URL("..", import.meta.url).pathname;
const lire = (f: string) => readFileSync(path.join(racine, f), "utf8");
const css = lire("app/globals.css");

function fichiers(dossier: string): string[] {
  return readdirSync(path.join(racine, dossier)).flatMap((n) => {
    const f = path.join(dossier, n);
    return statSync(path.join(racine, f)).isDirectory() ? fichiers(f) : /\.tsx?$/.test(n) ? [f] : [];
  });
}

/** La règle CSS qui commence par `selecteur {`, jusqu'à son accolade fermante. */
function regle(source: string, selecteur: string): string {
  const i = source.indexOf(`\n${selecteur} {`) + 1;
  assert.ok(i > 0, `règle absente : ${selecteur}`);
  return source.slice(i, source.indexOf("}", i) + 1);
}

function question(i: number, o: Partial<ResultatRapport["detail"][number]> = {}): ResultatRapport["detail"][number] {
  return {
    questionId: `q${i}`, enonce: `Énoncé ${i}`, type: "QCM", situation: null, note: 1, discordances: 0, nonJugees: 0,
    correct: true, eliminatoire: false, reservee: false, choixApprenant: ["B"], reponsesAttendues: ["B"],
    justification: "Parce que.", sources: [], ...o,
  };
}

function resultat(critere: string, titre: string): ResultatRapport {
  return {
    moduleId: critere.toLowerCase(), moduleTitre: titre, critereId: critere, seuilReussite: 80, pointsObtenus: 4,
    pointsTotal: 5, score: 80, echecEliminatoire: false, reussi: false, verdict: "indetermine", bande: 10,
    bandeBasse: 70, bandeHaute: 89, concluant: true, minQuestions: 5, bareme: BAREME_DEFAUT,
    horodatage: "11 décembre 2026 à 10:42", horodatageIso: "2026-12-11T09:42:00.000Z", tirage: "Habilitation · 5 questions",
    jeton: "x", tentative: 1, fiches: [], detail: [1, 2, 3, 4, 5].map((i) => question(i, i === 5 ? { note: 0, correct: false } : {})),
  };
}

const entete = { identifiant: "AG-007", nom: "", qualite: "", parcours: "" };
const individuel = (o = {}) =>
  construireRapport(entete, [resultat("B1-02", "Protection de l'opérateur")], { numero: "RAP-2026-0042", conservation: "pseudonyme", ...o });
const session = () =>
  construireRapport(entete, [resultat("B1-01", "Habillage"), resultat("B1-02", "Protection"), resultat("B2-03", "Isolateur")], {
    conservation: "pseudonyme",
  });
const page1 = (html: string) => html.slice(0, html.indexOf('<table class="page annexe">'));

// ─────────────────────────────────────────────── question 176

test("question 176 : tableaux coupés entre les mots ; dates, identifiants, statuts insécables ; anywhere au seul Journal", () => {
  assert.match(css, /table\.tableau td \{ overflow-wrap: break-word; \}/);
  assert.doesNotMatch(css, /table\.tableau td \{ overflow-wrap: anywhere; \}/, "la coupure entre deux lettres quelconques est retirée");
  assert.match(css, /table\.tableau td\.insecable,\ntable\.tableau td code,\ntable\.tableau td \.etiquette \{ white-space: nowrap; \}/);
  // `anywhere` ne reste, parmi les tableaux, qu'aux « Détails » du Journal.
  const anywhere = css.split("\n").filter((l) => /overflow-wrap: anywhere/.test(l) && /table|tableau|td/.test(l));
  assert.deepEqual(anywhere, [".tableau-journal td.journal-details { overflow-wrap: anywhere; }"]);
  assert.match(lire("app/admin/journal/page.tsx"), /<td className="journal-details">/);
  // « Mes résultats » de l'agent : date et résultat insécables (mots coupés à 320 px).
  const progression = lire("components/Progression.tsx");
  assert.match(progression, /<td className="insecable">\{date\(t\.cree_le\)\}<\/td>/);
  assert.equal((progression.match(/<td className="insecable">/g) ?? []).length, 2);
  // Fiche de l'agent, fiche d'un rapport, Personnel.
  assert.ok((lire("app/admin/personnel/[id]/page.tsx").match(/className="insecable"/g) ?? []).length >= 2);
  assert.ok((lire("app/admin/rapports/[id]/page.tsx").match(/className="insecable"/g) ?? []).length >= 3);
  assert.ok((lire("app/admin/personnel/page.tsx").match(/className="insecable"/g) ?? []).length >= 3);
});

// ─────────────────────────────────────────────── question 177

test("question 177 : page 1 compactée — cases de visa de 30 px, légende sur deux lignes, identification sur une ligne", () => {
  const html = individuel();
  assert.match(html, /\.visas td\.vide \{ height: 30px; \}/);
  const p1 = page1(html);
  const legende = p1.slice(p1.indexOf('<p class="legende-pastilles">'), p1.indexOf("</p>", p1.indexOf('<p class="legende-pastilles">')));
  assert.equal((legende.match(/<span>/g) ?? []).length, 2, "deux lignes : les états, puis les marques");
  assert.match(html, /\.legende-pastilles > span \{ display: block; \}/);
  const ident = p1.slice(p1.indexOf('<table class="ident">'), p1.indexOf("</table>", p1.indexOf('<table class="ident">')));
  assert.equal((ident.match(/<tr>/g) ?? []).length, 1, "identification sur une ligne");
  assert.ok(ident.includes("Identifiant d'agent") && ident.includes("Nom et prénom") && ident.includes("Fonction et unité"));
});

test("question 177 : le dernier critère accompagne les visas, jamais les visas seuls ; une page de repli a son en-tête", () => {
  for (const html of [individuel(), session()]) {
    const p1 = page1(html);
    const fin = p1.slice(p1.indexOf('<div class="fin-page1">'));
    assert.ok(fin.includes('<div class="bloc-visas">') && fin.includes('class="legende-pastilles"') && fin.includes('class="pastilles"'));
    assert.match(html, /\.fin-page1 \{ break-inside: avoid; \}/);
    // En-tête d'une ligne en thead de la page 1, recouvert sur la page 1 par l'en-tête complet.
    assert.ok(p1.includes('<table class="page page1">\n  <thead><tr><td>\n    <div class="entete-annexe">'));
    assert.match(p1, /— suite de la synthèse<\/strong>/);
    assert.match(html, /\.tete-page1 \{ position: relative; z-index: 1; margin-top: -18mm; background: #fff; \}/);
    // 16 mm d'en-tête et 2 mm de marge : les 18 mm que la page 1 recouvre.
    assert.match(html, /\.entete-annexe \{[^}]*height: 16mm; padding-bottom: 5mm; margin-bottom: 2mm;/);
  }
  // Rapport de session : seul le dernier critère est dans le bloc de fin.
  const p1 = page1(session());
  const fin = p1.slice(p1.indexOf('<div class="fin-page1">'));
  assert.equal((fin.match(/<section class="critere-synthese">/g) ?? []).length, 1);
  assert.ok(fin.includes("C. Critère B2-03"));
  assert.equal((p1.match(/<section class="critere-synthese">/g) ?? []).length, 3);
});

// ─────────────────────────────────────────────── question 178

test("question 178 : un écart unique de 24 px entre blocs, fil d'habilitation à 12 px", () => {
  assert.match(css, /--ecart-bloc: 1\.5rem;/);
  assert.match(css, /--ecart-titre: 0\.75rem;/);
  assert.match(regle(css, ".page"), /gap: var\(--ecart-bloc\);/);
  assert.match(regle(css, ".fil-habilitation"), /margin: 0;/);
  assert.match(css, /\.page > \.fil-habilitation \{ margin-bottom: calc\(var\(--ecart-titre\) - var\(--ecart-bloc\)\); \}/);
  assert.match(css, /\.page > article:not\(\.connexion\) > \* \+ \* \{ margin-top: var\(--ecart-bloc\); \}/);
  assert.match(css, /\.connexion \{ gap: var\(--ecart-bloc\); \}/);
  assert.match(lire("app/admin/layout.tsx"), /<article className="contenu-admin">/);
});

// ─────────────────────────────────────────────── question 184

test("question 184 : une phrase d'une ligne par état vide, un seul composant, en-têtes masqués sans ligne", () => {
  for (const [cle, phrase] of Object.entries(ETATS_VIDES)) {
    const filtre = cle.endsWith("Filtres");
    assert.ok(phrase.length + (filtre ? LIEN_TOUT_AFFICHER.length + 1 : 0) <= LONGUEUR_MAX_ETAT_VIDE, `${cle} : une ligne`);
    assert.match(phrase, filtre ? / :$/ : /\.$/, `${cle} : « : » avant le lien, sinon un point`);
    if (!filtre) assert.match(phrase, / : /, `${cle} : pourquoi c'est vide, puis quoi faire`);
  }
  assert.match(css, /\.etat-vide \{/);
  const ecrans = [
    "app/admin/rapports/page.tsx",
    "app/admin/personnel/tests/page.tsx",
    "app/admin/signalements/page.tsx",
    "app/admin/journal/page.tsx",
    "app/admin/pilotage/page.tsx",
    "app/admin/personnel/page.tsx",
    "app/admin/personnel/[id]/page.tsx",
    "app/accueil/page.tsx",
    "components/Progression.tsx",
  ];
  for (const f of ecrans) {
    const s = lire(f);
    assert.match(s, /<EtatVide /, `${f} : l'état vide commun`);
    // Plus de ligne de tableau « vide » sous des en-têtes.
    assert.doesNotMatch(s, /colSpan=\{\d\} className="legende"/, `${f} : pas d'en-têtes sur un tableau vide`);
  }
  assert.doesNotMatch(lire("app/accueil/page.tsx"), /Aucun rapport n&apos;attend votre visa\.<\/p>/);
});

// ─────────────────────────────────────────────── question 185

/** Les actions passées à `journaliser`, valeurs des gabarits comprises. */
function actionsJournalisees(): Set<string> {
  const actions = new Set<string>(["creation-code"]); // amorçage, `lib/db.ts`
  const gabarits: Record<string, string[]> = {
    "visa:${qualite}": ["visa:tuteur", "visa:pharmacien"],
    "signalement:${statut}": ["signalement:traite", "signalement:rejete"],
    "statut-question:${statut}": ["statut-question:a_verifier", "statut-question:valide", "statut-question:retire"],
  };
  for (const f of [...fichiers("app"), ...fichiers("lib")]) {
    const t = lire(f);
    let i = 0;
    while ((i = t.indexOf("journaliser(", i)) >= 0) {
      if (t.slice(i - 16, i).includes("function ")) { i++; continue; }
      let j = i + 12, prof = 0, n = 0, arg = "";
      for (; j < t.length; j++) {
        const c = t[j];
        if ("([{".includes(c)) prof++;
        if (")]}".includes(c)) { if (prof === 0) break; prof--; }
        if (c === "," && prof === 0) { if (++n === 2) break; continue; }
        if (n === 1) arg += c;
      }
      // Une chaîne comparée (`nature === "synthese"`) n'est pas une action.
      for (const m of arg.replace(/===? *"[^"]*"/g, "").matchAll(/"([a-z][a-z0-9:_-]*)"|`([^`]*)`/g)) {
        if (m[1]) actions.add(m[1]);
        else if (m[2]) for (const a of gabarits[m[2]] ?? [m[2]]) actions.add(a);
      }
      if (arg.includes("ACTIONS_STATUT")) {
        const modules = lire("app/admin/modules/actions.ts");
        for (const m of modules.slice(modules.indexOf("const ACTIONS_STATUT"), modules.indexOf("};", modules.indexOf("const ACTIONS_STATUT"))).matchAll(/"(module:[a-z]+)"/g)) actions.add(m[1]);
      }
      i = j;
    }
  }
  return actions;
}

test("question 185 : chaque action écrite au journal a son libellé en mots", () => {
  const actions = actionsJournalisees();
  assert.ok(actions.size >= 100, `actions relevées : ${actions.size}`);
  const sansLibelle = [...actions].filter((a) => !(a in LIBELLES_ACTIONS));
  assert.deepEqual(sansLibelle, [], "une ligne de la table par action");
  assert.equal(libelleAction("progression:code-defini"), "Code personnel défini");
  assert.equal(libelleAction("action-inconnue"), "action-inconnue", "une action inconnue se lit par son code, jamais vide");
});

test("question 185 : cible lisible, détails en « clé : valeur », code technique en légende", () => {
  assert.equal(cibleLisible("agent:AG-020"), "AG-020");
  assert.equal(cibleLisible("rapport:RAP-2026-0003"), "RAP-2026-0003");
  assert.equal(cibleLisible("acces:3"), "Code d'accès n° 3");
  assert.equal(cibleLisible("critere-b1-02"), "critere-b1-02", "sans préfixe connu, telle quelle");
  assert.deepEqual(detailsLisibles({ agent: "AG-003", score: 70, nominative: false, avant: { seuil: 70 }, niveau: null }), [
    ["agent", "AG-003"],
    ["score", "70"],
    ["nominative", "non"],
    ["avant", "seuil : 70"],
    ["niveau", "—"],
  ]);
  const page = lire("app/admin/journal/page.tsx");
  assert.match(page, /\{libelleAction\(e\.action\)\}/);
  assert.match(page, /<span className="legende journal-code">\s*<code>\{e\.action\}<\/code>/);
  assert.match(page, /\{cibleLisible\(e\.cible\)\}/);
  assert.match(page, /<details className="journal-repli">/);
  assert.doesNotMatch(page, /JSON\.stringify\(e\.details\)/, "plus de JSON brut");
  // Le filtre propose les actions en mots, la valeur reste le code.
  assert.match(page, /<option key=\{a\.action\} value=\{a\.action\}>\s*\{libelleAction\(a\.action\)\} \(\{a\.n\}\)/);
});

// ─────────────────────────────────────────────── question 186

test("question 186 : logo HdV à 10 mm de haut, 5 mm de blanc, en page 1 et en annexe ; écran inchangé", () => {
  const html = individuel();
  assert.match(html, /\.entete-page img\.hdv \{ height: 10mm; align-self: flex-start; margin-bottom: calc\(5mm - 6px\); \}/);
  assert.match(html, /\.entete-page \.sep \{[^}]*margin-left: calc\(5mm - 12px\);/, "5 mm jusqu'au trait de séparation");
  assert.match(html, /\.entete-annexe img\.hdv \{ height: 10mm; margin-right: calc\(5mm - 10px\); \}/);
  assert.match(html, /\.entete-annexe \{[^}]*padding-bottom: 5mm;/, "5 mm jusqu'au filet");
  // À l'écran, rien ne change.
  assert.match(css, /\.logos img\.hdv \{ height: 30px; width: auto; display: block; \}/);
});

// ─────────────────────────────────────────────── question 187

test("question 187 : emplacement du logo CHD en haut à droite, monogramme dessous ; texte en attendant le fichier", () => {
  assert.equal(TEXTE_ETABLISSEMENT, "CHD Vendée");
  const p1 = page1(individuel());
  const coin = p1.slice(p1.indexOf('<div class="coin">'), p1.indexOf("</div>", p1.indexOf('<div class="coin">')));
  assert.ok(coin.indexOf('<span class="chd"') >= 0 && coin.indexOf('<span class="chd"') < coin.indexOf('<img class="pharmaco-p"'), "nom, puis monogramme");
  assert.ok(coin.includes(">CHD Vendée</span>"));
  assert.match(individuel(), /\.entete-page \.coin \{ display: flex; flex-direction: column;/);
  const layout = lire("app/layout.tsx");
  const coinSite = layout.slice(layout.indexOf('className="logo-fin coin-etablissement"'), layout.indexOf('<div className="entete-actions">'));
  assert.ok(coinSite.indexOf("{TEXTE_ETABLISSEMENT}") > 0 && coinSite.indexOf("{TEXTE_ETABLISSEMENT}") < coinSite.indexOf('className="pharmaco-p"'), "nom, puis monogramme");
  assert.doesNotMatch(coinSite, /chd[^"]*\.(png|svg|jpe?g|webp)/i, "aucun fichier de logo inventé");
  assert.match(css, /\.coin-etablissement \{ margin-left: auto; display: flex; flex-direction: column;/);
  assert.match(css, /\.coin-etablissement img\.pharmaco-p \{ height: 37px; \}/);
});

// ─────────────────────────────────────────────── question 189

test("question 189 : le rapport embarque Inter latin, graisse variable, en data URI", () => {
  const fichier = path.join(racine, "public/polices/inter/inter-latin-wght-normal.woff2");
  const octets = readFileSync(fichier);
  assert.equal(octets.length, 48256);
  const police = `data:font/woff2;base64,${octets.toString("base64")}`;
  const html = individuel({ police });
  assert.ok(html.includes(`@font-face { font-family: "Inter"; font-style: normal; font-weight: 100 900; font-display: block; src: url("${police}") format("woff2"); }`));
  assert.match(html, /body \{ margin: 0; font-family: Aptos, Inter,/, "Aptos garde la tête de la pile");
  // Sans police fournie, l'adresse du fichier sert.
  assert.ok(individuel({ baseUrl: "https://exemple.invalid" }).includes('src: url("https://exemple.invalid/polices/inter/inter-latin-wght-normal.woff2")'));
  // Le rendu enregistré et le téléchargement la fournissent.
  assert.match(lire("app/admin/rapports/[id]/rendu.ts"), /police: await policeIncorporee\(\),/);
  assert.match(lire("lib/logos.ts"), /FICHIER_POLICE_RAPPORT = "polices\/inter\/inter-latin-wght-normal\.woff2"/);
  assert.match(lire("lib/rapport.ts"), /lireEnDataUri\(origine, "polices\/inter\/inter-latin-wght-normal\.woff2"\)/);
});

// ─────────────────────────────────────────────── question 190

test("question 190 : sur-titres en police du texte, 14 px, demi-gras, capitales espacées ; chasse fixe aux seuls identifiants", () => {
  const surTitre = regle(css, ".sur-titre");
  assert.doesNotMatch(surTitre, /monospace/);
  assert.match(surTitre, /font-family: inherit;\n  font-size: var\(--taille-14\);\n  font-weight: 600;\n  letter-spacing: 0\.06em;\n  text-transform: uppercase;/);
  assert.doesNotMatch(regle(css, ".fil-etape .num"), /monospace/, "fil d'habilitation");
  // Étiquette de format du quiz.
  assert.match(lire("components/Evaluation.tsx"), /<span className="etiquette etiquette--format">\{libelleFormat\(q\)\}<\/span>/);
  assert.doesNotMatch(regle(css, ".etiquette--format"), /monospace/);
  // Rapport : sur-titre et référence en police du texte, le numéro en chasse fixe.
  const html = individuel();
  assert.doesNotMatch(regle(html, "  .sur-titre"), /monospace/);
  assert.doesNotMatch(regle(html, "  .entete-page .ref"), /monospace/);
  assert.ok(html.includes('<span class="ref"><strong class="mono">RAP-2026-0042</strong><br>édité le'));
});

// ─────────────────────────────────────────────── question 191

/** Contraste WCAG de deux couleurs #rrggbb. */
function contraste(a: string, b: string): number {
  const l = (h: string) => {
    const [r, g, bl] = [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16) / 255).map((c) => (c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4));
    return 0.2126 * r + 0.7152 * g + 0.0722 * bl;
  };
  const [x, y] = [l(a), l(b)].sort((p, q) => q - p);
  return (x + 0.05) / (y + 0.05);
}

test("question 191 : rose foncé pour le petit texte, rose de la charte pour aplats, filets et grand texte", () => {
  assert.equal(contraste("#e82a63", "#ffffff").toFixed(2), "4.25");
  assert.equal(contraste("#b41f4d", "#ffffff").toFixed(2), "6.47");
  assert.equal(contraste("#005586", "#ffffff").toFixed(2), "7.94");
  assert.match(css, /--marque-accent-texte: #b41f4d;/);
  // Pas de texte au rose pur : il échoue à l'AA sous 24 px.
  assert.doesNotMatch(css, /(^|[^-])color: var\(--(hdv-rose|marque-accent)\)/m);
  // Pas de filet au rose foncé : les filets prennent le rose de la charte.
  assert.doesNotMatch(css, /border(-[a-z]+)*(-color)?: [^;]*var\(--marque-accent-texte\)/);
  assert.match(regle(css, ".etiquette--important"), /border-color: var\(--hdv-rose\)/);
  // Rapport : le rose de la charte en filet seulement, le rose foncé en texte.
  const html = individuel();
  for (const l of html.split("\n").filter((x) => /#E82A63/i.test(x))) assert.match(l, /border-bottom: [\d.]+pt solid #E82A63/);
  for (const l of html.split("\n").filter((x) => /#b41f4d/i.test(x))) assert.match(l, /color: #b41f4d/);
});
