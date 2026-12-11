/* Parcours de bout en bout, contre le serveur local avec base PostgreSQL. */
/*
 * Prérequis : un serveur construit (`npm run build && npm start`) lancé avec
 * une base VIDE, `AUTH_SECRET`, `CONSERVATION_RAPPORTS=pseudonyme`,
 * `MISE_EN_SERVICE=<AAAA-MM-JJ>` (sinon les rapports portent « phase d'essai »),
 * `ADMIN_INITIAL=<code>` au format `XXXXX-XXXXX` — le serveur crée
 * l'administrateur initial avec ce code au premier accès à la base, et le
 * scénario s'en sert pour ouvrir sa session — et Chromium pour Playwright
 * (`npx playwright install chromium`). Lancer :
 *
 *   BASE=http://localhost:3000 npm run e2e
 *
 * Avec `CAPTURES=<dossier>`, des captures d'écran des écrans de décision
 * (identifiants, émission, rapport, A4, information RGPD) y sont déposées.
 *
 * Le scénario part d'une base réinitialisée : il vérifie d'abord qu'aucune
 * porte d'amorçage publique ne subsiste sur `/connexion`, puis entre avec le
 * code d'`ADMIN_INITIAL`. Il termine par le blocage volontaire de l'adresse
 * après cinq échecs de connexion (quinze minutes).
 *
 * Le parcours de décision (modèle métrologie) est joué avec une banque de dix
 * questions dont le scénario connaît le corrigé : score de 80 % dans la bande
 * de garde, signalement qui verrouille les visas, arbitrage du tuteur, visa
 * du pharmacien avec signature incrustée, paquet d'archivage, registre et
 * répertoire du personnel. Aucun nom n'entre en base : l'apprenant émet sous
 * un identifiant d'agent créé par l'administrateur, et le nom n'est porté
 * qu'à l'édition (POST) du rapport, hors sceau.
 */
const path = require("node:path");
const fs = require("node:fs");
const http = require("node:http");
const os = require("node:os");
const zlib = require("node:zlib");
const assert = require("node:assert/strict");
const { chromium } = require("playwright");

const BASE = process.env.BASE ?? "http://localhost:3000";
const CAPTURES = process.env.CAPTURES;

/** Un PNG de 480 × 320 avec trois rectangles de couleur, écrit dans un dossier temporaire. */
function pngDeTest() {
  const W = 480, H = 320;
  const px = (x, y) => {
    if (x >= 40 && x < 200 && y >= 40 && y < 120) return [0, 85, 134];
    if (x >= 260 && x < 440 && y >= 40 && y < 120) return [232, 42, 99];
    if (x >= 40 && x < 440 && y >= 180 && y < 280) return [70, 180, 179];
    return [245, 247, 249];
  };
  const lignes = [];
  for (let y = 0; y < H; y++) {
    const l = Buffer.alloc(1 + W * 3);
    for (let x = 0; x < W; x++) Buffer.from(px(x, y)).copy(l, 1 + x * 3);
    lignes.push(l);
  }
  const crc = (b) => { let c = ~0; for (const o of b) { c ^= o; for (let k = 0; k < 8; k++) c = (c >>> 1) ^ (0xedb88320 & -(c & 1)); } return (~c) >>> 0; };
  const chunk = (t, d) => { const len = Buffer.alloc(4); len.writeUInt32BE(d.length); const td = Buffer.concat([Buffer.from(t), d]); const c = Buffer.alloc(4); c.writeUInt32BE(crc(td)); return Buffer.concat([len, td, c]); };
  const ihdr = Buffer.alloc(13); ihdr.writeUInt32BE(W, 0); ihdr.writeUInt32BE(H, 4); ihdr[8] = 8; ihdr[9] = 2;
  const png = Buffer.concat([Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]), chunk("IHDR", ihdr), chunk("IDAT", zlib.deflateSync(Buffer.concat(lignes))), chunk("IEND", Buffer.alloc(0))]);
  const dossier = fs.mkdtempSync(path.join(os.tmpdir(), "fp-e2e-"));
  const fichier = path.join(dossier, "isolateur-coupe.png");
  fs.writeFileSync(fichier, png);
  return fichier;
}
const PNG = pngDeTest();

/** Archive zip sans compression : de quoi fabriquer un .docx d'essai. */
function zipStocke(entrees) {
  const crc = (b) => { let c = ~0; for (const o of b) { c ^= o; for (let k = 0; k < 8; k++) c = (c >>> 1) ^ (0xedb88320 & -(c & 1)); } return (~c) >>> 0; };
  const locaux = [];
  const central = [];
  let decalage = 0;
  for (const { nom, contenu } of entrees) {
    const n = Buffer.from(nom);
    const d = Buffer.isBuffer(contenu) ? contenu : Buffer.from(contenu);
    const c = crc(d);
    const l = Buffer.alloc(30);
    l.writeUInt32LE(0x04034b50, 0); l.writeUInt16LE(20, 4); l.writeUInt32LE(c, 14); l.writeUInt32LE(d.length, 18); l.writeUInt32LE(d.length, 22); l.writeUInt16LE(n.length, 26);
    const h = Buffer.alloc(46);
    h.writeUInt32LE(0x02014b50, 0); h.writeUInt16LE(20, 4); h.writeUInt16LE(20, 6); h.writeUInt32LE(c, 16); h.writeUInt32LE(d.length, 20); h.writeUInt32LE(d.length, 24); h.writeUInt16LE(n.length, 28); h.writeUInt32LE(decalage, 42);
    locaux.push(l, n, d);
    central.push(h, n);
    decalage += 30 + n.length + d.length;
  }
  const taille = central.reduce((s, b) => s + b.length, 0);
  const fin = Buffer.alloc(22);
  fin.writeUInt32LE(0x06054b50, 0); fin.writeUInt16LE(entrees.length, 8); fin.writeUInt16LE(entrees.length, 10); fin.writeUInt32LE(taille, 12); fin.writeUInt32LE(decalage, 16);
  return Buffer.concat([...locaux, ...central, fin]);
}

/**
 * Banque Word d'essai, images collées (question 84, choix a) : une question
 * à une image et sa description, une à deux images, une à « Image : » seule.
 */
function docxIllustre() {
  const p = (...runs) => `<w:p>${runs.join("")}</w:p>`;
  const t = (x) => `<w:r><w:t xml:space="preserve">${x}</w:t></w:r>`;
  const dessin = (rId) => `<w:r><w:drawing><wp:inline><a:graphic><a:graphicData><pic:pic><pic:blipFill><a:blip r:embed="${rId}"/></pic:blipFill></pic:pic></a:graphicData></a:graphic></wp:inline></w:drawing></w:r>`;
  const document =
    "<w:document><w:body>" +
    p(t("Module : B3-10")) +
    p(t("QCM 1. Photographie collée : lesquelles sont vraies ? (plusieurs réponses possibles)")) +
    p(dessin("rId1"), t("Description de l'image : Photographie d'essai, une seule.")) +
    p(t("A. Un")) + p(t("B. Deux")) + p(t("Réponses : A B")) +
    p(t("QCM 2. Deux images collées : laquelle est juste ?")) +
    p(t("Image : "), dessin("rId1"), dessin("rId2")) +
    p(t("A. Trois")) + p(t("B. Quatre")) + p(t("Réponses : A")) +
    p(t("QCM 3. Image annoncée, non collée : laquelle est juste ?")) +
    p(t("Image :")) +
    p(t("A. Cinq")) + p(t("B. Six")) + p(t("Réponses : B")) +
    "</w:body></w:document>";
  const type = "http://schemas.openxmlformats.org/officeDocument/2006/relationships/image";
  const relations =
    `<Relationships><Relationship Id="rId1" Type="${type}" Target="media/image1.png"/>` +
    `<Relationship Id="rId2" Type="${type}" Target="media/image2.png"/></Relationships>`;
  const png = fs.readFileSync(PNG);
  return zipStocke([
    { nom: "word/document.xml", contenu: document },
    { nom: "word/_rels/document.xml.rels", contenu: relations },
    { nom: "word/media/image1.png", contenu: png },
    { nom: "word/media/image2.png", contenu: png },
  ]);
}
/*
 * Garde-fous automatiques (08/12/2026, question 139, choix a) : deux contrôles
 * bloquants sur les écrans que le parcours traverse déjà.
 *
 *  1. Au pointeur tactile (question 116), toute commande hors du texte
 *     courant — lien de navigation, bouton, summary, puce, croix de
 *     fermeture — mesure au moins 44 px de haut.
 *  2. Tout texte affiché à l'écran mesure au moins 14 px (question 126).
 *
 * Exceptions, chacune motivée, et seulement celles-ci :
 *  - graduations des schémas SVG (`.graduation`) : hors échelle par la
 *    question 126 ; tout autre texte SVG est tenu au plancher, en unités du
 *    schéma ;
 *  - impression : la feuille `@media print` ne s'applique pas à l'écran
 *    mesuré, et le rapport A4 (questions 111 et 114) n'est pas un écran ;
 *  - liens dans une phrase (WCAG 2.5.8, exception « en ligne ») : un lien
 *    affiché en ligne dont le bloc porte d'autre texte que lui.
 * Ne sont pas mesurés, faute d'être affichés : ce qui est masqué, replié,
 * hors de la page (lien d'évitement au repos) ou réservé aux lecteurs d'écran
 * (`.visually-hidden`, 1 px).
 */
const PLANCHER_TEXTE = 14;
const CIBLE_TACTILE = 44;

/** Mesure dans la page ; rend la liste des fautes, sans rien affirmer. */
function mesurerGardeFous({ plancher, cible, cibles }) {
  const fautes = [];
  const affiche = (el) => {
    if (!el.checkVisibility({ checkOpacity: true, checkVisibilityCSS: true })) return false;
    const r = el.getBoundingClientRect();
    if (r.width <= 1 || r.height <= 1) return false;
    if (r.right <= 0 || r.bottom <= 0 || r.left >= document.documentElement.scrollWidth) return false;
    return true;
  };
  const nom = (el) => {
    const t = (el.getAttribute("aria-label") || el.textContent || "").replace(/\s+/g, " ").trim().slice(0, 50);
    const c = typeof el.className === "string" && el.className ? "." + el.className.trim().split(/\s+/).join(".") : "";
    const parent = el.parentElement;
    const pc = parent && typeof parent.className === "string" && parent.className ? "." + parent.className.trim().split(/\s+/).join(".") : "";
    return `${el.tagName.toLowerCase()}${c} « ${t} » (dans ${parent ? parent.tagName.toLowerCase() + pc : "?"})`;
  };
  // Lien dans une phrase : affiché en ligne, dans un bloc qui porte d'autre texte que lui.
  // Un lien de navigation (menu, fil d'Ariane) n'en est jamais un, séparateurs ou non.
  const dansUnePhrase = (a) => {
    if (a.closest("nav, .fil")) return false;
    if (getComputedStyle(a).display !== "inline") return false;
    let bloc = a.parentElement;
    while (bloc && getComputedStyle(bloc).display === "inline") bloc = bloc.parentElement;
    const texte = (bloc?.textContent ?? "").replace(/\s+/g, "");
    return texte.length > a.textContent.replace(/\s+/g, "").length;
  };
  if (cibles) {
    const sel = "a[href], button, summary, select, [role='button'], [role='tab'], [role='switch'], input[type='submit'], input[type='button']";
    for (const el of document.querySelectorAll(sel)) {
      if (!affiche(el)) continue;
      if (el.closest("svg")) continue;
      if (el.matches("a[href]") && dansUnePhrase(el)) continue;
      // Lien étiré (`::after` en position absolue sur tout son bloc, ex. les arrêts du
      // circuit) : ce qu'on touche est le bloc qu'il couvre, c'est lui qu'on mesure.
      const apres = getComputedStyle(el, "::after");
      const etire = el.matches("a[href]") && apres.content !== "none" && apres.position === "absolute" && el.offsetParent;
      const h = (etire ? el.offsetParent : el).getBoundingClientRect().height;
      if (h < cible - 0.5) fautes.push(`cible ${h.toFixed(1)} px : ${nom(el)}`);
    }
  }
  const vus = new Set();
  // Sans fonction de filtre : la page mesurée n'exécute pas de script.
  const marche = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
  for (let n = marche.nextNode(); n; n = marche.nextNode()) {
    if (!n.nodeValue.trim()) continue;
    const el = n.parentElement;
    if (!el || vus.has(el)) continue;
    vus.add(el);
    if (el.closest("script, style, noscript, template, option")) continue;
    if (el.closest(".graduation")) continue;
    if (!affiche(el)) continue;
    const rr = document.createRange();
    rr.selectNodeContents(n);
    const b = rr.getBoundingClientRect();
    if (b.width < 1 || b.height < 1) continue;
    const taille = parseFloat(getComputedStyle(el).fontSize);
    if (taille < plancher - 0.01) fautes.push(`texte ${taille} px : ${nom(el)}`);
  }
  return fautes;
}

/**
 * Les deux contrôles sur chaque écran ouvert du parcours, tel qu'il est au
 * moment de l'étape (dépliés, corrigé, tiroir ouvert compris), à sa largeur.
 * Son DOM, sans scripts, est rendu dans une page d'un contexte tactile à part
 * (`hasTouch` : `pointer: coarse`, `hover: none`) : émuler le doigt sur la
 * page du parcours y laisserait `hover: none` collé pour la suite (Chromium,
 * vérifié le 08/12/2026). Un écran déjà mesuré à l'identique ne l'est pas
 * deux fois.
 */
let contexteTactile = null;
const ecransMesures = new Set();
async function gardeFous(browser, base, etape) {
  if (!contexteTactile) contexteTactile = await browser.newContext({ hasTouch: true, javaScriptEnabled: false });
  const origine = new URL(base).origin;
  for (const c of browser.contexts()) {
    if (c === contexteTactile) continue;
    for (const p of c.pages()) {
      if (p.isClosed() || !p.url().startsWith(origine)) continue;
      const html = await p
        .evaluate(() => {
          if (document.contentType !== "text/html" || !document.body) return null;
          const d = document.documentElement.cloneNode(true);
          // Sans scripts, `noscript` s'afficherait : il n'est pas à l'écran du parcours.
          d.querySelectorAll("script, noscript, link[rel=preload], link[rel=modulepreload]").forEach((s) => s.remove());
          return "<!doctype html>" + d.outerHTML;
        })
        .catch(() => null);
      if (!html) continue;
      const vue = p.viewportSize() ?? { width: 1280, height: 900 };
      const cle = `${vue.width}x${vue.height}|${html}`;
      if (ecransMesures.has(cle)) continue;
      ecransMesures.add(cle);
      const p2 = await contexteTactile.newPage({ viewport: vue });
      try {
        await p2.setContent(html.replace(/<head([^>]*)>/, `<head$1><base href="${origine}/">`), { waitUntil: "load" });
        await p2.evaluate(() => document.fonts.ready);
        // Les animations d'entrée (`.entree-page`, de l'opacité 0 à 1) repartiraient de zéro
        // dans la copie : on les mène à leur fin, sinon la page entière passerait pour masquée.
        await p2.evaluate(() => {
          for (const a of document.getAnimations()) {
            const t = a.effect && a.effect.getComputedTiming();
            if (t && Number.isFinite(t.endTime)) a.finish();
          }
        });
        assert.ok(await p2.evaluate(() => matchMedia("(pointer: coarse)").matches), "garde-fous : pointeur tactile");
        const fautes = await p2.evaluate(mesurerGardeFous, { plancher: PLANCHER_TEXTE, cible: CIBLE_TACTILE, cibles: true });
        const ecran = `${new URL(p.url()).pathname} à ${vue.width} px, étape « ${etape} »`;
        assert.deepEqual(fautes, [], `garde-fous (au doigt, cibles de 44 px ; texte d'au moins 14 px) : ${ecran}`);
      } finally {
        await p2.close();
      }
    }
  }
}

const etapes = [];
let navigateur = null;
/** Une étape réussie : les garde-fous passent d'abord sur chaque écran ouvert (question 139). */
const ok = async (m) => {
  if (navigateur) await gardeFous(navigateur, BASE, m);
  etapes.push("✔ " + m);
  console.log("✔", m);
};

/*
 * Pastille d'état d'un module (08/12/2026, question 106, choix a) : une seule,
 * pour les trois rôles. Elle porte ensemble un pictogramme, un mot et un nom
 * accessible qui redit le mot et son détail écrit — jamais une infobulle seule.
 * Vérifie les trois dans `conteneur`, puis rend { etat, mot, detail }.
 */
const ETATS_PASTILLE = ["a-faire", "en-cours", "en-attente", "acquis", "a-revoir", "ferme", "a-rediger"];
async function lirePastille(conteneur) {
  const p = conteneur.locator(".pastille-etat");
  assert.equal(await p.count(), 1, "une seule pastille d'état");
  const etat = await p.getAttribute("data-etat");
  assert.ok(ETATS_PASTILLE.includes(etat), "pastille : un des six états, ou « à rédiger » : " + etat);
  const picto = p.locator("svg.pastille-etat-picto");
  assert.ok(await picto.isVisible(), "pastille : un pictogramme visible");
  assert.ok((await picto.locator("path, circle, rect").count()) > 0, "pastille : un pictogramme tracé");
  const mot = (await p.locator(".pastille-etat-mot").innerText()).trim();
  assert.ok(mot.length > 0, "pastille : un mot");
  const d = p.locator(".pastille-etat-detail");
  const detail = (await d.count()) > 0 ? (await d.innerText()).trim() : "";
  const nom = detail ? `${mot} — ${detail}` : mot;
  assert.equal(await p.getAttribute("aria-label"), nom, "pastille : le nom accessible redit le mot et son détail");
  assert.equal(await conteneur.getByRole("img", { name: nom, exact: true }).count(), 1, "pastille : nommée pour un lecteur d'écran");
  assert.equal(await p.getAttribute("title"), null, "pastille : rien dans une infobulle");
  return { etat, mot, detail };
}

/*
 * Le détail de la pastille reste lisible quand la place manque (relecture du
 * 08/12/2026) : il passe à la ligne sous le mot, chaque mot entier — sans
 * `flex-wrap`, il se réduisait à côté du mot jusqu'à une lettre par ligne à
 * 320 px. Vérifie aussi que la pastille ne sort pas de `cadre`.
 */
/*
 * Accueil de l'agent (question 174, choix a, 10/12/2026) : les modules qui s'ouvrent d'abord, dans l'ordre du
 * parcours ; les autres dans le repli « Pas encore ouverts (N) », fermé par défaut. Vérifie la règle, déplie le
 * repli, et rend { ouverts, fermes, tous } dans l'ordre affiché ; avec `programme`, l'ordre de chaque liste.
 */
async function grilleAgent(p, programme = null) {
  const g = await p.evaluate(() => {
    const lire = (ul) => (ul ? [...ul.querySelectorAll(":scope > li")].map((x) => ({ id: x.dataset.module, ferme: x.classList.contains("est-ferme") })) : []);
    const repli = document.querySelector("details.modules-fermes");
    const premiere = [...document.querySelectorAll("ul.grille-pastilles")].find((u) => !u.closest("details.modules-fermes"));
    return {
      ouverts: lire(premiere),
      fermes: lire(repli && repli.querySelector("ul.grille-pastilles")),
      repli: repli ? { ouvert: repli.open, resume: repli.querySelector(":scope > summary").textContent.trim() } : null,
    };
  });
  assert.ok(g.ouverts.every((x) => !x.ferme), "accueil de l'agent : les modules ouverts d'abord (question 174)");
  assert.ok(g.fermes.every((x) => x.ferme), "accueil de l'agent : les autres dans le repli (question 174)");
  if (g.fermes.length > 0) {
    assert.ok(g.repli && !g.repli.ouvert, "accueil de l'agent : repli fermé par défaut (question 174)");
    assert.equal(g.repli.resume, `Pas encore ouverts (${g.fermes.length})`, "accueil de l'agent : le repli dit combien");
    await p.locator("details.modules-fermes > summary").click();
    await p.waitForFunction(() => document.querySelector("details.modules-fermes").open);
  } else {
    assert.equal(g.repli, null, "accueil de l'agent : pas de repli sans module fermé");
  }
  const ouverts = g.ouverts.map((x) => x.id);
  const fermes = g.fermes.map((x) => x.id);
  if (programme) {
    const rang = (id) => programme.indexOf(id);
    for (const l of [ouverts, fermes]) assert.deepEqual(l, [...l].sort((a, b) => rang(a) - rang(b)), "accueil de l'agent : dans l'ordre du parcours");
    assert.deepEqual([...ouverts, ...fermes].sort(), [...programme].sort(), "accueil de l'agent : chaque module du programme, une fois");
  }
  return { ouverts, fermes, tous: [...ouverts, ...fermes] };
}

/** Modules de l'accueil de l'agent dits « Fermé · banque en cours » (question 173), dans l'ordre affiché. */
const banqueEnCours = (p) =>
  p.locator(".grille-pastilles > li:has(.pastille-etat[aria-label='Fermé — banque en cours'])").evaluateAll((l) => l.map((x) => x.dataset.module));

/** Déplie le repli des modules fermés de l'accueil de l'agent, s'il y en a un (question 174). */
async function deplierFermes(p) {
  const repli = p.locator("details.modules-fermes");
  if ((await repli.count()) && !(await repli.evaluate((d) => d.open))) {
    await repli.locator(":scope > summary").click();
    await p.waitForFunction(() => document.querySelector("details.modules-fermes").open);
  }
}

async function detailEntier(conteneur, cadre, quoi) {
  const p = conteneur.locator(".pastille-etat");
  const m = await p.evaluate((el, selecteurCadre) => {
    const d = el.querySelector(".pastille-etat-detail");
    const boite = el.getBoundingClientRect();
    const bord = el.closest(selecteurCadre).getBoundingClientRect();
    const r = { dedans: boite.left >= bord.left - 0.5 && boite.right <= bord.right + 0.5, largeur: 0, plusLong: 0, mot: "" };
    if (!d) return r;
    const st = getComputedStyle(d);
    const ctx = document.createElement("canvas").getContext("2d");
    ctx.font = `${st.fontWeight} ${st.fontSize} ${st.fontFamily}`;
    r.largeur = d.getBoundingClientRect().width;
    for (const mot of d.textContent.trim().split(/\s+/)) {
      const l = ctx.measureText(mot).width;
      if (l > r.plusLong) Object.assign(r, { plusLong: l, mot });
    }
    return r;
  }, cadre);
  assert.ok(m.dedans, `${quoi} : la pastille reste dans son cadre`);
  assert.ok(m.plusLong <= m.largeur + 1, `${quoi} : chaque mot du détail entier (« ${m.mot} » : ${m.plusLong.toFixed(1)} px pour ${m.largeur.toFixed(1)} px)`);
}

/*
 * Banque déposée : huit QCM, un QIM, un schéma. Le scénario connaît le
 * corrigé et répond faux aux QCM 2 et 3 : 8 / 10 = 80 %, dans la bande de
 * garde (70 à 89 %), donc verdict indéterminé.
 */
const QCMS = [
  { enonce: "Quelle est la voie d'exposition prépondérante ? (plusieurs réponses)", options: [["L'inhalation", false], ["La voie cutanée", true], ["L'ingestion", false], ["La piqûre seule", false]], justification: "Les mesures de contamination surfacique montrent une exposition cutanée.", source: "INRS — TF 255 — 2020 — https://www.inrs.fr/media.html?refINRS=TF+255", eliminatoire: true },
  { enonce: "Quel grade correspond à un poste de travail en isolateur ?", options: [["Grade A", true], ["Grade B", false], ["Grade C", false], ["Grade D", false]], justification: "Le volume de travail est de classe A.", faux: true },
  { enonce: "Combien de paires de gants porte-t-on sous isolateur ?", options: [["Aucune", false], ["Une", false], ["Deux", true], ["Trois", false]], justification: "Double gantage.", faux: true },
  { enonce: "À quelle fréquence change-t-on les gants de l'isolateur ?", options: [["Selon la procédure interne", true], ["Jamais", false], ["Une fois par an", false], ["À chaque préparation", false]], justification: "Selon procédure." },
  { enonce: "Que faire en cas de rupture de gant ?", options: [["Continuer", false], ["Arrêter et changer le gant", true], ["Ignorer", false], ["Rincer à l'eau", false]], justification: "Arrêt immédiat." },
  { enonce: "Quel document trace la préparation ?", options: [["La fiche de fabrication", true], ["Le cahier de liaison", false], ["Rien", false], ["Le planning", false]], justification: "Traçabilité." },
  { enonce: "Qui libère la préparation ?", options: [["Le préparateur seul", false], ["Le pharmacien", true], ["L'infirmier", false], ["Le patient", false]], justification: "Libération pharmaceutique." },
  { enonce: "Quelle est la durée maximale de conservation d'un flacon entamé sans donnée de stabilité ?", options: [["Selon le RCP", true], ["Une semaine", false], ["Un mois", false], ["Illimitée", false]], justification: "RCP." },
];
const QIM = {
  enonce: "Concernant les ZAC, indiquer les propositions exactes.",
  propositions: [["ISO 5 = 3 520 particules par m³", true], ["Grade A : ISO 5 au repos et en activité", true], ["Le comptage particulaire renseigne sur la charge microbiologique", false], ["L'opérateur est le principal contributeur", true], ["Une sortie brève dispense de refaire l'habillage", false]],
};
const SCHEMA = { enonce: "Légendez les éléments repérés sur cette coupe d'isolateur.", mots: ["sas de transfert", "filtre terminal", "plan de travail", "bas"] };

const TEXTE_IMPORT = [
  ...QCMS.map((q, i) => {
    const lignes = [`QCM ${i + 1}. ${q.enonce}`];
    q.options.forEach(([texte, vrai], k) => lignes.push(`${"ABCD"[k]}. ${texte} (${vrai ? "V" : "F"})`));
    lignes.push(`Justification : ${q.justification}`);
    if (q.source) lignes.push(`Source : ${q.source}`);
    if (q.eliminatoire) lignes.push("Éliminatoire : oui");
    return lignes.join("\n");
  }),
  [`QIM 9. ${QIM.enonce}`, ...QIM.propositions.map(([t, v], k) => `${"ABCDE"[k]}. ${t} (${v ? "V" : "F"})`)].join("\n"),
  `SCHÉMA 1. ${SCHEMA.enonce}
Image : isolateur-coupe.png
1. sas de transfert (8, 12, 33, 25)
2. filtre HEPA | filtre terminal (54, 12, 37, 25)
3. plan de travail (8, 56, 83, 31)
Justification : cf. procédure interne.`,
].join("\n\n") + "\n";

(async () => {
  const browser = await chromium.launch();
  navigateur = browser;
  const ctx = await browser.newContext({ viewport: { width: 1280, height: 900 } });
  // Introduction animée (27/09/2026) : vérifiée à part (étape 0 bis) ; ici
  // tenue pour vue, sinon elle couvrirait les quinze premières secondes.
  await ctx.addCookies([{ name: "fp_intro", value: "1", url: BASE }]);
  const page = await ctx.newPage();
  page.on("pageerror", (e) => console.log("ERREUR PAGE:", page.url(), e.message));
  page.on("console", (m) => { if (m.type() === "error") console.log("CONSOLE:", m.text()); });
  // Aucune ressource tierce (décision du 23/09/2026) : toute requête hors de
  // l'origine du site, dans chaque contexte, est relevée et fait échouer la fin
  // du parcours. Seule exception, la page « pirate » que le test d'encadrement
  // sert lui-même depuis une autre origine.
  const originesAdmises = new Set([new URL(BASE).origin]);
  const tiers = new Set();
  const surveillerTiers = (c) =>
    c.on("request", (r) => {
      const u = r.url();
      if (/^https?:/.test(u) && !originesAdmises.has(new URL(u).origin)) tiers.add(new URL(u).host);
    });
  surveillerTiers(ctx);
  /** Capture d'un écran (ou d'un élément), seulement si CAPTURES est défini. */
  const capture = async (nom, cible) => {
    if (!CAPTURES) return;
    const chemin = path.join(CAPTURES, nom + ".png");
    if (cible) await cible.screenshot({ path: chemin });
    else await page.screenshot({ path: chemin, fullPage: true });
  };
  /** Capture d'un document HTML rendu à part (rapport A4). */
  const captureHtml = async (nom, html) => {
    if (!CAPTURES) return;
    const p2 = await ctx.newPage();
    await p2.setContent(html.replace("<head>", `<head><base href="${BASE}/">`), { waitUntil: "load" });
    await p2.screenshot({ path: path.join(CAPTURES, nom + ".png"), fullPage: true });
    await p2.close();
  };

  // 0. santé
  const sante = await (await page.request.get(BASE + "/api/sante")).json();
  assert.equal(sante.base, "joignable");
  assert.equal(sante.conservation, "pseudonyme");
  assert.match(sante.horloge, /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}\.\d{3}Z$/);
  assert.ok(Math.abs(Date.parse(sante.horloge) - Date.now()) < 60_000, "horloge du serveur à moins d'une minute du poste");
  assert.match(String(sante.mise_en_service), /^\d{4}-\d{2}-\d{2}$/);
  assert.equal(sante.base_ip, "4", "base jointe en IPv4 par défaut (DATABASE_IP)");
  assert.equal(sante.base_erreur, null);
  // étiquette d'instance (question 23, choix b) : la base servie est bien
  // celle que l'environnement déclare, sinon la page de santé la refuserait
  assert.ok("base_instance" in sante, "page de santé : étiquette d'instance exposée");
  assert.equal(sante.base_refus, null, "aucun refus d'instance");
  if (process.env.BASE_ATTENDUE) {
    assert.equal(sante.base_instance, process.env.BASE_ATTENDUE, "étiquette inscrite dans la base");
  }
  await ok("santé : base joignable, conservation pseudonyme, horloge et étiquette d'instance exposées");

  // 0 bis. introduction animée (27/09/2026, components/Introduction.tsx) :
  //    jouée à l'ouverture d'une session de navigation. Un clic ou un toucher
  //    ne la passe jamais : il floute le pourtour et montre « Passer
  //    l'introduction » en bas à droite, aux couleurs du site ; pendant le vol
  //    final, il ne fait rien (question 82). Le bouton, une touche, Échap ou sa
  //    propre fin la passent ; jamais rejouée dans la session, absente en
  //    mouvement réduit. Chaque cas part d'un contexte neuf, sans le cookie
  //    `fp_intro` que portent d'avance les autres contextes du parcours.
  {
    const ouvrir = async (options) => {
      const c = await browser.newContext(options);
      surveillerTiers(c);
      const p = await c.newPage();
      p.on("pageerror", (e) => console.log("ERREUR PAGE:", p.url(), e.message));
      p.on("console", (m) => { if (m.type() === "error") console.log("CONSOLE:", m.text()); });
      await p.goto(BASE + "/connexion");
      return { c, p };
    };
    // Le composant pose son cookie au montage : l'hydratation est faite.
    const monte = async (c) => {
      for (let i = 0; i < 50 && !(await c.cookies()).some((k) => k.name === "fp_intro"); i++) {
        await new Promise((r) => setTimeout(r, 100));
      }
      const k = (await c.cookies()).find((x) => x.name === "fp_intro");
      assert.ok(k && k.value === "1" && k.expires === -1, "cookie de session fp_intro posé au montage");
    };
    // Pourtour flouté et bouton montrés, transitions finies.
    const revelee = (p) =>
      p.waitForFunction(() =>
        [".intro-flou", ".intro-passer"].every((s) => getComputedStyle(document.querySelector(s)).opacity === "1"),
      );

    // a. elle couvre la page ; la touche qui la passe entre dans le champ ; pas de rejeu
    let { c, p } = await ouvrir({ viewport: { width: 1280, height: 800 } });
    await p.waitForSelector(".intro");
    await monte(c);
    assert.ok(
      await p.evaluate(() => !!document.elementFromPoint(innerWidth / 2, innerHeight / 2)?.closest(".intro")),
      "l'introduction couvre la page",
    );
    await p.focus("input[name=code]");
    await p.keyboard.type("a");
    await p.waitForSelector(".intro", { state: "detached" });
    assert.equal(await p.inputValue("input[name=code]"), "a", "la touche qui passe l'introduction n'est pas perdue");
    await p.reload();
    assert.equal(await p.locator(".intro").count(), 0, "pas rejouée dans la même session");
    await c.close();

    // b. un clic floute le pourtour et montre le bouton, en bas à droite, aux
    //    couleurs du site ; un second clic hors du bouton ne passe pas ; le
    //    bouton passe
    ({ c, p } = await ouvrir({ viewport: { width: 1280, height: 800 } }));
    await monte(c);
    assert.equal(await p.$eval(".intro-passer", (b) => getComputedStyle(b).opacity), "0", "bouton caché avant le clic");
    await p.mouse.click(640, 400);
    await revelee(p);
    const vu = await p.$eval(".intro-passer", (b) => {
      const r = b.getBoundingClientRect();
      return {
        droite: innerWidth - r.right,
        bas: innerHeight - r.bottom,
        fond: getComputedStyle(b).backgroundColor,
        flou: getComputedStyle(document.querySelector(".intro-flou")).backdropFilter,
      };
    });
    assert.ok(vu.droite >= 0 && vu.droite <= 24 && vu.bas >= 0 && vu.bas <= 24, "bouton dans le coin inférieur droit");
    assert.equal(vu.fond, "rgb(0, 85, 134)", "bouton aux couleurs du site (--marque)");
    assert.match(vu.flou, /blur/, "pourtour flouté");
    await p.mouse.click(60, 120);
    await p.waitForTimeout(300);
    assert.equal(await p.getAttribute(".intro", "data-etat"), "joue", "un second clic hors du bouton ne passe pas");
    await p.click(".intro-passer");
    await p.waitForSelector(".intro", { state: "detached" });
    await c.close();

    // b bis. téléphone : un toucher montre le bouton ; le toucher du bouton passe
    //    et n'active rien dessous
    ({ c, p } = await ouvrir({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true }));
    await monte(c);
    await p.touchscreen.tap(195, 422);
    await revelee(p);
    await p.tap(".intro-passer");
    await p.waitForSelector(".intro", { state: "detached" });
    assert.match(p.url(), /\/connexion$/, "le toucher n'a rien activé sous l'introduction");
    await c.close();

    // b ter. clavier : le bouton paraît avec le focus ; Entrée passe
    ({ c, p } = await ouvrir({ viewport: { width: 1280, height: 800 } }));
    await monte(c);
    await p.focus(".intro-passer");
    await revelee(p);
    await p.keyboard.press("Enter");
    await p.waitForSelector(".intro", { state: "detached" });
    await c.close();

    // c. Échap
    ({ c, p } = await ouvrir({ viewport: { width: 1280, height: 800 } }));
    await monte(c);
    await p.keyboard.press("Escape");
    await p.waitForSelector(".intro", { state: "detached" });
    await c.close();

    // d. fin naturelle, accélérée (animations menées à leur terme) : la page répond
    ({ c, p } = await ouvrir({ viewport: { width: 1280, height: 800 } }));
    await monte(c);
    await p.evaluate(() =>
      document.getAnimations().forEach((a) => {
        try {
          a.finish();
        } catch {
          // animation sans fin (vague de la fiole, décor du site)
        }
      }),
    );
    await p.waitForSelector(".intro", { state: "detached" });
    await p.click("input[name=code]");
    await c.close();

    // d bis. vol final : le bouton sorti, un clic ne fait rien ; l'introduction
    //    finit seule. Le composant apprend la sortie du bouton par l'événement
    //    `animationstart`, qui suit le style calculé d'une image ou deux : on
    //    l'attend avant de cliquer.
    ({ c, p } = await ouvrir({ viewport: { width: 1280, height: 800 } }));
    await monte(c);
    await p.evaluate(() => {
      addEventListener("animationstart", (e) => {
        if (e.animationName === "intro-bouton-sort") window.boutonSorti = true;
      });
      document.getAnimations().forEach((a) => {
        a.currentTime = 13400;
      });
    });
    await p.waitForFunction(
      () => window.boutonSorti && getComputedStyle(document.querySelector(".intro-passer")).visibility === "hidden",
    );
    await p.mouse.click(640, 400);
    await p.waitForTimeout(300);
    assert.equal(await p.getAttribute(".intro", "data-etat"), "joue", "un clic pendant le vol final ne passe pas");
    assert.equal(await p.getAttribute(".intro", "data-revele"), null, "ni ne montre le flou et le bouton");
    await p.waitForSelector(".intro", { state: "detached" });
    await c.close();

    // e. mouvement réduit : jamais jouée
    ({ c, p } = await ouvrir({ viewport: { width: 1280, height: 800 }, reducedMotion: "reduce" }));
    await p.waitForFunction(() => !document.querySelector(".intro"));
    await p.click("input[name=code]");
    await c.close();
  }
  await ok("introduction : couvre la page à l'ouverture ; un clic ou un toucher floute le pourtour et montre « Passer l'introduction » en bas à droite aux couleurs du site, sans passer, et rien pendant le vol final ; passée par le bouton (souris, toucher, Entrée), une touche gardée, Échap ou sa fin ; pas rejouée dans la session ; absente en mouvement réduit");

  // 1. connexion de l'administrateur initial
  //    Amorçage par la variable ADMIN_INITIAL (décision du 19/09/2026) : plus
  //    aucun bouton public ne crée ce compte. La page de connexion étant
  //    ouverte à tous, un tel bouton offrait le rôle d'administrateur au
  //    premier venu tant que la base était vide.
  await page.goto(BASE + "/connexion");
  // icône d'onglet : le logo Pharmacotechnie, servi avant toute session
  // (le filtre d'entrée laisse passer les fichiers `.png`)
  const hrefIcone = await page.getAttribute('link[rel="icon"]', "href");
  assert.equal(hrefIcone, "/pharmaco-icone.png", "icône d'onglet = emblème Pharmacotechnie");
  const icone = await page.request.get(BASE + hrefIcone);
  assert.equal(icone.status(), 200, "icône servie sans session");
  assert.match(icone.headers()["content-type"], /image\/png/);
  await ok("icône d'onglet : logo Pharmacotechnie servi sans session");
  // la porte d'amorçage n'existe plus sur cette page publique
  assert.equal(
    await page.locator("button:has-text(\"Créer l'administrateur initial\")").count(),
    0,
    "aucun bouton d'amorçage sur la page de connexion",
  );
  assert.equal(
    await page.locator("text=Première mise en service").count(),
    0,
    "aucun encart d'amorçage sur la page de connexion",
  );
  await ok("amorçage : aucune porte publique sur /connexion");

  // 1 bis. volet d'avant-connexion (19/09/2026) : plus un seul raccourci vers
  //        une page gardée — ils renvoyaient tous ici —, des informations à la
  //        place, et le seul écran réellement public.
  const volet = page.locator("nav.rail");
  for (const absent of ["Mes modules", "Composer le programme", "Ma progression", "Le dispositif", "Questions fréquentes"]) {
    assert.equal(await volet.locator(`text=${absent}`).count(), 0, `volet de connexion : « ${absent} » encore présent`);
  }
  assert.equal(await volet.locator("text=Avant d'entrer").count(), 1, "volet de connexion : bloc d'information");
  assert.equal(await volet.locator("text=Votre code").count(), 1, "volet de connexion : bloc « Votre code »");
  assert.equal(await volet.locator('a[href="/donnees-personnelles"]').count(), 1, "volet de connexion : lien public conservé");
  assert.equal(await volet.locator("a").count(), 1, "volet de connexion : un seul lien, le public");
  assert.equal(await volet.locator("a.rail-onglet").count(), 1, "volet de connexion : ce lien est l'onglet RGPD");
  assert.equal(await volet.locator("a.rail-onglet .picto-menu--rgpd").count(), 1, "volet de connexion : cadenas de l'onglet RGPD (question 77)");
  assert.equal(await page.locator("main a[href='/donnees-personnelles']").count(), 0, "connexion : plus de ligne RGPD dans la page");
  await ok("volet de connexion : aucun raccourci gardé, trois blocs d'information");

  // La mention « phase d'essai » a quitté les écrans (19/09/2026).
  assert.equal(await page.locator("text=Phase d'essai").count(), 0, "mention d'essai encore à l'écran");
  await ok("écrans : plus aucune mention de phase d'essai");

  const codeAdmin = process.env.ADMIN_INITIAL ?? "";
  assert.match(codeAdmin, /^[A-Z2-9]{5}-[A-Z2-9]{5}$/, "ADMIN_INITIAL posé pour la vérification");
  await page.fill("input[name=code]", codeAdmin);
  await page.click('button:has-text("Entrer")');
  // Accueil après la connexion, pour tous les profils (question 91, choix a).
  await page.waitForURL(/\/accueil$/);
  await page.waitForSelector("text=Administrateur initial");
  await ok("amorçage par ADMIN_INITIAL : session administrateur ouverte, sur l'accueil");

  // 1 ter. visite guidée du premier passage (19/09/2026) : elle s'ouvre seule,
  //        se parcourt, se ferme, ne revient pas, et se rouvre à la demande.
  const visite = page.locator(".visite");
  await visite.waitFor({ state: "visible", timeout: 5000 });
  assert.match(await page.locator(".visite-entete .sur-titre").innerText(), /étape 1 sur 6/i, "visite admin : six étapes");
  await page.click('.visite button:has-text("Suivant")');
  assert.match(await page.locator(".visite-entete .sur-titre").innerText(), /étape 2 sur 6/i);
  assert.equal(await page.locator('.visite a[href="/admin/pilotage"]').count(), 1, "visite admin : lien vers le pilotage");
  await page.click('.visite button:has-text("Passer")');
  await visite.waitFor({ state: "detached", timeout: 3000 });
  await page.reload();
  await page.waitForTimeout(400);
  assert.equal(await page.locator(".visite").count(), 0, "la visite revient après avoir été vue");
  // Question 154 : seule la visite du poste change de version ; celle de l'administration garde sa clé v1.
  assert.deepEqual(
    await page.evaluate(() => Object.keys(localStorage).filter((k) => k.startsWith("fp-tutoriel-")).sort()),
    ["fp-tutoriel-admin-v1"],
    "visite de l'administration : clé de version 1, inchangée",
  );
  // Sélecteur porté sur le volet : depuis le paquet A, le bouton existe en
  // deux endroits — le volet permanent et l'accès rapide, qui le porte sous
  // 62 rem où le volet est masqué.
  await page.click('#volet-principal .rail-bouton:has-text("Revoir la présentation")');
  await visite.waitFor({ state: "visible", timeout: 3000 });
  assert.match(await page.locator(".visite-entete .sur-titre").innerText(), /étape 1 sur 6/i, "reprise à la première étape");
  await page.keyboard.press("Escape");
  await visite.waitFor({ state: "detached", timeout: 3000 });
  await ok("visite guidée : ouverte au premier passage, six étapes admin, non rejouée, rouvrable");

  /**
   * Referme la visite du profil qui vient d'entrer et rend ce qu'elle disait,
   * ou `null` si ce profil l'avait déjà vue. Chaque première connexion d'un
   * profil l'ouvre : sans cette fermeture, son voile intercepte les clics de
   * tout ce qui suit.
   */
  const fermerVisite = async () => {
    const boite = page.locator(".visite");
    await page.waitForTimeout(400);
    if ((await boite.count()) === 0) return null;
    const entete = await page.locator(".visite-entete .sur-titre").innerText();
    const texte = await boite.innerText();
    await page.keyboard.press("Escape");
    await boite.waitFor({ state: "detached", timeout: 3000 });
    return { entete, texte };
  };

  /**
   * Validation d'une évaluation (21/09/2026) : le récapitulatif s'ouvre d'abord et
   * demande un second geste — « Valider l'évaluation » ne corrige plus au premier clic.
   */
  const ouvrirRecap = async () => {
    await page.click("button:has-text(\"Valider l'évaluation\")");
    await page.waitForSelector(".recap");
  };
  const validerEvaluation = async () => {
    await ouvrirRecap();
    await page.click(".recap button:has-text('Valider définitivement')");
    await page.waitForSelector(".recap", { state: "detached" });
  };

  // 2. codes tuteur et poste, sur la page des codes d'accès (Équipe, question 91)
  await page.goto(BASE + "/admin");
  await page.waitForSelector("h1:has-text(\"Codes d'accès\")");
  // Question 95 (choix a) : plus de libellé saisi. Le type de profil, pris dans une liste fermée
  // (INTERNE ajouté, question 96), nomme le code TYPE-n, au premier numéro jamais donné pour ce type.
  assert.equal(await page.locator("form:has(select[name=role]) input[name=libelle]").count(), 0, "aucun champ libre pour nommer un code");
  assert.deepEqual(
    await page.locator("select[name=type] option").evaluateAll((o) => o.map((x) => x.value)),
    ["", "PHARMACIEN", "INTERNE", "PREPARATEUR", "OPQ", "ASH"],
  );
  assert.equal(await page.locator("select[name=type]").evaluate((x) => x.checkValidity()), false, "le type se choisit avant de générer");
  await page.selectOption("select[name=role]", "tuteur");
  await page.selectOption("select[name=type]", "PREPARATEUR");
  await page.click("button:has-text(\"Générer le code\")");
  await page.waitForURL(/nouveau=/);
  const codeTuteur = new URL(page.url()).searchParams.get("nouveau");
  assert.match(codeTuteur, /^[A-Z2-9]{5}-[A-Z2-9]{5}$/);
  const libelleTuteur = new URL(page.url()).searchParams.get("libelle");
  assert.equal(libelleTuteur, "PREPARATEUR-0", "premier code de ce type : numéro 0");
  await page.waitForSelector(`text=Code créé pour « ${libelleTuteur} »`);
  // Un type hors de la liste, forgé dans la page, est refusé par le serveur : rien n'est créé.
  const codesAvantForge = await page.locator("li.carte").count();
  await page.locator("select[name=type]").evaluate((x) => {
    const o = document.createElement("option");
    o.value = "Tuteur chimio";
    x.append(o);
    x.value = o.value;
  });
  await page.click("button:has-text(\"Générer le code\")");
  await page.waitForURL(/erreur=type-inconnu/);
  await page.waitForSelector("[role=alert]:has-text('Choisissez le type de profil')");
  assert.equal(await page.locator("li.carte").count(), codesAvantForge, "type forgé : aucun code créé");
  // L'administration est réservée au type PHARMACIEN (question 97, choix a) : un autre type est refusé.
  await page.selectOption("select[name=role]", "admin");
  await page.selectOption("select[name=type]", "OPQ");
  await page.click("button:has-text(\"Générer le code\")");
  await page.waitForURL(/erreur=type-role/);
  await page.waitForSelector("[role=alert]:has-text('est de type Pharmacien')");
  assert.equal(await page.locator("li.carte").count(), codesAvantForge, "administration d'un autre type : aucun code créé");
  // Un code de poste prend la filière et le niveau du métier de son type (question 98, choix a) :
  // OPQ, de l'aide en pharmacie, n'ouvre pas le niveau N1a du préparateur.
  assert.equal(
    await page.locator('select[name=niveau] optgroup[label="Préparateur en pharmacie"] option[value="N1a"]').count(),
    1,
    "niveaux rangés par métier",
  );
  await page.selectOption("select[name=role]", "poste");
  await page.selectOption("select[name=type]", "OPQ");
  await page.selectOption("select[name=niveau]", "N1a");
  await page.click("button:has-text(\"Générer le code\")");
  await page.waitForURL(/erreur=type-metier/);
  await page.waitForSelector("[role=alert]:has-text('du métier de son type')");
  assert.equal(await page.locator("li.carte").count(), codesAvantForge, "code de poste d'un autre métier : aucun code créé");
  await ok("code tuteur créé : " + codeTuteur + ", nommé " + libelleTuteur + " par le site ; aucun champ libre, type forgé refusé, administration réservée au type Pharmacien, code de poste d'un autre métier refusé");

  // 2b. signature du pharmacien déposée (image réduite dans le navigateur)
  await page.goto(BASE + "/admin/signature");
  await page.waitForSelector("text=Aucune signature déposée");
  await page.setInputFiles("input[name=fichier]", PNG);
  await page.waitForSelector("text=Signature enregistrée");
  await page.reload();
  await page.waitForSelector("img[alt='Signature déposée']");
  await ok("signature du pharmacien déposée et rattachée au code admin");

  // 2c. identifiant d'agent généré par le site — aucun nom saisi nulle part
  await page.goto(BASE + "/admin/personnel");
  await page.click("button:has-text('Créer un identifiant')");
  await page.waitForURL(/ok=cree&identifiant=/);
  const identifiant = new URL(page.url()).searchParams.get("identifiant");
  assert.equal(identifiant, "AG-001");
  await page.waitForSelector("code:has-text('AG-001')");
  await capture("01-personnel-identifiants");
  await ok("identifiant d'agent créé : " + identifiant);

  // 3. nouvelle question QCM validée
  await page.goto(BASE + "/admin/questions/nouvelle?module=comportement-zac");
  await page.fill("textarea[name=enonce]", "Question de test créée dans le formulaire ?");
  const champs = page.locator(".proposition--editeur input[type=text]");
  await champs.nth(0).fill("Bonne réponse");
  await champs.nth(1).fill("Mauvaise 1");
  await champs.nth(2).fill("Mauvaise 2");
  await champs.nth(3).fill("Mauvaise 3");
  await page.locator(".proposition--editeur input[type=checkbox]").nth(0).check();
  await page.fill("textarea[name=justification]", "Parce que c'est la bonne.");
  await page.fill("textarea[name=references]", "ANSM — BPP 2023 — 21/07/2023 — https://ansm.sante.fr/x");
  assert.equal(await page.locator("select[name=statut] option[value=valide]").count(), 0, "pas de validation à l'enregistrement");
  // Niveau de la question (22/09/2026) : trois paliers et « à préciser », sans valeur par défaut.
  assert.deepEqual(
    await page.locator("select[name=niveauQuestion] option").evaluateAll((o) => o.map((x) => x.value)),
    ["", "initial", "intermediaire", "avance"],
  );
  assert.equal(await page.locator("select[name=niveauQuestion]").inputValue(), "", "aucun niveau deviné");
  await page.selectOption("select[name=niveauQuestion]", "intermediaire");
  await page.click("button:has-text('Créer la question')");
  // Sans adresse de retour, l'arborescence réduite au module (vue par défaut, 01/10/2026) ; la liste se demande.
  await page.waitForURL(/admin\/questions\?module=comportement-zac&ok=creee/);
  assert.equal(await page.locator("nav.bascule-vue a[aria-current=true]").innerText(), "Arborescence", "après création, l'arborescence");
  // Repliée, filtre compris (question 91) : la question est dans l'arbre, pas encore en vue.
  await page.locator("details.arbo-question", { hasText: "Question de test créée dans le formulaire" }).first().waitFor({ state: "attached" });
  await page.goto(BASE + "/admin/questions?vue=liste&module=comportement-zac");
  await page.waitForSelector("text=Question de test créée dans le formulaire");
  const ligneCreee = page.locator(".question-ligne", { hasText: "Question de test créée dans le formulaire" });
  assert.equal(await ligneCreee.locator(".etiquette", { hasText: /^Intermédiaire$/i }).count(), 1, "niveau affiché dans la banque");
  await page.goto(BASE + "/admin/questions?vue=liste&module=comportement-zac&niveau=intermediaire");
  await page.waitForSelector("text=Question de test créée dans le formulaire");
  await page.goto(BASE + "/admin/questions?vue=liste&module=comportement-zac&niveau=avance");
  assert.equal(
    await page.locator(".question-ligne", { hasText: "Question de test créée dans le formulaire" }).count(),
    0,
    "le filtre de niveau écarte les autres paliers",
  );
  // Administration (23/09/2026) : elle valide aussi ses questions. L'écart aux quatre yeux se dit
  // avant le geste, puis se lit sur la question et au journal. La question repart ensuite « à
  // vérifier » : la suite du parcours garde ses comptes.
  await page.goto(BASE + "/admin/questions?vue=liste&module=comportement-zac&statut=a_verifier");
  const ligneAuteur = page.locator(".question-ligne", { hasText: "Question de test créée dans le formulaire" });
  await ligneAuteur.locator("text=vous en êtes l'auteur : validation tracée comme telle").waitFor();
  await Promise.all([
    page.waitForResponse((r) => r.request().method() === "POST" && r.status() === 303),
    ligneAuteur.locator("form button:has-text('Valider')").click(),
  ]);
  await page.goto(BASE + "/admin/questions?vue=liste&module=comportement-zac&statut=valide");
  const ligneValidee = page.locator(".question-ligne", { hasText: "Question de test créée dans le formulaire" });
  await ligneValidee.locator(".etiquette:text-is('Validée par son auteur')").waitFor();
  await ligneValidee.locator(".legende", { hasText: "(son auteur)" }).waitFor();
  await Promise.all([
    page.waitForResponse((r) => r.request().method() === "POST" && r.status() === 303),
    ligneValidee.locator("form button:has-text('Remettre à vérifier')").click(),
  ]);
  await page.goto(BASE + "/admin/questions?vue=liste&module=comportement-zac&statut=a_verifier");
  await page.locator(".question-ligne", { hasText: "Question de test créée dans le formulaire" }).waitFor();
  await page.goto(BASE + "/admin/journal");
  await page.waitForSelector("code:text-is('statut-question:valide-par-auteur')");
  await ok("question QCM créée à vérifier, niveau intermédiaire enregistré et filtrable ; validée par son auteur administrateur, dit avant le geste, marqué sur la question et au journal, puis remise à vérifier");

  // 3c. question réservée à l'évaluation (question 18, choix c) : créée par l'administrateur, validée à l'étape 5 par le tuteur
  const ENONCE_RESERVEE = "Question réservée à l'évaluation ?";
  await page.goto(BASE + "/admin/questions/nouvelle?module=comportement-zac");
  await page.fill("textarea[name=enonce]", ENONCE_RESERVEE);
  const champsR = page.locator(".proposition--editeur input[type=text]");
  await champsR.nth(0).fill("Réservée juste");
  await champsR.nth(1).fill("Réservée fausse 1");
  await champsR.nth(2).fill("Réservée fausse 2");
  await champsR.nth(3).fill("Réservée fausse 3");
  await page.locator(".proposition--editeur input[type=checkbox]").nth(0).check();
  await page.fill("textarea[name=justification]", "Jamais vue en entraînement.");
  await page.fill("textarea[name=references]", "ANSM — BPP 2023 — 21/07/2023 — https://ansm.sante.fr/x");
  await page.check("input[name=reservee]");
  await page.click("button:has-text('Créer la question')");
  await page.waitForURL(/admin\/questions\?module=comportement-zac&ok=creee/);
  await page.goto(BASE + "/admin/questions?vue=liste&module=comportement-zac");
  await page.locator(".question-ligne", { hasText: ENONCE_RESERVEE }).locator(".etiquette:has-text('Réservée')").waitFor();
  await ok("question réservée à l'évaluation créée, étiquetée dans la banque");

  // 3b. erreur de formulaire (QCM sans réponse exacte) reste sur la page
  await page.goto(BASE + "/admin/questions/nouvelle?module=comportement-zac");
  await page.fill("textarea[name=enonce]", "Sans bonne réponse");
  await champs.nth(0).fill("a");
  await champs.nth(1).fill("b");
  await page.click("button:has-text('Créer la question')");
  await page.waitForSelector("[role=alert]:has-text('au moins une proposition exacte')");
  await ok("formulaire : erreur affichée sans perdre la saisie");

  // 4. import texte + image : dix questions
  await page.goto(BASE + "/admin/questions/import");
  await page.selectOption("select[name=moduleId]", "critere-b1-02");
  await page.fill("textarea[name=texte]", TEXTE_IMPORT);
  await page.setInputFiles("input[name=images]", PNG);
  await page.click("button:has-text('Analyser')");
  await page.waitForSelector("h2:has-text('Aperçu — 10 questions')");
  assert.equal(await page.locator("text=Image appariée").count(), 1);
  await page.click("button:has-text('Ajouter à la banque')");
  await page.waitForSelector("text=10 questions ajoutées");
  // « Vérifier ces questions » (01/10/2026) : l'arborescence, réduite au module et aux questions à vérifier.
  assert.equal(
    await page.locator("a.bouton:has-text('Vérifier ces questions')").getAttribute("href"),
    "/admin/questions?module=critere-b1-02&statut=a_verifier",
    "après un dépôt, l'arborescence",
  );
  await ok("import : 10 questions reconnues, image appariée, ajoutées à vérifier ; « Vérifier ces questions » ouvre l'arborescence");

  // 4b. prompt de génération (22/09/2026) : deux variantes copiables, et leur
  //     format passe par l'analyse réelle du dépôt — aperçu seul, rien n'est
  //     ajouté à la banque.
  await page.goto(BASE + "/admin/questions/import");
  const blocGeneration = page.locator("details:has(summary:has-text('Générer 10 questions'))");
  await blocGeneration.locator("summary").click();
  for (const libelle of ["Copier le prompt QIM", "Copier le prompt QCM"]) {
    assert.equal(await blocGeneration.locator(`button:has-text("${libelle}")`).count(), 1, libelle);
  }
  const promptAffiche = await blocGeneration.locator("pre.exemple").innerText();
  assert.ok(promptAffiche.includes("écris 10 questions de type QIM"), "variante QIM affichée par défaut");
  assert.ok(promptAffiche.includes("Réponses : aucune"), "règle propre au site présente");
  await page.selectOption("select[name=moduleId]", "critere-b1-02");
  await page.fill(
    "textarea[name=texte]",
    [
      "QCM 1. Parmi les propositions suivantes concernant le thème, lesquelles sont vraies ? (plusieurs réponses possibles)",
      "A. Le test de contamination de surface est positif",
      "Extrait A : « phrase du document »",
      "B. Le traitement est curatif",
      "Extrait B : « autre phrase »",
      "Réponses : A",
      "Pièges : B inversion",
      "Difficulté : base",
    ].join("\n"),
  );
  await page.click("button:has-text('Analyser')");
  await page.waitForSelector("h2:has-text('Aperçu — 1 question')");
  assert.ok(
    (await page.locator("form:has(h2:has-text('Aperçu')) .legende").first().innerText()).includes("Aucun avertissement"),
    "format du prompt lu sans avertissement",
  );
  // L'aperçu seul : la page affiche aussi le prompt, qui contient le mot « Extrait ».
  const apercu = await page.locator("ol.apercu-import").innerText();
  assert.ok(apercu.includes("est positif"), "« positif » n'est pas amputé de sa dernière lettre");
  assert.ok(apercu.includes("est curatif"), "« curatif » non plus");
  assert.equal(/Extrait [AB]/.test(apercu), false, "aucun extrait collé à une proposition");
  await ok("prompt de génération : variantes QIM et QCM, format lu par le dépôt, adjectifs en -if intacts");

  // 4c. un dépôt, plusieurs modules, QCM et QIM mêlés (questions 57 et 58,
  //     23/09/2026) : module proposé d'après les mots, ligne « Module : »,
  //     ligne inconnue, intertitre, corrigé à l'envers signalé puis corrigé
  //     en changeant le format ; rien n'entre en base sans module.
  await page.goto(BASE + "/admin/questions/import");
  assert.equal(await page.inputValue("select[name=moduleId]"), "", "sans module au formulaire : proposition d'après les mots");
  const blocPrompt = page.locator("details:has(summary:has-text('Faire mettre en forme'))");
  await blocPrompt.locator("summary").click();
  const promptMiseEnForme = await blocPrompt.locator("pre.exemple").innerText();
  assert.ok(promptMiseEnForme.includes("MODULES (code — titre)"), "le prompt porte la liste des modules");
  assert.ok(promptMiseEnForme.includes("B1-05 — Sécurité incendie"), "un critère de la fiche y figure");
  await page.fill(
    "textarea[name=texte]",
    [
      "1. Concernant l'extincteur et l'évacuation en cas d'incendie, lesquelles sont vraies ? (plusieurs réponses possibles)",
      "A. L'issue de secours reste dégagée",
      "B. L'extincteur se vérifie une fois par an",
      "Réponses : A",
      "",
      "QIM",
      "2. Parmi les propositions suivantes, lesquelles sont fausses ? (plusieurs réponses possibles)",
      "A. Alpha",
      "B. Bêta",
      "Réponses : A",
      "",
      "Module : B6-10",
      "",
      "3. Concernant le contrôle à réception des matières premières, indiquez si les propositions suivantes sont vraies ou fausses.",
      "A. Le certificat d'analyse est vérifié",
      "B. La matière première est rangée avant contrôle",
      "Réponses : A",
      "",
      "Module : Z9-99",
      "",
      "QCM 4. Laquelle est juste ?",
      "A. Une",
      "B. Deux",
      "Réponses : A",
    ].join("\n"),
  );
  await page.click("button:has-text('Analyser')");
  await page.waitForSelector("h2:has-text('Aperçu — 4 questions')");
  const questionApercu = (i) => page.locator("ol.apercu-import > li").nth(i);
  assert.equal(await page.inputValue("select[name=module-0]"), "critere-b1-05", "module proposé d'après les mots");
  const origine0 = await questionApercu(0).locator(".apercu-origine").innerText();
  assert.match(origine0, /proposé — mots communs : .*incendie/, "les mots partagés sont montrés");
  assert.match(origine0, /format d'après l'énoncé : « lesquelles »/);
  assert.equal(await page.inputValue("select[name=format-0]"), "QCM");

  assert.equal(await page.inputValue("select[name=format-1]"), "QIM", "l'intertitre fixe le format");
  assert.equal(await page.inputValue("select[name=module-1]"), "", "aucun mot commun : à choisir");
  assert.match(await questionApercu(1).locator(".apercu-origine").innerText(), /aucun mot commun avec un module · format de l'intertitre/);
  assert.equal(await questionApercu(1).locator(".etiquette:text-is('Module à choisir')").count(), 1);
  assert.match(await questionApercu(1).locator(".apercu-alertes").innerText(), /corrigé à l'envers/, "QCM à rebours déposé en QIM : signalé");
  await page.selectOption("select[name=format-1]", "QCM");
  assert.equal(await questionApercu(1).locator(".apercu-alertes").count(), 0, "passé en QCM : l'alerte tombe");
  assert.match(await questionApercu(1).locator(".apercu-origine").innerText(), /format changé dans l'aperçu/);

  assert.equal(await page.inputValue("select[name=module-2]"), "critere-b6-10", "ligne « Module : » résolue");
  assert.match(await questionApercu(2).locator(".apercu-origine").innerText(), /ligne « Module : B6-10 » · format de l'intertitre/);
  assert.equal(await page.inputValue("select[name=format-2]"), "QIM");

  assert.equal(await page.inputValue("select[name=module-3]"), "", "ligne inconnue : à choisir");
  assert.match(await questionApercu(3).locator(".apercu-origine").innerText(), /aucun module ne répond à « Z9-99 » · format du mot-clé/);

  const ajouter = page.locator("button:has-text('Ajouter à la banque')");
  assert.equal(await ajouter.isDisabled(), true, "deux questions sans module : ajout impossible");
  assert.match(await page.locator("p[role=status]:has-text('sans module')").innerText(), /2 questions sans module/);
  assert.match(await page.locator(".depot-repartition").innerText(), /B1-05 \(1\) · B6-10 \(1\) · à choisir \(2\)/);
  // Le serveur refuse aussi, bouton contourné ; après le refus, l'écran garde
  // les choix de l'aperçu (formulaire envoyé sans réinitialisation React).
  await page.evaluate(() => document.querySelector("ol.apercu-import").closest("form").requestSubmit());
  await page.waitForSelector("[role=alert]:has-text('2 questions sans module')");
  assert.equal(await page.inputValue("select[name=module-0]"), "critere-b1-05", "après le refus, le module proposé reste affiché");
  assert.equal(await page.inputValue("select[name=format-1]"), "QCM", "le format changé aussi");
  await page.selectOption(".apercu-pour-tous select", "critere-b6-11");
  await page.click("button:has-text('Appliquer aux questions à choisir')");
  assert.equal(await page.inputValue("select[name=module-1]"), "critere-b6-11");
  assert.equal(await page.inputValue("select[name=module-3]"), "critere-b6-11");
  assert.equal(await page.inputValue("select[name=module-0]"), "critere-b1-05", "une question déjà rattachée ne bouge pas");
  assert.equal(await ajouter.isDisabled(), false);
  await ajouter.click();
  await page.waitForSelector("text=4 questions ajoutées");
  assert.match(await page.locator(".encart--ok").innerText(), /dans 3 modules/);
  assert.equal(await page.locator("ul.depot-modules li").count(), 3, "un lien par module");

  await page.goto(BASE + "/admin/questions?vue=liste&module=critere-b6-11&statut=a_verifier");
  const alphaBeta = page.locator(".question-ligne:has-text('lesquelles sont fausses')");
  assert.equal(await alphaBeta.locator(".etiquette--code").innerText(), "QCM", "enregistrée dans le format choisi à l'aperçu");
  assert.equal(await page.locator(".question-ligne:has-text('Laquelle est juste')").count(), 1);
  await page.goto(BASE + "/admin/questions?vue=liste&module=critere-b6-10&statut=a_verifier");
  assert.equal(await page.locator(".question-ligne:has-text('réception des matières premières') .etiquette--code").innerText(), "QIM");
  await page.goto(BASE + "/admin/questions?vue=liste&module=critere-b1-05&statut=a_verifier");
  assert.equal(await page.locator(".question-ligne:has-text('incendie')").count(), 1);
  await ok("dépôt mêlé : module proposé avec ses mots, ligne Module lue ou inconnue, intertitre, corrigé à l'envers signalé puis corrigé, rien sans module, trois modules servis");

  // 4c bis. banque d'un classeur (01/10/2026) : en-tête numéroté « Module 1 :
  //         titre », suivi sans ligne vide ; « QCM . » sans numéro, qui
  //         s'ajoutait à la question précédente. Analysé seulement : rien
  //         n'entre en base.
  await page.goto(BASE + "/admin/questions/import");
  await page.fill(
    "textarea[name=texte]",
    [
      "Module 1 : Sécurité incendie",
      "QCM 1. Lesquelles sont vraies ? (plusieurs réponses possibles)",
      "A. Un",
      "B. Deux",
      "Réponses : A B",
      "QCM . Laquelle est juste ?",
      "A. Trois",
      "B. Quatre",
      "Réponses : B",
    ].join("\n"),
  );
  await page.click("button:has-text('Analyser')");
  await page.waitForSelector("h2:has-text('Aperçu — 2 questions')");
  for (const i of [0, 1]) assert.equal(await page.inputValue(`select[name=module-${i}]`), "critere-b1-05", "en-tête numéroté résolu par le titre");
  assert.match(await questionApercu(0).locator(".apercu-origine").innerText(), /ligne « Module : Module 1 — Sécurité incendie »/);
  assert.match(await questionApercu(1).innerText(), /Quatre/, "la question sans numéro garde ses propositions");
  await ok("banque d'un classeur : en-tête « Module 1 : titre » résolu, « QCM . » sans numéro lu comme une question");

  // 4c ter. illustrations dès le dépôt (question 84, choix a) : les images
  //         collées dans un .docx arrivent sur leur question, la seconde
  //         image d'une question est signalée ; dans l'aperçu, une image
  //         s'ajoute à la question qui n'en a pas, une autre se retire.
  await page.goto(BASE + "/admin/questions/import");
  await page.setInputFiles("input[name=fichier]", {
    name: "banque-illustree.docx",
    mimeType: "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
    buffer: docxIllustre(),
  });
  await page.click("button:has-text('Analyser')");
  await page.waitForSelector("h2:has-text('Aperçu — 3 questions')");
  for (const i of [0, 1]) {
    assert.equal(await questionApercu(i).locator(".etiquette:text-is('Image appariée')").count(), 1, `image collée appariée (question ${i + 1})`);
    assert.equal(await questionApercu(i).locator("img.apercu-vignette").count(), 1, `vignette montrée (question ${i + 1})`);
  }
  assert.match(await questionApercu(0).innerText(), /Description de l'image : Photographie d'essai, une seule\./);
  assert.match(await questionApercu(1).locator(".apercu-alertes").innerText(), /« image-collee-2\.png » est gardée, « image-collee-3\.png » écartée/);
  assert.equal(await questionApercu(2).locator(".etiquette:text-is('Image à ajouter')").count(), 1);
  assert.match(await questionApercu(2).locator(".apercu-alertes").innerText(), /Ligne « Image : » sans nom de fichier/);
  assert.doesNotMatch(await questionApercu(2).locator(".question-enonce").innerText(), /Image :\s*$/, "« Image : » seule ne se colle pas à l'énoncé");
  // Ajouter une image à la question 3, retirer celle de la question 1.
  await questionApercu(2).locator("input[type=file]").setInputFiles(PNG);
  await questionApercu(2).locator(".apercu-etat-image:has-text('Image ajoutée')").waitFor();
  assert.equal(await questionApercu(2).locator(".etiquette:text-is('Image ajoutée')").count(), 1);
  assert.equal(await questionApercu(2).locator("img.apercu-vignette").count(), 1);
  assert.equal(await questionApercu(2).locator(".apercu-alertes").count(), 0, "l'avertissement d'image manquante tombe");
  await questionApercu(0).getByRole("button", { name: "Retirer l'image" }).click();
  assert.equal(await questionApercu(0).locator("img.apercu-vignette").count(), 0);
  assert.equal(await questionApercu(0).locator(".etiquette:text-is('Image à ajouter')").count(), 1);
  await page.click("button:has-text('Ajouter à la banque')");
  await page.waitForSelector("text=3 questions ajoutées");
  const illustrationDe = async (debut) => {
    await page.goto(BASE + "/admin/questions?vue=liste&module=critere-b3-10&statut=a_verifier");
    await page.locator(".question-ligne", { hasText: debut }).locator("a:has-text('Modifier')").click();
    await page.waitForSelector("textarea[name=enonce]");
    return page.locator("img.apercu-illustration").count();
  };
  assert.equal(await illustrationDe("Photographie collée"), 0, "image retirée dans l'aperçu : la question n'en a pas");
  assert.equal(await illustrationDe("Deux images collées"), 1, "image collée gardée");
  assert.equal(await illustrationDe("Image annoncée, non collée"), 1, "image ajoutée dans l'aperçu");
  // « Retirer l'illustration » dans l'éditeur (02/10/2026) : l'image part vraiment ; avant, elle restait.
  await page.check("input[name=retirerImage]");
  await page.click("button:has-text('Enregistrer les modifications')");
  await page.waitForURL(/ok=modifiee/);
  assert.equal(await illustrationDe("Image annoncée, non collée"), 0, "« Retirer l'illustration » retire l'image d'une question existante");
  await ok("illustrations dès le dépôt : images du Word sur leur question, seconde image signalée, image ajoutée et retirée dans l'aperçu ; retirée dans l'éditeur");

  // 4c quater. justification par proposition (question 85, choix a) : l'extrait et le piège de
  //            chaque lettre vont à sa proposition, dans l'aperçu, la banque et la correction ;
  //            ils ne partent pas au navigateur avant la réponse. Une question au texte unique
  //            se répartit dans l'éditeur.
  await page.goto(BASE + "/admin/questions/import");
  await page.fill(
    "textarea[name=texte]",
    [
      "Module : B3-10",
      "QIM 1. Justification par proposition : indiquez si les propositions suivantes sont vraies ou fausses.",
      "A. La première proposition est vraie.",
      "Extrait A : « phrase qui confirme la première »",
      "B. La seconde proposition est fausse.",
      "Extrait B : « phrase que la seconde contredit »",
      "Réponses : A",
      "Pièges : B inversion",
    ].join("\n"),
  );
  await page.click("button:has-text('Analyser')");
  await page.waitForSelector("h2:has-text('Aperçu — 1 question reconnue')");
  assert.equal(await questionApercu(0).locator(".apercu-options .justif-proposition").count(), 2, "chaque proposition montre la sienne");
  assert.match(
    await questionApercu(0).locator(".apercu-options li").nth(1).innerText(),
    /Extrait : « phrase que la seconde contredit »\s*Piège : inversion\./,
  );
  assert.equal(await questionApercu(0).locator("p.legende:has-text('Justification :')").count(), 0, "plus rien sous la question");
  await page.click("button:has-text('Ajouter à la banque')");
  await page.waitForSelector("text=1 question ajoutée");
  await page.goto(BASE + "/admin/questions?vue=liste&module=critere-b3-10&statut=a_verifier");
  const ligneJustif = page.locator(".question-ligne", { hasText: "Justification par proposition" });
  assert.equal(await ligneJustif.locator(".apercu-options .justif-proposition").count(), 2, "la banque montre la justification de chaque proposition");
  await ligneJustif.locator("text=sous chaque proposition, ci-dessus").waitFor();
  await Promise.all([
    page.waitForResponse((r) => r.request().method() === "POST" && r.status() === 303),
    ligneJustif.locator("form button:has-text('Valider')").click(),
  ]);
  // Rien de la justification dans la page de l'évaluation, avant la réponse.
  const pageEvaluation = await (await page.request.get(BASE + "/module/critere-b3-10/evaluation")).text();
  assert.ok(pageEvaluation.includes("Justification par proposition"), "la question est bien servie");
  assert.equal(pageEvaluation.includes("phrase que la seconde contredit"), false, "justification gardée au serveur avant la réponse");
  await page.goto(BASE + "/module/critere-b3-10/evaluation");
  await page.check("input[name=mode] >> nth=1");
  await page.click("button:has-text('Commencer')");
  const propositionDe = (texte) => page.locator(".proposition", { hasText: texte });
  await propositionDe("La seconde proposition est fausse").waitFor();
  await propositionDe("La première proposition est vraie").locator("label:has-text('Vrai') input").check();
  await propositionDe("La seconde proposition est fausse").locator("label:has-text('Vrai') input").check();
  await page.click("button:has-text('Vérifier')");
  await page.waitForSelector(".proposition .justif-proposition");
  assert.equal(
    await propositionDe("La première proposition est vraie").locator(".justif-proposition").innerText(),
    "Extrait : « phrase qui confirme la première »",
  );
  assert.match(
    await propositionDe("La seconde proposition est fausse").locator(".justif-proposition").innerText(),
    /^Extrait : « phrase que la seconde contredit »\s*Piège : inversion\.$/,
    "sous la proposition jugée à tort, son extrait et son piège",
  );
  // Pastilles du corrigé (05/10/2026) : sous la question, la QIM jugée en Vrai/Faux garde son verdict
  // par ligne, sans pastille ; au corrigé de fin d'entraînement, chaque proposition porte la sienne en tête.
  assert.equal(
    await page.locator("fieldset.question .etiquette--correct, fieldset.question .etiquette--incorrect").count(),
    0,
    "QIM en Vrai/Faux : pas de pastille sous la question",
  );
  await page.click("button:has-text('Terminer')");
  await page.waitForSelector("h2:has-text('Entraînement terminé')");
  const lignesCorrigees = page.locator(".propositions-corrigees li");
  assert.equal(await lignesCorrigees.count(), 2, "fin d'entraînement : les deux propositions au corrigé");
  const pastilleDe = async (k) =>
    lignesCorrigees.nth(k).evaluate((li) => {
      const p = li.firstElementChild;
      return { classe: p?.className, texte: p?.textContent, fond: p ? getComputedStyle(p).backgroundColor : null, encre: p ? getComputedStyle(p).color : null };
    });
  assert.deepEqual(
    await pastilleDe(0),
    { classe: "etiquette etiquette--correct", texte: "✓ correct", fond: "rgb(31, 107, 69)", encre: "rgb(255, 255, 255)" },
    "proposition vraie : pastille verte « correct » en tête de ligne",
  );
  assert.deepEqual(
    await pastilleDe(1),
    { classe: "etiquette etiquette--incorrect", texte: "✗ incorrect", fond: "rgb(153, 39, 31)", encre: "rgb(255, 255, 255)" },
    "proposition fausse : pastille rouge « incorrect » en tête de ligne",
  );
  assert.match(
    await lignesCorrigees.nth(1).locator(".justif-proposition").innerText(),
    /^Extrait : « phrase que la seconde contredit »\s*Piège : inversion\.$/,
    "au corrigé, sa justification sous la proposition",
  );
  // Une question au texte unique, comme celles déposées avant : « Répartir sous les propositions ».
  await page.goto(BASE + "/admin/questions/nouvelle?module=critere-b3-10");
  await page.fill("textarea[name=enonce]", "Texte unique à répartir ?");
  const champsRep = page.locator(".proposition--editeur input[type=text]");
  await champsRep.nth(0).fill("Un");
  await champsRep.nth(1).fill("Deux");
  // Rien de coché : le corrigé, collé au bout du dernier extrait comme dans la banque du pool, est repris.
  await page.fill(
    "textarea[name=justification]",
    "Selon la procédure. A : « un ; et la suite » ; B : « deux » Réponses : A. Pièges : B inversion.",
  );
  await page.click("button:has-text('Répartir sous les propositions')");
  await page.waitForSelector(
    "text=Réparti sous 2 propositions ; « Réponses : A » retrouvé dans le texte, cases cochées en conséquence : relisez, puis enregistrez.",
  );
  assert.equal(await page.locator(".proposition--editeur input[type=checkbox]").nth(0).isChecked(), true, "A cochée d'après le corrigé");
  assert.equal(await page.locator(".proposition--editeur input[type=checkbox]").nth(1).isChecked(), false);
  assert.equal(await page.inputValue("textarea[name=justification]"), "Selon la procédure.");
  assert.equal(await page.locator(".champ--justif-proposition textarea").nth(0).inputValue(), "Extrait : « un ; et la suite »");
  assert.equal(await page.locator(".champ--justif-proposition textarea").nth(1).inputValue(), "Extrait : « deux »\nPiège : inversion.");
  assert.equal(await page.locator("button:has-text('Répartir sous les propositions')").count(), 0, "une fois réparti, le bouton se retire");
  await page.click("button:has-text('Créer la question')");
  await page.waitForURL(/ok=creee/);
  await page.goto(BASE + "/admin/questions?vue=liste&module=critere-b3-10&statut=a_verifier");
  await page.locator(".question-ligne", { hasText: "Texte unique à répartir" }).locator("a:has-text('Modifier')").click();
  await page.waitForSelector("textarea[name=enonce]");
  assert.equal(await page.locator(".champ--justif-proposition textarea").nth(1).inputValue(), "Extrait : « deux »\nPiège : inversion.", "enregistrée");
  assert.equal(await page.locator(".proposition--editeur input[type=checkbox]").nth(0).isChecked(), true, "corrigé enregistré");
  await ok("justification par proposition : extrait et piège sous leur proposition au dépôt, en banque et à la correction, gardés au serveur avant la réponse ; texte unique réparti dans l'éditeur ; pastilles « correct » / « incorrect » au corrigé");

  /** Change de code d'accès : quitter la session, se connecter avec un autre code. */
  const rebrancher = async (code) => {
    await page.goto(BASE + "/");
    await page.evaluate(() => window.scrollTo(0, 0));
    await page.waitForTimeout(300);
    await page.click("button:has-text('quitter')");
    await page.waitForURL(/\/connexion/);
    await page.fill("input[name=code]", code);
    await page.click("button:has-text('Entrer')");
    await page.waitForURL(/\/accueil$/);
    return fermerVisite();
  };

  /**
   * Déplie les grands modules repliés (question 37, choix c) : à l'accueil,
   * les critères sont groupés par bloc, tous repliés au départ (question 91).
   */
  const deplierTousLesGroupes = async () => {
    for (let garde = 0; garde < 20; garde++) {
      const replies = page.locator(".groupe-modules:not([open]) > summary");
      if ((await replies.count()) === 0) return;
      await replies.first().click();
    }
  };

  /**
   * Ouvre les replis qui contiennent un élément (question 91 : les programmes
   * se replient par bloc), pour le cocher comme on le ferait après les avoir
   * dépliés.
   */
  const ouvrirAncetres = (loc) =>
    loc.evaluate((el) => {
      for (let d = el.closest("details"); d; d = d.parentElement?.closest("details") ?? null) d.open = true;
    });

  // 5. quatre yeux : le tuteur modifie le schéma importé par l'administrateur, puis valide les neuf autres ;
  //    le schéma, dont il est devenu l'auteur, attend l'administrateur
  const visiteTuteur = await rebrancher(codeTuteur);
  assert.ok(visiteTuteur, "visite du tutorat non ouverte à sa première connexion");
  assert.match(visiteTuteur.entete, /sur 6/i, "visite tutorat : six étapes");
  assert.match(visiteTuteur.texte, /code de tutorat/, "visite tutorat : texte du profil");
  await ok("visite guidée : le tutorat a la sienne, distincte de celle de l'administration");
  // Accueil du tutorat (question 91, choix a) : le même circuit, sans réglages ; la publication reste à l'administration.
  assert.equal(new URL(page.url()).pathname, "/accueil", "le tutorat arrive sur l'accueil");
  assert.equal(await page.locator(".circuit-arret").count(), 6, "tutorat : six arrêts");
  assert.equal(await page.locator(".a-cote a[href='/admin/bareme']").count(), 0, "tutorat : pas de réglages à côté du circuit");
  assert.match(
    await page.locator(".circuit-arret", { hasText: "Publier" }).locator(".circuit-detail").innerText(),
    /^(Publication réservée à l'administration|\d+ modules? en brouillon · publication par l'administration)$/,
  );
  assert.equal(await page.locator("#volet-principal .rail-sous-titre", { hasText: "Réglages" }).count(), 0, "Réglages quitte le menu du tutorat");
  await ok("accueil du tutorat : le circuit, sans réglages ; publication réservée à l'administration");
  await page.goto(BASE + "/admin/questions?vue=liste&module=critere-b1-02&statut=a_verifier");

  // 6. édition du schéma : image et légendes visibles, une légende posée au clic
  await page.locator(".question-ligne:has-text('Schéma') a:has-text('Modifier')").first().click();
  await page.waitForSelector(".fil a:has-text('Banque de questions')");
  await page.waitForSelector(".schema-cadre--editeur img");
  await page.waitForLoadState("networkidle");
  assert.equal(await page.locator(".editeur-legende").count(), 3);
  const cadre = page.locator(".schema-cadre--editeur");
  const box = await cadre.boundingBox();
  await cadre.click({ position: { x: box.width * 0.5, y: box.height * 0.95 } });
  await page.waitForSelector(".editeur-legende:nth-child(4)");
  await page.locator(".editeur-legende input[type=text]").nth(3).fill("bandeau bas | bas");
  await page.click("button:has-text('Enregistrer les modifications')");
  await page.waitForURL(/ok=modifiee/);
  await ok("éditeur de schéma : légende posée au clic et enregistrée (4 légendes)");

  for (let i = 0; i < 12; i++) {
    await page.goto(BASE + "/admin/questions?vue=liste&module=critere-b1-02&statut=a_verifier");
    const bouton = page.locator("form button:has-text('Valider')").first();
    if (!(await bouton.count())) break;
    await bouton.click();
    await page.waitForLoadState("networkidle");
  }
  await page.goto(BASE + "/admin/questions?vue=liste&module=critere-b1-02&statut=valide");
  assert.equal(await page.locator(".question-ligne").count(), 9, "le tuteur valide les neuf questions écrites par l'administrateur");
  await page.goto(BASE + "/admin/questions?vue=liste&module=critere-b1-02&statut=a_verifier");
  assert.equal(await page.locator(".question-ligne").count(), 1);
  await page.locator(".question-ligne", { hasText: "à valider par un autre code" }).waitFor();
  // la question réservée écrite par l'administrateur est validée par le tuteur (quatre yeux) : la banque de
  // comportement-zac atteint dix questions, les tirages Habilitation et Complet s'ouvrent
  await page.goto(BASE + "/admin/questions?vue=liste&module=comportement-zac&statut=a_verifier");
  await page.locator(".question-ligne", { hasText: ENONCE_RESERVEE }).locator("form button:has-text('Valider')").click();
  await page.waitForLoadState("networkidle");
  await page.goto(BASE + "/admin/questions?vue=liste&module=comportement-zac&statut=valide");
  await page.locator(".question-ligne", { hasText: ENONCE_RESERVEE }).waitFor();
  await rebrancher(codeAdmin);
  await page.goto(BASE + "/admin/questions?vue=liste&module=critere-b1-02&statut=a_verifier");
  await page.locator("form button:has-text('Valider')").first().click();
  await page.waitForLoadState("networkidle");
  await page.goto(BASE + "/admin/questions?vue=liste&module=critere-b1-02&statut=valide");
  assert.equal(await page.locator(".question-ligne").count(), 10);
  await ok("quatre yeux : neuf questions validées par le tuteur, le schéma modifié par le tuteur validé par l'administrateur, dix validées");

  // 7. apprenant : tirage complet de dix questions, corrigé connu, 8 / 10
  await page.goto(BASE + "/module/critere-b1-02");
  await page.waitForSelector("a:has-text(\"Passer l'évaluation\")");
  await page.click("a:has-text(\"Passer l'évaluation\")");
  await page.waitForSelector("text=Régler l'évaluation");
  assert.equal(await page.locator("input[name=difficulte]:disabled").count(), 0);
  await page.check("input[name=difficulte] >> nth=2"); // Complet
  await page.click("button:has-text('Commencer')");
  await page.waitForSelector("fieldset.question");
  const fieldsets = page.locator("fieldset.question");
  const n = await fieldsets.count();
  assert.equal(n, 10);
  // Question 120 (choix a) : chaque proposition de la QIM est un groupe nommé par son texte,
  // qui porte ses trois boutons ; sur le schéma à écrire, Entrée (« suivant ») passe au
  // champ suivant, et sur le dernier n'envoie rien.
  const fQim = fieldsets.filter({ has: page.locator(".proposition") });
  for (const [texte] of QIM.propositions) {
    const groupe = fQim.getByRole("radiogroup", { name: texte, exact: true });
    assert.equal(await groupe.count(), 1, "QIM : un groupe nommé par la proposition « " + texte + " »");
    assert.deepEqual(
      await groupe.getByRole("radio").evaluateAll((rs) => rs.map((r) => r.labels[0].textContent.trim())),
      ["Vrai", "Faux", "Je ne sais pas"],
      "QIM : ses trois boutons dans le groupe",
    );
  }
  const champsSchema = fieldsets.filter({ has: page.locator(".schema") }).locator(".schema-legendes input");
  const nbChamps = await champsSchema.count();
  assert.deepEqual(
    await champsSchema.evaluateAll((cs) => cs.map((c) => c.getAttribute("enterkeyhint"))),
    [...Array(nbChamps - 1).fill("next"), "done"],
    "schéma : « suivant » sur chaque champ, « terminé » sur le dernier",
  );
  await champsSchema.nth(0).focus();
  await page.keyboard.press("Enter");
  assert.equal(await champsSchema.nth(1).evaluate((c) => c === document.activeElement), true, "schéma : Entrée passe au champ suivant");
  await champsSchema.nth(nbChamps - 1).focus();
  await page.keyboard.press("Enter");
  await page.waitForTimeout(300); // le temps qu'un envoi, s'il partait, ouvre le récapitulatif
  assert.equal(await champsSchema.nth(nbChamps - 1).evaluate((c) => c === document.activeElement), true, "schéma : le dernier champ garde le focus");
  assert.equal(await page.locator(".recap").count(), 0, "schéma : Entrée sur le dernier champ n'ouvre pas le récapitulatif");
  const repondre = async (i) => {
    const f = fieldsets.nth(i);
    const enonce = (await f.locator(".question-enonce").innerText()).trim();
    if (await f.locator(".schema").count()) {
      const inputs = f.locator(".schema-legendes input");
      const ni = await inputs.count();
      assert.equal(ni, 4);
      for (let k = 0; k < ni; k++) await inputs.nth(k).fill(SCHEMA.mots[k]);
    } else if (await f.locator(".proposition").count()) {
      for (const [texte, vrai] of QIM.propositions) {
        await f.locator(".proposition", { hasText: texte }).locator(`label:has-text('${vrai ? "Vrai" : "Faux"}') input`).check();
      }
    } else {
      const q = QCMS.find((x) => x.enonce === enonce);
      assert.ok(q, "QCM inconnu : " + enonce);
      const [bonne] = q.options.find(([, v]) => v);
      const [mauvaise] = q.options.find(([, v]) => !v);
      await f.locator("label.option", { hasText: q.faux ? mauvaise : bonne }).locator("input").check();
    }
  };
  for (let i = 0; i < n - 1; i++) await repondre(i);

  // 7b. récapitulatif avant validation (21/09/2026) : il nomme les questions sans
  //     réponse, y ramène, et demande un second geste. Échap revient aux questions.
  await ouvrirRecap();
  const texteRecap = await page.locator(".recap").innerText();
  assert.match(texteRecap, new RegExp(`${n - 1} sur ${n}`), "le récapitulatif compte les renseignées");
  assert.match(texteRecap, /sans réponse/, "le récapitulatif nomme l'omission");
  assert.equal(
    await page.locator(`.recap button:has-text("Question ${n}")`).count(),
    1,
    "la question omise est nommée et cliquable",
  );
  await page.keyboard.press("Escape");
  await page.waitForSelector(".recap", { state: "detached" });
  assert.equal(
    await page.locator(".resultat-entete").count(),
    0,
    "Échap revient aux questions : rien n'est corrigé",
  );
  await ouvrirRecap();
  await page.click(`.recap button:has-text("Question ${n}")`);
  await page.waitForSelector(".recap", { state: "detached" });
  await repondre(n - 1);
  await ouvrirRecap();
  assert.match(
    await page.locator(".recap").innerText(),
    /Toutes les questions sont renseignées/,
    "toutes renseignées : le récapitulatif le dit",
  );
  await page.click(".recap button:has-text('Valider définitivement')");
  await page.waitForSelector(".recap", { state: "detached" });
  await ok("récapitulatif avant validation : omissions nommées, retour à la question, second geste exigé");
  await page.waitForSelector(".resultat-entete");
  const score = (await page.locator(".resultat-entete .score").innerText()).replace(/\s+/g, " ");
  assert.equal(score, "80 %");
  await page.waitForSelector(".resultat-entete--indetermine");
  await page.waitForSelector("h2:has-text('Verdict indéterminé')");
  await ok("évaluation complète corrigée : 80 %, verdict indéterminé (bande de garde 70 à 89 %)");
  // Pastilles du corrigé (05/10/2026) : chaque QCM et la QIM listent toutes leurs propositions, même sans
  // justification comme ici, chacune ouverte par sa pastille : « correct » si attendue ou vraie, « incorrect » sinon.
  const corriges = await page.locator(".correction").evaluateAll((cs) =>
    cs.map((c) => ({
      enonce: c.querySelector(":scope > p > strong")?.textContent ?? "",
      lignes: [...c.querySelectorAll(".propositions-corrigees li")].map((li) => {
        const p = li.firstElementChild;
        return [li.textContent.slice((p?.textContent ?? "").length).trim(), p?.textContent ?? ""];
      }),
    })),
  );
  const parTexte = (lignes) => [...lignes].sort((a, b) => a[0].localeCompare(b[0]));
  for (const q of [...QCMS.map((x) => ({ enonce: x.enonce, props: x.options })), { enonce: QIM.enonce, props: QIM.propositions }]) {
    const c = corriges.find((x) => x.enonce === q.enonce);
    assert.ok(c, "question corrigée : " + q.enonce);
    assert.deepEqual(
      parTexte(c.lignes),
      parTexte(q.props.map(([texte, vrai]) => [texte, vrai ? "✓ correct" : "✗ incorrect"])),
      "pastilles du corrigé : " + q.enonce,
    );
  }
  await ok("corrigé de l'évaluation : chaque proposition QCM et QIM listée, pastille « correct » ou « incorrect » en tête");
  assert.equal(await page.locator(".schema-legendes--revele").count(), 1);
  assert.equal(await page.locator(".schema-legendes--revele .legende-juste").count(), 4);

  // 8. signalement sur la première question du tirage
  await page.locator("details.signaler summary").first().click();
  // question 54 (a + b) : la question à réviser a son motif, à côté de l'erreur
  assert.equal(
    await page.locator("details.signaler select").first().locator("option", { hasText: "À mettre à jour (référence ou pratique périmée)" }).count(),
    1,
    "motif de révision proposé à l'apprenant",
  );
  await page.locator("details.signaler select").first().selectOption("Ambigu");
  await page.locator("details.signaler textarea").first().fill("Test de signalement e2e");
  await page.locator("details.signaler button:has-text('Transmettre')").first().click();
  await page.waitForSelector("text=Signalement transmis");
  await ok("signalement transmis");

  // 9. rapport de session : émission sous identifiant (navigation client, état conservé)
  await page.click("a:has-text('Rapport de session')");
  await page.waitForSelector("#rapport");
  assert.equal(await page.locator("input[placeholder='Nom Prénom']").count(), 0);
  await page.fill("input[name=identifiant]", "AG-999");
  await page.click("button:has-text('Émettre et enregistrer')");
  await page.waitForSelector("[role=alert]:has-text('AG-999 inconnu')");
  // Depuis « Ma progression », deux sections portent un champ identifiant : celle du rapport est la bonne.
  await capture("02-emission-identifiant", page.locator("#modules section.carte:has(input[name=identifiant])"));
  await page.fill("input[name=identifiant]", "ag 1");
  await page.click("button:has-text('Émettre et enregistrer')");
  await page.waitForSelector("text=émis sous le n° RAP-");
  const ligne = await page.locator(".ligne-rapport").first().innerText();
  const numero = /RAP-\d{4}-\d{4}/.exec(ligne)[0];
  await ok("rapport émis : " + numero);

  // 9b. téléchargement du rapport (fichier html)
  const [dl] = await Promise.all([
    page.waitForEvent("download"),
    page.locator(".ligne-rapport button:has-text('Télécharger')").first().click(),
  ]);
  assert.match(dl.suggestedFilename(), /^rapport-evaluation-rap-\d{4}-\d{4}-ag-001-/);
  // question 20 (choix c) : le fichier téléchargé incorpore les logos, il se lit sans le site
  const contenuTelecharge = fs.readFileSync(await dl.path(), "utf8");
  assert.ok(contenuTelecharge.includes('<img class="hdv" src="data:image/png;base64,') && contenuTelecharge.includes('<img class="pharmaco" src="data:image/png;base64,'), "logos incorporés dans le rapport téléchargé");
  await ok("rapport téléchargé, logos incorporés : " + dl.suggestedFilename());

  // 10. verrou : signalement ouvert sur le tirage, aucun visa possible
  await page.goto(BASE + "/admin/rapports");
  await page.waitForSelector(`text=${numero}`);
  await page.waitForSelector("text=arbitrage attendu");
  await page.click(`a:has-text('${numero}')`);
  await page.waitForSelector("text=Visas verrouillés");
  const titreVisaTuteur = page.getByRole("heading", { level: 3, name: "Visa du tuteur (N3)", exact: true });
  const titreArbitrage = page.getByRole("heading", { level: 3, name: "Arbitrage du tuteur", exact: true });
  assert.equal(await titreVisaTuteur.count(), 0);
  assert.equal(await titreArbitrage.count(), 0);
  const urlRapport = page.url().replace(/\?.*$/, "");
  await ok("visas verrouillés par le signalement ouvert : ni visa ni arbitrage");

  // 10b. le signalement est traité : l'arbitrage s'ouvre
  await page.goto(BASE + "/admin/signalements");
  await page.waitForSelector("text=Test de signalement e2e");
  // Question 54 (a + b) : statut accentué, module nommé, et le signalement lu
  // aussi dans la banque — sur la liste et sur la fiche de la question.
  const carteSignalement = page.locator("li.carte", { hasText: "Test de signalement e2e" });
  // textContent : le texte du DOM, indépendant de la casse affichée.
  assert.equal((await carteSignalement.locator(".etiquette").first().textContent()).trim(), "Ouvert", "statut accentué, non plus la valeur brute");
  const enteteSignalement = await carteSignalement.locator(".etape-tete .legende").textContent();
  assert.ok(
    enteteSignalement.includes("B1-02 — ") && !enteteSignalement.includes("critere-b1-02"),
    "module désigné par son critère et son titre, non par son identifiant",
  );
  const lienQuestion = await carteSignalement.locator("a:has-text('Ouvrir la question')").getAttribute("href");
  await page.goto(BASE + "/admin/questions?vue=liste&module=critere-b1-02");
  // Depuis la liste, « Modifier » porte l'adresse de retour (24/09/2026) : on compare le chemin.
  const ligneSignalee = page.locator("li.question-ligne", { has: page.locator(`a[href^="${lienQuestion}?"]`) });
  assert.equal(
    (await ligneSignalee.locator(".etiquette--important", { hasText: "signalement" }).textContent()).trim(),
    "1 signalement ouvert",
    "la liste de la banque marque la question signalée",
  );
  await page.goto(BASE + lienQuestion);
  assert.ok(
    (await page.locator(".encart--attention", { hasText: "signalement ouvert sur cette question" }).textContent()).includes(
      "Ambigu — « Test de signalement e2e »",
    ),
    "la fiche de la question détaille le signalement ouvert",
  );
  await page.goto(BASE + "/admin/signalements");
  await page.locator("button:has-text('Clore — traité')").first().click();
  await page.waitForSelector("text=Traité par");
  assert.equal((await carteSignalement.locator(".etiquette").first().textContent()).trim(), "Traité", "statut clos accentué");

  // Question de la banque versionnée avec le site : l'écran des signalements
  // en donne l'énoncé, lu dans le code, et non plus le seul identifiant ; le
  // motif de révision passe le contrôle du serveur. Rejeté aussitôt : ouvert,
  // il verrouillerait les rapports qui tirent cette question.
  const enonceDuCode = /id: "zac-q1",[\s\S]*?enonce:\s*"([^"]+)"/.exec(
    fs.readFileSync(path.join(__dirname, "..", "content", "modules", "comportement-zac.ts"), "utf8"),
  )[1];
  const depotSignalement = await page.evaluate(async () => {
    const r = await fetch("/api/signalement", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        questionId: "zac-q1",
        moduleId: "comportement-zac",
        motif: "À mettre à jour (référence ou pratique périmée)",
        note: "Signalement e2e d'une question du code",
      }),
    });
    return { statut: r.status, corps: await r.json() };
  });
  assert.deepEqual(depotSignalement, { statut: 200, corps: { ok: true } }, "motif de révision accepté par le serveur");
  await page.goto(BASE + "/admin/signalements");
  const carteDuCode = page.locator("li.carte", { hasText: "Signalement e2e d'une question du code" });
  const texteDuCode = await carteDuCode.textContent();
  assert.ok(texteDuCode.includes(enonceDuCode), "énoncé de la question du code affiché");
  assert.ok(texteDuCode.includes("elle se corrige dans le code (zac-q1)"), "la correction se fait dans le code, et l'écran le dit");
  assert.equal(await carteDuCode.locator("strong").first().textContent(), "À mettre à jour (référence ou pratique périmée)");
  await carteDuCode.locator("button:has-text('Rejeter')").click();
  await carteDuCode.locator("text=Rejeté par").waitFor();
  await ok("signalements lisibles : statut accentué, module nommé, énoncé d'une question du code, question signalée marquée sur la liste et la fiche, motif « À mettre à jour »");

  await page.goto(urlRapport);
  await titreArbitrage.waitFor();
  assert.equal(await titreVisaTuteur.count(), 0);
  await ok("signalement clos : arbitrage requis avant le visa du tuteur");

  // 10c. arbitrage motivé, puis visas tuteur et pharmacien (signature incrustée)
  await page.check("input[name=verdict][value=acquis]");
  assert.equal(await page.locator("input[name=nom]").count(), 1); // seul le formulaire d'édition porte un nom
  // Motif tapé comme une liste, un tiret en tête : le registre CSV ne doit pas le lire comme une formule (question 79).
  await page.fill("textarea[name=motif]", "- Les deux erreurs portent sur des points revus en compagnonnage.");
  await page.click("button:has-text(\"Enregistrer l'arbitrage\")");
  await page.waitForSelector("text=Arbitrage enregistré");
  await page.waitForSelector("text=Arbitrage du tuteur : acquis");
  await titreVisaTuteur.waitFor();
  await page.waitForSelector("text=l'identifiant AG-001 est bien celui de l'agent évalué");
  await page.click("button:has-text('Apposer le visa tuteur')");
  await page.waitForSelector("text=Visa enregistré");
  // Lot 4 (question 113, choix a) : à l'arrivée du pharmacien, « À viser » en tête, le rapport cliquable ; le
  // circuit replié. Question 132 : le Pilotage de l'administration compte les rapports en attente, et chaque nombre
  // mène à Rapports filtré, qui montre ce qu'il compte (question 133 : l'étape filtrée en base).
  await page.goto(BASE + "/accueil");
  // Question 149 (choix b) : l'accueil du pharmacien s'appelle « Accueil », titre et menu, sans sous-titre répété.
  await page.waitForSelector("h1:text-is('Accueil')");
  assert.equal(await page.locator("h1:has-text('Visas et résultats')").count(), 0, "accueil : l'ancien titre a disparu");
  const ongletAccueil = page.locator("#volet-principal > a.rail-onglet[href='/accueil']");
  // textContent : l'intitulé est mis en capitales par la feuille de style.
  assert.equal((await ongletAccueil.textContent()).replace(/\s+/g, " ").trim(), "Accueil", "menu : « Accueil », seul");
  assert.equal(await ongletAccueil.locator(".rail-onglet-detail").count(), 0, "menu : pas de sous-titre");
  const aViserAccueil = page.locator("section[aria-labelledby='t-a-viser']");
  // Question 183 (choix a) : le titre dit ce qu'il compte, les seuls visas du pharmacien.
  assert.equal((await aViserAccueil.locator("h2#t-a-viser").innerText()).trim(), "À viser par le pharmacien : 1", "accueil : un rapport à viser");
  assert.equal(await aViserAccueil.locator(`a[href='${new URL(urlRapport).pathname}']`).innerText(), numero, "accueil : le rapport à viser, cliquable");
  assert.equal(await page.locator("details.accueil-repli").getAttribute("open"), null, "accueil : le circuit replié");
  await page.goto(BASE + "/admin/pilotage");
  const lienAViser = page.locator(".liens-attente a", { hasText: "à viser par le pharmacien" });
  assert.equal((await lienAViser.innerText()).trim(), "1 à viser par le pharmacien", "pilotage : lien chiffré");
  await lienAViser.click();
  await page.waitForURL((u) => new URL(u).pathname === "/admin/rapports" && new URL(u).searchParams.get("etape") === "a_viser_pharmacien");
  assert.equal(await page.locator("table.tableau tbody tr", { hasText: numero }).count(), 1, "rapports filtrés : le rapport compté");
  assert.equal(await page.locator("table.tableau tbody tr").count(), 1, "rapports filtrés : lui seul");
  await page.goto(urlRapport);
  await ok("arrivée du pharmacien (question 113) : « À viser » en tête, le rapport visé par le tuteur cliquable, circuit replié ; Pilotage : lien chiffré vers Rapports filtré (questions 132 et 133)");
  // Question 146 (choix a) : sous un filtre filière, niveau ou bloc, que Rapports n'a pas, les trois liens gardent
  // leur cible et perdent leur chiffre — dans leur texte comme dans leur nom accessible.
  for (const q of ["filiere=chimiotherapie", "niveau=N2", "bloc=1"]) {
    await page.goto(BASE + "/admin/pilotage?" + q);
    const liens = page.locator(".liens-attente a");
    assert.deepEqual(
      (await liens.allInnerTexts()).map((t) => t.trim()),
      ["À arbitrer", "À viser par le tuteur", "À viser par le pharmacien"],
      `pilotage (${q}) : liens sans chiffre`,
    );
    for (const nom of ["À arbitrer", "À viser par le tuteur", "À viser par le pharmacien"]) {
      assert.equal(await page.locator(".liens-attente").getByRole("link", { name: nom, exact: true }).count(), 1, `pilotage (${q}) : nom accessible « ${nom} »`);
    }
    assert.equal(await page.locator(".liens-attente a").filter({ hasText: /\d/ }).count(), 0, `pilotage (${q}) : aucun nombre`);
  }
  const lienSansChiffre = page.locator(".liens-attente a", { hasText: "À viser par le pharmacien" });
  assert.equal(new URL(await lienSansChiffre.getAttribute("href"), BASE).searchParams.get("etape"), "a_viser_pharmacien");
  await lienSansChiffre.click();
  await page.waitForURL((u) => new URL(u).pathname === "/admin/rapports" && new URL(u).searchParams.get("etape") === "a_viser_pharmacien");
  assert.equal(await page.locator("table.tableau tbody tr", { hasText: numero }).count(), 1, "sans chiffre : même cible, le rapport y est");
  // Sans ce filtre, rien ne change : le chiffre revient.
  await page.goto(BASE + "/admin/pilotage?periode=30");
  assert.equal((await page.locator(".liens-attente a", { hasText: "à viser par le pharmacien" }).innerText()).trim(), "1 à viser par le pharmacien", "sans filtre filière, niveau ni bloc : le chiffre");
  await page.goto(urlRapport);
  await ok("question 146 : sous un filtre filière, niveau ou bloc, les trois liens « En attente d'un acte » sans chiffre, même cible ; sans eux, chiffrés");
  // question 19 (choix b) : une question du tirage retirée après le visa du tuteur est signalée au pharmacien,
  // avec le score indicatif, sans bloquer son visa
  await page.goto(BASE + "/admin/questions?vue=liste&module=critere-b1-02&statut=valide");
  await page.locator(".question-ligne form button:has-text('Retirer')").first().click();
  await page.waitForLoadState("networkidle");
  await page.goto(urlRapport);
  await page.waitForSelector("text=Retrait postérieur à la décision");
  await page.waitForSelector("text=À titre indicatif");
  await page.waitForSelector("h3:has-text('Visa du pharmacien')");
  await page.waitForSelector("text=Votre signature déposée sera incrustée");
  // Question 148 (choix a) : la portée du visa, en une ligne, au bouton.
  const actionsVisaPharmacien = page.locator(".actions", { has: page.locator("button:has-text('Apposer le visa pharmacien')") });
  assert.equal((await actionsVisaPharmacien.locator(".legende").innerText()).trim(), "Il ne prononce pas l'habilitation.", "visa du pharmacien : la phrase au bouton");
  assert.equal(await page.locator("text=Il ne prononce pas l'habilitation.").count(), 1, "une seule fois");
  await capture("q148-visa-pharmacien", page.locator("section.carte", { has: page.locator("h3:has-text('Visa du pharmacien')") }));
  await page.click("button:has-text('Apposer le visa pharmacien')");
  await page.waitForSelector("text=Clos — visé par le pharmacien responsable");
  await page.waitForSelector("img[alt='Signature — Administrateur initial']");
  await capture("03-rapport-clos");
  await ok("arbitrage puis visas tuteur et pharmacien : rapport clos, signature incrustée, aucun nom saisi ; retrait postérieur signalé sans bloquer");

  // 10c-bis. tableau de bord de pilotage : c'est le verdict arbitré qui compte, et les filtres
  //          partagent les rapports au lieu d'en inventer
  const avantPilotage = page.url();
  const cartouche = (libelle) =>
    page.locator(".cartouche", { hasText: libelle }).first().locator(".cartouche-valeur");
  await page.goto(BASE + "/admin/pilotage");
  await page.waitForSelector("h1:has-text('Pilotage des résultats')");
  assert.equal((await cartouche("Rapports au périmètre").innerText()).trim(), "1");
  // Le verdict brut était indéterminé (80 %, dans la bande de garde) et l'arbitrage du tuteur l'a
  // porté à « acquis » : le tableau de bord doit compter celui-là, pas le brut.
  const legendeVerdicts = await page.locator(".legende-graphique").first().innerText();
  assert.match(legendeVerdicts, /Acquis\s*1/, "verdict arbitré compté");
  assert.match(legendeVerdicts, /Indéterminé\s*0/, "le verdict brut ne subsiste pas");
  assert.equal((await cartouche("Critères acquis").innerText()).trim(), "100 %");
  assert.equal((await cartouche("En attente d'un acte").innerText()).trim(), "0", "le rapport est clos");
  for (const sel of ["svg.anneau", "svg.courbe", "svg.histogramme", ".liste-criteres li", ".barre-verdicts"]) {
    await page.waitForSelector(sel);
  }
  const compteAvec = async (q) => {
    await page.goto(BASE + "/admin/pilotage?" + q);
    return Number((await cartouche("Rapports au périmètre").innerText()).trim());
  };
  assert.equal(await compteAvec("module=critere-b1-02"), 1, "filtré sur le module évalué : le rapport est là");
  assert.equal(await compteAvec("module=comportement-zac"), 0, "filtré sur un autre module : rien");
  assert.equal(await compteAvec("bloc=1"), 1, "le critère évalué relève du bloc 1");
  await page.goto(BASE + "/admin/pilotage?periode=30");
  await page.locator(".filtres-pilotage .legende", { hasText: "30 derniers jours" }).waitFor();
  assert.equal((await cartouche("Rapports au périmètre").innerText()).trim(), "1", "rapport du jour dans les 30 jours");
  await page.goto(avantPilotage);
  await ok("pilotage : verdict arbitré compté, indicateurs, anneau, courbe, histogramme, filtres par module et par période");

  // 10d. rapport A4 pseudonyme (GET) puis avec le nom porté à l'édition (POST), hors sceau
  const impr = await page.request.get(urlRapport + "/imprimer");
  const html = await impr.text();
  assert.ok(html.includes("visa électronique") && html.includes(numero) && html.includes("AG-001"));
  assert.ok(html.includes("Administrateur initial")); // visas portés par la session d'administration
  assert.ok(html.includes("à compléter à la main, d'après la correspondance"));
  assert.ok(html.includes("Document qualité — preuve de l'étape 2") && html.includes("procédure [à compléter]"));
  assert.ok(html.includes("en service depuis le") && !html.includes("Phase d'essai"));
  assert.ok(html.includes("horloge du serveur, 20"));
  assert.ok(html.includes("Arbitrage du tuteur : <strong>acquis</strong>"));
  assert.ok(html.includes("Verdict brut : indéterminé"));
  assert.ok(html.includes("Retrait postérieur à la décision") && html.includes("retirée de la banque après la décision"), "retrait postérieur signalé sur le rapport");
  assert.ok(html.includes('<img class="signature" src="data:image/png;base64,'));
  assert.ok(html.includes('<img class="hdv" src="data:image/png;base64,') && html.includes('<img class="pharmaco" src="data:image/png;base64,'), "logos incorporés dans le rapport imprimé");
  // Lot 3 (questions 111, 119, 124, 125) : page 1 de synthèse puis l'annexe ; empreinte entière une fois, sous
  // les visas, 12 caractères ailleurs ; une phrase de statut ; une zone de visas ; en-tête d'une ligne en annexe.
  const [page1A4, annexeA4] = html.split('<table class="page annexe">');
  assert.ok(annexeA4, "annexe après la page 1");
  assert.ok(page1A4.includes("Preuve de l'étape 2 seulement, ne vaut pas habilitation (chapitre IV de la fiche)"), "phrase de statut en page 1");
  assert.ok(!html.includes("Ce rapport ne vaut pas habilitation"), "encadré retiré");
  assert.equal(page1A4.split('<li class="pastille').length - 1, 10, "une pastille par question en page 1");
  assert.ok(page1A4.includes('class="legende-pastilles"') && page1A4.includes("Objet du visa"));
  assert.ok(!page1A4.includes("Synthèse par question") && annexeA4.includes("Synthèse par question"), "tableau par question en annexe");
  assert.ok(annexeA4.includes(`<strong>Annexe — ${numero}</strong>`), "en-tête d'une ligne en annexe");
  const empreinteA4 = /Empreinte SHA-256 du résultat scellé : <span class="mono">([0-9a-f]{64})<\/span>/.exec(page1A4)?.[1];
  assert.ok(empreinteA4, "empreinte complète en page 1");
  assert.equal(html.split(empreinteA4).length - 1, 1, "empreinte complète imprimée une seule fois");
  assert.equal(html.replaceAll(empreinteA4, "").split(empreinteA4.slice(0, 13)).length - 1, 0, "12 caractères au plus ailleurs");
  assert.equal(html.split(`visa électronique · <span class="mono">${empreinteA4.slice(0, 12)}</span>`).length - 1, 3, "trois visas, 12 caractères");
  assert.ok(!/mod[èe]le de rapport|version du mod[èe]le/i.test(html), "aucune mention de version du modèle (question 135)");
  // Question 160 (choix b) : la note entière sous les visas, en page 1, avant l'empreinte, dans le bloc des visas.
  const noteVisas = "Le visa du pharmacien responsable ne prononce pas l'habilitation : il accuse réception de la preuve de l'étape 2. L'habilitation finale se prononce au chapitre IV de la fiche d'habilitation.";
  assert.equal(html.split(noteVisas).length - 1, 1, "note des visas, une fois");
  const blocVisasA4 = page1A4.slice(page1A4.indexOf('<div class="bloc-visas">'));
  assert.ok(blocVisasA4.indexOf(noteVisas) > blocVisasA4.indexOf("Objet du visa") && blocVisasA4.indexOf(noteVisas) < blocVisasA4.indexOf("Empreinte SHA-256"), "note entre les visas et l'empreinte");
  // Question 163 (choix b) : les trois logos de la page 1, incorporés, dans l'en-tête d'une ligne de l'annexe.
  const enteteAnnexeA4 = annexeA4.slice(0, annexeA4.indexOf("</thead>"));
  assert.deepEqual(
    [...enteteAnnexeA4.matchAll(/<img class="([a-z-]+)" src="data:image\/png;base64,/g)].map((m) => m[1]),
    ["hdv", "pharmaco", "pharmaco-p"],
    "trois logos en en-tête d'annexe",
  );
  const imprNom = await page.request.post(urlRapport + "/imprimer", { form: { nom: "Apprenant Test", qualite: "Préparateur" } });
  const htmlNom = await imprNom.text();
  assert.ok(htmlNom.includes("Apprenant Test") && htmlNom.includes("Préparateur"));
  assert.ok(htmlNom.includes("porté à l'édition, hors sceau, non enregistré"));
  await captureHtml("04-a4-pseudonyme", html);
  await captureHtml("05-a4-nom-porte", htmlNom);
  // Lot B de design, mesuré à l'impression (questions 177, 186, 187, 189, 190).
  {
    assert.ok(/@font-face \{ font-family: "Inter";[^}]*src: url\("data:font\/woff2;base64,[A-Za-z0-9+/=]{60000,}"\)/.test(html), "question 189 : Inter latin embarquée en data URI");
    const p2 = await ctx.newPage();
    await p2.setContent(html, { waitUntil: "load" });
    await p2.emulateMedia({ media: "print" });
    const m = await p2.evaluate(async () => {
      await document.fonts.ready;
      const boite = (s) => document.querySelector(s)?.getBoundingClientRect();
      const hdv = boite(".entete-page img.hdv"), entete = boite(".entete-page"), sep = boite(".entete-page .sep");
      const hdvA = boite(".entete-annexe img.hdv"), enteteA = boite("table.annexe .entete-annexe"), voisinA = boite("table.annexe .entete-annexe img.pharmaco");
      const chd = document.querySelector(".entete-page .coin .chd"), p = boite(".entete-page .coin img.pharmaco-p"), t = boite(".entete-page .t");
      const police = (s) => getComputedStyle(document.querySelector(s)).fontFamily;
      return {
        inter: [...document.fonts].some((f) => f.family.replace(/"/g, "") === "Inter" && f.status === "loaded"),
        hdv: hdv.height, blancFilet: entete.bottom - hdv.bottom, blancSep: sep.left - hdv.right,
        hdvA: hdvA.height, blancFiletA: enteteA.bottom - hdvA.bottom, blancVoisinA: voisinA.left - hdvA.right,
        chd: chd?.textContent, chdAuDessus: chd && chd.getBoundingClientRect().bottom <= p.top, chdADroite: chd && chd.getBoundingClientRect().left >= t.right,
        surTitre: police(".sur-titre"), ref: police(".entete-page .ref"), numero: police(".entete-page .ref .mono"),
        caseVisa: [...document.querySelectorAll(".visas td.vide")].map((c) => Math.round(c.getBoundingClientRect().height)),
        lignesIdent: document.querySelectorAll(".ident tr").length,
      };
    });
    await p2.close();
    const mm = 96 / 25.4;
    assert.ok(m.inter, "question 189 : la police embarquée est chargée");
    assert.ok(m.hdv >= 10 * mm - 0.5 && m.hdvA >= 10 * mm - 0.5, `question 186 : logo HdV à 10 mm en page 1 et en annexe (${m.hdv}, ${m.hdvA} px)`);
    assert.ok(m.blancFilet >= 5 * mm - 0.5 && m.blancSep >= 5 * mm - 0.5, `question 186 : 5 mm de blanc en page 1 (${m.blancFilet}, ${m.blancSep} px)`);
    assert.ok(m.blancFiletA >= 5 * mm - 0.5 && m.blancVoisinA >= 5 * mm - 0.5, `question 186 : 5 mm de blanc en annexe (${m.blancFiletA}, ${m.blancVoisinA} px)`);
    assert.equal(m.chd, "CHD Vendée", "question 187 : emplacement du logo de l'établissement, en texte");
    assert.ok(m.chdAuDessus && m.chdADroite, "question 187 : en haut à droite, le monogramme dessous");
    assert.doesNotMatch(m.surTitre, /mono/i, "question 190 : sur-titre du rapport en police du texte");
    assert.doesNotMatch(m.ref, /mono/i, "question 190 : référence et date en police du texte");
    assert.match(m.numero, /mono/i, "question 190 : le numéro, qui se recopie, en chasse fixe");
    assert.equal(m.lignesIdent, 1, "question 177 : identification sur une ligne");
    assert.ok(m.caseVisa.every((h) => h <= 31), `question 177 : cases de visa de 30 px (${m.caseVisa.join(", ")})`);
  }
  await ok("rapport A4 : pseudonyme en GET, nom porté à l'édition en POST, verdict arbitré, signature incrustée ; note entière sous les visas (question 160) ; trois logos en en-tête d'annexe (question 163) ; logo HdV à 10 mm et 5 mm de blanc (question 186), emplacement du logo CHD (question 187), Inter embarquée (question 189), sur-titre et référence en police du texte (question 190), identification sur une ligne et cases de visa de 30 px (question 177)");

  // 10e. mention de preuve pour la colonne « Outils / Preuve de compétence »
  //      (question 48, choix b) : composée sur un rapport clos, sans empreinte.
  await page.goto(urlRapport);
  const mention = page.locator(".mention-texte").first();
  await mention.waitFor();
  const texteMention = (await mention.innerText()).trim();
  assert.ok(texteMention.startsWith(`PharmaTechX — ${numero} — `), "mention : outil puis numéro");
  assert.equal(texteMention.split(" — ").length, 6, "mention : six segments, pas un de plus");
  assert.equal(/[0-9a-f]{12,}/.test(texteMention), false, "l'empreinte ne part pas dans la cellule");
  assert.equal(await page.locator(".mention-preuve button:has-text('Copier la mention')").count(), 1);
  await page.goto(BASE + "/admin/rapports");
  assert.ok(
    (await page.locator("table .mention-preuve button").count()) >= 1,
    "la liste propose la mention des rapports clos",
  );
  // Tâche 69 : le module évalué s'ouvre depuis la liste, et depuis le rapport.
  assert.ok(
    (await page.locator("table.tableau tbody td a[href^='/module/']").count()) >= 1,
    "rapports : le module évalué s'ouvre depuis la liste",
  );
  await page.goto(urlRapport);
  assert.equal(
    await page.locator(".panneau-titre h1 a[href^='/module/']").count(),
    1,
    "rapport : son titre ouvre le module évalué",
  );
  await ok("mention de preuve : composée sur le rapport clos, sans empreinte, proposée aussi dans la liste");

  // 10e bis. statut scellé à l'émission (question 136, choix b) : le rapport émis en service porte la date
  //          de mise en service de son émission ; réétiqueté en phase d'essai, il le reste au rendu et à la
  //          mention malgré MISE_EN_SERVICE ; sans valeur scellée (rapport d'avant), le statut se déduit
  //          de sa date d'émission. Sur la base de vérification seulement.
  if (process.env.DATABASE_URL && process.env.MISE_EN_SERVICE) {
    const { Client } = require("pg");
    const c = new Client({ connectionString: process.env.DATABASE_URL });
    await c.connect();
    const sceller = (v) => c.query("UPDATE rapports SET mise_en_service = $1 WHERE numero = $2", [v, numero]);
    try {
      const lu = await c.query("SELECT mise_en_service, empreinte FROM rapports WHERE numero = $1", [numero]);
      assert.equal(lu.rows[0].mise_en_service, process.env.MISE_EN_SERVICE, "statut scellé à l'émission : la date de mise en service");
      const enService = new RegExp(`en service depuis le ${process.env.MISE_EN_SERVICE.split("-").reverse().join("/")}`);
      await sceller("");
      const essaiA4 = await (await page.request.get(urlRapport + "/imprimer")).text();
      assert.ok(essaiA4.includes("Phase d'essai : ce rapport ne vaut pas preuve.") && !essaiA4.includes("Document qualité"), "émis en essai : essai à la réimpression");
      await page.goto(urlRapport);
      assert.ok((await page.locator(".mention-texte").first().innerText()).trim().startsWith("Phase d'essai — ne vaut pas preuve — PharmaTechX"), "mention : statut scellé");
      await sceller(null);
      const repliA4 = await (await page.request.get(urlRapport + "/imprimer")).text();
      assert.match(repliA4, enService, "repli : émis après la mise en service, document qualité");
      assert.ok(!repliA4.includes("Phase d'essai"));
      // Question 165 (choix a) : un rapport ancien garde la comparaison de sa date d'émission — émis la veille de la
      // mise en service, il reste en phase d'essai, alors qu'une émission nouvelle serait scellée « en service ».
      const emisLe = (await c.query("SELECT emis_le FROM rapports WHERE numero = $1", [numero])).rows[0].emis_le;
      try {
        await c.query("UPDATE rapports SET emis_le = ($1::date - 1)::timestamp AT TIME ZONE 'Europe/Paris' + interval '10 hours' WHERE numero = $2", [process.env.MISE_EN_SERVICE, numero]);
        const ancienA4 = await (await page.request.get(urlRapport + "/imprimer")).text();
        assert.ok(ancienA4.includes("Phase d'essai : ce rapport ne vaut pas preuve.") && !ancienA4.includes("Document qualité"), "rapport ancien émis avant le jour : phase d'essai, comme avant");
        assert.ok(ancienA4.includes(lu.rows[0].empreinte), "rapport ancien : même empreinte");
        const registreAncien = await (await page.request.get(BASE + "/admin/rapports/registre.csv")).text();
        assert.ok(registreAncien.split("\r\n").find((l) => l.startsWith(numero + ";")).endsWith(";phase d'essai"), "registre : statut du repli");
      } finally {
        await c.query("UPDATE rapports SET emis_le = $1 WHERE numero = $2", [emisLe, numero]);
      }
      // L'empreinte ne bouge pas : le statut est une colonne, hors du contenu scellé.
      assert.equal((await c.query("SELECT empreinte FROM rapports WHERE numero = $1", [numero])).rows[0].empreinte, lu.rows[0].empreinte);
      assert.ok(repliA4.includes(lu.rows[0].empreinte));
    } finally {
      await sceller(process.env.MISE_EN_SERVICE).catch(() => undefined);
      await c.end();
    }
    await ok("statut scellé à l'émission (questions 136, 158 et 165) : date de mise en service scellée ; émis en essai, essai au rendu et à la mention ; sans valeur scellée, déduit de la date d'émission, phase d'essai pour un rapport ancien émis avant le jour ; empreinte inchangée");
  }

  // 10f. ancienneté des quiz validés (question 49, choix b) : un fait daté,
  //      jamais une échéance.
  // Question 132 (choix a) : pour l'administration, l'ancienneté a quitté le Pilotage pour Personnel ; les
  // questions les plus manquées renvoient aux Statistiques.
  await page.goto(BASE + "/admin/pilotage");
  assert.equal(await page.locator("#anciennete").count(), 0, "pilotage de l'administration : plus d'ancienneté");
  assert.equal(await page.locator("h2:has-text('Questions les plus manquées')").count(), 0, "pilotage de l'administration : plus de questions manquées");
  assert.equal(await page.locator("a[href='/admin/statistiques']", { hasText: "Questions les plus manquées" }).count(), 1, "renvoi aux Statistiques");
  assert.equal(await page.locator(".panneau-titre p").count(), 0, "pilotage de l'administration : plus de notice (question 123)");
  await page.goto(BASE + "/admin/personnel/anciennete");
  assert.equal(await page.locator("nav.onglets-personnel a[aria-current=page]").innerText(), "Ancienneté", "onglet de Personnel");
  const anciennete = page.locator("#anciennete");
  await anciennete.waitFor();
  // `innerText` rend le texte **après** CSS ; les étiquettes ne sont plus en
  // capitales (question 137), on compare quand même sans casse.
  const texteAnciennete = (await anciennete.innerText()).toLowerCase();
  assert.ok(texteAnciennete.includes("ag-001"), "l'agent figure au tableau d'ancienneté");
  assert.ok(texteAnciennete.includes("ce mois-ci"), "rapport clos du jour : ancienneté nulle");
  assert.ok(
    texteAnciennete.includes("aucune échéance n'est prononcée ici"),
    "la page dit qu'elle ne prononce pas d'échéance",
  );
  assert.equal(
    /revalidation due le|échéance le/i.test(texteAnciennete),
    false,
    "aucune date d'échéance calculée",
  );
  assert.equal(
    (await anciennete.locator(".section-titre .compte").innerText()).trim().toLowerCase(),
    "0 de plus de 24 mois",
    "aucun quiz dépassé dans ce scénario",
  );
  assert.ok(
    (await anciennete.locator("a[href^='/module/']").count()) >= 1,
    "ancienneté : le module d'un quiz validé s'ouvre (tâche 69)",
  );
  await ok("ancienneté des quiz, dans Personnel pour l'administration (question 132) : dernier rapport clos daté, aucune échéance prononcée ; le Pilotage de l'administration sans ancienneté ni questions manquées, renvoi aux Statistiques");
  const paquet = await page.request.get(urlRapport + "/paquet");
  assert.equal(paquet.status(), 200);
  assert.equal(paquet.headers()["content-type"], "application/zip");
  const octets = await paquet.body();
  assert.equal(octets.readUInt32LE(0), 0x04034b50);
  for (const ext of ["html", "csv", "json"]) assert.ok(octets.includes(Buffer.from(`${numero}.${ext}`)), ext);
  assert.ok(!octets.includes(Buffer.from("Apprenant Test")));
  const paquetNom = await page.request.post(urlRapport + "/paquet", { form: { nom: "Apprenant Test" } });
  const octetsNom = await paquetNom.body();
  assert.equal(octetsNom.readUInt32LE(0), 0x04034b50);
  assert.ok(octetsNom.includes(Buffer.from("Apprenant Test")) && octetsNom.includes(Buffer.from('"hors_sceau": true')));
  // Question 161 (choix b) : le statut au JSON du paquet, champ de premier niveau, et en fin de la ligne CSV.
  assert.ok(octets.includes(Buffer.from('"statut": "clos",\n  "statut_service": "en service",')), "JSON du paquet : statut_service");
  assert.ok(octets.includes(Buffer.from(";statut_service\r\n")) && octets.includes(Buffer.from(";en service\r\n")), "CSV du paquet : colonne statut_service");
  await ok("paquet d'archivage : zip HTML, CSV, JSON ; pseudonyme en GET, nom hors sceau en POST ; statut « en service » au JSON et au CSV (question 161)");
  const registre = await page.request.get(BASE + "/admin/rapports/registre.csv");
  const csv = await registre.text();
  assert.ok(csv.startsWith("﻿numero;statut;emis_le;agent;"));
  assert.ok(csv.includes(`${numero};clos;`) && csv.includes(";AG-001;B1-02;") && csv.includes(";indéterminé;acquis;acquis;"));
  assert.ok(!csv.includes("Apprenant Test"));
  // Question 79 (choix a) : un texte qui commence comme une formule est précédé d'une tabulation, entre guillemets.
  assert.ok(csv.includes(';"\t- Les deux erreurs portent sur des points revus en compagnonnage.";'), "motif neutralisé dans le registre");
  // Question 161 (choix b) : colonne « statut_service » en fin de ligne, lue sur la valeur scellée ; l'empreinte,
  // juste avant, est celle du rapport imprimé.
  const [teteCsv, ...lignesCsv] = csv.replace(/^\uFEFF/, "").split("\r\n");
  assert.ok(teteCsv.endsWith(";empreinte;statut_service"), "registre : colonne en fin");
  const ligneCsv = lignesCsv.find((l) => l.startsWith(numero + ";"));
  assert.ok(ligneCsv.endsWith(`;${empreinteA4};en service`), "registre : empreinte inchangée, statut en service");
  assert.equal(ligneCsv.split(";").length, teteCsv.split(";").length, "registre : autant de champs que de colonnes");
  await ok("registre cumulatif CSV : ligne du rapport par identifiant, verdict brut et verdict final ; motif qui commence comme une formule neutralisé ; statut en dernière colonne (question 161)");
  await page.goto(BASE + "/admin/personnel");
  await page.waitForSelector("td:has-text('AG-001')");
  await page.waitForSelector("td:has-text('80 % · acquis')");
  const repertoire = await page.request.get(BASE + "/admin/personnel/repertoire.csv");
  assert.ok((await repertoire.text()).includes("AG-001;actif;B1-02;"));
  await ok("personnel & historique : ligne par identifiant et critère, export CSV");

  // 11. journal
  await page.goto(BASE + "/admin/journal");
  await page.waitForSelector("code:has-text('emission-rapport')");
  await page.waitForSelector("code:has-text('arbitrage-rapport')");
  await page.waitForSelector("code:has-text('visa:pharmacien')");
  await page.waitForSelector("code:has-text('signature:depot')");
  await page.waitForSelector("code:has-text('agent:creation')");
  await page.waitForSelector("code:has-text('export:impression')");
  const journal = await page.content();
  assert.ok(!journal.includes("Apprenant Test"));
  // Question 185 (choix a) : l'action en mots, son code en légende ; la cible sans préfixe ; les détails en
  // « clé : valeur » dans un repli fermé ; plus de JSON brut.
  {
    const ligne = page.locator("table.tableau-journal tbody tr", { has: page.locator("code:text-is('emission-rapport')") }).first();
    assert.equal((await ligne.locator("td:nth-child(3) > a").innerText()).trim(), "Rapport émis", "question 185 : l'action en mots");
    assert.equal(await ligne.locator("td:nth-child(3) .legende code").count(), 1, "question 185 : le code en légende");
    assert.match((await ligne.locator("td:nth-child(4)").innerText()).trim(), /^RAP-\d{4}-\d{4}$/, "question 185 : la cible sans « rapport: »");
    const repli = ligne.locator("details.journal-repli");
    assert.equal(await repli.evaluate((d) => d.open), false, "question 185 : détails repliés");
    await repli.locator("summary").click();
    assert.ok(await repli.locator("dt", { hasText: "verdict" }).isVisible(), "question 185 : « clé : valeur »");
    assert.doesNotMatch(await page.locator("table.tableau-journal").innerText(), /[{}]"/, "question 185 : plus de JSON brut");
    assert.equal(
      await page.locator("form.filtres-journal select[name=action] option[value='emission-rapport']").evaluate((o) => o.textContent.startsWith("Rapport émis (")),
      true,
      "question 185 : le filtre en mots, la valeur reste le code",
    );
  }
  await ok("journal renseigné : émission, arbitrage, visas, signature, identifiant ; aucun nom ; actions en mots, code en légende, cible lisible, détails repliés en « clé : valeur » (question 185)");

  // 11b. purge manuelle : purge datée (rien avant aujourd'hui), puis suppression du rapport
  const aujourdhui = new Date().toISOString().slice(0, 10);
  await page.goto(BASE + `/admin/rapports?avant=${aujourdhui}`);
  await page.waitForSelector("text=serait supprimé");
  assert.ok(await page.locator("button:has-text('Supprimer définitivement')").isDisabled());
  await page.goto(urlRapport);
  await page.fill("form:has(button:has-text('Supprimer définitivement')) input[name=confirmation]", "RAP-0000-0000");
  await page.click("button:has-text('Supprimer définitivement')");
  await page.waitForSelector("text=Recopiez exactement le numéro");
  await page.fill("form:has(button:has-text('Supprimer définitivement')) input[name=confirmation]", numero);
  await page.click("button:has-text('Supprimer définitivement')");
  await page.waitForURL(/ok=purge&n=1/);
  await page.waitForSelector("text=1 rapport supprimé définitivement");
  // Question 184 (choix a) : plus aucun rapport — la phrase de l'état vide, ni tableau ni en-têtes.
  await page.locator(".etat-vide", { hasText: "Aucun rapport émis : il en naît un quand un agent émet son évaluation." }).waitFor();
  assert.equal(await page.locator("table.tableau-rapports, table.tableau-rapports th").count(), 0, "question 184 : en-têtes masqués sans ligne");
  await page.goto(BASE + "/admin/journal");
  await page.waitForSelector("code:has-text('purge-rapport')");
  await ok("purge manuelle : purge datée à vide, confirmation exigée, rapport supprimé et journalisé");

  // 11c. l'identifiant survit à la purge et se clôt
  await page.goto(BASE + "/admin/personnel");
  await page.waitForSelector("code:has-text('AG-001')");
  await page.click("button:has-text('Clore')");
  await page.waitForURL(/ok=clos&identifiant=AG-001/);
  await page.waitForSelector("text=Identifiant AG-001 clos");
  await ok("identifiant d'agent conservé après purge, puis clos");
  await page.goto(BASE + "/donnees-personnelles");
  await page.waitForSelector("h1:has-text('Vos données et vos droits')");
  await capture("06-donnees-personnelles");

  // 12. documents : dépôt en base
  await page.goto(BASE + "/admin/documents");
  await page.setInputFiles("input[name=fichier]", PNG);
  await page.fill("input[name=titre]", "Schéma déposé test");
  await page.selectOption("select[name=moduleId]", "comportement-zac");
  await page.click("button:has-text('Déposer')");
  await page.waitForSelector("text=Document déposé");
  const lien = await page.locator("a:has-text('Schéma déposé test')").getAttribute("href");
  assert.match(lien, /^\/api\/fichiers\//);
  const doc = await page.request.get(BASE + lien);
  assert.equal(doc.status(), 200);
  assert.equal(doc.headers()["content-type"], "image/png");
  await page.goto(BASE + "/module/comportement-zac");
  await page.waitForSelector("a:has-text('Schéma déposé test')");
  await ok("document déposé en base, servi, rattaché au module");

  // 12b. module déposé (question 10) : création, brouillon invisible, publication au programme
  await page.goto(BASE + "/admin/modules");
  await page.fill("input[name=titre]", "Module déposé test");
  await page.fill("input[name=objectif]", "Objectif du module déposé.");
  await page.fill("textarea[name=presentation]", "Présentation courte du **module déposé**.\n\n- point un\n- point deux");
  await page.check("input[name=filieres][value=chimiotherapie]");
  await page.check("input[name=niveaux][value=N1c]");
  await page.fill("input[name=seuil]", "70");
  await page.click("button:has-text('Créer le module')");
  await page.waitForURL(/\/admin\/modules\/mod-[A-Za-z0-9_-]+\?ok=cree/);
  const idModule = page.url().match(/\/admin\/modules\/(mod-[A-Za-z0-9_-]+)/)[1];
  await page.goto(BASE + "/");
  await page.selectOption("label:has-text('Filière') select", "chimiotherapie");
  assert.equal(await page.locator("h3:has-text('Module déposé test')").count(), 0, "brouillon absent du programme");
  await page.goto(BASE + "/module/" + idModule);
  await page.waitForSelector("text=visible des tuteurs et administrateurs seulement");
  await page.goto(BASE + "/admin/modules/" + idModule);
  await page.click("button:has-text('Publier')");
  await page.waitForURL(/ok=publie/);
  await page.goto(BASE + "/");
  await page.selectOption("label:has-text('Filière') select", "chimiotherapie");
  await deplierTousLesGroupes();
  await page.waitForSelector("h3:has-text('Module déposé test')");
  // N1b depuis le 22/09/2026 : le parcours préparatoire se nomme ainsi dans la
  // fiche officielle, et P1 n'existe plus. Le sens du contrôle est inchangé —
  // un module rattaché à N1c ne paraît pas sous une autre branche.
  await page.selectOption("label:has-text('Niveau visé') select", "N1b");
  assert.equal(await page.locator("h3:has-text('Module déposé test')").count(), 0, "absent au niveau N1b");
  await ok("module déposé : brouillon invisible, publié au programme Chimiothérapie · N1c");

  // 12b bis. module déposé sans niveau coché (question 86, choix a) : proposé à tous les niveaux de
  //          sa filière, comme son formulaire l'annonce ; supprimé aussitôt, la suite garde ses comptes.
  await page.goto(BASE + "/admin/modules");
  await page.fill("input[name=titre]", "Module tous niveaux test");
  await page.fill("input[name=objectif]", "Objectif du module sans niveau coché.");
  await page.check("input[name=filieres][value=chimiotherapie]");
  await page.click("button:has-text('Créer le module')");
  await page.waitForURL(/\/admin\/modules\/mod-[A-Za-z0-9_-]+\?ok=cree/);
  const idTousNiveaux = page.url().match(/\/admin\/modules\/(mod-[A-Za-z0-9_-]+)/)[1];
  await page.click("button:has-text('Publier')");
  await page.waitForURL(/ok=publie/);
  await page.goto(BASE + "/");
  await page.selectOption("label:has-text('Filière') select", "chimiotherapie");
  for (const niveau of ["N1b", "N1c"]) {
    await page.selectOption("label:has-text('Niveau visé') select", niveau);
    await deplierTousLesGroupes();
    await page.waitForSelector("h3:has-text('Module tous niveaux test')");
  }
  assert.equal(await page.locator("h3:has-text('Module déposé test')").count(), 1, "le module coché N1c reste à son niveau");
  await page.goto(BASE + "/admin/modules/" + idTousNiveaux);
  await page.click("button:has-text('Supprimer')");
  await page.waitForURL(/\/admin\/modules\?ok=supprime/);
  await ok("module déposé sans niveau coché : proposé aux niveaux N1b et N1c de sa filière (question 86)");

  // 12c. questions déposées dans le module déposé, présentation et seuil propre
  const TEXTE_DEPOT = `QCM 1. Question déposée une (une seule réponse)
A. Bonne (V)
B. Mauvaise (F)
Justification : justification une.

QIM 2. Question déposée deux, indiquer les propositions exactes.
A. Première vraie (V)
B. Deuxième fausse (F)
C. Troisième vraie (V)
Justification : justification deux.`;
  await page.goto(BASE + "/admin/questions/import?module=" + idModule);
  await page.selectOption("select[name=moduleId]", idModule);
  await page.fill("textarea[name=texte]", TEXTE_DEPOT);
  await page.click("button:has-text('Analyser')");
  await page.waitForSelector("h2:has-text('Aperçu — 2 questions')");
  await page.click("button:has-text('Ajouter à la banque')");
  await page.waitForSelector("text=2 questions ajoutées");
  // validation par un autre code que l'auteur : le tuteur ; qui ne publie ni ne modifie un module publié
  await rebrancher(codeTuteur);
  for (let i = 0; i < 3; i++) {
    await page.goto(BASE + "/admin/questions?vue=liste&module=" + idModule + "&statut=a_verifier");
    const bouton = page.locator("form button:has-text('Valider')").first();
    if (!(await bouton.count())) break;
    await bouton.click();
    await page.waitForLoadState("networkidle");
  }
  await page.goto(BASE + "/admin/modules/" + idModule);
  assert.equal(await page.locator("button:has-text('Repasser en brouillon')").count(), 0);
  assert.equal(await page.locator("button:has-text('Retirer')").count(), 0);
  assert.equal(await page.locator("input[name=titre]").count(), 0, "module publié : pas de formulaire pour le tuteur");
  await page.waitForSelector("text=réservée à l'administration");
  await rebrancher(codeAdmin);
  await page.goto(BASE + "/module/" + idModule);
  await page.waitForSelector("h2:has-text('comporte 2 questions')");
  await page.waitForSelector("h2:has-text('Présentation')");
  await page.waitForSelector("strong:has-text('module déposé')");
  await page.waitForSelector("li:has-text('point un')");
  const seuilDe = async (id) =>
    (await page.textContent("section.panneau-titre p")).replace(/ /g, " ");
  await page.goto(BASE + "/module/" + idModule + "/evaluation");
  assert.match(await seuilDe(idModule), /Seuil 70 %/);
  await ok("module déposé : deux questions importées et validées, présentation affichée, seuil propre 70 %");

  // 12d. barème harmonisé : la part d'une proposition fausse de QIM passée à
  // −0,5 et le seuil par défaut à 85 %, annoncés, puis valeurs rétablies
  await page.goto(BASE + "/admin/bareme");
  await page.fill("input[name='qim-faux']", "-0.5");
  await page.fill("input[name=seuilDefaut]", "85");
  await page.click("button:has-text('Enregistrer le barème')");
  await page.waitForURL(/ok=enregistre/);
  await page.waitForSelector("text=faux -0,5");
  await page.goto(BASE + "/reperes");
  await page.waitForSelector("text=faux -0,5");
  await page.goto(BASE + "/module/comportement-zac/evaluation");
  assert.match(await seuilDe("comportement-zac"), /Seuil 85 %/, "seuil par défaut sur un module du code");
  await page.goto(BASE + "/module/" + idModule + "/evaluation");
  assert.match(await seuilDe(idModule), /Seuil 70 %/, "seuil propre du module déposé conservé");
  await page.click("button:has-text('Commencer')");
  await page.waitForSelector("p.question-bareme:has-text('faux -0,5')");
  // le « je ne sais pas » est proposé à côté de Vrai et Faux (question 35)
  const propositionQim = page.locator("fieldset.question .proposition").first();
  assert.equal(await propositionQim.locator("label:has-text('Je ne sais pas') input").count(), 1, "troisième réponse proposée");
  await page.goto(BASE + "/admin/bareme");
  await page.click("button:has-text('Rétablir les valeurs par défaut')");
  await page.waitForURL(/ok=defaut/);
  await page.goto(BASE + "/reperes");
  await page.waitForSelector("text=faux -1");
  await ok("barème harmonisé : part d'une proposition fausse à −0,5 et seuil 85 % annoncés sur la page des repères et sous la question, « je ne sais pas » proposé, puis valeurs par défaut rétablies");

  // 12e. document général proposé aux profils Chimiothérapie · N1c
  await page.goto(BASE + "/admin/documents");
  await page.setInputFiles("input[name=fichier]", PNG);
  await page.fill("input[name=titre]", "Document profil chimio");
  await page.check("input[name=filieres][value=chimiotherapie]");
  await page.check("input[name=niveaux][value=N1c]");
  await page.click("button:has-text('Déposer')");
  await page.waitForSelector("text=Document déposé");
  await page.waitForSelector("text=profils : chimiotherapie, N1c");
  await page.goto(BASE + "/");
  assert.equal(await page.locator("a:has-text('Document profil chimio')").count(), 0, "invisible sans filière");
  await page.selectOption("label:has-text('Filière') select", "chimiotherapie");
  await page.waitForSelector("a:has-text('Document profil chimio')");
  await page.selectOption("label:has-text('Niveau visé') select", "N2");
  assert.equal(await page.locator("a:has-text('Document profil chimio')").count(), 0, "invisible au niveau N2");
  await ok("document général proposé aux profils Chimiothérapie · N1c seulement");

  // 12f. fin de test : document de synthèse, rejeu des questions ratées, module suivant du parcours.
  //      Depuis la question 59 (23/09/2026), la fiche déposée entre « à vérifier » et n'est
  //      montrée qu'une fois validée ; l'administrateur, qui l'a déposée, la valide — tracé.
  await page.goto(BASE + "/admin/documents");
  await page.setInputFiles("input[name=fichier]", PNG);
  await page.fill("input[name=titre]", "Synthèse du module déposé");
  await page.selectOption("select[name=nature]", "synthese");
  await page.selectOption("select[name=moduleId]", idModule);
  await page.click("button:has-text('Déposer')");
  await page.waitForSelector("text=Fiche de synthèse déposée, à vérifier");
  await page.waitForSelector("li.carte:has-text('Synthèse du module déposé') .etiquette:text-is('À vérifier')");
  await page.goto(BASE + "/module/" + idModule);
  assert.equal(await page.locator("a:has-text('Synthèse du module déposé')").count(), 0, "fiche à vérifier : absente de la page du module");
  await page.goto(BASE + "/admin/questions?vue=liste&module=" + idModule);
  const ficheDepot = page.locator("#fiches .fiche-ligne", { hasText: "Synthèse du module déposé" });
  assert.match(await ficheDepot.innerText(), /vous en êtes l'auteur : validation tracée comme telle/);
  await Promise.all([
    page.waitForResponse((r) => r.request().method() === "POST" && r.status() === 303),
    ficheDepot.locator("button:has-text('Valider la fiche')").click(),
  ]);
  await page.goto(BASE + "/admin/questions?vue=liste&module=" + idModule);
  await ficheDepot.locator(".etiquette:text-is('Validée par son auteur')").waitFor();
  await page.goto(BASE + "/module/" + idModule + "/evaluation");
  await page.click("button:has-text('Commencer')");
  await page.waitForSelector("fieldset.question");
  const fsDepot = page.locator("fieldset.question");
  assert.equal(await fsDepot.count(), 2);
  for (let i = 0; i < 2; i++) {
    const f = fsDepot.nth(i);
    if (await f.locator(".proposition").count()) {
      for (const [texte, vrai] of [["Première vraie", true], ["Deuxième fausse", false], ["Troisième vraie", true]]) {
        await f.locator(".proposition", { hasText: texte }).locator(`label:has-text('${vrai ? "Vrai" : "Faux"}') input`).check();
      }
    } else {
      // QCM : réponse fausse volontaire, pour avoir une question à retravailler
      await f.locator("label.option", { hasText: "Mauvaise" }).locator("input").check();
    }
  }
  await validerEvaluation();
  await page.waitForSelector(".resultat-entete");
  await page.waitForSelector("h2:has-text('Document de synthèse')");
  await page.waitForSelector("img.synthese-image");
  // Question 60 : la fiche montrée se signale, avec ses propres motifs.
  const signalerFiche = page.locator(".synthese-doc details.signaler", { hasText: "Signaler un problème sur cette fiche" });
  await signalerFiche.locator("summary").click();
  assert.deepEqual(
    await signalerFiche.locator("select option").allInnerTexts(),
    ["Erreur de contenu", "À mettre à jour (référence ou pratique périmée)", "Fichier illisible ou qui ne s'ouvre pas", "Autre"],
  );
  await signalerFiche.locator("select").selectOption("Erreur de contenu");
  await signalerFiche.locator("textarea").fill("Le seuil indiqué est faux.");
  await signalerFiche.locator("button:has-text('Transmettre')").click();
  await page.waitForSelector(".synthese-doc :text('Signalement transmis au tutorat')");
  await page.click("button:has-text('Retravailler la question ratée')");
  await page.waitForSelector("text=À revoir · 1 question ratée");
  assert.equal(await page.locator("fieldset.question").count(), 1);
  await page.goto(BASE + "/module/comportement-zac");
  await page.waitForSelector("a:has-text('Module suivant')");
  await page.waitForSelector("text=Parcours : Socle transversal, module");
  await ok("fin de test : fiche de synthèse déposée à vérifier, validée par son auteur administrateur, affichée et signalée ; question ratée rejouée en entraînement, module suivant du parcours");

  // 12f bis. fiche de synthèse (questions 59 et 60, choix a) : déposée par le tutorat depuis la
  //          banque, validée par un autre code, citée par le résultat scellé ; signalement lu à
  //          l'écran Signalements puis clos ; version corrigée, qui repart à vérifier.
  await rebrancher(codeTuteur);
  await page.goto(BASE + "/admin/questions?vue=liste&module=" + idModule);
  await page.setInputFiles(".fiche-depot input[name=fichier]", PNG);
  await page.fill(".fiche-depot input[name=titre]", "Fiche du tutorat");
  await Promise.all([
    page.waitForResponse((r) => r.request().method() === "POST" && r.status() === 303),
    page.click(".fiche-depot button:has-text('Déposer la fiche')"),
  ]);
  await page.goto(BASE + "/admin/questions?vue=liste&module=" + idModule);
  const ficheTutorat = page.locator("#fiches .fiche-ligne", { hasText: "Fiche du tutorat" });
  await ficheTutorat.locator(".etiquette:text-is('À vérifier')").waitFor();
  assert.equal(await ficheTutorat.locator("button:has-text('Valider la fiche')").count(), 0, "le tutorat ne valide pas sa propre fiche");
  assert.ok((await ficheTutorat.innerText()).includes(`à valider par un autre code que tuteur · ${libelleTuteur}`));
  await rebrancher(codeAdmin);
  await page.goto(BASE + "/admin/questions?vue=liste&statut=a_verifier");
  assert.equal(await page.locator("#fiches .fiche-ligne", { hasText: "Fiche du tutorat" }).count(), 1, "sous le filtre « à vérifier », la fiche attend avec les questions");
  await page.goto(BASE + "/admin/questions?vue=liste&module=" + idModule);
  await Promise.all([
    page.waitForResponse((r) => r.request().method() === "POST" && r.status() === 303),
    ficheTutorat.locator("button:has-text('Valider la fiche')").click(),
  ]);
  await page.goto(BASE + "/admin/questions?vue=liste&module=" + idModule);
  await ficheTutorat.locator(".etiquette:text-is('Validée')").waitFor();
  assert.match(await ficheTutorat.innerText(), /validée le \d{2}\/\d{2}\/\d{4} par admin · /);
  // Le résultat scellé cite les fiches montrées, avec leur validation.
  const evaluerAvecFiches = async () => {
    const r = await page.request.post(BASE + "/api/evaluation", {
      data: { moduleId: idModule, reponses: {}, mode: "evaluation", difficulte: "complet", tirage: "Complet" },
    });
    assert.equal(r.status(), 200);
    return (await r.json()).fiches;
  };
  const citees = await evaluerAvecFiches();
  assert.deepEqual(citees.map((f) => f.titre).sort(), ["Fiche du tutorat", "Synthèse du module déposé"]);
  const citee = citees.find((f) => f.titre === "Fiche du tutorat");
  assert.match(citee.valideePar, /^admin · /);
  assert.ok(citee.valideeLe, "date de validation scellée");
  assert.equal(
    (await page.request.post(BASE + "/api/signalement", { data: { ficheId: citee.id, moduleId: idModule, motif: "Ambigu" } })).status(),
    400,
    "un motif de question ne vaut pas pour une fiche",
  );
  // Écran Signalements : la fiche signalée en 12f, nommée, renvoyée vers la banque ; puis close.
  await page.goto(BASE + "/admin/signalements");
  const signalementFiche = page.locator("li.carte", { hasText: "Le seuil indiqué est faux." });
  await signalementFiche.locator(".etiquette:text-is('Fiche de synthèse')").waitFor();
  assert.equal(await signalementFiche.locator("a:has-text('Synthèse du module déposé')").count(), 1);
  assert.equal(await signalementFiche.locator("a:has-text('Corriger ou retirer la fiche dans la banque du module')").count(), 1);
  await page.goto(BASE + "/admin/questions?vue=liste&module=" + idModule);
  await ficheDepot.locator(".etiquette:text-is('1 signalement ouvert')").waitFor();
  // Version corrigée : la fiche repart à vérifier, n'est plus citée ni montrée.
  await ficheDepot.locator("details.fiche-correction summary").click();
  await ficheDepot.locator("input[name=fichier]").setInputFiles(PNG);
  await Promise.all([
    page.waitForResponse((r) => r.request().method() === "POST" && r.status() === 303),
    ficheDepot.locator("button:has-text('Remplacer')").click(),
  ]);
  await page.goto(BASE + "/admin/questions?vue=liste&module=" + idModule);
  await ficheDepot.locator(".etiquette:text-is('À vérifier')").waitFor();
  assert.match(await ficheDepot.innerText(), /corrigée le \d{2}\/\d{2}\/\d{4} par admin · /);
  assert.deepEqual((await evaluerAvecFiches()).map((f) => f.titre), ["Fiche du tutorat"], "la fiche corrigée n'est plus montrée avant sa validation");
  await page.goto(BASE + "/admin/signalements");
  await Promise.all([
    page.waitForResponse((r) => r.request().method() === "POST" && r.status() === 303),
    signalementFiche.locator("button:has-text('Clore — traité')").click(),
  ]);
  await page.goto(BASE + "/admin/signalements");
  await signalementFiche.locator(".etiquette:text-is('Traité')").waitFor();
  await ok("fiche de synthèse : déposée par le tutorat, validée par un autre code, citée par le résultat scellé ; signalement nommé et clos ; version corrigée repartie à vérifier");

  // 12g. réglage d'un module du code (question 36, choix a) : un critère
  // restreint au maintien disparaît du parcours d'intégration, puis la fiche
  // est rétablie
  const TITRE_ZAC = "Comportement et habillage en zone à atmosphère contrôlée";
  await page.goto(BASE + "/?parcours=integration");
  assert.ok(
    (await page.locator(`a:has-text("${TITRE_ZAC}")`).count()) > 0,
    "le critère figure au parcours d'intégration selon la fiche",
  );
  // Depuis la question 81 (choix a), le réglage quitte l'écran Modules pour
  // Squelette › Rattachement des modules.
  await page.goto(BASE + "/admin/rattachement");
  // la liste des modules du code et le détail « Profils » sont deux replis
  await page.click("summary:has-text('réglé(s)')");
  const ligneZac = page.locator("form.ligne-critere", { hasText: TITRE_ZAC.slice(0, 40) });
  await ligneZac.locator("summary").click();
  await ligneZac.locator("input[name=parcours][value=integration]").uncheck();
  await ligneZac.locator("input[name=parcours][value=maintien]").check();
  await ligneZac.locator("button:has-text('Régler')").click();
  await page.waitForURL(/ok=seuil/);
  // le repli est refermé au rechargement : le texte est présent, non visible
  await page.waitForSelector("text=écart à la fiche : parcours : maintien", { state: "attached" });
  await page.goto(BASE + "/?parcours=integration");
  assert.equal(
    await page.locator(`a:has-text("${TITRE_ZAC}")`).count(),
    0,
    "réglé sur le maintien seul, le critère quitte le parcours d'intégration",
  );
  await page.goto(BASE + "/?parcours=maintien");
  assert.ok((await page.locator(`a:has-text("${TITRE_ZAC}")`).count()) > 0, "il reste au maintien");
  await page.goto(BASE + "/admin/rattachement");
  await page.click("summary:has-text('réglé(s)')");
  await page.locator("form.ligne-critere", { hasText: TITRE_ZAC.slice(0, 40) }).locator("button:has-text('Rétablir la fiche')").click();
  await page.waitForURL(/ok=seuil/);
  await page.goto(BASE + "/?parcours=integration");
  assert.ok((await page.locator(`a:has-text("${TITRE_ZAC}")`).count()) > 0, "fiche rétablie");
  await ok("réglage d'un module du code : parcours restreint au maintien, écart signalé, puis fiche rétablie");
  // La barre de la banque (question 91, choix a, lot 3) : sous un filtre, la liste repliée s'ouvre sur les
  // modules retenus ; sans filtre, elle reste repliée.
  await page.goto(BASE + "/admin/rattachement?q=habillage");
  const compteRattachement = /^(\d+) modules? sur (\d+)$/.exec((await page.locator("form.filtres .filtres-compte").innerText()).trim());
  assert.ok(compteRattachement, "rattachement : compte « n sur N » sous un filtre");
  assert.equal(await page.locator("details.bloc[open] form.ligne-critere").count(), Number(compteRattachement[1]), "rattachement : liste ouverte sur les modules retenus");
  assert.ok(await page.locator("form.ligne-critere", { hasText: TITRE_ZAC.slice(0, 40) }).isVisible(), "rattachement : le module cherché, visible");
  await page.goto(BASE + "/admin/rattachement?bloc=1&niveau=N1a");
  const lignesBloc1 = await page.locator("details.bloc[open] form.ligne-critere").allInnerTexts();
  assert.ok(lignesBloc1.length > 0 && lignesBloc1.every((t) => /\bB1-\d\d\b/.test(t)), "rattachement : bloc 1 seulement");
  assert.equal(await page.locator("form.filtres .puce").count(), 2, "rattachement : une puce par filtre");
  await page.click("form.filtres a.puces-effacer");
  await page.waitForURL((u) => new URL(u).pathname === "/admin/rattachement" && new URL(u).search === "");
  assert.equal(await page.locator("details.bloc[open]").count(), 0, "rattachement : sans filtre, la liste reste repliée");
  await ok("rattachement des modules : recherche, bloc et niveau ; la liste s'ouvre sous un filtre, repliée sans (question 91, lot 3)");

  // 12g bis. rattachement des questions (question 87, choix a) : les deux schémas dans le site,
  // aux Repères (au menu Squelette jusqu'au 02/10/2026), et depuis le dépôt et la banque ; dessin large sur poste, en colonne sur
  // téléphone, sans débord.
  await page.goto(BASE + "/admin/questions/import");
  await page.click(".panneau-titre a[href='/admin/rattachement-questions']");
  await page.waitForURL(/\/admin\/rattachement-questions$/);
  await page.waitForSelector("h1:has-text('Comment sont rattachées les questions')");
  assert.equal(await page.locator("figure.logigramme").count(), 2, "Comment sont rattachées les questions : deux schémas");
  assert.equal(
    await page.locator("#volet-principal a[href='/admin/rattachement-questions']").count(),
    1,
    "lien « Comment sont rattachées les questions ? » au menu",
  );
  // Repères (02/10/2026) : l'entrée quitte le sous-menu Squelette.
  assert.equal(
    await page
      .locator("#volet-principal details.rail-groupe:has(> summary .picto-menu--reperes) a[href='/admin/rattachement-questions']")
      .count(),
    1,
    "l'entrée est rangée dans les Repères",
  );
  assert.equal(await page.locator(".panneau-titre .legende", { hasText: "Repères" }).count(), 1, "la page se dit des Repères");
  // Libellés du 02/10/2026 : une question pour les schémas, « Dépôt documents » pour les documents.
  // textContent : le sous-menu Modules peut être replié, son texte reste lisible.
  const libelleMenu = async (href) =>
    (await page.locator(`#volet-principal a[href='${href}']`).first().textContent()).replace(/\s+/g, " ").trim();
  assert.equal(await libelleMenu("/admin/rattachement-questions"), "Comment sont rattachées les questions ?", "libellé de l'entrée des Repères");
  assert.equal(await libelleMenu("/admin/documents"), "Documents", "libellé du menu Modules (question 91)");
  const variantesSchemas = () =>
    page.evaluate(() =>
      [...document.querySelectorAll("figure.logigramme")].map((f) =>
        [...f.querySelectorAll("svg")]
          .filter((s) => getComputedStyle(s).display !== "none")
          .map((s) => s.getAttribute("class"))
          .join(","),
      ),
    );
  assert.deepEqual(await variantesSchemas(), ["lg-large", "lg-large"], "poste : les deux schémas dessinés en largeur");
  await page.setViewportSize({ width: 390, height: 844 });
  assert.deepEqual(await variantesSchemas(), ["lg-etroit", "lg-etroit"], "téléphone : les deux schémas en colonne");
  // 01/10/2026 : en colonne aussi, le premier schéma montre tous les éléments du dessin large.
  const titresSchema = (classe) => page.locator(`#qui-voit svg.${classe} .lg-titre`).allTextContents();
  const titresEtroit = await titresSchema("lg-etroit");
  assert.equal(titresEtroit.length, 10, "téléphone : dix éléments, du métier à la question");
  assert.deepEqual([...titresEtroit].sort(), (await titresSchema("lg-large")).sort(), "téléphone : les mêmes éléments que le dessin large");
  assert.equal(
    await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth),
    0,
    "Comment sont rattachées les questions : sans défilement horizontal à 390 px",
  );
  await page.setViewportSize({ width: 1280, height: 900 });
  await page.goto(BASE + "/admin/questions");
  assert.equal(
    await page.locator(".panneau-titre a[href='/admin/rattachement-questions']").count(),
    1,
    "la banque mène au rattachement des questions",
  );
  assert.equal(
    await page.locator("section.arborescence a[href='/admin/rattachement-questions#qui-voit']").count(),
    1,
    "l'explication de l'arborescence renvoie au schéma complet",
  );
  await ok("comment sont rattachées les questions (question 87, choix a ; libellé et place du 02/10/2026) : page des Repères, ouverte depuis le dépôt et la banque ; menu « Dépôt documents » ; deux schémas, en largeur sur poste, en colonne à 390 px sans débord, le premier avec ses dix éléments ; l'arborescence de la banque y renvoie");

  // 12h. volet de navigation (question 37, choix c) : barre latérale sur poste,
  // tiroir au hamburger sous 62 rem, explications sorties de l'accueil, grands
  // modules repliés
  await page.goto(BASE + "/");
  // Groupes repliables (19/09/2026, choix a) : un groupe s'ouvre de lui-même quand il porte la page ; les
  // autres attendent qu'on les demande. Menu de l'administration allégé (question 128, choix a) : le groupe
  // Formation n'est plus au volet — le programme se voit en mode test.
  await page.waitForSelector("main #modules");
  assert.equal(await page.locator("#volet-principal a[href='/#modules']").count(), 0, "administration : Formation hors du volet");
  assert.equal(await page.locator("#volet-principal summary:has-text('Formation')").count(), 0, "administration : pas de groupe Formation");
  assert.equal(
    await page.locator("#volet-principal a[href='/reperes#dispositif']").isVisible(),
    false,
    "le groupe Repères devrait être replié sur l'accueil",
  );
  assert.equal(
    await page.locator("#volet-principal a[href='/admin/journal']").isVisible(),
    false,
    "le groupe Administration devrait être replié sur l'accueil",
  );
  await page.click("#volet-principal summary:has-text('Repères')");
  await page.waitForSelector("#volet-principal a[href='/reperes#dispositif']", { state: "visible" });
  await ok("volet : un seul groupe ouvert sur l'accueil, les autres se déplient au clic");
  // Onglet RGPD (22/09/2026, « circonscrire tout le RGPD dans un onglet
  // spécifique ») : une entrée à part en fin de volet ; plus aucune ligne sur
  // les données ailleurs — ni dans Repères, ni au pied, ni dans la page.
  assert.equal(
    await page.locator("#volet-principal > a.rail-onglet[href='/donnees-personnelles']").count(),
    1,
    "onglet RGPD en fin de volet",
  );
  assert.equal(await page.locator("#volet-principal details a[href='/donnees-personnelles']").count(), 0, "le lien a quitté Repères");
  assert.equal(await page.locator(".pied a[href='/donnees-personnelles']").count(), 0, "plus de ligne RGPD au pied");
  assert.equal(await page.locator("main a[href='/donnees-personnelles']").count(), 0, "plus de lien RGPD dans l'accueil");
  await page.click("#volet-principal > a.rail-onglet[href='/donnees-personnelles']");
  await page.waitForSelector("h1:has-text('Vos données et vos droits')");
  assert.equal(
    await page.locator("#volet-principal > a.rail-onglet[href='/donnees-personnelles']").getAttribute("aria-current"),
    "page",
    "l'onglet RGPD se marque page courante",
  );
  await page.goto(BASE + "/");
  await ok("RGPD circonscrit à son onglet, en fin de volet");
  assert.equal(
    await page.locator("#volet-principal a[href='/admin/journal']").count(),
    1,
    "les écrans d'administration sont portés par le volet",
  );
  // Sous-parties de l'administration (choix b) : Suivi, Questions, Modules, Réglages
  // (« Contenu » coupé en deux le 22/09/2026), et Squelette depuis la question
  // 81 (choix a, 26/09/2026) ; Squelette et Réglages fondus en « Paramétrage »
  // pour l'administration (question 128, choix a).
  await page.click("#volet-principal summary:has-text('Administration')");
  await page.waitForSelector("#volet-principal .rail-sous-titre", { state: "visible" });
  const sousParties = await page.locator("#volet-principal .rail-sous-titre").allInnerTexts();
  assert.deepEqual(
    sousParties.map((t) => t.toLowerCase()),
    ["suivi", "équipe", "questions", "modules", "paramétrage"],
    "sous-parties de l'administration",
  );
  // Questions : quatre liens au volet ; « Signalées » et « Écrire une question » ne restent que dans la recherche.
  assert.deepEqual(
    await page.locator(`#volet-principal details.rail-sous:has(.rail-sous-titre:text-is("Questions")) a`).evaluateAll((l) => l.map((x) => x.getAttribute("href"))),
    ["/admin/questions", "/admin/questions?statut=a_verifier", "/admin/questions/import", "/admin/questions/situations"],
    "Questions : quatre liens",
  );
  await ok("volet : l'administration rangée en Suivi, Équipe, Questions (quatre liens), Modules et Paramétrage, sans Formation (question 128)");
  // Sous-menus repliables (22/09/2026) : sur l'accueil, aucun ne porte la
  // page — tous restent repliés, leurs liens hors de vue.
  const sousMenu = (titre) => page.locator(`#volet-principal details.rail-sous:has(.rail-sous-titre:text-is("${titre}"))`);
  for (const titre of ["Suivi", "Équipe", "Questions", "Modules", "Paramétrage"]) {
    assert.equal(await sousMenu(titre).getAttribute("open"), null, `sous-menu ${titre} replié sur l'accueil`);
  }
  assert.equal(
    await page.locator("#volet-principal a[href='/admin/bareme']").isVisible(),
    false,
    "le lien Barème est caché tant que Paramétrage est replié",
  );
  await sousMenu("Paramétrage").locator("summary").click();
  await page.waitForSelector("#volet-principal a[href='/admin/bareme']", { state: "visible" });
  await ok("volet : sous-menus repliés hors de leur section, dépliés au clic");
  assert.equal(
    await page.locator("main section#dispositif").count(),
    0,
    "les explications ont quitté l'accueil",
  );
  await page.waitForSelector("main #modules");
  // Paquet A (21/09/2026) : le hamburger ne disparaît plus au-dessus de
  // 62 rem. Il n'ouvre plus le volet — qui est permanent — mais l'accès
  // rapide, une surface que le volet ne porte pas.
  assert.equal(
    await page.locator("button.bouton-menu").isVisible(),
    true,
    "le déclencheur de l'accès rapide est présent aussi sur poste",
  );
  assert.equal(
    await page.locator("button.bouton-menu").getAttribute("aria-haspopup"),
    "dialog",
    "le déclencheur annonce une boîte de dialogue",
  );
  const nbGroupes = await page.locator(".groupe-modules").count();
  assert.ok(nbGroupes > 1, "les critères du socle sont répartis en grands modules");

  // onglet neuf : tous les grands modules repliés (question 91 ; avant, le premier ouvert), la jauge lisible sur chacun
  const ongletNeuf = await ctx.newPage();
  await ongletNeuf.goto(BASE + "/");
  await ongletNeuf.waitForSelector(".groupe-modules");
  assert.equal(
    await ongletNeuf.locator(".groupe-modules[open]").count(),
    0,
    "tous les grands modules repliés dans un onglet neuf",
  );
  assert.equal(
    await ongletNeuf.locator(".groupe-modules > summary .etiquette", { hasText: /\d+ \/ \d+ acquis/ }).count(),
    await ongletNeuf.locator(".groupe-modules").count(),
    "chaque grand module replié dit ses acquis",
  );
  await ongletNeuf.close();

  // tout déplier, tout replier, et le choix gardé le temps de la session
  const boutonSocle = page.locator(".section-titre:has(h2:text('Socle transversal')) button");
  await boutonSocle.click();
  if ((await page.locator(".groupe-modules[open]").count()) !== nbGroupes) await boutonSocle.click();
  assert.equal(
    await page.locator(".groupe-modules[open]").count(),
    nbGroupes,
    "« Tout déplier » ouvre tous les grands modules",
  );
  await boutonSocle.click();
  assert.equal(
    await page.locator(".groupe-modules[open]").count(),
    0,
    "« Tout replier » les referme tous",
  );
  await page.reload();
  await page.waitForSelector(".groupe-modules");
  assert.equal(
    await page.locator(".groupe-modules[open]").count(),
    0,
    "le repli des grands modules est gardé le temps de la session",
  );

  // tiroir : sous le seuil, le volet permanent n'existe pas, et c'est l'accès
  // rapide qui le porte — ouvert au bouton, fermé à Échap (paquet A)
  await page.setViewportSize({ width: 390, height: 844 });
  // rouvert à cette taille, en haut de page : c'est l'état d'arrivée sur un
  // téléphone, sans la transition que déclenche un simple redimensionnement
  await page.goto(BASE + "/");
  await page.waitForSelector("button.bouton-menu", { state: "visible" });
  assert.equal(
    await page.locator("#volet-principal").isVisible(),
    false,
    "pas de volet permanent sur téléphone",
  );
  assert.equal(
    await page.locator(".acces-rapide").isVisible(),
    false,
    "accès rapide fermé au chargement",
  );
  await page.click("button.bouton-menu");
  await page.waitForSelector(".acces-rapide--ouvert", { state: "visible" });
  assert.equal(await page.locator("button.bouton-menu").getAttribute("aria-expanded"), "true");
  await page.waitForSelector(".acces-rapide a[href='/donnees-personnelles']", { state: "visible" });
  assert.equal(
    await page.evaluate(() => getComputedStyle(document.querySelector(".ar-voile")).backgroundColor),
    "rgba(0, 0, 0, 0)",
    "sur téléphone non plus, la page n'est pas assombrie (question 61, choix a)",
  );
  // « Aller à » en accordéon (choix b du 23/09/2026) : seul le groupe de la
  // page est ouvert, un appui ouvre les autres, l'onglet RGPD reste direct.
  const enteteGroupe = (titre) => page.locator(`.acces-rapide button.ar-groupe:has-text("${titre}")`);
  // Question 128 : Formation a quitté le menu de l'administration ; la recherche « Aller à » le trouve encore.
  assert.equal(await enteteGroupe("Formation").count(), 0, "administration : pas de groupe Formation au panneau");
  assert.equal(await page.locator(".acces-rapide a[href='/#modules']").count(), 0, "« Mes modules » hors d'une recherche : absent");
  await page.fill(".ar-recherche input", "mes modules");
  await page.waitForSelector(".acces-rapide a[href='/#modules']", { state: "visible" });
  await page.fill(".ar-recherche input", "signalées");
  await page.waitForSelector(".acces-rapide a[href='/admin/questions?signalees=1']", { state: "visible" });
  await page.fill(".ar-recherche input", "écrire une question");
  await page.waitForSelector(".acces-rapide a[href='/admin/questions/nouvelle']", { state: "visible" });
  await page.fill(".ar-recherche input", "");
  assert.equal(await page.locator(".acces-rapide a[href='/admin/questions?signalees=1']").count(), 0, "recherche effacée : de nouveau absent");
  assert.equal(await enteteGroupe("Repères").getAttribute("aria-expanded"), "false", "autre groupe replié");
  assert.equal(
    await page.locator(".acces-rapide a[href='/reperes#dispositif']").isVisible(),
    false,
    "les liens d'un groupe replié ne s'affichent pas",
  );
  assert.equal(
    await page.locator(".acces-rapide a[href='/donnees-personnelles']").isVisible(),
    true,
    "l'onglet RGPD reste une entrée directe",
  );
  await enteteGroupe("Repères").click();
  await page.waitForSelector(".acces-rapide a[href='/reperes#dispositif']", { state: "visible" });
  assert.equal(await enteteGroupe("Repères").getAttribute("aria-expanded"), "true");
  await page.fill(".ar-recherche input", "rgpd");
  assert.equal(await page.locator(".acces-rapide button.ar-groupe").count(), 0, "pendant une recherche, les intitulés ne se replient pas");
  await page.fill(".ar-recherche input", "");
  await ok("Menu en accordéon : autres groupes repliés, ouverture d'un appui, RGPD en entrée directe ; Formation, « Signalées » et « Écrire une question » trouvés par la seule recherche (question 128)");
  // Le volet permanent étant masqué à cette largeur, le panneau doit porter le
  // bouton de la visite guidée, sans quoi il deviendrait inatteignable.
  assert.equal(
    await page.locator('.acces-rapide .rail-bouton:has-text("Revoir la présentation")').isVisible(),
    true,
    "la visite reste rouvrable depuis l'accès rapide sur téléphone",
  );
  await page.keyboard.press("Escape");
  await page.waitForSelector(".acces-rapide", { state: "hidden" });
  await page.setViewportSize({ width: 1280, height: 900 });

  // les explications sont sur leur page, avec leurs cinq ancres
  await page.goto(BASE + "/reperes");
  for (const id of ["dispositif", "evaluation", "programme", "niveaux", "questions"]) {
    await page.waitForSelector(`section#${id}`);
  }
  await page.waitForSelector("text=ne vaut pas habilitation");
  await ok("volet de navigation : barre latérale sur poste, tiroir au hamburger, repères sortis de l'accueil, grands modules repliés");

  // 12h bis. accès rapide, compteurs et fil d'habilitation (le mode zone est supprimé, question 169)
  // (paquet A, 21/09/2026) — critères d'acceptation de docs/ACCES-RAPIDE.md § 8
  await page.goto(BASE + "/admin/pilotage");
  const tuile = async (libelle) =>
    (
      await page
        .locator(`.cartouche:has(.cartouche-libelle:text-is("${libelle}")) .cartouche-valeur`)
        .first()
        .innerText()
    ).trim();
  const signalementsEcran = await tuile("Signalements ouverts");

  await page.goto(BASE + "/");
  await page.waitForSelector("main #modules");
  await page.keyboard.press("Control+k");
  await page.waitForSelector(".acces-rapide--ouvert");
  assert.equal(
    await page.evaluate(() => document.activeElement?.getAttribute("type")),
    "search",
    "sur poste, le focus va au champ de recherche à l'ouverture",
  );

  // critère 2 : le compteur du panneau égale celui de l'écran correspondant
  const compteurPanneau = async (libelle) =>
    (await page.locator(`.ar-item:has(.ar-libelle:text-is("${libelle}")) .ar-compte`).innerText()).trim();
  assert.equal(
    await compteurPanneau("Signalements ouverts"),
    signalementsEcran,
    "compteur du panneau = compteur de l'écran de pilotage",
  );

  // critère 3 : un item à zéro reste affiché, cliquable, et le dit
  assert.equal(
    await page.locator(".ar-zone--faire .ar-item").count(),
    5,
    "cinq items dans la file d'attente d'un code d'administration",
  );
  // Question 49 (choix b) : le cinquième item est en **fin** de file, les
  // quatre premiers gardent leur rang, donc leur place sous la main.
  assert.equal(
    (await page.locator(".ar-zone--faire .ar-libelle").allInnerTexts())
      .map((s) => s.trim())
      .pop(),
    "Quiz de plus de 24 mois",
  );
  const nul = page.locator(".ar-item--nul").first();
  assert.ok(await nul.count(), "au moins un item à zéro dans ce scénario");
  assert.ok(await nul.isVisible(), "un item à zéro reste visible");
  assert.match(await nul.getAttribute("aria-label"), /aucun$/, "le compteur est dans le nom accessible");

  const aVerifierPanneau = Number(await compteurPanneau("Questions et fiches à vérifier"));

  // le filtre porte sur les trois zones, sans anti-rebond
  await page.fill(".ar-recherche input", "journ");
  await page.waitForSelector(".ar-defilant a[href='/admin/journal']", { state: "visible" });
  assert.equal(
    await page.locator(".ar-zone--faire .ar-item").count(),
    0,
    "le filtre s'applique aussi à la file d'attente",
  );
  await page.fill(".ar-recherche input", "");

  // Question 75 (choix a, 25/09/2026) : « À faire » se replie, garde son total
  // et son état d'une ouverture à l'autre ; « Aller à » récupère la place ;
  // une recherche montre quand même ses résultats.
  const repliAFaire = page.locator(".ar-zone--faire button.ar-repli");
  assert.equal(await repliAFaire.getAttribute("aria-expanded"), "true", "« À faire » déplié par défaut");
  const totalFile = (
    await page.locator(".ar-zone--faire .ar-item .ar-compte").allInnerTexts()
  ).reduce((n, s) => n + Number(s.trim()), 0);
  const hauteurAller = () => page.locator(".ar-defilant").evaluate((el) => el.clientHeight);
  const allerDeplie = await hauteurAller();
  await repliAFaire.click();
  assert.equal(await repliAFaire.getAttribute("aria-expanded"), "false");
  assert.equal(await page.locator(".ar-zone--faire .ar-item:visible").count(), 0, "replié, les lignes ne s'affichent plus");
  assert.equal((await repliAFaire.locator(".ar-compte").innerText()).trim(), String(totalFile), "replié, l'intitulé porte le total de la file");
  assert.match(
    await repliAFaire.textContent(),
    totalFile === 0 ? /, aucun/ : new RegExp(`, ${totalFile} en attente`),
    "le total est dans le nom accessible",
  );
  assert.ok((await hauteurAller()) - allerDeplie >= 120, "replié, « Aller à » récupère la hauteur des lignes");
  await page.keyboard.press("Escape");
  await page.waitForSelector(".acces-rapide", { state: "hidden" });
  await page.keyboard.press("Control+k");
  await page.waitForSelector(".acces-rapide--ouvert");
  assert.equal(await repliAFaire.getAttribute("aria-expanded"), "false", "le repli est gardé d'une ouverture à l'autre");
  await page.fill(".ar-recherche input", "signalements ouv");
  assert.equal(
    await page.locator(".ar-zone--faire .ar-item:visible").count(),
    1,
    "pendant une recherche, les résultats de la file s'affichent même repliée",
  );
  await page.fill(".ar-recherche input", "");
  assert.equal(await page.locator(".ar-zone--faire .ar-item:visible").count(), 0, "recherche effacée : de nouveau repliée");
  await repliAFaire.click();
  assert.equal(await page.locator(".ar-zone--faire .ar-item:visible").count(), 5, "dépliée d'un appui");
  assert.equal(await page.evaluate(() => localStorage.getItem("fp-a-faire-replie")), null, "déplié : rien de gardé sur le poste");
  await ok("« À faire » repliable : total porté par l'intitulé, état gardé, place rendue à « Aller à », recherche entière");

  // Question 76 (choix a, 25/09/2026) : un pictogramme remplace « Administration · »
  // en tête des sous-menus ; le nom lu et la recherche gardent le mot ; sur
  // poste, chaque bandeau tient sur une ligne.
  const bandeauxAdmin = page.locator(".acces-rapide button.ar-groupe:has(.ar-groupe-court)");
  assert.deepEqual(
    (await bandeauxAdmin.locator(".ar-groupe-court").allTextContents()).map((s) => s.trim()),
    ["Suivi", "Équipe", "Questions", "Modules", "Paramétrage"],
    "cinq sous-menus d'administration, chacun sous son seul nom",
  );
  assert.match(await bandeauxAdmin.nth(2).textContent(), /Administration · Questions/, "le nom lu garde « Administration »");
  // Question 77 (choix a, 25/09/2026) : chaque tête de menu porte le pictogramme de
  // son thème, le même dans le tiroir et dans le volet ; l'écusson ne reste que sur
  // le groupe « Administration » du volet.
  const themes = (loc) =>
    loc.evaluateAll((els) =>
      els.map((el) => {
        const p = el.querySelector(".picto-menu");
        return p ? [...p.classList].find((c) => c.startsWith("picto-menu--")).slice("picto-menu--".length) : null;
      }),
    );
  const bandeauxTiroir = page.locator(".acces-rapide .ar-defilant button.ar-groupe");
  assert.deepEqual(
    await themes(bandeauxTiroir),
    ["reperes", "suivi", "equipe", "questions", "modules", "reglages"],
    "tiroir : un pictogramme par bandeau, celui de son thème",
  );
  assert.equal(await page.locator(".acces-rapide .ar-defilant a.ar-item[href='/accueil']:has(.picto-menu--accueil)").count(), 1, "tiroir : l'accueil en entrée directe");
  assert.equal(await page.locator(".acces-rapide .ar-defilant a.ar-item:has(.picto-menu--rgpd)").count(), 1, "tiroir : cadenas de l'entrée RGPD");
  assert.equal(await page.locator(".acces-rapide .picto-menu--administration").count(), 0, "tiroir : plus d'écusson");
  assert.deepEqual(
    await themes(page.locator("#volet-principal details.rail-groupe > summary")),
    ["reperes", "administration"],
    "volet : pictogramme des groupes, écusson pour « Administration »",
  );
  assert.deepEqual(
    await themes(page.locator("#volet-principal .rail-sous-titre")),
    ["suivi", "equipe", "questions", "modules", "reglages"],
    "volet : les sous-menus portent les mêmes pictogrammes que le tiroir",
  );
  assert.equal(await page.locator("#volet-principal > a.rail-onglet[href='/accueil'] .picto-menu--accueil").count(), 1, "volet : l'accueil en tête");
  assert.equal(await page.locator("#volet-principal a.rail-onglet .picto-menu--rgpd").count(), 1, "volet : cadenas de l'onglet RGPD");
  assert.equal(
    await page.locator(".acces-rapide .picto-menu[aria-hidden='true'], #volet-principal .picto-menu[aria-hidden='true']").count(),
    await page.locator(".acces-rapide .picto-menu, #volet-principal .picto-menu").count(),
    "pictogrammes décoratifs, cachés au lecteur d'écran",
  );
  const hauteursBandeaux = await bandeauxTiroir.evaluateAll((els) => els.map((el) => Math.round(el.getBoundingClientRect().height)));
  assert.ok(hauteursBandeaux.every((h) => h <= 40), `une ligne par bandeau sur poste (${hauteursBandeaux.join(", ")} px)`);
  // Question 182 (choix a) : bandeaux en casse normale, graisse 700, 4 px entre deux bandeaux (le premier replié).
  const bandeaux = await bandeauxTiroir.evaluateAll((els) =>
    els.map((el) => {
      const cs = getComputedStyle(el);
      const r = el.getBoundingClientRect();
      return { casse: cs.textTransform, graisse: cs.fontWeight, haut: r.top, bas: r.bottom, replie: el.getAttribute("aria-expanded") === "false" };
    }),
  );
  assert.ok(bandeaux.every((b) => b.casse === "none" && b.graisse === "700"), "question 182 : casse normale, graisse 700");
  const ecarts = [];
  for (let i = 1; i < bandeaux.length; i++) if (bandeaux[i - 1].replie) ecarts.push(Math.round(bandeaux[i].haut - bandeaux[i - 1].bas));
  assert.ok(ecarts.length >= 3 && ecarts.every((e) => e === 4), `question 182 : 4 px entre deux bandeaux (${ecarts.join(", ")})`);
  await page.fill(".ar-recherche input", "administration");
  assert.equal(
    await page.locator(".acces-rapide .ar-defilant span.ar-groupe:has(.ar-groupe-court)").count(),
    5,
    "la recherche « administration » trouve encore les écrans des cinq sous-menus",
  );
  await page.fill(".ar-recherche input", "");
  assert.equal(
    await page.locator("#volet-principal summary:has-text('Administration')").count(),
    1,
    "le volet de poste garde son groupe « Administration »",
  );
  await ok("têtes de menu : un pictogramme par thème, le même dans le tiroir et le volet, écusson sur le seul groupe « Administration » du volet ; nom lu et recherche inchangés, une ligne sur poste");

  // critère 6 : la tabulation ne sort pas du panneau
  for (let i = 0; i < 25; i++) await page.keyboard.press("Tab");
  assert.equal(
    await page.evaluate(() => Boolean(document.activeElement?.closest(".acces-rapide"))),
    true,
    "la tabulation reste enfermée dans le panneau",
  );

  // critère 8 : le panneau ne s'imprime pas
  await page.emulateMedia({ media: "print" });
  assert.equal(await page.locator(".acces-rapide").isVisible(), false, "panneau absent à l'impression");
  await page.emulateMedia({ media: null });

  // critère 5 : Échap ferme et rend le focus au déclencheur
  await page.keyboard.press("Escape");
  await page.waitForSelector(".acces-rapide", { state: "hidden" });
  assert.equal(
    await page.evaluate(() => document.activeElement?.className),
    "bouton-menu",
    "le focus revient au déclencheur",
  );

  // Question 61 (choix a) : sur poste, un tiroir à gauche à la place du volet,
  // sur toute la hauteur ; la colonne de lecture n'est ni recouverte, ni
  // assombrie, ni floutée, et un clic sur la page ferme le tiroir sans suivre
  // le lien qui se trouvait sous le pointeur.
  await page.click("button.bouton-menu");
  await page.waitForSelector(".acces-rapide--ouvert");
  // Fin de la transition, et non un délai : sans processeur graphique, le
  // premier cadre du flou tarde, d'autant plus que l'écran est grand.
  await page.waitForFunction(() => document.querySelector(".acces-rapide").getAnimations().length === 0);
  const geometrie = await page.evaluate(() => {
    const r = (s) => document.querySelector(s).getBoundingClientRect();
    const t = r(".acces-rapide");
    const voile = getComputedStyle(document.querySelector(".ar-voile"));
    return {
      gauche: t.left,
      haut: t.top,
      bas: t.bottom,
      droite: t.right,
      hauteur: window.innerHeight,
      voletDroite: r("#volet-principal").right,
      lecture: r("main#contenu").left,
      fond: voile.backgroundColor,
      flou: voile.backdropFilter,
    };
  });
  assert.ok(
    Math.abs(geometrie.gauche) < 1 && geometrie.haut === 0 && Math.abs(geometrie.bas - geometrie.hauteur) < 1,
    `tiroir collé au bord gauche, sur toute la hauteur (${JSON.stringify(geometrie)})`,
  );
  assert.ok(geometrie.droite >= geometrie.voletDroite, "le tiroir recouvre le volet");
  assert.ok(
    geometrie.droite <= geometrie.lecture,
    `la colonne de lecture reste découverte (${geometrie.droite} ≤ ${geometrie.lecture})`,
  );
  assert.equal(geometrie.fond, "rgba(0, 0, 0, 0)", "la page n'est pas assombrie");
  assert.equal(geometrie.flou, "none", "la page n'est pas floutée");
  const lienDeLaPage = await page.evaluate((bord) => {
    for (const a of document.querySelectorAll("main#contenu a[href]")) {
      const b = a.getBoundingClientRect();
      if (b.width && b.left > bord && b.top > 0 && b.bottom < window.innerHeight) {
        return { x: b.left + b.width / 2, y: b.top + b.height / 2 };
      }
    }
    return null;
  }, geometrie.droite);
  assert.ok(lienDeLaPage, "un lien de la page est visible à côté du tiroir");
  const adresseAvantClic = page.url();
  await page.mouse.click(lienDeLaPage.x, lienDeLaPage.y);
  await page.waitForSelector(".acces-rapide", { state: "hidden" });
  assert.equal(page.url(), adresseAvantClic, "le clic sur la page ferme le tiroir sans suivre le lien");
  assert.equal(
    await page.evaluate(() => document.activeElement?.className),
    "bouton-menu",
    "le focus revient au déclencheur après un clic sur la page",
  );
  await ok("tiroir sur poste (question 61, choix a) : à la place du volet, pleine hauteur, lecture découverte, ni assombrie ni floutée, fermé au clic sur la page sans suivre le lien");

  // Barre de recherche de l'en-tête (02/10/2026, question 93, choix b) : la recherche de l'accès rapide,
  // mise en vue. Un clic ouvre le panneau, curseur dans sa recherche ; une lettre tapée sur la barre l'ouvre
  // déjà filtré ; Échap rend le focus à la barre. Champ sur poste, loupe sur tablette, rien sur téléphone,
  // et l'en-tête ne change pas de hauteur.
  const barreRecherche = page.locator("button.recherche-entete-bouton");
  const focusSur = () => page.evaluate(() => document.activeElement?.className ?? "");
  const hauteurEntete = () => page.evaluate(() => Math.round(document.querySelector(".entete").getBoundingClientRect().height));
  await page.goto(BASE + "/admin/personnel");
  assert.ok(await page.locator(".recherche-entete-texte", { hasText: "Rechercher un écran…" }).isVisible(), "poste : un champ « Rechercher un écran… »");
  assert.equal(await barreRecherche.getAttribute("aria-haspopup"), "dialog", "la barre annonce la boîte de dialogue");
  assert.equal(await hauteurEntete(), 77, "poste : l'en-tête garde sa hauteur");
  await barreRecherche.click();
  await page.waitForSelector(".acces-rapide--ouvert");
  assert.equal(await page.evaluate(() => Boolean(document.activeElement?.closest(".ar-recherche"))), true, "clic : curseur dans la recherche du panneau");
  assert.equal(await page.inputValue(".ar-recherche input"), "");
  assert.equal(await barreRecherche.getAttribute("aria-expanded"), "true");
  await page.keyboard.press("Escape");
  await page.waitForSelector(".acces-rapide", { state: "hidden" });
  assert.equal(await focusSur(), "recherche-entete-bouton", "Échap rend le focus à la barre");
  await page.keyboard.type("journ");
  await page.waitForSelector(".acces-rapide--ouvert");
  assert.equal(await page.inputValue(".ar-recherche input"), "journ", "tapé sur la barre : le panneau s'ouvre filtré, sans perdre la première lettre");
  assert.deepEqual(
    (await page.locator(".acces-rapide a.ar-item:visible .ar-libelle").allInnerTexts()).map((t) => t.trim()),
    ["Journal"],
    "le panneau ne montre que l'écran cherché",
  );
  await page.keyboard.press("Enter");
  await page.waitForURL((u) => new URL(u).pathname === "/admin/journal");
  await page.waitForSelector(".acces-rapide", { state: "hidden" });
  // Le hamburger, lui, reprend le focus comme avant.
  await page.click("button.bouton-menu");
  await page.waitForSelector(".acces-rapide--ouvert");
  await page.keyboard.press("Escape");
  await page.waitForSelector(".acces-rapide", { state: "hidden" });
  assert.equal(await focusSur(), "bouton-menu", "ouvert au hamburger, le focus revient au hamburger");
  // Tablette : une loupe ; entre 992 et 1 055 px, le monogramme lui cède sa place. Téléphone : rien.
  for (const [largeur, hauteur] of [[1024, 77], [820, 77]]) {
    await page.setViewportSize({ width: largeur, height: 900 });
    await page.goto(BASE + "/admin/personnel");
    assert.ok(await barreRecherche.isVisible(), `${largeur} px : la loupe`);
    assert.equal(await page.locator(".recherche-entete-texte").isVisible(), false, `${largeur} px : sans texte`);
    assert.equal(Math.round((await barreRecherche.boundingBox()).width), 44, `${largeur} px : une cible de 44 px`);
    assert.equal(await hauteurEntete(), hauteur, `${largeur} px : l'en-tête garde sa hauteur`);
    assert.equal(await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth), 0, `${largeur} px : aucun débord`);
  }
  assert.equal(await page.locator(".logo-fin").isVisible(), false, "820 px : pas de monogramme, comme avant");
  await page.setViewportSize({ width: 1024, height: 900 });
  await page.goto(BASE + "/admin/personnel");
  assert.equal(await page.locator(".logo-fin").isVisible(), false, "1 024 px : le monogramme cède sa place à la loupe");
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto(BASE + "/admin/personnel");
  assert.equal(await barreRecherche.isVisible(), false, "téléphone : pas de barre, la recherche reste celle du bouton Menu");
  assert.equal(await hauteurEntete(), 61, "téléphone : l'en-tête garde sa hauteur");
  await page.setViewportSize({ width: 1280, height: 900 });
  await ok("barre de recherche de l'en-tête (question 93, choix b) : champ sur poste, loupe sur tablette, rien sur téléphone, en-tête inchangé ; un clic ouvre l'accès rapide, curseur dans sa recherche, une lettre tapée l'ouvre filtré, Échap rend le focus à la barre");

  // Lot B de design à 1 280 px : coin de l'établissement (question 187), sur-titres en police du texte (question
  // 190), un écart unique de 24 px entre les blocs de l'administration, 12 px sous un fil ou un titre (question 178).
  {
    await page.goto(BASE + "/admin/personnel");
    const m = await page.evaluate(() => {
      const boite = (s) => document.querySelector(s)?.getBoundingClientRect();
      const coin = document.querySelector(".coin-etablissement .logo-etablissement");
      const visibles = [...document.querySelectorAll("main.page > article > *")].filter((e) => e.checkVisibility() && e.getBoundingClientRect().height > 0);
      const ecarts = visibles.slice(1).map((e, i) => ({
        apres: visibles[i].className || visibles[i].tagName,
        ecart: Math.round(e.getBoundingClientRect().top - visibles[i].getBoundingClientRect().bottom),
      }));
      const st = getComputedStyle(document.querySelector(".panneau-titre .sur-titre, .sur-titre"));
      return {
        coin: coin?.textContent.trim(),
        coinAuDessus: coin && coin.getBoundingClientRect().bottom <= boite(".coin-etablissement img.pharmaco-p").top,
        coinADroite: coin && coin.getBoundingClientRect().left > boite(".bandeau").right,
        ecarts,
        surTitre: { police: st.fontFamily, taille: st.fontSize, graisse: st.fontWeight, casse: st.textTransform },
      };
    });
    assert.equal(m.coin, "CHD Vendée", "question 187 : emplacement du logo de l'établissement, en texte");
    assert.ok(m.coinAuDessus && m.coinADroite, "question 187 : en haut à droite, le monogramme dessous");
    assert.doesNotMatch(m.surTitre.police, /mono/i, "question 190 : sur-titre en police du texte");
    assert.deepEqual([m.surTitre.taille, m.surTitre.graisse, m.surTitre.casse], ["14px", "600", "uppercase"], "question 190 : 14 px, demi-gras, capitales");
    for (const { apres, ecart } of m.ecarts) {
      const titre = /(^|\s)(fil|section-titre)(\s|$)|^H2$/.test(apres);
      assert.equal(ecart, titre ? 12 : 24, `question 178 : écart après « ${apres} » (${ecart} px)`);
    }
  }
  await ok("lot B de design à 1 280 px : coin de l'établissement en haut à droite, monogramme dessous (question 187) ; sur-titres en police du texte, 14 px, demi-gras (question 190) ; Personnel, 24 px entre les blocs, 12 px sous un fil ou un titre (question 178)");

  // Question 167 (choix c, 10/12/2026) : sur téléphone, « À faire » est une grille de pastilles sur
  // deux colonnes, libellé court et compteur, cibles de 44 px ; le nom lu garde le libellé entier.
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto(BASE + "/admin/personnel");
  await page.waitForLoadState("networkidle");
  await page.click("button.bouton-menu");
  await page.waitForSelector(".acces-rapide--ouvert", { state: "visible" });
  const repliFaire = page.locator(".ar-zone--faire .ar-repli");
  if ((await repliFaire.count()) && (await repliFaire.getAttribute("aria-expanded")) === "false") await repliFaire.click();
  const pastillesFaire = page.locator(".ar-zone--faire a.ar-item");
  assert.equal(await pastillesFaire.count(), 5, "question 167 : cinq pastilles");
  // Mesurées dans la même image, une fois l'animation d'ouverture du tiroir terminée.
  await page.waitForFunction(() => {
    const t = document.querySelector(".acces-rapide--ouvert");
    return t && t.getAnimations({ subtree: true }).every((a) => a.playState !== "running");
  });
  const boites = await page.evaluate(() =>
    [...document.querySelectorAll(".ar-zone--faire a.ar-item")].map((n) => {
      const r = n.getBoundingClientRect();
      return { x: r.x, y: r.y, height: r.height };
    }),
  );
  assert.equal(new Set(boites.map((b) => Math.round(b.x))).size, 2, "question 167 : deux colonnes");
  assert.equal(Math.round(boites[0].y), Math.round(boites[1].y), "question 167 : les deux premières sur la même ligne");
  for (const b of boites) assert.ok(b.height >= 44, `question 167 : cible de 44 px au moins (${b.height})`);
  assert.equal(await page.locator(".ar-zone--faire .ar-libelle").first().isVisible(), false, "question 167 : libellé entier caché à l'écran");
  assert.equal((await page.locator(".ar-zone--faire .ar-court").first().innerText()).trim(), "À viser", "question 167 : libellé court");
  // Question 183 : le libellé entier dit ce qu'il compte, les visas du tuteur et du pharmacien.
  assert.match(await pastillesFaire.first().getAttribute("aria-label"), /^Rapports à viser \(tuteur et pharmacien\), /, "question 167 : le nom lu garde le libellé entier");
  assert.equal(await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth), 0, "question 167 : aucun débord");
  await page.keyboard.press("Escape");
  await page.setViewportSize({ width: 1280, height: 900 });
  await page.goto(BASE + "/admin/personnel");
  // Le raccourci n'agit qu'une fois la page hydratée : on attend le bouton du menu, puis on l'ouvre au clic.
  await page.waitForLoadState("networkidle");
  await page.click("button.bouton-menu");
  await page.waitForSelector(".acces-rapide--ouvert");
  assert.equal(await page.locator(".ar-zone--faire .ar-court").first().isVisible(), false, "question 167 : sur poste à la souris, la liste resserrée reste");
  assert.equal(await page.locator(".ar-zone--faire .ar-libelle").first().isVisible(), true, "question 167 : libellé entier sur poste");
  await page.keyboard.press("Escape");
  await ok("question 167 : « À faire » en grille de pastilles sur téléphone (deux colonnes, 44 px, libellé court, nom lu entier) ; liste inchangée sur poste");

  // Questions 192 et 180 (11/12/2026), au doigt, à 320 px : l'interrupteur « Vue apprenant » a sa propre ligne sous le
  // titre « Accès rapide », pleine largeur, libellé à gauche et curseur à droite, 44 px ; la croix garde seule le
  // coin ; « ⌘K » est masqué. Même session d'administration, dans un contexte tactile (`pointer: coarse`).
  {
    const ctxDoigt = await browser.newContext({
      storageState: await ctx.storageState(),
      viewport: { width: 320, height: 700 },
      hasTouch: true,
    });
    surveillerTiers(ctxDoigt);
    const pd = await ctxDoigt.newPage();
    pd.on("pageerror", (e) => console.log("ERREUR PAGE:", pd.url(), e.message));
    pd.on("console", (m) => { if (m.type() === "error") console.log("CONSOLE:", m.text()); });
    await pd.goto(BASE + "/admin/personnel");
    await pd.waitForLoadState("networkidle");
    await pd.tap("button.bouton-menu");
    await pd.waitForSelector(".acces-rapide--ouvert", { state: "visible" });
    await pd.waitForFunction(() => {
      const t = document.querySelector(".acces-rapide--ouvert");
      return t && t.getAnimations({ subtree: true }).every((a) => a.playState !== "running");
    });
    const m = await pd.evaluate(() => {
      const r = (s) => {
        const b = document.querySelector(s)?.getBoundingClientRect();
        return b ? { haut: b.top, bas: b.bottom, gauche: b.left, droite: b.right, hauteur: b.height, largeur: b.width } : null;
      };
      const libelle = document.querySelector(".ar-interrupteur .interrupteur-vue-libelle");
      const raccourci = document.querySelector(".acces-rapide .ar-raccourci");
      return {
        doigt: matchMedia("(pointer: coarse)").matches,
        titre: r(".ar-entete h2"),
        croix: r(".ar-fermer"),
        inter: r(".ar-interrupteur .interrupteur-vue-bouton"),
        libelle: r(".ar-interrupteur .interrupteur-vue-libelle"),
        piste: r(".ar-interrupteur .interrupteur-vue-piste"),
        recherche: r(".acces-rapide .ar-recherche input"),
        lignesLibelle: libelle ? libelle.getClientRects().length : 0,
        hauteurLigne: libelle ? parseFloat(getComputedStyle(libelle).lineHeight) : 0,
        raccourci: raccourci ? getComputedStyle(raccourci).display : null,
        debord: document.documentElement.scrollWidth - window.innerWidth,
      };
    });
    assert.equal(m.doigt, true, "question 192 : pointeur tactile");
    assert.ok(m.inter && m.titre && m.croix && m.recherche, "question 192 : titre, croix, interrupteur et recherche à l'écran");
    assert.ok(m.inter.haut >= m.titre.bas && m.inter.haut >= m.croix.bas, `question 192 : l'interrupteur sous le titre et la croix (${m.inter.haut} ; ${m.titre.bas}, ${m.croix.bas})`);
    assert.ok(m.inter.bas <= m.recherche.haut, "question 192 : au-dessus de la recherche");
    assert.ok(m.inter.hauteur >= 44, `question 192 : cible de 44 px au moins (${m.inter.hauteur})`);
    assert.ok(Math.abs(m.inter.gauche - m.titre.gauche) <= 1 && Math.abs(m.inter.droite - m.croix.droite) <= 1, "question 192 : pleine largeur, du titre à la croix");
    assert.ok(m.croix.haut < m.inter.haut && m.croix.droite >= m.titre.droite, "question 192 : la croix garde seule le coin");
    assert.ok(
      m.libelle.droite < m.piste.gauche && m.libelle.gauche - m.inter.gauche <= 16 && m.inter.droite - m.piste.droite <= 16,
      "question 192 : libellé à gauche, curseur à droite",
    );
    assert.ok(m.libelle.hauteur < 2 * m.hauteurLigne, `question 192 : libellé sur une ligne (${m.libelle.hauteur} px)`);
    assert.equal(m.raccourci, "none", "question 180 : « ⌘K » masqué au pointeur tactile");
    assert.equal(m.debord, 0, "question 192 : aucun débord");
    await ctxDoigt.close();
  }
  await ok("questions 192 et 180 : au doigt à 320 px, l'interrupteur « Vue apprenant » sur sa ligne sous le titre, pleine largeur, 44 px, la croix seule dans le coin ; « ⌘K » masqué");

  // pastilles chiffrées du volet : présentes quand il y a quelque chose,
  // absentes à zéro — le volet est la carte, pas la file
  await page.goto(BASE + "/admin/questions?vue=liste");
  await page.waitForSelector("#volet-principal a[href='/admin/questions']");

  // Contraste au survol des variantes claires (23/09/2026) : le survol de la
  // variante pleine, plus spécifique, leur donnait un fond bleu foncé sous un
  // texte bleu — 1,00:1 mesuré sur « Déposer un texte ou un fichier ».
  for (const selecteur of ["a.bouton--secondaire", "button.bouton--secondaire:not(:disabled)"]) {
    const bouton = page.locator(selecteur).first();
    await bouton.hover();
    const contraste = await bouton.evaluate((n) => {
      const cs = getComputedStyle(n);
      const rgb = (s) => s.match(/[\d.]+/g).map(Number);
      const lum = ([r, g, b]) => {
        const c = [r, g, b].map((v) => (v / 255 <= 0.03928 ? v / 255 / 12.92 : ((v / 255 + 0.055) / 1.055) ** 2.4));
        return 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2];
      };
      // Un fond translucide est composé sur blanc, ce qui majore le
      // contraste ; au survol, le fond attendu est opaque.
      const [r, g, b, a = 1] = rgb(cs.backgroundColor);
      const fond = [r, g, b].map((v) => v * a + 255 * (1 - a));
      const [clair, sombre] = [lum(rgb(cs.color)), lum(fond)].sort((x, y) => y - x);
      return (clair + 0.05) / (sombre + 0.05);
    });
    assert.ok(contraste >= 4.5, `contraste au survol de ${selecteur} : ${contraste.toFixed(2)}:1, minimum 4,5:1`);
  }
  await page.mouse.move(0, 0);
  await ok("survol des boutons secondaires : contraste du texte au moins 4,5:1 (WCAG 1.4.3)");

  // Depuis le 02/10/2026 (question 89, lot 2), le compteur est sur « À vérifier », la banque filtrée.
  const pastilleQuestions = page.locator("#volet-principal a[href='/admin/questions?statut=a_verifier'] .compte-attente");
  if (aVerifierPanneau > 0) {
    assert.equal(
      (await pastilleQuestions.innerText()).trim(),
      String(aVerifierPanneau),
      "le volet porte le même chiffre que le panneau",
    );
  } else {
    assert.equal(await pastilleQuestions.count(), 0, "rien en attente : pas de pastille au volet");
  }
  assert.equal(
    await page.locator("#volet-principal a[href='/admin/signalements'] .compte-attente").count(),
    0,
    "aucune pastille pour un écran sans rien en attente : le volet est la carte, pas la file",
  );

  // fil d'habilitation : sur le module, pas sur l'accueil où la phrase est déjà dite deux fois
  await page.goto(BASE + "/");
  await page.waitForSelector("main #modules");
  assert.equal(await page.locator(".fil-habilitation").count(), 0, "pas de fil sur l'accueil");
  await page.goto(BASE + "/module/comportement-zac");
  await page.waitForSelector(".fil-habilitation");
  const etapesFil = await page.locator(".fil-habilitation .fil-etape").count();
  assert.equal(etapesFil, 6, "les six étapes de la chaîne d'habilitation");
  assert.equal(
    await page.locator(".fil-habilitation .fil-etape--site").count(),
    2,
    "deux étapes seulement se passent sur le site",
  );

  // Mode zone supprimé (question 169, 11/12/2026) : ni bouton, ni réglage du poste ; la cible reste à 44 px.
  assert.equal(await page.getByRole("button", { name: /Mode zone/ }).count(), 0, "question 169 : plus de bouton « Mode zone »");
  assert.equal(await page.evaluate(() => document.documentElement.hasAttribute("data-zone")), false, "question 169 : plus de réglage de zone");
  assert.equal(
    (await page.evaluate(() => getComputedStyle(document.documentElement).getPropertyValue("--cible"))).trim(),
    "44px",
    "question 169 : cible tactile de 44 px",
  );

  await ok("accès rapide : compteurs égaux aux écrans, item à zéro affiché, filtre, tabulation enfermée, Échap rend le focus ; fil d'habilitation ; plus de mode zone (question 169)");

  // 12i. illustration d'un QCM déposé (19/09/2026) : la ligne « Image : … »
  // apparie le fichier déposé du même nom, et l'image suit la question.
  const ENONCE_ILLUSTRE = "Sur cette photographie du sas, quel équipement manque-t-il ?";
  await page.goto(BASE + "/admin/questions/import?module=comportement-zac");
  await page.waitForSelector("summary:has-text('copier le prompt')");
  await page.fill(
    "textarea[name=texte]",
    `QCM 1. ${ENONCE_ILLUSTRE}\nImage : ${path.basename(PNG)}\nA. Les surchaussures (V)\nB. La charlotte (F)\nJustification : illustration de dépôt.`,
  );
  await page.setInputFiles("input[name=images]", PNG);
  await page.click("button:has-text('Analyser')");
  await page.waitForSelector("text=Image appariée");
  await page.click("button:has-text('Ajouter à la banque')");
  await page.waitForSelector("text=question ajoutée");
  // la question reste « à vérifier » : elle n'entre dans aucun tirage
  await page.goto(BASE + "/admin/questions?vue=liste&module=comportement-zac&statut=a_verifier");
  await page
    .locator(".question-ligne", { hasText: ENONCE_ILLUSTRE.slice(0, 40) })
    .locator("a:has-text('Modifier')")
    .click();
  await page.waitForSelector("img.apercu-illustration");
  assert.equal(
    await page.locator("fieldset.groupe:has(legend:has-text('Illustration')) input[name=image]").count(),
    1,
    "le champ d'image est proposé hors schéma",
  );
  await ok("illustration d'un QCM : image appariée par son nom au dépôt, conservée et relue dans l'éditeur");

  // 12i bis. illustration de tout type (23/09/2026) : une séquence annonce sa
  // photo et la description de celle-ci ; la photo, de plus de 2 Mo, est
  // réduite sur l'appareil avant l'envoi, puis appariée par son nom.
  const ENONCE_SEQ_ILLUSTREE = "Sur cette photographie de la tenue, remettez l'habillage dans l'ordre.";
  const DESCRIPTION_SEQ = "Photographie d'essai : tenue complète sur mannequin.";
  const photoB64 = await page.evaluate(async () => {
    const c = document.createElement("canvas");
    c.width = 2400;
    c.height = 1800;
    const ctx = c.getContext("2d");
    const im = ctx.createImageData(c.width, c.height);
    for (let i = 0; i < im.data.length; i += 4) {
      im.data[i] = Math.random() * 255;
      im.data[i + 1] = Math.random() * 255;
      im.data[i + 2] = Math.random() * 255;
      im.data[i + 3] = 255;
    }
    ctx.putImageData(im, 0, 0);
    const blob = await new Promise((r) => c.toBlob(r, "image/jpeg", 0.95));
    const octets = new Uint8Array(await blob.arrayBuffer());
    let s = "";
    for (let i = 0; i < octets.length; i += 0x8000) s += String.fromCharCode(...octets.subarray(i, i + 0x8000));
    return btoa(s);
  });
  const PHOTO_LOURDE = Buffer.from(photoB64, "base64");
  assert.ok(PHOTO_LOURDE.length > 2 * 1024 * 1024, "photo d'essai de plus de 2 Mo");
  await page.goto(BASE + "/admin/questions/import?module=comportement-zac");
  await page.waitForSelector("summary:has-text('copier le prompt')");
  await page.fill(
    "textarea[name=texte]",
    `SÉQUENCE 1. ${ENONCE_SEQ_ILLUSTREE}\nImage : photo-lourde.jpg\nDescription de l'image : ${DESCRIPTION_SEQ}\n1. Hygiène des mains\n2. Surchaussures\n3. Combinaison`,
  );
  await page.setInputFiles("input[name=images]", { name: "photo-lourde.jpg", mimeType: "image/jpeg", buffer: PHOTO_LOURDE });
  await page.waitForSelector("p[data-preparation='prete']:has-text('prête')");
  assert.match(
    await page.locator("p[data-preparation='prete']").innerText(),
    /1 réduite \(.+ Mo → .+ Mo\), métadonnées retirées/,
    "la photo est réduite sur l'appareil",
  );
  await page.click("button:has-text('Analyser')");
  await page.waitForSelector("text=Image appariée");
  assert.equal(await page.locator("text=plus de 2 Mo").count(), 0, "la photo n'est plus refusée pour son poids");
  await page.waitForSelector(`text=Description de l'image : ${DESCRIPTION_SEQ}`);
  await page.click("button:has-text('Ajouter à la banque')");
  await page.waitForSelector("text=question ajoutée");
  await page.goto(BASE + "/admin/questions?vue=liste&module=comportement-zac&statut=a_verifier");
  await page
    .locator(".question-ligne", { hasText: ENONCE_SEQ_ILLUSTREE.slice(0, 40) })
    .locator("a:has-text('Modifier')")
    .click();
  await page.waitForSelector("img.apercu-illustration");
  assert.equal(
    await page.inputValue("input[name=imageAlt]"),
    DESCRIPTION_SEQ,
    "la description devient le texte lu à la place de l'image",
  );
  await ok("illustration de tout type : séquence illustrée au dépôt, description reprise, photo de plus de 2 Mo réduite sur l'appareil");

  // 12j. séquence à ordonner et texte à trous (19/09/2026) : dépôt, validation
  // par un autre code, passation au menu déroulant, notation par éléments
  const ORDRE_JUSTE = { "Hygiène des mains": 1, Surchaussures: 2, Combinaison: 3 };
  await page.goto(BASE + "/admin/modules");
  await page.fill("input[name=titre]", "Module formats test");
  await page.fill("input[name=objectif]", "Séquence et texte à trous.");
  await page.fill("textarea[name=presentation]", "Deux formats à vérifier.");
  await page.check("input[name=filieres][value=chimiotherapie]");
  await page.check("input[name=niveaux][value=N1c]");
  await page.fill("input[name=seuil]", "60");
  // Une illustration choisie : la coche de validation (06/10/2026) se vérifie ensuite sur sa vignette.
  await page.locator('input[name=badge][value="habillage-sterile"]').first().check();
  await page.click("button:has-text('Créer le module')");
  await page.waitForURL(/\/admin\/modules\/mod-[A-Za-z0-9_-]+\?ok=cree/);
  const idFormats = page.url().match(/\/admin\/modules\/(mod-[A-Za-z0-9_-]+)/)[1];
  await page.click("button:has-text('Publier')");
  await page.waitForURL(/ok=publie/);

  // La séquence porte une illustration : elle doit arriver en passation et au corrigé (06/10/2026).
  const DESCRIPTION_FORMATS = "Photographie d'essai : habillage en cours.";
  await page.goto(BASE + "/admin/questions/import?module=" + idFormats);
  await page.selectOption("select[name=moduleId]", idFormats);
  await page.fill(
    "textarea[name=texte]",
    `SÉQUENCE 1. Remettez dans l'ordre les étapes de l'habillage.
Image : ${path.basename(PNG)}
Description de l'image : ${DESCRIPTION_FORMATS}
1. Hygiène des mains
2. Surchaussures
3. Combinaison
Justification : ordre de la procédure.
Extrait : « L'habillage commence par l'hygiène des mains »

TEXTE 1. Le sas de {1} est en dépression par rapport à la {2}.
1. transfert
2. zone à atmosphère contrôlée
Leurres : couloir
Justification : cascade de pression.`,
  );
  await page.setInputFiles("input[name=images]", PNG);
  await page.click("button:has-text('Analyser')");
  await page.waitForSelector("h2:has-text('Aperçu — 2 questions')");
  await page.waitForSelector(".apercu-question .etiquette:has-text('Image appariée')");
  await page.waitForSelector(".apercu-question .etiquette:has-text('Séquence')");
  await page.waitForSelector(".apercu-question .etiquette:has-text('Texte à trous')");
  await page.waitForSelector(".apercu-options li:has-text('leurre')");
  await page.click("button:has-text('Ajouter à la banque')");
  await page.waitForSelector("text=2 questions ajoutées");

  // quatre yeux : c'est un autre code qui valide, justification et extrait du document sous les yeux (24/09/2026)
  await rebrancher(codeTuteur);
  await page.goto(BASE + "/admin/questions?vue=liste&module=" + idFormats + "&statut=a_verifier");
  const relecture = page.locator(".question-ligne", { hasText: "Remettez dans l'ordre les étapes de l'habillage" }).locator(".relecture");
  assert.equal(
    (await relecture.innerText()).replace(/\s+/g, " ").trim(),
    "Justification : ordre de la procédure. Extrait du document : « L'habillage commence par l'hygiène des mains ».",
    "justification et extrait visibles avant de valider",
  );
  for (let i = 0; i < 3; i++) {
    await page.goto(BASE + "/admin/questions?vue=liste&module=" + idFormats + "&statut=a_verifier");
    const bouton = page.locator("form button:has-text('Valider')").first();
    if (!(await bouton.count())) break;
    await bouton.click();
    await page.waitForLoadState("networkidle");
  }
  await rebrancher(codeAdmin);

  // passation : la séquence est remise dans l'ordre, un trou est mal rempli
  await page.goto(BASE + "/module/" + idFormats + "/evaluation");
  await page.click("button:has-text('Commencer')");
  await page.waitForSelector("fieldset.question .sequence");
  // Illustration en passation (06/10/2026) : l'image d'une question de tout format arrive avec elle ;
  // avant, seule celle d'un schéma quittait la base, et les photographies du pool manquaient à l'écran.
  const illustrationSeq = page.locator("fieldset.question:has(.sequence) img.illustration-question");
  assert.equal(await illustrationSeq.count(), 1, "la séquence illustrée montre son image en passation");
  assert.equal(await illustrationSeq.getAttribute("alt"), DESCRIPTION_FORMATS, "la description est lue à la place de l'image");
  await page.waitForFunction(() => {
    const im = document.querySelector("fieldset.question:has(.sequence) img.illustration-question");
    return Boolean(im && im.complete && im.naturalWidth > 0);
  });
  // Numéro de la question dans la carte, première question sous l'en-tête gardé affiché (06/10/2026).
  const demarrage = await page.evaluate(() => {
    const entete = document.querySelector("header.entete");
    const carte = document.querySelector(".passation fieldset.question");
    const numero = carte.querySelector(".question-numero");
    return {
      enteteMasque: entete.classList.contains("entete--masque"),
      enteteBas: Math.round(entete.getBoundingClientRect().bottom),
      carteHaut: Math.round(carte.getBoundingClientRect().top),
      numero: numero.textContent.trim(),
      numeroHaut: Math.round(numero.getBoundingClientRect().top),
      legende: carte.querySelector("legend").textContent.trim(),
    };
  });
  assert.equal(demarrage.enteteMasque, false, "au démarrage, l'en-tête reste affiché");
  assert.ok(
    demarrage.carteHaut >= demarrage.enteteBas,
    `la première question commence sous l'en-tête (${demarrage.carteHaut} ≥ ${demarrage.enteteBas})`,
  );
  assert.equal(demarrage.numero, "Question 1 / 2", "le numéro de la question est dans la carte");
  assert.equal(demarrage.legende, "Question 1 / 2", "la légende du groupe, pour les lecteurs d'écran, dit le numéro");
  assert.ok(demarrage.numeroHaut >= demarrage.carteHaut + 8, "le numéro est à l'intérieur de la carte, pas sur son bord");
  const lignesSequence = page.locator("fieldset.question .sequence .etape-sequence");
  const nbEtapes = await lignesSequence.count();
  assert.equal(nbEtapes, 3, "les trois étapes sont proposées");
  for (let i = 0; i < nbEtapes; i++) {
    const libelle = (await lignesSequence.nth(i).locator(".libelle").innerText()).trim();
    await lignesSequence.nth(i).locator("select").selectOption(String(ORDRE_JUSTE[libelle]));
  }
  await capture("formats-passation", page.locator("form.evaluation, main").first());
  const trousQ = page.locator("fieldset.question .texte-a-trous .trou select");
  assert.equal(await trousQ.count(), 2, "un menu par trou");
  await trousQ.nth(0).selectOption({ label: "transfert" });
  await trousQ.nth(1).selectOption({ label: "couloir" });
  await validerEvaluation();
  await page.waitForSelector(".resultat-entete");
  const scoreFormats = (await page.locator(".resultat-entete .score").innerText()).replace(/\s+/g, " ");
  assert.match(scoreFormats, /^50 %$/, "séquence juste (1 pt), texte à trous à moitié faux (0 pt)");
  // la correction relit l'ordre attendu et les vignettes attendues
  await page.waitForSelector("text=1. Hygiène des mains");
  await page.waitForSelector("text=2 → zone à atmosphère contrôlée");
  assert.equal(await page.locator(".correction img.illustration-question").count(), 1, "le corrigé de la séquence montre son image");
  await capture("formats-correction");
  await ok("séquence à ordonner et texte à trous : déposés, justification et extrait du document lus à la vérification, validés à quatre yeux, passés au menu déroulant, notés par éléments ; séquence illustrée en passation et au corrigé, numéro dans la carte sous l'en-tête gardé");

  // 12j bis. schéma à découvrir (question 52, choix b) : caches posés par le créateur,
  //          levés à l'écran, jugés par le tuteur présent qui confirme par son propre
  //          code ; en entraînement, l'apprenant se juge seul, sans code
  await page.goto(BASE + "/admin/modules");
  await page.fill("input[name=titre]", "Module caches test");
  await page.fill("input[name=objectif]", "Schéma à découvrir.");
  await page.fill("textarea[name=presentation]", "Un schéma jugé par le tuteur.");
  await page.check("input[name=filieres][value=chimiotherapie]");
  await page.check("input[name=niveaux][value=N1c]");
  await page.fill("input[name=seuil]", "60");
  await page.click("button:has-text('Créer le module')");
  await page.waitForURL(/\/admin\/modules\/mod-[A-Za-z0-9_-]+\?ok=cree/);
  const idCaches = page.url().match(/\/admin\/modules\/(mod-[A-Za-z0-9_-]+)/)[1];
  await page.click("button:has-text('Publier')");
  await page.waitForURL(/ok=publie/);
  await page.goto(BASE + "/admin/questions/import?module=" + idCaches);
  await page.selectOption("select[name=moduleId]", idCaches);
  await page.fill(
    "textarea[name=texte]",
    `SCHÉMA 1. Nommez ce que cache chaque numéro.
Image : isolateur-coupe.png
1. sas de transfert (8, 12, 33, 25)
2. filtre terminal (54, 12, 37, 25)
3. plan de travail (8, 56, 83, 31)
Justification : cf. procédure interne.`,
  );
  await page.setInputFiles("input[name=images]", PNG);
  await page.click("button:has-text('Analyser')");
  await page.waitForSelector("h2:has-text('Aperçu — 1 question reconnue')");
  await page.click("button:has-text('Ajouter à la banque')");
  await page.waitForSelector("text=1 question ajoutée");
  // le créateur choisit le mode « découvrir » dans l'éditeur ; les caches sont ceux qu'il a posés
  await page.goto(BASE + "/admin/questions?vue=liste&module=" + idCaches + "&statut=a_verifier");
  await page.locator(".question-ligne:has-text('Nommez ce que cache') a:has-text('Modifier')").click();
  await page.waitForSelector(".schema-cadre--editeur img");
  await page.selectOption("select[name=modeReponse]", "decouvrir");
  await page.click("button:has-text('Enregistrer les modifications')");
  await page.waitForURL(/ok=modifiee/);
  await page.goto(BASE + "/admin/questions?vue=liste&module=" + idCaches + "&statut=a_verifier");
  await page.locator(".question-ligne", { hasText: "réponse à découvrir avec le tuteur" }).waitFor();
  await rebrancher(codeTuteur);
  await page.goto(BASE + "/admin/questions?vue=liste&module=" + idCaches + "&statut=a_verifier");
  await page.locator("form button:has-text('Valider')").first().click();
  await page.waitForLoadState("networkidle");
  await rebrancher(codeAdmin);

  await page.goto(BASE + "/module/" + idCaches + "/evaluation");
  await page.waitForSelector("text=Régler l'évaluation");
  await page.waitForSelector("text=un schéma à découvrir");
  await page.click("button:has-text('Commencer')");
  await page.waitForSelector(".schema-legendes--decouvrir");
  assert.equal(await page.locator(".schema-legendes--decouvrir button:has-text('Lever le cache')").count(), 3);
  assert.equal(await page.locator(".schema-legendes--decouvrir input").count(), 0, "rien à écrire, rien à juger avant de lever");
  assert.equal(await page.locator(".schema-cache--leve").count(), 0);
  await page.click("button:has-text('Lever le cache 1')");
  await page.waitForSelector(".mot-decouvert:has-text('sas de transfert')");
  assert.equal(await page.locator(".schema-cache--leve").count(), 1, "le cache levé laisse voir l'image");
  const cacheN = (i) => page.locator(".schema-legendes--decouvrir li").nth(i);
  await cacheN(0).locator("label:has-text('Juste') input").check();
  await page.click("button:has-text('Lever le cache 2')");
  await cacheN(1).locator("label:has-text('Faux') input").check();
  await cacheN(1).locator("label:has-text('Juste') input").check(); // le tuteur se reprend
  // le cache 3 n'est ni levé ni jugé : il comptera comme sans réponse
  await ouvrirRecap();
  const texteRecapCaches = await page.locator(".recap").innerText();
  assert.match(texteRecapCaches, /Confirmation du tuteur/);
  assert.match(texteRecapCaches, /2 caches jugés sur 3/);
  assert.match(texteRecapCaches, /1 cache non jugé compte comme sans réponse/);
  assert.equal(await page.locator(".recap button:has-text('Valider définitivement')").isDisabled(), true, "sans code du tuteur, pas de validation");
  // le code qui a ouvert la session ne juge pas sa propre évaluation
  await page.fill(".recap input[name=codeTuteur]", codeAdmin);
  await page.click(".recap button:has-text('Valider définitivement')");
  await page.waitForSelector(".recap [role=alert]:has-text('ouvert la session')");
  assert.equal(await page.locator(".resultat-entete").count(), 0, "code refusé : rien n'est corrigé");
  assert.equal(await page.locator(".recap input[name=codeTuteur]").inputValue(), "", "le code refusé quitte la page");
  // un code inconnu est refusé (et compté par le limiteur)
  await page.fill(".recap input[name=codeTuteur]", "AAAAA-BBBBB");
  await page.click(".recap button:has-text('Valider définitivement')");
  await page.waitForSelector(".recap [role=alert]:has-text('Code du tuteur refusé')");
  // le code du tuteur est accepté : résultat scellé avec la mention de ce code
  await page.fill(".recap input[name=codeTuteur]", codeTuteur);
  await page.click(".recap button:has-text('Valider définitivement')");
  await page.waitForSelector(".recap", { state: "detached" });
  await page.waitForSelector(".resultat-entete");
  assert.equal(
    (await page.locator(".resultat-entete .score").innerText()).replace(/\s+/g, " "),
    "67 %",
    "deux caches jugés justes sur trois, le troisième non jugé",
  );
  await page.waitForSelector(`text=jugés par Tutorat · ${libelleTuteur}`);
  assert.equal(await page.locator(".schema-legendes--revele li:has-text('jugé juste')").count(), 2);
  assert.equal(await page.locator(".schema-legendes--revele li:has-text('non jugé')").count(), 1);
  await capture("schema-decouvrir-correction");
  await page.goto(BASE + "/admin/journal");
  await page.waitForSelector("code:has-text('evaluation:jugement-tuteur')");
  // entraînement : l'apprenant se juge seul, aucun code n'est demandé
  await page.goto(BASE + "/module/" + idCaches + "/evaluation");
  await page.check("input[name=mode] >> nth=1");
  await page.click("button:has-text('Commencer')");
  await page.waitForSelector(".schema-legendes--decouvrir");
  await page.click("button:has-text('Lever le cache 1')");
  assert.equal(await cacheN(0).locator("label:has-text('Juste')").count(), 0, "en entraînement, pas de jugement de tuteur");
  await cacheN(0).locator("label:has-text('Je savais') input").check();
  await page.click("button:has-text('Vérifier')");
  await page.waitForSelector(".schema-legendes--revele");
  assert.equal(await page.locator(".schema-legendes--revele li:has-text('jugé juste')").count(), 1);
  assert.equal(await page.locator("input[name=codeTuteur]").count(), 0, "aucun code demandé en entraînement");
  await ok("schéma à découvrir : caches levés et jugés, code de session et code inconnu refusés, code du tuteur accepté, mention scellée (67 %), journalisé ; entraînement en auto-évaluation, sans code");

  // 12j ter. programme à la carte, parcours dégradé (question 50) : composé et validé
  //          par le tuteur, proposé à l'accueil marqué « dégradé », enchaîné dans son
  //          ordre, ouvert d'office par un code de poste ; modifié, il repasse en brouillon
  await rebrancher(codeTuteur);
  await page.goto(BASE + "/admin/programmes");
  await page.waitForSelector("text=Aucun programme à la carte");
  await page.click("a:has-text('Composer un programme')");
  await page.waitForSelector("input[name=nom]");
  await page.fill("input[name=nom]", "Intérimaire test");
  await page.fill("input[name=destinataire]", "Préparateur intérimaire, trois mois");
  // Blocs repliés à l'arrivée, avec leur nombre de modules (question 91).
  assert.equal(await page.locator("details.programme-groupe[open]").count(), 0, "programme à la carte : blocs repliés");
  await ouvrirAncetres(page.locator("input[name=modules][value=comportement-zac]"));
  await ouvrirAncetres(page.locator("input[name=modules][value=protection-operateur-cytotoxiques]"));
  await ouvrirAncetres(page.locator("input[name=modules][value=critere-b1-02]"));
  await page.check("input[name=modules][value=comportement-zac]");
  await page.fill("input[name='rang-comportement-zac']", "2");
  await page.check("input[name=modules][value=protection-operateur-cytotoxiques]");
  await page.fill("input[name='rang-protection-operateur-cytotoxiques']", "1");
  await page.check("input[name=modules][value=critere-b1-02]");
  await page.click("button:has-text('Enregistrer le brouillon')");
  await page.waitForURL(/\/admin\/programmes\/\d+\?ok=cree/);
  const idProgramme = page.url().match(/\/admin\/programmes\/(\d+)/)[1];
  assert.deepEqual(
    await page.locator("ol.programme-ordre li strong").evaluateAll((l) => l.map((x) => x.textContent.trim())),
    ["B1-04", "B1-01", "B1-02"],
    "le rang saisi d'abord, puis l'ordre de la fiche",
  );
  assert.equal(await page.locator("button:has-text('Valider le programme')").isDisabled(), true, "sans motif, pas de validation");
  await page.waitForSelector("text=il manque : le motif de l'écart à la fiche");
  await page.goto(BASE + "/");
  assert.equal(await page.locator(".nav-sections a", { hasText: "Intérimaire test" }).count(), 0, "un brouillon n'est pas proposé");
  await page.goto(BASE + "/admin/programmes/" + idProgramme);
  await page.fill("textarea[name=motif]", "Remplacement limité à la chimiothérapie : le préparatoire n'est pas exercé.");
  await page.click("button:has-text('Enregistrer les modifications')");
  await page.waitForURL(/ok=modifie/);
  await page.click("button:has-text('Valider le programme')");
  await page.waitForURL(/ok=valide/);
  await page.waitForSelector(`text=validé par Tutorat · ${libelleTuteur}`);
  // l'accueil le propose, marqué dégradé ; ouvert, il montre ses modules dans son ordre
  await page.goto(BASE + "/");
  const lienProgramme = page.locator(".nav-sections a", { hasText: "Intérimaire test" });
  await lienProgramme.locator(".etiquette", { hasText: "dégradé" }).waitFor();
  await lienProgramme.click();
  await page.waitForURL(/\?programme=\d+/);
  await page.waitForSelector("h2:has-text('Programme à la carte « Intérimaire test »')");
  await page.waitForSelector("text=Remplacement limité à la chimiothérapie");
  assert.equal(await page.locator("#t-filtres").count(), 0, "ni filière ni niveau à composer : le programme est à la carte");
  assert.deepEqual(
    await page.locator("#modules .grille a.carte-lien").evaluateAll((l) => l.map((x) => x.getAttribute("href"))),
    [
      `/module/protection-operateur-cytotoxiques?programme=${idProgramme}`,
      `/module/comportement-zac?programme=${idProgramme}`,
      `/module/critere-b1-02?programme=${idProgramme}`,
    ],
  );
  // le module suivant est celui du programme, pas celui de la fiche
  await page.goto(BASE + "/module/protection-operateur-cytotoxiques?programme=" + idProgramme);
  await page.waitForSelector("text=Programme à la carte « Intérimaire test » — parcours dégradé, module 1 sur 3");
  assert.equal(
    await page.locator("a.bouton:has-text('Module suivant')").getAttribute("href"),
    `/module/comportement-zac?programme=${idProgramme}`,
  );
  // profil dégradé : un code de poste s'ouvre d'office sur le programme
  await page.goto(BASE + "/admin");
  await page.selectOption("select[name=role]", "poste");
  await page.selectOption("select[name=type]", "PREPARATEUR");
  await page.selectOption("select[name=programme]", { label: "Intérimaire test — parcours dégradé" });
  await page.click("button:has-text(\"Générer le code\")");
  await page.waitForURL(/nouveau=/);
  const codeInterimaire = new URL(page.url()).searchParams.get("nouveau");
  assert.equal(new URL(page.url()).searchParams.get("libelle"), "PREPARATEUR-1", "second code du même type : numéro suivant");
  await page.waitForSelector("text=programme à la carte « Intérimaire test » — parcours dégradé");
  // Pas d'agent non rattaché (question 121) : l'intérimaire se rattache avant tout. AG-001, clos plus haut, est
  // rouvert le temps de l'étape, puis clos de nouveau.
  await page.goto(BASE + "/admin/personnel");
  await page.locator("table.tableau").first().locator("tr", { hasText: "AG-001" }).locator("button:has-text('Rouvrir')").click();
  await page.waitForURL(/ok=rouvert&identifiant=AG-001/);
  await page.goto(BASE + "/");
  await page.evaluate(() => window.scrollTo(0, 0));
  await page.waitForTimeout(300);
  await page.click("button:has-text('quitter')");
  await page.waitForURL(/\/connexion/);
  await page.fill("input[name=code]", codeInterimaire);
  await page.click("button:has-text('Entrer')");
  // La session de poste mène d'abord à l'écran de rattachement : ni accueil, ni programme, ni module, ni quiz avant.
  await page.waitForURL((u) => new URL(u).pathname === "/rattachement");
  // Visite du poste (question 134) : ses cinq étapes, inchangées dans leur principe ; leurs textes suivent l'accueil en
  // pastilles (109), le quiz ouvert par la pastille (112), « Mes résultats » (127), l'identifiant exigé (121), la
  // bande de garde rangée dans « Détails » et l'entraînement permis par le tuteur (115, 140).
  const visitePoste = page.locator(".visite");
  await visitePoste.waitFor({ timeout: 8000 });
  const textesVisite = [];
  for (let i = 0; i < 5; i++) {
    textesVisite.push((await visitePoste.innerText()).replace(/\s+/g, " "));
    if (i < 4) await visitePoste.locator("button:has-text('Suivant')").click();
  }
  assert.match(textesVisite[0], /étape 1 sur 5/i, "visite du poste : cinq étapes");
  assert.match(textesVisite[1], /L'accueil montre vos modules en pastilles[\s\S]*Toucher une pastille ouvre le quiz/);
  assert.match(textesVisite[2], /« M'entraîner » ne paraît que sur les modules où votre tuteur a permis l'entraînement/);
  assert.match(textesVisite[3], /bande de garde et le reste du barème, dans « Détails »/);
  assert.match(textesVisite[4], /sans eux, aucun module ne s'ouvre[\s\S]*Mes résultats/);
  for (const t of textesVisite) assert.doesNotMatch(t, /Le sommaire liste|Rattachez votre progression|Découverte sert à lire/, "visite : plus de texte devenu faux");
  await page.keyboard.press("Escape");
  await visitePoste.waitFor({ state: "detached", timeout: 3000 });
  // Question 154 (choix b) : la visite du poste est en version 2. Un agent qui n'avait vu que la version 1 la
  // revoit une fois ; tutorat et administration gardent leur clé de version 1.
  const clesVisite = () => page.evaluate(() => Object.keys(localStorage).filter((k) => k.startsWith("fp-tutoriel-")).sort());
  assert.deepEqual(await clesVisite(), ["fp-tutoriel-admin-v1", "fp-tutoriel-poste-v2", "fp-tutoriel-tuteur-v1"], "visite du poste vue : clé de version 2");
  await page.evaluate(() => {
    localStorage.removeItem("fp-tutoriel-poste-v2");
    localStorage.setItem("fp-tutoriel-poste-v1", new Date().toISOString());
  });
  await page.reload();
  await visitePoste.waitFor({ timeout: 8000 });
  assert.match(await visitePoste.innerText(), /étape 1 sur 5/i, "vue en version 1 seulement : la visite corrigée revient");
  await page.keyboard.press("Escape");
  await visitePoste.waitFor({ state: "detached", timeout: 3000 });
  await page.reload();
  await page.waitForTimeout(400);
  assert.equal(await visitePoste.count(), 0, "revue une fois, elle ne revient plus");
  await page.evaluate(() => localStorage.removeItem("fp-tutoriel-poste-v1"));
  await ok("question 154 : visite du poste en version 2, revue une fois par qui n'avait vu que la version 1 ; tutorat et administration en version 1");
  await page.waitForSelector("h1:has-text('Qui êtes-vous ?')");
  for (const chemin of ["/accueil", "/", "/module/comportement-zac", "/module/comportement-zac/evaluation"]) {
    await page.goto(BASE + chemin);
    assert.equal(new URL(page.url()).pathname, "/rattachement", "sans rattachement, " + chemin + " mène au rattachement");
  }
  // Lot 4 : les écrans réservés à l'administration sont refusés au poste, comme toute l'administration.
  for (const ecran of ["/admin/personnel/tests", "/admin/personnel/grille", "/admin/personnel/anciennete"]) {
    const r = await page.request.get(BASE + ecran, { maxRedirects: 0 });
    assert.ok([303, 307, 308].includes(r.status()), `poste : ${ecran} refusé par le serveur (${r.status()})`);
    assert.ok(!new URL(r.headers()["location"] ?? "/", BASE).pathname.startsWith("/admin"), `poste : ${ecran} renvoyé hors de l'administration`);
  }
  for (const mode of ["evaluation", "entrainement"]) {
    const r = await page.request.post(BASE + "/api/evaluation", { data: { moduleId: "comportement-zac", reponses: {}, mode, difficulte: "decouverte" } });
    assert.equal(r.status(), 403, "sans rattachement, " + mode + " refusé par le serveur");
    assert.match((await r.json()).erreur, /Rattachez-vous à votre identifiant d'agent/);
  }
  const lectureSansRattachement = await page.request.post(BASE + "/api/progression", { data: { nature: "lecture", moduleId: "comportement-zac" } });
  assert.equal(lectureSansRattachement.status(), 403, "sans rattachement, lecture refusée par le serveur");
  // Identifiant puis, la première fois, le code personnel choisi : l'accueil confirme le rattachement.
  await page.fill("#rattachement input[name=identifiant]", "ag 1");
  await page.click("#rattachement button:has-text('Reprendre ma progression')");
  await page.waitForURL(/\/rattachement\?premiere=AG-001/);
  await page.fill("#rattachement input[name=nouveauCode]", "1357");
  await page.fill("#rattachement input[name=confirmation]", "1357");
  await page.click("#rattachement button:has-text('Choisir ce code')");
  await page.waitForURL(/\/accueil\?progression=ok/);
  await page.waitForSelector("#rattachement:has-text('Progression rattachée à AG-001')");
  // Accueil de l'agent en pastilles (question 109, choix a) : ses modules, dans l'ordre de son programme, chacun
  // avec sa vignette de 72 px, son titre et sa pastille d'état ; le nom accessible porte le titre et l'état. Le
  // chemin se réduit à une ligne, qui mène au dispositif ; la phrase d'habilitation reste en tête.
  await page.waitForSelector("h1:has-text('Mon habilitation')");
  assert.equal(await page.locator(".chemin-etape").count(), 0, "plus de chemin en six étapes");
  await page.locator(".accueil-titre p", { hasText: "Étapes 1 et 2 sur 6" }).locator("a[href='/reperes#dispositif']").waitFor();
  await page.waitForSelector(".accueil-titre:has-text(\"Valider un module à l'écran ne vaut pas habilitation\")");
  // Question 174 (choix a) : les modules ouverts d'abord, les autres dans un repli ; chaque liste dans l'ordre du
  // programme. Le repli est déplié pour lire chaque pastille.
  await grilleAgent(page, ["protection-operateur-cytotoxiques", "comportement-zac", "critere-b1-02"]);
  const pastillesAccueil = page.locator(".grille-pastilles > li");
  for (let i = 0; i < (await pastillesAccueil.count()); i++) {
    const li = pastillesAccueil.nth(i);
    const id = await li.getAttribute("data-module");
    const { mot, detail } = await lirePastille(li);
    const titre = (await li.locator(".pastille-module-titre").innerText()).trim();
    const vignette = await li.locator(".pastille-module-vignette > *").first().evaluate((v) => Math.round(v.getBoundingClientRect().width));
    assert.equal(vignette, 72, "vignette de 72 px : " + id);
    if (await li.evaluate((x) => x.classList.contains("est-ferme"))) {
      assert.equal(await li.locator("a").count(), 0, "module grisé, sans lien : " + id);
    } else {
      const a = li.locator("a.pastille-module-corps");
      assert.equal(await a.getAttribute("href"), `/module/${id}/evaluation`, "la pastille ouvre le quiz du module (question 112) : " + id);
      assert.equal(await a.getAttribute("aria-label"), `${titre} — ${detail ? `${mot} — ${detail}` : mot}`, "nom accessible : titre et état");
    }
  }
  // Toucher une pastille ouvre le lancement du quiz (question 112) ; « Revoir le module » y mène au cours.
  const premiereOuverte = pastillesAccueil.locator("a.pastille-module-corps").first();
  const quizOuvert = await premiereOuverte.getAttribute("href");
  await premiereOuverte.click();
  await page.waitForURL((u) => new URL(u).pathname === quizOuvert);
  await page.waitForSelector("text=Régler l'évaluation");
  await page.click("a:has-text('Revoir le module')");
  await page.waitForURL((u) => new URL(u).pathname === quizOuvert.replace(/\/evaluation$/, ""));
  await page.waitForSelector(".panneau-titre h1");
  await page.goto(BASE + "/accueil");
  await ok("accueil de l'agent en pastilles (question 109) : un module par pastille, dans l'ordre du programme, vignette de 72 px, titre et état dans le nom accessible ; le chemin en une ligne vers le dispositif ; la pastille ouvre le quiz, « Revoir le module » le cours (question 112)");
  // « Mes résultats » (question 127) : le programme à la carte y garde sa mention « parcours dégradé » (question 50) ;
  // ni choix Intégration / Maintien, ni modules (ils sont sur l'accueil).
  await page.click(".accueil-liens a:has-text('Mes résultats')");
  await page.waitForURL((u) => new URL(u).pathname === "/");
  await page.waitForSelector("h1:text-is('Mes résultats')");
  await page.waitForSelector("h2:has-text('Programme à la carte « Intérimaire test »')");
  assert.match(
    await page.locator(".panneau-titre .sur-titre").first().innerText(),
    /programme à la carte « Intérimaire test » · parcours dégradé/i,
  );
  assert.equal(await page.locator(".nav-sections").count(), 0, "programme à la carte : rien à choisir");
  assert.equal(await page.locator("#modules, .carte--module").count(), 0, "« Mes résultats » : aucun module");
  // modifié, le programme repasse en brouillon et quitte les postes
  await rebrancher(codeTuteur);
  await page.goto(BASE + "/admin/programmes/" + idProgramme);
  await ouvrirAncetres(page.locator("input[name=modules][value=critere-b1-02]"));
  await page.uncheck("input[name=modules][value=critere-b1-02]");
  await page.click("button:has-text('Enregistrer les modifications')");
  await page.waitForURL(/ok=modifie-a-revalider/);
  await page.waitForSelector("text=il repasse en brouillon");
  await page.goto(BASE + "/?programme=" + idProgramme);
  await page.waitForSelector("[role=status]:has-text('pas validé')");
  assert.equal(await page.locator(".nav-sections a", { hasText: "Intérimaire test" }).count(), 0);
  await rebrancher(codeAdmin);
  await page.goto(BASE + "/admin/personnel");
  await page.locator("table.tableau").first().locator("tr", { hasText: "AG-001" }).locator("button:has-text('Clore')").click();
  await page.waitForURL(/ok=clos&identifiant=AG-001/);
  await ok("programme à la carte : brouillon invisible, validé par le tuteur, proposé marqué « dégradé », ordre du programme et module suivant tenus, code de poste ouvert d'office après le rattachement (question 121 : accueil, programme, module, quiz et serveur fermés avant), modifié il repasse en brouillon");

  // 12j ter bis. ordonnancement par profil de poste et niveau cible (question 55, choix a) :
  //              seuls les modules du profil, rangés au numéro, à la flèche et au glisser ;
  //              l'accueil du profil les numérote dans cet ordre et « suivant » le suit ; un
  //              profil sans ordre garde les blocs ; retour à l'ordre général, journalisé.
  const deplacerId = (l, de, vers) => {
    const c = [...l];
    const [x] = c.splice(de, 1);
    c.splice(vers, 0, x);
    return c;
  };
  const lignesOrdre = page.locator(".liste-ordonnable li");
  const idsOrdre = () => lignesOrdre.locator("input[type=hidden][name=modules]").evaluateAll((es) => es.map((e) => e.value));
  const titresOrdre = () =>
    lignesOrdre
      .locator(".ordonnable-poignee")
      .evaluateAll((bs) => bs.map((b) => /« (.*) »/.exec(b.getAttribute("aria-label"))[1]));
  // Mouvement réduit le temps de l'étape : le site défile en douceur, et un défilement
  // encore en cours après la mesure des positions ferait saisir la ligne voisine au glisser.
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.goto(BASE + "/admin/ordonnancement");
  await page.waitForSelector("h2:has-text('Ordre général — Intégration')");
  assert.equal(await page.locator("input[name=ordre]").count(), 0, "plus de saisie d'identifiants séparés par des virgules");
  // Ordre général : rangé, relu, puis rétabli tel qu'il était — les étapes suivantes lisent l'ordre de la fiche.
  const generalAvant = await idsOrdre();
  await lignesOrdre.last().locator("input.ordonnable-rang").fill("1");
  await lignesOrdre.last().locator("input.ordonnable-rang").press("Enter");
  assert.deepEqual(await idsOrdre(), deplacerId(generalAvant, generalAvant.length - 1, 0), "ordre général : numéro saisi");
  await page.click("button:has-text(\"Enregistrer l'ordre général\")");
  await page.waitForURL(/ok=enregistre/);
  await page.waitForSelector("text=Ordre général enregistré");
  assert.deepEqual(await idsOrdre(), deplacerId(generalAvant, generalAvant.length - 1, 0), "ordre général relu");
  await lignesOrdre.first().locator("input.ordonnable-rang").fill(String(generalAvant.length));
  await lignesOrdre.first().locator("input.ordonnable-rang").press("Enter");
  // Même adresse qu'au premier enregistrement : on attend la réponse de l'action, puis
  // on relit une page neuve — sans quoi la page rafraîchie par l'action arrive après coup.
  await Promise.all([
    page.waitForResponse((r) => r.request().method() === "POST" && r.status() === 303),
    page.click("button:has-text(\"Enregistrer l'ordre général\")"),
  ]);
  await page.goto(BASE + "/admin/ordonnancement?parcours=integration");
  await page.waitForSelector("h2:has-text('Ordre général — Intégration')");
  assert.deepEqual(await idsOrdre(), generalAvant, "ordre général rétabli");
  // Profil : les niveaux proposés sont ceux de la filière choisie.
  await page.selectOption("select[name=filiere]", "chimiotherapie");
  const niveauxChimio = await page.locator("select[name=niveau] option").evaluateAll((os) => os.map((o) => o.value));
  assert.ok(niveauxChimio.includes("N1c") && niveauxChimio.includes("N2"), "niveaux de la filière proposés : " + niveauxChimio);
  assert.ok(!niveauxChimio.includes("N1b"), "pas ceux d'une autre filière");
  await page.selectOption("select[name=niveau]", "N1c");
  await page.click("button:has-text('Afficher les modules')");
  await page.waitForURL(/filiere=chimiotherapie&niveau=N1c/);
  await page.waitForSelector("text=Pas encore d'ordre propre");
  const profilAvant = await idsOrdre();
  assert.ok(profilAvant.length >= 4, "au moins quatre modules à ranger dans le profil");
  let attenduProfil = deplacerId(profilAvant, profilAvant.length - 1, 0);
  await lignesOrdre.last().locator("input.ordonnable-rang").fill("1");
  await lignesOrdre.last().locator("input.ordonnable-rang").press("Enter");
  assert.deepEqual(await idsOrdre(), attenduProfil, "numéro saisi : le dernier passe en tête");
  attenduProfil = deplacerId(attenduProfil, 2, 1);
  await lignesOrdre.nth(2).locator("button[aria-label^='Monter']").click();
  assert.deepEqual(await idsOrdre(), attenduProfil, "flèche : le troisième monte d'un rang");
  attenduProfil = deplacerId(attenduProfil, 3, 0);
  await lignesOrdre.nth(1).evaluate((el) => el.scrollIntoView({ block: "center", behavior: "instant" }));
  const poigneeOrdre = await lignesOrdre.nth(3).locator(".ordonnable-poignee").boundingBox();
  const teteOrdre = await lignesOrdre.nth(0).boundingBox();
  await page.mouse.move(poigneeOrdre.x + poigneeOrdre.width / 2, poigneeOrdre.y + poigneeOrdre.height / 2);
  await page.mouse.down();
  await page.mouse.move(poigneeOrdre.x + poigneeOrdre.width / 2, teteOrdre.y + 4, { steps: 12 });
  await page.mouse.up();
  assert.deepEqual(await idsOrdre(), attenduProfil, "glisser : le quatrième posé en tête");
  const titresAttendus = await titresOrdre();
  await page.click("button:has-text(\"Enregistrer l'ordre de ce profil\")");
  await page.waitForURL(/ok=profil/);
  await page.waitForSelector("text=Ordre propre de ce profil, fixé le");
  assert.deepEqual(await idsOrdre(), attenduProfil, "ordre du profil relu après enregistrement");
  await page.waitForSelector("#t-ordres + ul a:has-text('Parcours Chimiothérapie')");
  // Accueil du profil : une seule chronologie numérotée, dans cet ordre.
  await page.goto(BASE + "/");
  await page.locator("#composer select").nth(0).selectOption("chimiotherapie");
  await page.locator("#composer select").nth(1).selectOption("N1c");
  await page.waitForSelector("h2:has-text('Modules du profil')");
  assert.equal(await page.locator("h2:has-text('Socle transversal')").count(), 0, "chronologie unique : plus de blocs pour ce profil");
  assert.deepEqual(await page.locator("#modules .grille .carte--module h3").allInnerTexts(), titresAttendus, "accueil dans l'ordre du profil");
  assert.equal((await page.locator("#modules .grille .carte--module").first().locator(".meta-module li").first().textContent()).trim(), "n° 1");
  assert.equal(await page.locator(".tuile .valeur").first().innerText(), String(attenduProfil.length), "même nombre de modules qu'à l'écran d'ordonnancement");
  // Le module suivant suit la chronologie, et le retour rouvre le profil.
  const lienProfil = await page.locator("#modules .grille a.carte-lien").first().getAttribute("href");
  assert.match(lienProfil, /\?parcours=integration&filiere=chimiotherapie&niveau=N1c$/, "l'adresse du module garde le profil");
  const idLien = /\/module\/([^?]+)/.exec(lienProfil)[1];
  const rangLien = attenduProfil.indexOf(idLien);
  await page.goto(BASE + lienProfil);
  const positionProfil = await page.locator("p.legende:has-text('Parcours :')").innerText();
  assert.ok(positionProfil.includes(`module ${rangLien + 1} sur ${attenduProfil.length}`), "rang dans la chronologie : " + positionProfil);
  if (rangLien + 1 < attenduProfil.length) {
    assert.ok(positionProfil.includes(`suivant : ${titresAttendus[rangLien + 1]}`), "suivant dans la chronologie : " + positionProfil);
  }
  await page.click("a:has-text('Retour au programme')");
  await page.waitForURL(/\/\?parcours=integration&filiere=chimiotherapie&niveau=N1c$/);
  await page.waitForSelector("h2:has-text('Modules du profil')");
  // Un profil sans ordre propre garde les blocs.
  await page.locator("#composer select").nth(1).selectOption("N2");
  await page.waitForSelector("h2:has-text('Socle transversal')");
  assert.equal(await page.locator("h2:has-text('Modules du profil')").count(), 0, "profil sans ordre : blocs");
  // Retour à l'ordre général, journalisé.
  await page.goto(BASE + "/admin/ordonnancement?parcours=integration&filiere=chimiotherapie&niveau=N1c");
  await page.click("button:has-text(\"Revenir à l'ordre général\")");
  await page.waitForURL(/ok=retire/);
  await page.waitForSelector("text=Pas encore d'ordre propre");
  assert.equal(await page.locator("#t-ordres").count(), 0, "plus aucun profil n'a son ordre");
  await page.goto(BASE + "/?parcours=integration&filiere=chimiotherapie&niveau=N1c");
  await page.waitForSelector("h2:has-text('Socle transversal')");
  await page.goto(BASE + "/admin/journal");
  await page.waitForSelector("code:text-is('ordonnancement:profil')");
  await page.waitForSelector("code:text-is('ordonnancement:profil-retire')");
  await page.emulateMedia({ reducedMotion: null });
  await ok("ordonnancement par profil : modules du seul profil, rangés au numéro, à la flèche et au glisser ; accueil numéroté dans cet ordre, module suivant et retour tenus ; profil sans ordre en blocs ; ordre général rangé de même ; retour à l'ordre général journalisé");

  // 12j quater. barres de progression (22/09/2026) : dans le test, une pastille par
  //             question, grisée puis en couleur une fois renseignée ; dans le parcours,
  //             les badges des modules, en couleur quand le critère est acquis, grisés
  //             sinon. Pour qu'un tirage de deux questions puisse conclure, le barème est
  //             réglé le temps de l'étape (deux questions, bande fixe de 5 points), puis rétabli.
  await page.goto(BASE + "/admin/bareme");
  await page.fill("input[name=minQuestions]", "2");
  await page.selectOption("select[name=bandeMode]", "fixe");
  await page.fill("input[name=bandePoints]", "5");
  await page.click("button:has-text('Enregistrer le barème')");
  await page.waitForURL(/ok=enregistre/);
  await page.goto(BASE + "/module/" + idFormats + "/evaluation");
  await page.click("button:has-text('Commencer')");
  await page.waitForSelector("fieldset.question .sequence");
  const pastilles = page.locator(".barre-passation .pastilles-questions li");
  assert.equal(await pastilles.count(), 2, "une pastille par question");
  assert.equal(await page.locator(".barre-passation .pastilles-questions li.est-grisee").count(), 2, "rien de renseigné : tout est grisé");
  const etapesSeq = page.locator("fieldset.question .sequence .etape-sequence");
  for (let i = 0; i < 3; i++) {
    const libelle = (await etapesSeq.nth(i).locator(".libelle").innerText()).trim();
    await etapesSeq.nth(i).locator("select").selectOption(String(ORDRE_JUSTE[libelle]));
  }
  await page.waitForSelector(".barre-passation .pastilles-questions li.est-faite");
  assert.equal(await page.locator(".barre-passation .pastilles-questions li.est-faite").count(), 1, "une question renseignée : une pastille en couleur");
  const trousJustes = page.locator("fieldset.question .texte-a-trous .trou select");
  await trousJustes.nth(0).selectOption({ label: "transfert" });
  await trousJustes.nth(1).selectOption({ label: "zone à atmosphère contrôlée" });
  await page.waitForFunction(() => document.querySelectorAll(".barre-passation .pastilles-questions li.est-faite").length === 2);
  assert.equal(await page.getAttribute(".barre-passation .pastilles-questions", "aria-valuenow"), "2");
  await validerEvaluation();
  await page.waitForSelector(".resultat-entete--acquis");
  // retour à l'accueil sans recharger : la mémoire de session est celle de l'onglet
  await page.click("a:has-text('Rapport de session')");
  await page.waitForSelector("#rapport");
  await page.locator("#composer select").first().selectOption("chimiotherapie");
  const badgeFormats = page.locator(`.barre-badges li:has(a[href='/module/${idFormats}'])`);
  await badgeFormats.waitFor();
  assert.equal(await badgeFormats.getAttribute("class"), "est-acquis", "le critère acquis prend sa couleur");
  assert.ok((await page.locator(".barre-badges li.est-grise").count()) > 0, "les autres restent grisés");
  // Coche de validation sur la vignette d'un module acquis (06/10/2026) : sur le badge acquis, jamais sur un grisé.
  assert.equal(await badgeFormats.locator(".vignette-coche").count(), 1, "le badge acquis porte la coche de validation");
  assert.equal(await page.locator(".barre-badges li.est-grise .vignette-coche").count(), 0, "aucune coche sur un badge grisé");
  assert.match(await page.locator(".barre-badges-titre").innerText(), /^1 \/ \d+ critères? acquis/);
  await capture("barre-badges");
  // Tableau de bord (22/09/2026), sur la même mémoire de session : la
  // recherche trouve le module, sa carte porte son état ; le filtre
  // d'avancement, le filtre de bloc et « Effacer » fonctionnent vraiment.
  const recherche = page.locator(".recherche-modules input[type=search]");
  await recherche.fill("formats test");
  await page.waitForSelector("#modules .section-titre:has(h2:text-is('Résultats'))");
  const carteTrouvee = page.locator(`#modules .grille a.carte-lien[href='/module/${idFormats}']`);
  await carteTrouvee.waitFor();
  const pastilleTrouvee = await lirePastille(carteTrouvee);
  assert.deepEqual([pastilleTrouvee.etat, pastilleTrouvee.mot, pastilleTrouvee.detail], ["acquis", "Acquis", ""], "la carte dit l'état acquis");
  assert.equal(await carteTrouvee.locator(".carte-module-vignette .vignette-coche").count(), 1, "la vignette de la carte acquise porte la coche");
  await capture("carte-acquise", carteTrouvee);
  assert.equal(await page.locator("#modules .grille a.carte-lien").count(), 1, "un seul module répond à « formats test »");
  assert.equal(await page.locator(".groupe-modules").count(), 0, "pendant la recherche, les grands modules s'effacent au profit des résultats");
  await recherche.fill("");
  await page.selectOption(".recherche-modules label:has-text('Avancement') select", "termine");
  await carteTrouvee.waitFor();
  assert.equal(await page.locator("#modules .grille a.carte-lien").count(), 1, "terminés : le seul module acquis");
  await page.selectOption(".recherche-modules label:has-text('Avancement') select", "a-venir");
  await page.waitForFunction((id) => !document.querySelector(`#modules .grille a.carte-lien[href='/module/${id}']`), idFormats);
  assert.ok((await page.locator("#modules .grille a.carte-lien").count()) > 0, "à venir : les modules non commencés");
  await page.click("#modules button:has-text('Effacer la recherche')");
  await page.waitForSelector(".groupe-modules");
  assert.equal(await recherche.inputValue(), "", "la recherche est effacée");
  assert.ok(
    (await page.locator(".groupe-modules summary .etiquette", { hasText: /\d+ \/ \d+ acquis/ }).count()) > 0,
    "chaque grand module dit son avancement",
  );
  // Reprendre : le module acquis n'est pas proposé, un module consulté l'est.
  const reprendre = page.locator(".reprendre-principal");
  await reprendre.waitFor();
  // `innerText` rend la casse affichée : l'intitulé est en capitales à l'écran.
  assert.match(await reprendre.innerText(), /(reprendre|commencer) ma formation/i);
  assert.notEqual(await reprendre.getAttribute("href"), `/module/${idFormats}`, "un module acquis n'est pas à reprendre");
  assert.ok(
    (await page.locator(`.consultes a.consulte[href='/module/${idFormats}']`).count()) === 1,
    "le module ouvert juste avant figure parmi les modules consultés",
  );
  // La page du module acquis, ouverte sans recharger : sa vignette de titre porte la coche aussi.
  await page.click(`.consultes a.consulte[href='/module/${idFormats}']`);
  await page.waitForSelector(".titre-vignette .vignette-coche");
  assert.equal(await page.locator(".titre-vignette .vignette-module--acquise").count(), 1, "vignette du titre marquée acquise");
  await capture("titre-module-acquis", page.locator(".titre-vignette"));
  await ok("tableau de bord : état des cartes (pastille commune : pictogramme, mot, nom accessible), avancement par bloc, recherche et filtres, Reprendre et modules consultés ; coche de validation sur le badge, la carte et le titre du module acquis");
  await page.goto(BASE + "/admin/bareme");
  await page.click("button:has-text('Rétablir les valeurs par défaut')");
  await page.waitForURL(/ok=defaut/);
  await ok("barres de progression : pastilles du test grisées puis en couleur à chaque réponse ; badges du parcours en couleur pour le critère acquis, grisés sinon");

  // 12k. référentiel déposé (question 38, choix b) et arborescence de la banque
  //      Une filière et un niveau ajoutés en base doivent apparaître dans les
  //      listes de rattachement d'un module, sans livraison de code.
  // Depuis la question 81 (choix a), le Référentiel s'est scindé en Filières
  // et Niveaux, dans le sous-menu Squelette.
  await page.goto(BASE + "/admin/referentiel");
  await page.waitForURL(/\/admin\/filieres$/);
  await page.waitForSelector("h1:text-is('Filières')");
  const avantFilieres = await page.locator(".arbre-groupe, li.carte").count();
  const ajoutFiliere = page.locator("form", { hasText: "Ajouter une filière" });
  // Aide des champs d'une filière (24/09/2026) : chaque champ désigne la ligne
  // qui l'explique ; une filière de la fiche dit son rang sans effet.
  for (const [champ, titre] of [["input[name=blocs]", "Blocs de compétence"], ["input[name=rang]", "Rang"], ["select[name=metier]", "Métier"]]) {
    const aide = await ajoutFiliere.locator(champ).getAttribute("aria-describedby");
    assert.ok((await page.locator(`#${aide}`).textContent()).startsWith(`${titre} :`), `aide du champ ${titre}`);
  }
  assert.match(await page.locator("#aide-filiere-chimiotherapie-rang").textContent(), /sans effet/, "rang sans effet sur une filière de la fiche");
  await ajoutFiliere.locator("input[name=libelle]").fill("Parcours Stérilisation");
  await ajoutFiliere.locator("input[name=id]").fill("sterilisation");
  await ajoutFiliere.locator("input[name=blocs]").fill("1, 3");
  await ajoutFiliere.locator('input[name=badge][value="sas"]').check();
  await ajoutFiliere.locator('button:has-text("Ajouter la filière")').click();
  // Ajoutée depuis la liste, elle s'ouvre sur sa page (question 80, choix a).
  await page.waitForURL(/\/admin\/filieres\/sterilisation\?ok=filiere/);
  assert.ok(avantFilieres >= 0);
  await page.waitForSelector("h1:text-is('Parcours Stérilisation')");
  await page.goto(BASE + "/admin/filieres");
  // Le badge choisi est rendu dans l'en-tête de la filière. La recherche est
  // faite dans sa carte : les formulaires de modification des autres filières
  // portent eux aussi tous les pictogrammes, repliés dans leur `<details>`.
  const carteSterilisation = page.locator("li.carte", { hasText: "Parcours Stérilisation" }).first();
  assert.equal(
    await carteSterilisation.locator('.etape-tete svg[aria-label="Sas"]').isVisible(),
    true,
    "badge de la filière rendu dans sa carte",
  );

  await page.goto(BASE + "/admin/niveaux");
  await page.waitForSelector("h1:text-is('Niveaux')");
  const ajoutNiveau = page.locator("form", { hasText: "Ajouter un niveau" });
  await ajoutNiveau.locator("input[name=code]").fill("S1");
  await ajoutNiveau.locator("input[name=libelle]").fill("S1 — stérilisation (base)");
  await ajoutNiveau.locator("select[name=filiereId]").selectOption("sterilisation");
  await ajoutNiveau.locator("textarea[name=condition]").fill("Critères obligatoires du bloc 1 validés.");
  await ajoutNiveau.locator('button:has-text("Ajouter le niveau")').click();
  await page.waitForURL(/ok=niveau/);
  await page.waitForSelector("text=S1 — stérilisation (base)");
  await ok("référentiel : aide des champs d'une filière ; filière et niveau déposés, badge rendu");

  // la filière déposée est proposée au rattachement d'un module déposé
  await page.goto(BASE + "/admin/modules");
  const casesFiliere = page.locator('input[name=filieres][value="sterilisation"]');
  assert.ok(await casesFiliere.count() > 0, "filière déposée proposée au rattachement d'un module");
  const casesNiveau = page.locator('input[name=niveaux][value="S1"]');
  assert.ok(await casesNiveau.count() > 0, "niveau déposé proposé au rattachement d'un module");
  await ok("référentiel déposé proposé dans les listes de rattachement des modules");

  // Écrans reliés (23/09/2026) : le réglage d'un module de la fiche garde le
  // niveau et la filière déposés — ils étaient proposés puis écartés en
  // silence —, et les Repères lisent le référentiel, plus la fiche seule.
  await page.goto(BASE + "/admin/rattachement");
  await page.click("summary:has-text('réglé(s)')");
  const ligneReglage = () => page.locator("form.ligne-critere", { hasText: TITRE_ZAC.slice(0, 40) });
  await ligneReglage().locator("summary").click();
  await ligneReglage().locator('input[name=niveaux][value="S1"]').check();
  await ligneReglage().locator('input[name=filieres][value="sterilisation"]').check();
  await ligneReglage().locator("button:has-text('Régler')").click();
  await page.waitForURL(/ok=seuil/);
  // la page redessinée porte les cases cochées ; sans elles, l'attente échoue
  await ligneReglage().locator('input[name=niveaux][value="S1"]:checked').waitFor({ state: "attached" });
  await ligneReglage().locator('input[name=filieres][value="sterilisation"]:checked').waitFor({ state: "attached" });
  await page.click("summary:has-text('réglé(s)')");
  await ligneReglage().locator("button:has-text('Rétablir la fiche')").click();
  // l'adresse est déjà « ok=seuil » : c'est la case décochée qui dit la fiche rétablie
  await ligneReglage().locator('input[name=niveaux][value="S1"]:checked').waitFor({ state: "detached" });
  await page.goto(BASE + "/reperes#niveaux");
  const niveauDepose = page.locator("section#niveaux li.carte", { hasText: "S1 — stérilisation (base)" });
  assert.equal(await niveauDepose.count(), 1, "niveau déposé lu dans les conditions des niveaux");
  // textContent : le texte du DOM, indépendant de la casse affichée.
  assert.ok((await niveauDepose.textContent()).includes("Ajouté par l'unité"), "niveau déposé signalé hors fiche");
  assert.equal(
    await page.locator("section#niveaux li.carte", { hasText: "N1a — socle général" }).locator(".etiquette--neutre").count(),
    0,
    "niveau de la fiche non corrigé : aucune mention",
  );
  await ok("écrans reliés : réglage d'un module de la fiche avec niveau et filière déposés ; Repères au référentiel");

  // Métier d'une filière déposée (question 53, choix b) ; code d'un niveau
  // (question 46, choix a) : le préfixe du métier s'ajoute, celui d'un autre
  // est refusé ; la casse des codes de la fiche tient — « Modifier » N1a
  // enregistrait un niveau « N1A », un prérequis N1a coché « N1A » (23/09/2026).
  await page.goto(BASE + "/admin/filieres");
  const ajoutFiliereAide = page.locator("form", { hasText: "Ajouter une filière" });
  await ajoutFiliereAide.locator("input[name=libelle]").fill("Aide en pharmacie");
  await ajoutFiliereAide.locator("input[name=id]").fill("aide-pharmacie");
  await ajoutFiliereAide.locator("select[name=metier]").selectOption("aide");
  await ajoutFiliereAide.locator('button:has-text("Ajouter la filière")').click();
  await page.waitForURL(/ok=filiere/);
  await page.goto(BASE + "/admin/niveaux");
  const ajouterNiveau = async (code, filiere) => {
    const f = page.locator("form", { hasText: "Ajouter un niveau" });
    await f.locator("input[name=code]").fill(code);
    await f.locator("input[name=libelle]").fill(`${code} — aide, routine`);
    await f.locator("select[name=filiereId]").selectOption(filiere);
    await f.locator("textarea[name=condition]").fill("Tous les critères obligatoires validés.");
    await f.locator('button:has-text("Ajouter le niveau")').click();
  };
  // Après une action, l'adresse change avant que la page soit redessinée :
  // chaque constat attend l'élément qui le prouve.
  await ajouterNiveau("n1", "aide-pharmacie");
  await page.waitForURL(/ok=niveau/);
  const codeNiveau = (code) => page.locator(`li.carte .etiquette--neutre:text-is("${code}")`);
  await codeNiveau("AP-N1").waitFor({ state: "attached" });
  assert.equal(await codeNiveau("AP-N1").count(), 1, "préfixe de l'aide ajouté au code saisi « n1 »");
  // Un code de poste OPQ ouvre la filière et le niveau de l'aide en pharmacie (question 98, choix a).
  // Révoqué aussitôt : il ne citera pas AP-N1 quand le dépôt partira, plus bas.
  await page.goto(BASE + "/admin");
  assert.equal(
    await page.locator('select[name=niveau] optgroup[label="Aide en pharmacie"] option[value="AP-N1"]').count(),
    1,
    "le niveau de l'aide, sous son métier",
  );
  await page.selectOption("select[name=role]", "poste");
  await page.selectOption("select[name=type]", "OPQ");
  await page.selectOption("select[name=filiere]", "aide-pharmacie");
  await page.selectOption("select[name=niveau]", "AP-N1");
  await page.click("button:has-text(\"Générer le code\")");
  await page.waitForURL(/nouveau=/);
  const libelleAide = new URL(page.url()).searchParams.get("libelle");
  assert.equal(libelleAide, "OPQ-0", "code OPQ sur la filière et le niveau de l'aide ; les refus n'ont pris aucun numéro");
  const carteCodeAide = page.locator("li.carte", { hasText: libelleAide });
  await carteCodeAide.locator("button:has-text('Révoquer')").click();
  await carteCodeAide.locator("text=révoqué").waitFor();
  await page.goto(BASE + "/admin/niveaux");
  await ajouterNiveau("PH-N9", "aide-pharmacie");
  await page.waitForURL(/erreur=prefixe/);
  await page.locator("[role=alert]", { hasText: "préfixe d'un autre métier" }).waitFor();
  assert.equal(await codeNiveau("PH-N9").count(), 0, "préfixe d'un autre métier refusé");
  const carteNiveau = (code) =>
    page.locator("li.carte", { has: page.locator(`.etiquette--neutre:text-is("${code}")`) });
  await carteNiveau("N1a").locator("summary:has-text('Modifier')").click();
  await carteNiveau("N1a").locator("textarea[name=condition]").fill("Condition corrigée par l'unité.");
  await carteNiveau("N1a").locator("button:has-text('Enregistrer')").click();
  await page.waitForURL(/ok=niveau/);
  await carteNiveau("N1a").locator("p.legende", { hasText: "Condition corrigée par l'unité." }).waitFor();
  assert.equal(await codeNiveau("N1A").count(), 0, "« Modifier » N1a ne crée plus N1A");
  await carteNiveau("S1").locator("summary:has-text('Modifier')").click();
  await carteNiveau("S1").locator('input[name=prerequis][value="N1a"]').check();
  await carteNiveau("S1").locator("button:has-text('Enregistrer')").click();
  await page.waitForURL(/ok=niveau/);
  // N1b et N1c affichent déjà « prérequis : N1a » : l'attente vise la carte de S1.
  await carteNiveau("S1").locator(".legende", { hasText: "prérequis : N1a" }).waitFor();
  assert.equal(await page.locator(".encart--attention:has-text('niveau inconnu')").count(), 0, "aucun rattachement orphelin");
  await page.goto(BASE + "/reperes#niveaux");
  assert.equal(
    await page.locator("section#niveaux h3", { hasText: "Aide en pharmacie" }).count(),
    1,
    "Repères : un intitulé par métier dès qu'un autre que le préparateur a des niveaux",
  );
  assert.ok(
    (await page.locator("section#niveaux li.carte", { hasText: "N1a — socle général" }).textContent()).includes("Modifié par l'unité"),
    "Repères : N1a corrigé signalé",
  );
  await page.goto(BASE + "/");
  await fermerVisite();
  // Les filières déposées se rangent par rang puis par libellé : la place de
  // celle-ci dans l'énumération dépend des autres dépôts, seule sa présence est vérifiée.
  const invite = page.locator("#modules p.encart", { hasText: "Choisir une filière ci-dessus" });
  assert.ok(
    (await invite.textContent()).includes("Aide en pharmacie"),
    "accueil : la filière déposée figure dans l'invite à choisir une filière",
  );
  // Une filière qui porte des niveaux garde son métier ; désactivée, ses
  // niveaux gardent le leur, et « Modifier » AP-N1 ne se heurte plus au
  // préfixe (le métier était lu sur les seules filières servies).
  await page.goto(BASE + "/admin/filieres");
  const carteAide = page.locator("li.carte", { has: page.locator('code:text-is("aide-pharmacie")') });
  await carteAide.locator("summary:has-text('Modifier')").click();
  await carteAide.locator("select[name=metier]").selectOption("pharmacien");
  await carteAide.locator("button:has-text('Enregistrer')").click();
  await page.waitForURL(/erreur=metier-filiere/);
  await page.locator("[role=alert]", { hasText: "elle garde son métier" }).waitFor();
  // rechargée : le formulaire ouvert garderait « pharmacien » choisi
  await page.goto(BASE + "/admin/filieres");
  await carteAide.locator("summary:has-text('Modifier')").click();
  await carteAide.locator("input[name=actif]").uncheck();
  await carteAide.locator("button:has-text('Enregistrer')").click();
  await page.waitForURL(/ok=filiere/);
  await carteAide.locator(".etiquette", { hasText: "Déposée, inactive" }).waitFor();
  await page.goto(BASE + "/admin/niveaux");
  await carteNiveau("AP-N1").locator("summary:has-text('Modifier')").click();
  await carteNiveau("AP-N1").locator("textarea[name=condition]").fill("Condition sous filière inactive.");
  await carteNiveau("AP-N1").locator("button:has-text('Enregistrer')").click();
  await page.waitForURL(/ok=niveau/);
  await carteNiveau("AP-N1").locator("p.legende", { hasText: "Condition sous filière inactive." }).waitFor();
  assert.equal(await codeNiveau("AP-N1").count(), 1, "filière inactive : AP-N1 modifié sous son code");
  await page.goto(BASE + "/reperes#niveaux");
  assert.equal(
    await page.locator("section#niveaux h3", { hasText: "Aide en pharmacie" }).count(),
    1,
    "Repères : AP-N1 reste à l'aide, sa filière désactivée",
  );
  // retour à l'état d'avant : dépôts de N1a, AP-N1 et de la filière supprimés, prérequis de S1 ôté
  await page.goto(BASE + "/admin/niveaux");
  await carteNiveau("AP-N1").locator("summary:has-text('Modifier')").click();
  await carteNiveau("AP-N1").locator("button:has-text('Supprimer le dépôt')").click();
  await page.waitForURL(/niveau-supprime/);
  await codeNiveau("AP-N1").waitFor({ state: "detached" });
  await carteNiveau("N1a").locator("summary:has-text('Modifier')").click();
  await carteNiveau("N1a").locator("button:has-text('Supprimer le dépôt')").click();
  await carteNiveau("N1a").locator("p.legende", { hasText: "Condition corrigée par l'unité." }).waitFor({ state: "detached" });
  await carteNiveau("S1").locator("summary:has-text('Modifier')").click();
  await carteNiveau("S1").locator('input[name=prerequis][value="N1a"]').uncheck();
  await carteNiveau("S1").locator("button:has-text('Enregistrer')").click();
  await carteNiveau("S1").locator(".legende", { hasText: "prérequis : N1a" }).waitFor({ state: "detached" });
  await page.goto(BASE + "/admin/filieres");
  await carteAide.locator("summary:has-text('Modifier')").click();
  await carteAide.locator("button:has-text('Supprimer le dépôt')").click();
  await page.waitForURL(/filiere-supprimee/);
  await carteAide.waitFor({ state: "detached" });
  await ok("métiers : filière de l'aide déposée, code préfixé AP-, préfixe d'un autre métier refusé, casse de N1a gardée, métier d'une filière à niveaux figé, filière désactivée sans effet sur ses niveaux");

  // Ordre des niveaux et renommage à la main (tâche 66, recommandations retenues
  // le 23/09/2026). Un rang de 45 glisse S1 entre N2 et N3, sur tous les écrans.
  await page.goto(BASE + "/admin/niveaux");
  assert.equal(await carteNiveau("N2").locator(".niveau-rang").innerText(), "rang 40", "rang d'un niveau de la fiche");
  assert.equal(await carteNiveau("S1").locator(".niveau-rang").innerText(), "sans rang", "niveau ajouté, sans rang");
  await carteNiveau("S1").locator("summary:has-text('Modifier')").click();
  await carteNiveau("S1").locator("input[name=rang]").fill("45");
  await carteNiveau("S1").locator("button:has-text('Enregistrer')").click();
  await page.waitForURL(/ok=niveau/);
  await carteNiveau("S1").locator(".niveau-rang", { hasText: "rang 45" }).waitFor();
  const ordrePrerequis = await page
    .locator("form", { hasText: "Ajouter un niveau" })
    .locator("input[name=prerequis]")
    .evaluateAll((l) => l.map((i) => i.value));
  assert.deepEqual(ordrePrerequis.slice(0, 6), ["N1a", "N1b", "N1c", "N2", "S1", "N3"], "prérequis : S1 entre N2 et N3 — " + ordrePrerequis);
  await page.goto(BASE + "/reperes#niveaux");
  const cartesReperes = await page.locator("section#niveaux li.carte").allTextContents();
  const placeReperes = (debut) => cartesReperes.findIndex((t) => t.includes(debut));
  assert.ok(
    placeReperes("N2 — routine") < placeReperes("S1 — stérilisation") && placeReperes("S1 — stérilisation") < placeReperes("N3 — référent"),
    "Repères : S1 entre N2 et N3",
  );
  // Un niveau supprimé laisse dans l'encart ce qui le citait, code d'accès et
  // plafond du tirage compris ; l'encart s'éteint une fois chaque ligne reprise.
  await page.goto(BASE + "/admin/niveaux");
  const ajoutTemoin = page.locator("form", { hasText: "Ajouter un niveau" });
  await ajoutTemoin.locator("input[name=code]").fill("T9");
  await ajoutTemoin.locator("input[name=libelle]").fill("T9 — niveau témoin");
  await ajoutTemoin.locator("select[name=filiereId]").selectOption("sterilisation");
  await ajoutTemoin.locator('button:has-text("Ajouter le niveau")').click();
  await page.waitForURL(/ok=niveau/);
  await codeNiveau("T9").waitFor({ state: "attached" });
  // Le plafond par niveau cible se règle depuis la question 81 dans Niveaux des questions.
  await page.goto(BASE + "/admin/niveaux-questions");
  await page.selectOption("select[name='plafond-T9']", "initial");
  await page.click("button:has-text('Enregistrer le tirage')");
  await page.waitForURL(/ok=tirage/);
  await page.goto(BASE + "/admin");
  await page.selectOption("select[name=role]", "poste");
  await page.selectOption("select[name=type]", "PREPARATEUR");
  await page.selectOption("select[name=niveau]", "T9");
  await page.click("button:has-text(\"Générer le code\")");
  await page.waitForURL(/nouveau=/);
  const libelleTemoin = new URL(page.url()).searchParams.get("libelle");
  assert.equal(libelleTemoin, "PREPARATEUR-2", "T9 est du préparateur : troisième code de ce type");
  await page.goto(BASE + "/admin/niveaux");
  await carteNiveau("T9").locator("summary:has-text('Modifier')").click();
  await carteNiveau("T9").locator("button:has-text('Supprimer le dépôt')").click();
  await page.waitForURL(/niveau-supprime/);
  const encartInconnu = page.locator(".encart--attention", { hasText: "niveau inconnu" });
  await encartInconnu.waitFor();
  const lignesInconnues = await encartInconnu.locator("li").allInnerTexts();
  assert.ok(
    lignesInconnues.some((t) => t.includes("Code d'accès") && t.includes(libelleTemoin) && t.includes("T9")),
    "code d'accès du niveau supprimé signalé — " + lignesInconnues,
  );
  assert.ok(
    lignesInconnues.some((t) => t.includes("Tirage selon le niveau cible") && t.includes("T9")),
    "plafond du niveau supprimé signalé — " + lignesInconnues,
  );
  await page.goto(BASE + "/admin/niveaux-questions");
  await page.click("button:has-text(\"Rétablir le tirage d'origine\")");
  await page.waitForURL(/ok=tirage-defaut/);
  await page.goto(BASE + "/admin");
  const carteTemoin = page.locator("li.carte", { hasText: libelleTemoin });
  await carteTemoin.locator("button:has-text('Révoquer')").click();
  await carteTemoin.locator("text=révoqué").waitFor();
  await page.goto(BASE + "/admin/niveaux");
  assert.equal(await page.locator(".encart--attention:has-text('niveau inconnu')").count(), 0, "encart éteint, chaque ligne reprise");
  // S1 revient sans rang : la suite du parcours le retrouve après N3.
  await carteNiveau("S1").locator("summary:has-text('Modifier')").click();
  await carteNiveau("S1").locator("input[name=rang]").fill("0");
  await carteNiveau("S1").locator("button:has-text('Enregistrer')").click();
  await carteNiveau("S1").locator(".niveau-rang", { hasText: "sans rang" }).waitFor();
  await ok("ordre des niveaux : rang de la fiche lu, S1 au rang 45 entre N2 et N3 (prérequis, Repères) ; niveau supprimé : code d'accès et plafond du tirage signalés, encart éteint après reprise");

  // Question 80 (choix a, 25/09/2026) : une page par filière — fiche, niveaux,
  // programme, ce qui la cite. Le programme s'enregistre dans le réglage du
  // module, le même que sur l'écran Modules ; tout ou rien, et jamais la
  // dernière filière d'un module, même sa case grisée forcée.
  await page.goto(BASE + "/admin/filieres");
  await page.waitForSelector("h1:has-text('Filières')");
  assert.equal(await page.locator("li.carte a[href='/admin/filieres/sterilisation']").count(), 1, "Filières : la filière mène à sa page");
  assert.equal(await page.locator("#volet-principal a[href='/admin/filieres']").count(), 1, "lien « Filières » du menu Squelette");
  const carteSterListe = page.locator("li.carte", { has: page.locator('code:text-is("sterilisation")') });
  assert.match(await carteSterListe.textContent(), /0 module au programme · niveaux : S1/, "liste : programme et niveaux de la filière déposée");
  await carteSterListe.locator("a", { hasText: "Parcours Stérilisation" }).click();
  await page.waitForURL(/\/admin\/filieres\/sterilisation$/);
  const lignePgm = (id) => page.locator(`#programme li.ligne-programme[data-module="${id}"]`);
  await page.click("#programme summary:has-text(\"Ajouter des modules d'autres filières\")");
  // Les blocs y sont repliés, avec leur nombre de modules (question 91).
  assert.equal(
    await page.locator("#programme details.programme-groupe[open]").count(),
    0,
    "page d'une filière : blocs du programme repliés",
  );
  await ouvrirAncetres(lignePgm("critere-b6-01"));
  await lignePgm("critere-b6-01").locator("input[type=checkbox][name=dans]").check();
  await lignePgm("critere-b6-01").locator('input[name="niv:critere-b6-01"][value="S1"]').check();
  await page.click("button:has-text('Enregistrer le programme')");
  await page.waitForURL(/ok=programme&n=1/);
  await page.locator(".encart--ok", { hasText: "1 module modifié" }).waitFor();
  assert.equal(await lignePgm("critere-b6-01").locator("input[name=dans]:checked").count(), 1, "B6-01 au programme de la stérilisation");
  assert.match(await page.locator("#programme").textContent(), /S1 — 1 de la filière/, "B6-01 proposé au niveau S1");
  assert.match(await lignePgm("critere-b6-01").textContent(), /aussi : Parcours Préparatoire/, "sa première filière rappelée");
  await page.goto(BASE + "/admin/rattachement");
  await page.click("summary:has-text('réglé(s)')");
  const reglageB601 = page.locator("form.ligne-critere", { hasText: "Habillage et règles d'hygiène au préparatoire" });
  const ecartB601 = await reglageB601.locator(".libelle").textContent();
  assert.match(ecartB601, /filières : preparatoire, sterilisation/, "Rattachement des modules : la filière ajoutée — " + ecartB601);
  assert.match(ecartB601, /niveaux : N1b, S1/, "Rattachement des modules : le niveau coché — " + ecartB601);
  // B5-01 n'a que la chimiothérapie : sa case grisée, forcée, fait tout refuser,
  // y compris le niveau coché sur une autre ligne.
  await page.goto(BASE + "/admin/filieres/chimiotherapie");
  assert.equal(await lignePgm("critere-b5-01").locator("input[type=checkbox][name=dans]").isDisabled(), true, "seule filière : case grisée");
  const texteB509 = await lignePgm("critere-b5-09").textContent();
  assert.ok(
    texteB509.includes("autres niveaux : N1a") && texteB509.includes("à aucun des niveaux de la filière"),
    "B5-09, critère de niveau N1a, signalé hors des niveaux de la filière — " + texteB509,
  );
  await lignePgm("critere-b5-01").evaluate((li) => {
    li.querySelector("input[type=hidden][name=dans]").remove();
    const c = li.querySelector("input[type=checkbox][name=dans]");
    c.disabled = false;
    c.checked = false;
  });
  await ouvrirAncetres(lignePgm("critere-b5-09"));
  await lignePgm("critere-b5-09").locator('input[name="niv:critere-b5-09"][value="N2"]').check();
  await page.click("button:has-text('Enregistrer le programme')");
  await page.waitForURL(/erreur=programme/);
  const refusProgramme = page.locator("[role=alert]", { hasText: "Rien n'a été enregistré" });
  await refusProgramme.waitFor();
  assert.match(await refusProgramme.textContent(), /c'est sa seule filière/, "dernière filière refusée par le serveur");
  assert.equal(
    await lignePgm("critere-b5-09").locator('input[name="niv:critere-b5-09"][value="N2"]:checked').count(),
    0,
    "tout ou rien : le niveau coché sur B5-09 n'est pas enregistré",
  );
  await ouvrirAncetres(lignePgm("critere-b5-09"));
  await lignePgm("critere-b5-09").locator('input[name="niv:critere-b5-09"][value="N2"]').check();
  await page.click("button:has-text('Enregistrer le programme')");
  await page.waitForURL(/ok=programme&n=1/);
  await lignePgm("critere-b5-09").locator('input[name="niv:critere-b5-09"][value="N2"]:checked').waitFor({ state: "attached" });
  assert.equal(await lignePgm("critere-b5-09").locator(".ligne-programme-alerte").count(), 0, "B5-09 proposé au niveau N2");
  await ouvrirAncetres(lignePgm("critere-b5-09"));
  await lignePgm("critere-b5-09").locator('input[name="niv:critere-b5-09"][value="N2"]').uncheck();
  await page.click("button:has-text('Enregistrer le programme')");
  // même adresse qu'avant : c'est l'alerte revenue qui prouve la page redessinée
  await lignePgm("critere-b5-09").locator(".ligne-programme-alerte").waitFor({ state: "attached" });
  // Un niveau ajouté depuis la page d'une filière s'y rattache, et l'on y revient.
  await page.goto(BASE + "/admin/filieres/sterilisation");
  const ajoutNiveauIci = page.locator("form", { hasText: "Ajouter un niveau à cette filière" });
  await ajoutNiveauIci.locator("input[name=code]").fill("S2");
  await ajoutNiveauIci.locator("input[name=libelle]").fill("S2 — stérilisation (confirmé)");
  await ajoutNiveauIci.locator('button:has-text("Ajouter le niveau")').click();
  await page.waitForURL(/\/admin\/filieres\/sterilisation\?ok=niveau/);
  await page.locator('#niveaux .etiquette--neutre:text-is("S2")').waitFor();
  // Une page restée ouverte ne défait pas ce qu'un autre onglet a fait depuis :
  // B6-10 ajouté dans un second onglet reste, bien que la page le montre hors programme.
  const autreOnglet = await page.context().newPage();
  await autreOnglet.goto(BASE + "/admin/filieres/sterilisation");
  await autreOnglet.click("#programme summary:has-text(\"Ajouter des modules d'autres filières\")");
  await ouvrirAncetres(autreOnglet.locator('#programme li.ligne-programme[data-module="critere-b6-10"]'));
  await autreOnglet.locator('#programme li.ligne-programme[data-module="critere-b6-10"] input[type=checkbox][name=dans]').check();
  await autreOnglet.click("button:has-text('Enregistrer le programme')");
  await autreOnglet.waitForURL(/ok=programme&n=1/);
  await autreOnglet.close();
  // Retirer B6-01 : la filière et son niveau S1 quittent le module, qui revient à la fiche.
  await ouvrirAncetres(lignePgm("critere-b6-01"));
  await lignePgm("critere-b6-01").locator("input[type=checkbox][name=dans]").uncheck();
  await page.click("button:has-text('Enregistrer le programme')");
  await page.waitForURL(/ok=programme&n=1/);
  await lignePgm("critere-b6-01").locator("input[type=checkbox][name=dans]:not(:checked)").waitFor({ state: "attached" });
  assert.equal(
    await lignePgm("critere-b6-10").locator("input[type=checkbox][name=dans]:checked").count(),
    1,
    "B6-10, ajouté dans l'autre onglet, reste au programme : seule la case changée a compté",
  );
  await ouvrirAncetres(lignePgm("critere-b6-10"));
  await lignePgm("critere-b6-10").locator("input[type=checkbox][name=dans]").uncheck();
  await page.click("button:has-text('Enregistrer le programme')");
  await lignePgm("critere-b6-10").locator("input[type=checkbox][name=dans]:not(:checked)").waitFor({ state: "attached" });
  await page.goto(BASE + "/admin/rattachement");
  await page.click("summary:has-text('réglé(s)')");
  assert.match(await reglageB601.locator(".libelle").textContent(), /fiche, seuil/, "B6-01 revenu à la fiche : filière et niveau retirés ensemble");
  await page.goto(BASE + "/admin/niveaux");
  await carteNiveau("S2").locator("summary:has-text('Modifier')").click();
  await carteNiveau("S2").locator("button:has-text('Supprimer le dépôt')").click();
  await codeNiveau("S2").waitFor({ state: "detached" });
  // Créée depuis la liste, une filière s'ouvre sur sa page ; son dépôt supprimé, retour à la liste.
  await page.goto(BASE + "/admin/filieres");
  const ajoutFiliereIci = page.locator("form", { hasText: "Ajouter une filière" });
  await ajoutFiliereIci.locator("input[name=libelle]").fill("Parcours Témoin 80");
  await ajoutFiliereIci.locator('button:has-text("Ajouter la filière")').click();
  await page.waitForURL(/\/admin\/filieres\/parcours-temoin-80\?ok=filiere/);
  await page.locator("h1", { hasText: "Parcours Témoin 80" }).waitFor();
  assert.match(await page.locator("#programme").textContent(), /n'a pas encore de niveau/, "filière neuve : l'absence de niveau est dite");
  assert.match(await page.locator("#citations").textContent(), /0 module au programme/, "ce qui la cite : rien encore");
  await page.click("#fiche summary:has-text('Modifier')");
  await page.click("#fiche button:has-text('Supprimer le dépôt')");
  await page.waitForURL(/\/admin\/filieres\?ok=filiere-supprimee/);
  assert.equal(await page.locator('code:text-is("parcours-temoin-80")').count(), 0, "filière supprimée de la liste");
  await ok("filières (question 80, choix a) : page par filière depuis le menu et la liste des filières ; programme enregistré dans le réglage du module (même écart sur l'écran Rattachement des modules), niveaux de la filière par module, dernière filière refusée par le serveur, tout ou rien, seules les cases changées comptent (second onglet) ; niveau ajouté depuis la filière ; filière créée puis supprimée depuis sa page");

  // Question 81 (choix a, 26/09/2026) : blocs de compétence. Un bloc de la
  // fiche se corrige, sans case pour le retirer des listes ; un bloc ajouté
  // reçoit un module déposé, se lit aux Repères et sur la page du module, et
  // ne se supprime pas tant qu'il porte un module.
  await page.goto(BASE + "/admin/blocs");
  await page.waitForSelector("h1:text-is('Blocs et critères')");
  const carteBloc = (n) => page.locator(`li#bloc-${n}`);
  const titreBloc1 = (await carteBloc(1).locator(".etape-tete strong").textContent()).trim();
  await carteBloc(1).locator("summary:has-text('Modifier')").click();
  assert.equal(await carteBloc(1).locator("input[name=actif]").count(), 0, "bloc de la fiche : toujours proposé");
  await carteBloc(1).locator("input[name=titre]").fill("Socle transversal (corrigé par l'unité)");
  await carteBloc(1).locator("button:has-text('Enregistrer')").click();
  await page.waitForURL(/ok=bloc/);
  await carteBloc(1).locator(".etiquette", { hasText: "Fiche, corrigée" }).waitFor();
  await carteBloc(1).locator("summary:has-text('Modifier')").click();
  await carteBloc(1).locator("button:has-text('Supprimer le dépôt')").click();
  await page.waitForURL(/ok=bloc-supprime/);
  assert.equal((await carteBloc(1).locator(".etape-tete strong").textContent()).trim(), titreBloc1, "dépôt supprimé : titre de la fiche rétabli");
  const ajoutBloc = page.locator("form", { hasText: "Ajouter un bloc" });
  const numeroBloc = await ajoutBloc.locator("input[name=numero]").inputValue();
  assert.ok(Number(numeroBloc) > 7, "numéro proposé : après ceux de la fiche — " + numeroBloc);
  await ajoutBloc.locator("input[name=titre]").fill("Bloc témoin 81");
  await ajoutBloc.locator("button:has-text('Ajouter le bloc')").click();
  await page.waitForURL(/ok=bloc/);
  await carteBloc(numeroBloc).locator(".etiquette", { hasText: "Déposé" }).waitFor();
  await ajoutBloc.locator("input[name=numero]").fill("2");
  await ajoutBloc.locator("input[name=titre]").fill("Doublon du bloc 2");
  await ajoutBloc.locator("button:has-text('Ajouter le bloc')").click();
  await page.waitForURL(/erreur=numero-pris/);
  await page.locator("[role=alert]", { hasText: "existe déjà" }).waitFor();
  // le module déposé de l'étape 12b se range dans le bloc ajouté
  await page.goto(BASE + "/admin/modules/" + idModule);
  const formModule = page.locator("form:has(select[name=bloc])");
  await formModule.locator("select[name=bloc]").selectOption(numeroBloc);
  await formModule.locator("button[type=submit]").click();
  await page.waitForURL(/ok=modifie/);
  await page.goto(BASE + "/module/" + idModule);
  await page.locator("li.legende", { hasText: `Bloc ${numeroBloc} —` }).waitFor();
  await page.goto(BASE + "/reperes#programme");
  const blocReperes = page.locator("section#programme details.bloc", { hasText: `Bloc ${numeroBloc} — Bloc témoin 81` });
  assert.match(await blocReperes.locator("summary").textContent(), /0 critère · 1 hors fiche/, "Repères : le bloc ajouté et son module publié");
  await page.goto(BASE + "/admin/blocs");
  await carteBloc(numeroBloc).locator("summary", { hasText: "1 module hors fiche" }).waitFor({ state: "attached" });
  await carteBloc(numeroBloc).locator("summary:has-text('Modifier')").click();
  await carteBloc(numeroBloc).locator("button:has-text('Supprimer le dépôt')").click();
  await page.waitForURL(/erreur=bloc-occupe/);
  await page.locator("[role=alert]", { hasText: "porte encore des modules" }).waitFor();
  // remise en ordre : le module revient sans bloc, le bloc ajouté disparaît
  await page.goto(BASE + "/admin/modules/" + idModule);
  await formModule.locator("select[name=bloc]").selectOption("");
  await formModule.locator("button[type=submit]").click();
  await page.waitForURL(/ok=modifie/);
  await page.goto(BASE + "/admin/blocs");
  await carteBloc(numeroBloc).locator("summary:has-text('Modifier')").click();
  await carteBloc(numeroBloc).locator("button:has-text('Supprimer le dépôt')").click();
  await page.waitForURL(/ok=bloc-supprime/);
  assert.equal(await carteBloc(numeroBloc).count(), 0, "bloc ajouté supprimé");
  await ok("blocs (question 81, choix a) : bloc de la fiche corrigé puis rétabli, jamais retiré des listes ; bloc ajouté, numéro déjà pris refusé ; module déposé rangé dans le bloc ajouté, lu sur sa page et aux Repères ; suppression refusée tant qu'il porte un module, puis faite");

  // arborescence de la banque : filière → niveau → module, avec les comptes
  await page.goto(BASE + "/admin/questions?vue=liste");
  await page.waitForSelector("text=Couverture de la banque");
  // B5-09, critère de chimiothérapie de niveau N1a : N1a est au référentiel,
  // il ne se dit plus « absent » sous la filière Chimiothérapie.
  assert.deepEqual(
    (await page.locator("section.arbre .etiquette--important").allTextContents()).filter((t) => t.trim() === "N1a"),
    [],
    "aucun niveau du référentiel donné absent dans l'arborescence",
  );
  const groupes = await page.locator(".arbre-groupe").count();
  assert.ok(groupes >= 1, "au moins un groupe dans l'arborescence");
  assert.ok(await page.locator(".arbre-module").count() >= 1, "au moins un module dans l'arborescence");
  assert.ok(await page.locator(".jauge").count() >= 1, "jauge de couverture affichée");
  // un module de l'arbre conduit à la liste filtrée sur ce module ; la couverture est repliée (02/10/2026)
  assert.equal(await page.locator("details.couverture[open]").count(), 0, "couverture repliée par défaut");
  await page.locator("details.couverture > summary").click();
  // Ses groupes aussi (question 91) : on ouvre le premier.
  assert.equal(await page.locator("details.arbre-groupe[open]").count(), 0, "groupes de la couverture repliés");
  await page.locator("details.arbre-groupe > summary").first().click();
  const premier = page.locator("details.arbre-groupe").first().locator(".arbre-module a").first();
  const cible = await premier.getAttribute("href");
  assert.match(cible, /\/admin\/questions\?vue=liste&module=/, "un module de l'arbre renvoie à sa liste");
  await premier.click();
  await page.waitForURL(/module=/);
  await ok("arborescence de la banque : filière, niveau, module, comptes et renvoi vers la liste");

  // 12g. progression rattachée (question 11, choix c) : première fois, code personnel, évaluation conservée
  // AG-001 a été clos plus haut : un identifiant clos ne se rattache pas, d'où un second identifiant.
  await page.goto(BASE + "/#progression");
  await page.fill("#progression input[name=identifiant]", "ag 1");
  await page.click("#progression button:has-text('Reprendre ma progression')");
  await page.waitForURL(/progression=clos/);
  await page.goto(BASE + "/admin/personnel");
  await page.click("button:has-text('Créer un identifiant')");
  await page.waitForURL(/ok=cree&identifiant=AG-002/);
  await page.goto(BASE + "/#progression");
  await page.fill("#progression input[name=identifiant]", "ag 2");
  await page.click("#progression button:has-text('Reprendre ma progression')");
  await page.waitForURL(/premiere=AG-002/);
  await page.fill("input[name=nouveauCode]", "1234");
  await page.fill("input[name=confirmation]", "1234");
  await page.click("button:has-text('Choisir ce code')");
  await page.waitForURL(/progression=ok/);
  await page.waitForSelector("#progression code:has-text('AG-002')");
  // l'identifiant rattaché était porté par le volet, en regard de « Ma progression » : pour l'administration, le
  // groupe Formation a quitté le menu (question 128) ; l'identifiant se lit sur la page.
  assert.equal(await page.locator("#volet-principal a[href='/#progression']").count(), 0, "administration : « Ma progression » hors du volet");
  await page.goto(BASE + "/module/" + idModule + "/evaluation");
  // Poste partagé (question 69, audit Z1) : l'identifiant rattaché est rappelé avant de commencer,
  // avec de quoi se détacher, puis dans la barre de passation et au récapitulatif.
  await page.waitForSelector("form.encart:has-text('AG-002') button:has-text('me détacher')");
  await page.click("button:has-text('Commencer')");
  await page.waitForSelector("fieldset.question");
  assert.match(await page.locator(".barre-passation .legende").first().innerText(), /^AG-002 · /, "identifiant dans la barre de passation");
  const fsProg = page.locator("fieldset.question");
  const nProg = await fsProg.count();
  for (let i = 0; i < nProg; i++) {
    const f = fsProg.nth(i);
    if (await f.locator(".proposition").count()) {
      for (const [texte, vrai] of [["Première vraie", true], ["Deuxième fausse", false], ["Troisième vraie", true]]) {
        await f.locator(".proposition", { hasText: texte }).locator(`label:has-text('${vrai ? "Vrai" : "Faux"}') input`).check();
      }
    } else {
      await f.locator("label.option", { hasText: "Bonne" }).locator("input").check();
    }
  }
  // Téléphone (24/09/2026) : les trois choix d'une proposition de QIM tiennent sur une ligne, sans
  // déborder de leur cadre ; ils formaient des disques de 100 px, « Je ne sais pas » sur quatre lignes.
  await page.setViewportSize({ width: 360, height: 780 });
  const choixQim = await page.evaluate(() =>
    [...document.querySelectorAll(".proposition .jugement")].map((j) => ({
      hauteurs: [...j.querySelectorAll("label")].map((l) => Math.round(l.getBoundingClientRect().height)),
      deborde: j.scrollWidth - j.clientWidth,
    })),
  );
  assert.ok(
    choixQim.length > 0 && choixQim.every((c) => c.deborde <= 0 && c.hauteurs.every((h) => h <= 48)),
    "choix du QIM sur une ligne à 360 px : " + JSON.stringify(choixQim),
  );
  await page.setViewportSize({ width: 1280, height: 900 });
  await ouvrirRecap();
  await page.waitForSelector(".recap:has-text(\"Résultat enregistré sous l'identifiant AG-002\")");
  await page.click(".recap button:has-text('Valider définitivement')");
  await page.waitForSelector(".recap", { state: "detached" });
  await ok("identifiant rattaché rappelé avant de commencer, dans la barre de passation et au récapitulatif");
  await page.waitForSelector(".resultat-entete");
  // rechargement complet : la mémoire de session repart des évaluations conservées
  await page.goto(BASE + "/#progression");
  await page.waitForSelector("#progression td:has-text('Module déposé test')");
  await page.waitForSelector("#progression td:has-text('100 %')");
  await page.waitForSelector("h2:has-text('Mes évaluations')");
  assert.equal(await page.getAttribute("input[name=identifiant][readonly]", "value"), "AG-002");
  await ok("progression rattachée : identifiant clos refusé, code personnel choisi, évaluation conservée et relue après rechargement, identifiant verrouillé à l'émission");

  // 12h. évaluation interrompue : sauvegardée, reprise avec la réponse conservée, effacée après correction
  await page.goto(BASE + "/module/comportement-zac/evaluation");
  await page.click("button:has-text('Commencer')");
  await page.waitForSelector("fieldset.question");
  const premierQcm = page.locator("fieldset.question").filter({ has: page.locator("label.option") }).first();
  const enonceRepris = (await premierQcm.locator(".question-enonce").innerText()).trim();
  await premierQcm.locator("label.option input").first().check();
  await page.waitForTimeout(1500); // sauvegarde regroupée (700 ms) puis réponse du serveur
  await page.goto(BASE + "/module/comportement-zac/evaluation");
  await page.waitForSelector("text=interrompue");
  await page.click("button:has-text('Reprendre')");
  await page.waitForSelector("fieldset.question");
  const repris = page.locator("fieldset.question").filter({ hasText: enonceRepris });
  assert.equal(await repris.locator("label.option input").first().isChecked(), true, "réponse conservée à la reprise");
  await validerEvaluation();
  await page.waitForSelector(".resultat-entete");
  await page.goto(BASE + "/module/comportement-zac/evaluation");
  await page.waitForSelector("button:has-text('Commencer')");
  assert.equal(await page.locator("text=interrompue").count(), 0, "session en cours effacée après correction");
  await ok("évaluation interrompue : sauvegardée sous l'identifiant, reprise avec la réponse conservée, effacée après correction");

  // 12h bis. poste partagé (question 70, choix a) : « Quitter » ferme la session et détache l'agent ;
  //          l'agent suivant ne trouve plus l'identifiant du précédent. L'agent se rattache ensuite
  //          avec son code personnel, comme au retour.
  await page.goto(BASE + "/#progression");
  await page.waitForSelector("#progression code:has-text('AG-002')");
  await rebrancher(codeAdmin);
  await page.goto(BASE + "/#progression");
  await page.waitForSelector("#progression button:has-text('Reprendre ma progression')");
  assert.equal(await page.locator("#progression code:has-text('AG-002')").count(), 0, "rattachement levé par « Quitter »");
  assert.equal(await page.locator("a[href='/#progression']:has-text('AG-002')").count(), 0, "volet : aucun identifiant rattaché");
  await page.fill("#progression input[name=identifiant]", "AG-002");
  await page.fill("#progression input[name=code]", "1234");
  await page.click("#progression button:has-text('Reprendre ma progression')");
  await page.waitForURL(/progression=ok/);
  await page.waitForSelector("#progression code:has-text('AG-002')");
  await ok("poste partagé : « Quitter » détache l'agent, qui se rattache au retour avec son code personnel");

  // 12i. tutorat : traces de l'agent, purge confirmée, code réinitialisé, détachement, nouveau code exigé
  await page.goto(BASE + "/admin/personnel");
  const ligneAg2 = page.locator("tr:has(code:has-text('AG-002'))");
  await ligneAg2.locator("td:has-text('défini')").waitFor();
  await ligneAg2.locator("a[href^='/admin/personnel/']").first().click();
  await page.waitForURL(/\/admin\/personnel\/\d+$/);
  await page.waitForSelector("h1:has-text('Progression de AG-002')");
  assert.ok((await page.locator("table.tableau tbody tr").count()) >= 2, "au moins deux évaluations conservées");
  await page.fill("input[name=confirmation]", "AG-002");
  await page.click("button:has-text('Purger les')");
  await page.waitForURL(/ok=purge/);
  await page.click("button:has-text('Réinitialiser le code personnel')");
  await page.waitForURL(/ok=code/);
  await page.locator("tr:has(code:has-text('AG-002')) td:has-text('absent')").waitFor();
  await page.goto(BASE + "/#progression");
  await page.click("#progression button:has-text('Se détacher')");
  await page.waitForSelector("#progression button:has-text('Reprendre ma progression')");
  await page.fill("#progression input[name=identifiant]", "AG-002");
  await page.click("#progression button:has-text('Reprendre ma progression')");
  await page.waitForURL(/premiere=AG-002/);
  await ok("tutorat : traces listées, purge confirmée par recopie, code réinitialisé, détachement, nouveau code exigé au retour");

  // 13. déconnexion, connexion tuteur, journal interdit
  await page.evaluate(() => window.scrollTo(0, 0));
  await page.waitForTimeout(500);
  await page.click("button:has-text('quitter')");
  await page.waitForURL(/\/connexion/);
  await page.fill("input[name=code]", codeTuteur);
  await page.click("button:has-text('Entrer')");
  await page.waitForURL(/\/accueil$/);
  // Le tutorat a déjà vu la sienne (étape 5) : elle ne doit pas revenir.
  assert.equal(await fermerVisite(), null, "la visite du tutorat revient après avoir été vue");
  await page.goto(BASE + "/admin/journal");
  await page.waitForURL(/\/admin$/);
  await ok("connexion tuteur : administration accessible, journal réservé");
  // Rattachement des questions (question 87, choix a) : ouvert au tutorat, qui dépose aussi ;
  // Rattachement des modules lui reste réservé, et la page le nomme sans lien.
  assert.equal(
    await page.locator("#volet-principal a[href='/admin/rattachement-questions']").count(),
    1,
    "tutorat : lien « Comment sont rattachées les questions ? » dans les Repères",
  );
  assert.equal(
    await page.locator("#volet-principal a[href='/admin/rattachement']").count(),
    0,
    "tutorat : « Rattachement des modules » reste réservé à l'administration",
  );
  await page.goto(BASE + "/admin/rattachement-questions");
  await page.waitForSelector("h1:has-text('Comment sont rattachées les questions')");
  assert.equal(await page.locator(".panneau-titre a[href='/admin/rattachement']").count(), 0, "tutorat : écran réservé sans lien");
  await page.locator(".panneau-titre", { hasText: "Rattachement des modules (administration)" }).waitFor();
  await ok("tutorat : « Comment sont rattachées les questions ? » ouvert depuis le menu ; les écrans réservés y sont nommés sans lien");

  // 14. mode entraînement (sans enregistrement)
  await page.goto(BASE + "/module/comportement-zac/evaluation");
  await page.check("input[name=difficulte] >> nth=0");
  await page.check("input[name=mode] >> nth=1");
  await page.click("button:has-text('Commencer')");
  await page.waitForSelector("fieldset.question");
  const f0 = page.locator("fieldset.question").first();
  if (await f0.locator(".proposition").count()) {
    const props = f0.locator(".proposition");
    for (let k = 0; k < (await props.count()); k++) await props.nth(k).locator("label:has-text('Faux') input").check();
  } else {
    await f0.locator("label.option input").first().check();
  }
  await page.click("button:has-text('Vérifier')");
  await page.waitForSelector(".correction");
  await page.waitForSelector("button:has-text('Question suivante')");
  // Question 69 (audit E1) : la correction est amenée à l'écran, au-dessus de la barre de passation,
  // et reçoit le focus ; les propositions portent leur verdict, l'énoncé n'est pas répété.
  await page.waitForFunction(() => document.activeElement?.classList.contains("correction"));
  const vueCorrection = await page.evaluate(() => {
    const c = document.querySelector(".correction");
    const r = c.getBoundingClientRect();
    const barre = document.querySelector(".barre-passation").getBoundingClientRect().height;
    return {
      aLEcran: r.top >= 0 && r.bottom <= innerHeight - barre,
      marques: document.querySelectorAll("fieldset.question .marque").length,
      enonceRepete: c.querySelectorAll("p > strong").length,
    };
  });
  assert.ok(vueCorrection.aLEcran, "correction à l'écran, au-dessus de la barre de passation");
  assert.ok(vueCorrection.marques > 0, "verdict porté sur les propositions");
  // Pastilles (05/10/2026) : en QCM, chaque option porte la sienne, cochée ou non ; au moins une est « correct ».
  if (await f0.locator("label.option").count()) {
    const pastilles = await f0
      .locator("label.option")
      .evaluateAll((ls) => ls.map((l) => l.querySelector(".etiquette--correct, .etiquette--incorrect")?.textContent ?? null));
    assert.ok(pastilles.every((t) => t === "✓ correct" || t === "✗ incorrect"), `une pastille par option : ${pastilles.join(" | ")}`);
    assert.ok(pastilles.includes("✓ correct"), "au moins une option « correct »");
  }
  assert.equal(vueCorrection.enonceRepete, 0, "énoncé non répété sous la question");
  await ok("entraînement : correction immédiate après la première question, à l'écran, lue sur les propositions");

  // 14a. questions réservées à l'évaluation (question 18, choix c) : jamais en entraînement ni en Découverte,
  //      tirées en priorité en Habilitation et Complet ; le serveur refuse un tirage non conforme
  await page.goto(BASE + "/module/comportement-zac/evaluation");
  const libelleComplet = async () => (await page.locator("fieldset.choix-difficulte label").nth(2).innerText()).replace(/\s+/g, " ");
  await page.check("input[name=mode] >> nth=0");
  assert.match(await libelleComplet(), /Complet — 10 questions/, "évaluation : la réservée compte");
  await page.check("input[name=mode] >> nth=1");
  assert.match(await libelleComplet(), /Complet — 9 questions/, "entraînement : la réservée est écartée");
  await page.check("input[name=mode] >> nth=0");
  await page.check("input[name=difficulte] >> nth=2");
  await page.click("button:has-text('Commencer')");
  await page.waitForSelector("fieldset.question");
  assert.equal(await page.locator("fieldset.question").count(), 10);
  const fReservee = page.locator("fieldset.question", { hasText: ENONCE_RESERVEE });
  assert.equal(await fReservee.count(), 1, "réservée posée dans l'évaluation complète");
  await fReservee.locator(".etiquette:has-text('Réservée')").waitFor();
  await page.goto(BASE + "/admin/questions?vue=liste&module=comportement-zac&statut=valide");
  const hrefReservee = await page.locator(".question-ligne", { hasText: ENONCE_RESERVEE }).locator("a:has-text('Modifier')").getAttribute("href");
  const idReservee = new URL(hrefReservee, BASE).pathname.split("/").pop();
  const corrigerVia = (corps) => page.request.post(BASE + "/api/evaluation", { data: { moduleId: "comportement-zac", reponses: {}, ...corps } });
  assert.equal((await corrigerVia({ questionIds: [idReservee], mode: "entrainement", difficulte: "complet" })).status(), 400, "réservée refusée en entraînement");
  assert.equal((await corrigerVia({ questionIds: [idReservee], mode: "evaluation", difficulte: "decouverte" })).status(), 400, "réservée refusée en Découverte");
  const reponseComplete = await corrigerVia({ mode: "evaluation", difficulte: "complet", tirage: "Complet · 10 questions" });
  assert.equal(reponseComplete.status(), 200);
  const resultatComplet = await reponseComplete.json();
  assert.deepEqual(resultatComplet.reservees, { posees: 1, disponibles: 1 });
  assert.ok(resultatComplet.detail.some((d) => d.questionId === idReservee && d.reservee === true));
  await ok("questions réservées : écartées de l'entraînement, posées et étiquetées en évaluation complète, tirage non conforme refusé (400), comptées dans le résultat scellé");

  // 14a ter. réservées déjà vues (question 71, choix b) : un agent rattaché qui a vu la correction d'une
  //          réservée la voit annoncée en dernier, et le résultat scellé la compte. Ce module n'a pas
  //          d'autre question : l'Habilitation la repose, et la correction passe. Un identifiant neuf,
  //          détaché à la fin : la suite du parcours attend AG-002 sans code personnel.
  await page.goto(BASE + "/admin/personnel");
  await page.click("button:has-text('Créer un identifiant')");
  await page.waitForURL(/ok=cree&identifiant=AG-003/);
  await page.goto(BASE + "/#progression");
  await page.fill("#progression input[name=identifiant]", "AG-003");
  await page.click("#progression button:has-text('Reprendre ma progression')");
  await page.waitForURL(/premiere=AG-003/);
  await page.fill("input[name=nouveauCode]", "2468");
  await page.fill("input[name=confirmation]", "2468");
  await page.click("button:has-text('Choisir ce code')");
  await page.waitForURL(/progression=ok/);
  const premiereVue = await (await corrigerVia({ mode: "evaluation", difficulte: "complet", tirage: "Complet · 10 questions" })).json();
  assert.deepEqual(premiereVue.reservees, { posees: 1, disponibles: 1 }, "rien de vu avant la première évaluation conservée");
  await page.goto(BASE + "/module/comportement-zac/evaluation");
  await page.waitForSelector("text=celle que vous avez déjà vue corrigée ne revient que si la banque n'offre pas assez d'autres questions");
  const secondeVue = await (await corrigerVia({ mode: "evaluation", difficulte: "complet", tirage: "Complet · 10 questions" })).json();
  assert.deepEqual(secondeVue.reservees, { posees: 1, disponibles: 1, dejaVues: 1 }, "déjà vue comptée au résultat scellé");
  await page.goto(BASE + "/module/comportement-zac/evaluation");
  await page.check("input[name=mode] >> nth=0");
  await page.check("input[name=difficulte] >> nth=1");
  await page.click("button:has-text('Commencer')");
  await page.waitForSelector("fieldset.question");
  assert.equal(await page.locator("fieldset.question", { hasText: ENONCE_RESERVEE }).count(), 1, "rien d'autre à poser : la déjà vue revient");
  await page.locator("fieldset.question").filter({ has: page.locator("label.option") }).first().locator("label.option input").first().check();
  await validerEvaluation();
  await page.waitForSelector(".resultat-entete");
  await page.goto(BASE + "/#progression");
  await page.click("#progression button:has-text('Se détacher')");
  await page.waitForSelector("#progression button:has-text('Reprendre ma progression')");
  await ok("réservées déjà vues : annoncées à l'agent rattaché, comptées au résultat scellé, reposées quand la banque n'offre rien d'autre, correction acceptée");

  // 14a bis. tirage selon le niveau cible (questions 62 et 63, choix a) : plafond et répartition du barème,
  //          question obligatoire toujours posée, question au signalement ouvert écartée de tout tirage,
  //          contrôle du serveur. Une obligatoire de niveau avancé est créée par le tuteur et validée par
  //          l'administration ; l'étape finie, son signalement est clos et elle est retirée : la suite du
  //          parcours garde ses comptes.
  const ENONCE_OBLIGATOIRE = "Question obligatoire de niveau avancé ?";
  await page.goto(BASE + "/admin/questions/nouvelle?module=comportement-zac");
  await page.fill("textarea[name=enonce]", ENONCE_OBLIGATOIRE);
  const champsO = page.locator(".proposition--editeur input[type=text]");
  await champsO.nth(0).fill("Bonne réponse");
  await champsO.nth(1).fill("Mauvaise 1");
  await champsO.nth(2).fill("Mauvaise 2");
  await champsO.nth(3).fill("Mauvaise 3");
  await page.locator(".proposition--editeur input[type=checkbox]").nth(0).check();
  await page.fill("textarea[name=justification]", "Parce que c'est la bonne.");
  await page.selectOption("select[name=niveauQuestion]", "avance");
  await page.check("input[name=obligatoire]");
  await page.click("button:has-text('Créer la question')");
  await page.waitForURL(/ok=creee/);
  await rebrancher(codeAdmin);
  await page.goto(BASE + "/admin/questions?vue=liste&module=comportement-zac&statut=a_verifier");
  const ligneObligatoire = page.locator(".question-ligne", { hasText: ENONCE_OBLIGATOIRE });
  await ligneObligatoire.locator(".etiquette:text-is('Obligatoire')").waitFor();
  await Promise.all([
    page.waitForResponse((r) => r.request().method() === "POST" && r.status() === 303),
    ligneObligatoire.locator("form button:has-text('Valider')").click(),
  ]);
  await page.goto(BASE + "/admin/questions?vue=liste&module=comportement-zac&obligatoires=1");
  assert.equal(await page.locator(".question-ligne").count(), 1, "filtre des obligatoires : la seule du module");
  const idObligatoire = new URL(
    await page.locator(".question-ligne", { hasText: ENONCE_OBLIGATOIRE }).locator("a:has-text('Modifier')").getAttribute("href"),
    BASE,
  ).pathname.split("/").pop();
  // Niveaux des questions (question 81, choix a, 26/09/2026) : le tirage selon
  // le niveau cible a quitté l'écran du barème ; un plafond par niveau cible,
  // avec ses valeurs par défaut.
  await page.goto(BASE + "/admin/bareme");
  assert.equal(await page.locator("select[name='plafond-N2']").count(), 0, "plus de plafond à l'écran du barème");
  await page.locator("a[href='/admin/niveaux-questions#tirage']").waitFor();
  await page.goto(BASE + "/admin/niveaux-questions");
  await page.waitForSelector("h2:has-text('Tirage selon le niveau cible')");
  assert.equal(await page.locator("select[name='plafond-N1c']").inputValue(), "initial");
  assert.equal(await page.locator("select[name='plafond-N2']").inputValue(), "intermediaire");
  assert.equal(await page.locator("select[name='plafond-N3']").inputValue(), "avance");
  // Deux niveaux au même nom sont refusés ; « Avancé » renommé « Expert » se lit
  // partout, et le résultat scellé en garde la copie.
  await page.fill("input[name='libelle-intermediaire']", "avancé");
  await page.click("button:has-text('Enregistrer les noms')");
  await page.waitForURL(/erreur=doublon/);
  await page.locator("[role=alert]", { hasText: "même nom" }).waitFor();
  await page.fill("input[name='libelle-intermediaire']", "Intermédiaire");
  await page.fill("input[name='libelle-avance']", "Expert");
  await page.click("button:has-text('Enregistrer les noms')");
  await page.waitForURL(/ok=noms/);
  await page.locator("h3", { hasText: "Questions de tous niveaux — Habilitation : « Initial »" }).waitFor();
  await page.goto(BASE + "/admin/questions?vue=liste");
  assert.equal((await page.locator("select[name=niveau] option[value=avance]").textContent()).trim(), "Expert", "banque : le filtre dit le nom en vigueur");
  // Évaluation : le niveau cible règle le tirage.
  await page.goto(BASE + "/module/comportement-zac/evaluation");
  const libelleCompletCible = async () => (await page.locator("fieldset.choix-difficulte label").nth(2).innerText()).replace(/\s+/g, " ");
  await page.selectOption("select[name=niveauCible]", "N3");
  await page.locator("p.legende", { hasText: "« Expert »" }).waitFor();
  assert.match(await libelleCompletCible(), /Complet — 11 questions/, "N3 : tous les niveaux, l'avancée comprise");
  await page.selectOption("select[name=niveauCible]", "N2");
  assert.match(await libelleCompletCible(), /Complet — 10 questions/, "N2 : l'avancée est au-dessus du niveau cible");
  await page.waitForSelector("text=1 au-dessus du niveau cible");
  await page.selectOption("select[name=niveauCible]", "N3");
  await page.check("input[name=difficulte] >> nth=1"); // Habilitation
  await page.click("button:has-text('Commencer')");
  await page.waitForSelector("fieldset.question");
  const fObligatoire = page.locator("fieldset.question", { hasText: ENONCE_OBLIGATOIRE });
  assert.equal(await fObligatoire.count(), 1, "l'obligatoire est posée en Habilitation");
  await fObligatoire.locator(".etiquette:text-is('Obligatoire')").waitFor();
  // Une réponse au moins : sans elle, la validation reste fermée.
  await fObligatoire.locator("label.option input").first().check();
  await validerEvaluation();
  await page.waitForSelector(".resultat-entete");
  // Question 152 : la gestion garde la phrase de lib/decision.ts ; seule la vue de l'agent la reformule.
  assert.equal((await page.locator(".resultat-entete h2").innerText()).trim(), "Critère non acquis", "gestion : un échec");
  assert.equal(await page.locator(".resultat-entete--agent").count(), 0, "gestion : pas la vue de l'agent");
  const explicationGestion = (await page.locator(".resultat-entete + p.encart").innerText()).trim();
  assert.ok(explicationGestion.endsWith("Reprise du module puis nouveau tirage."), "gestion : « Reprise du module puis nouveau tirage. » — " + explicationGestion);
  assert.doesNotMatch(explicationGestion, /Reprenez le module/, "gestion : pas la consigne de l'agent");
  assert.match(
    await page.locator("p.legende", { hasText: "Niveau cible N3" }).innerText(),
    /questions de tous niveaux\. Posées : 1 de niveau « Expert », 9 sans niveau ; 1 obligatoire\./,
    "le résultat scellé dit le tirage, sous le nom en vigueur",
  );
  // Serveur : obligatoire omise, question au-dessus du niveau cible, refusées.
  const corrigerCible = (corps) => page.request.post(BASE + "/api/evaluation", { data: { moduleId: "comportement-zac", reponses: {}, ...corps } });
  const toutN3 = await (await corrigerCible({ mode: "evaluation", difficulte: "complet", niveauCible: "N3" })).json();
  const idsBanque = toutN3.detail.map((d) => d.questionId);
  assert.equal(idsBanque.length, 11);
  assert.deepEqual(toutN3.cible.parNiveau, { initial: 0, intermediaire: 0, avance: 1, a_preciser: 10 });
  assert.deepEqual(toutN3.cible.noms, { initial: "Initial", intermediaire: "Intermédiaire", avance: "Expert" }, "noms scellés avec le résultat");
  const refusOubli = await corrigerCible({ questionIds: idsBanque.filter((id) => id !== idObligatoire), mode: "evaluation", difficulte: "complet", niveauCible: "N3" });
  assert.equal(refusOubli.status(), 400);
  assert.match((await refusOubli.json()).erreur, /obligatoire non posée/);
  const refusPlafond = await corrigerCible({ questionIds: idsBanque, mode: "evaluation", difficulte: "complet", niveauCible: "N2" });
  assert.equal(refusPlafond.status(), 400);
  assert.match((await refusPlafond.json()).erreur, /au-dessus du niveau cible/);
  // Noms d'origine rétablis : un résultat nouveau n'en porte plus de copie.
  await page.goto(BASE + "/admin/niveaux-questions");
  await page.click("button:has-text(\"Rétablir les noms d'origine\")");
  await page.waitForURL(/ok=noms-defaut/);
  assert.equal(await page.locator("input[name='libelle-avance']").inputValue(), "Avancé");
  // Signalement ouvert : l'obligatoire quitte tout tirage, et le résultat le dit.
  const statutSignalement = await page.evaluate(async (id) => {
    const r = await fetch("/api/signalement", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ questionId: id, moduleId: "comportement-zac", motif: "Ambigu", note: "Signalement e2e du tirage" }),
    });
    return r.status;
  }, idObligatoire);
  assert.equal(statutSignalement, 200);
  await page.goto(BASE + "/module/comportement-zac/evaluation");
  await page.selectOption("select[name=niveauCible]", "N3");
  await page.waitForSelector("text=1 écartée par un signalement ouvert");
  assert.match(await libelleCompletCible(), /Complet — 10 questions/, "l'obligatoire signalée n'est plus tirée");
  await page.waitForSelector("text=aucune autre question de son niveau ne peut la remplacer");
  const apresSignalement = await (await corrigerCible({ mode: "evaluation", difficulte: "complet", niveauCible: "N3" })).json();
  assert.ok(!apresSignalement.detail.some((d) => d.questionId === idObligatoire), "écartée de la correction sans liste");
  assert.deepEqual(apresSignalement.cible.ecartees.map((e) => [e.questionId, e.remplacee]), [[idObligatoire, false]]);
  assert.equal(apresSignalement.cible.noms, undefined, "noms d'origine : aucune copie scellée");
  // Remise en ordre : signalement clos, question retirée.
  await page.goto(BASE + "/admin/signalements");
  const carteTirage = page.locator("li.carte", { hasText: "Signalement e2e du tirage" });
  await carteTirage.locator("button:has-text('Rejeter')").click();
  await carteTirage.locator("text=Rejeté par").waitFor();
  await page.goto(BASE + "/admin/questions?vue=liste&module=comportement-zac&statut=valide");
  await Promise.all([
    page.waitForResponse((r) => r.request().method() === "POST" && r.status() === 303),
    page.locator(".question-ligne", { hasText: ENONCE_OBLIGATOIRE }).locator("form button:has-text('Retirer')").click(),
  ]);
  await rebrancher(codeTuteur);
  await ok("tirage selon le niveau cible : plafonds réglés dans Niveaux des questions ; niveau renommé lu dans la banque, à l'évaluation et dans le résultat scellé qui en garde la copie, nom en double refusé, noms d'origine rétablis ; obligatoire posée et étiquetée, niveau cible dans le résultat scellé, obligatoire omise ou question au-dessus du plafond refusées (400), question signalée écartée de tout tirage et dite sans remplaçante");

  // 14a ter. banque en arborescence (question 64, choix b) : bascule Liste | Arborescence, filière → niveau →
  //          module → question, repli par défaut, Tout déplier / Tout replier, module rattaché à deux niveaux
  //          signalé, filtres gardés, et chaque geste — créer, valider, modifier, retirer, supprimer — ramène
  //          à sa branche, rouverte, en vue et avec le focus. La question créée est supprimée à la fin.
  await rebrancher(codeAdmin);
  // Arborescence repliée par défaut (24/09/2026) ; la liste se demande.
  await page.goto(BASE + "/admin/questions");
  const bascule = page.locator("nav.bascule-vue");
  assert.equal(await bascule.locator("a[aria-current=true]").innerText(), "Arborescence", "l'arborescence est la vue par défaut");
  assert.match(await bascule.locator("a:has-text('Liste')").getAttribute("href"), /vue=liste/, "la liste se demande");
  // Entrées de validation (01/10/2026) : elles ouvrent aussi l'arborescence, filtre gardé ; repliée, filtre
  // compris (question 91), chaque branche disant combien de questions elle montre.
  // Accueil de l'administration (question 113, choix a) : « À viser », quatre chiffres sur 30 jours, « Tous les
  // tests », le circuit replié ; la phrase d'habilitation reste, stockage et conservation passent dans Réglages.
  // Le circuit garde ses six arrêts ; ce qui attend, compté comme « À faire » (question 91, choix a).
  await page.goto(BASE + "/accueil");
  await page.waitForSelector("h1:text-is('Accueil')");
  assert.ok(
    (await page.locator(".panneau-titre").innerText()).includes("Valider un module à l'écran ne vaut pas habilitation."),
    "accueil : la phrase d'habilitation reste",
  );
  assert.equal(await page.locator("main >> text=Stockage des documents").count(), 0, "accueil : stockage et conservation ailleurs");
  assert.deepEqual(
    (await page.locator(".grille-cartouches .cartouche-libelle").allInnerTexts()).map((t) => t.trim()),
    ["Rapports émis", "Critères acquis", "Score moyen", "Agents évalués"],
    "accueil : quatre chiffres sur 30 jours",
  );
  assert.equal(await page.locator(".liens-renvoi a[href='/admin/personnel/tests']").innerText(), "Tous les tests");
  const ordreAccueil = await page.evaluate(() =>
    ["section[aria-labelledby='t-a-viser']", ".grille-cartouches", ".liens-renvoi a[href='/admin/personnel/tests']", "details.accueil-repli"].map(
      (sel) => document.querySelector(sel)?.getBoundingClientRect().top ?? -1,
    ),
  );
  assert.ok(ordreAccueil.every((y, i) => y >= 0 && (i === 0 || y > ordreAccueil[i - 1])), "accueil : À viser, chiffres, Tous les tests, puis le circuit");
  await page.goto(BASE + "/admin/bareme");
  await page.locator(".panneau-titre", { hasText: "Stockage des documents" }).waitFor();
  await page.goto(BASE + "/accueil");
  await page.click("details.accueil-repli > summary");
  assert.equal(await page.locator(".circuit-arret").count(), 6, "six arrêts au circuit");
  const totalCircuit = (await page.locator(".circuit-compte").allTextContents()).reduce((n, t) => n + Number(t.trim()), 0);
  await page.keyboard.press("Control+k");
  await page.waitForSelector(".acces-rapide--ouvert");
  const totalAFaire = (await page.locator(".ar-zone--faire .ar-item .ar-compte").allTextContents()).reduce(
    (n, t) => n + Number(t.trim()),
    0,
  );
  // Question 183 (choix a) : le sur-titre compte les visas et les arbitrages en attente, les deux premiers items de
  // « À faire », et le dit.
  const visasEtArbitrages = await page.evaluate(() =>
    [...document.querySelectorAll(".ar-zone--faire a.ar-item")]
      .filter((a) => /^(Rapports à viser \(tuteur et pharmacien\)|Verdicts à arbitrer), /.test(a.getAttribute("aria-label")))
      .reduce((n, a) => n + Number(a.querySelector(".ar-compte").textContent.trim()), 0),
  );
  await page.keyboard.press("Escape");
  await page.waitForSelector(".acces-rapide", { state: "hidden" });
  assert.match(
    // textContent : le sur-titre est mis en capitales par la feuille de style.
    (await page.locator(".accueil-titre .sur-titre").textContent()).trim(),
    new RegExp(`· ${visasEtArbitrages === 0 ? "aucun visa ni arbitrage en attente" : `${visasEtArbitrages} en attente d'un visa ou d'un arbitrage`}$`),
    "question 183 : le sur-titre dit ce qu'il compte",
  );
  assert.equal(totalCircuit, totalAFaire, "le circuit compte ce que compte « À faire »");
  assert.ok(totalCircuit > 0, "des questions attendent leur vérification à cette étape");
  // Sous chaque arrêt (02/10/2026) : la ligne nomme ce que compte la pastille, et en donne le même total.
  const arretCircuit = (titre) => page.locator(".circuit-arret", { hasText: titre });
  const ligneArret = async (titre) => (await arretCircuit(titre).locator(".circuit-detail").innerText()).trim();
  const pastilleArret = async (titre) => {
    const p = arretCircuit(titre).locator(".circuit-compte");
    return (await p.count()) ? Number((await p.innerText()).trim()) : 0;
  };
  const sommeDevant = (texte, noms) =>
    (texte.match(new RegExp(`\\d+(?= (?:${noms})\\b)`, "g")) ?? []).reduce((n, x) => n + Number(x), 0);
  const ligneVerifier = await ligneArret("Vérifier");
  assert.match(ligneVerifier, /^(\d+ questions?( et \d+ fiches?)?|\d+ fiches?|Rien) à vérifier · (\d+ (questions? )?validées?|aucune( question)? validée)$/);
  assert.equal(sommeDevant(ligneVerifier.split(" · ")[0], "questions?|fiches?"), await pastilleArret("Vérifier"), "Vérifier : la ligne détaille sa pastille");
  const ligneViser = await ligneArret("Viser");
  assert.match(ligneViser, /^(Aucun rapport en attente|\d+ (rapports? à viser|verdicts? à arbitrer)( · \d+ verdicts? à arbitrer)?)$/);
  assert.equal(sommeDevant(ligneViser, "rapports?|verdicts?"), await pastilleArret("Viser"), "Viser : la ligne détaille sa pastille");
  const ligneSuivre = await ligneArret("Suivre");
  assert.match(ligneSuivre, /^(Aucun signalement ouvert|\d+ (signalements? ouverts?|quiz de plus de \d+ mois)( · \d+ quiz de plus de \d+ mois)?)$/);
  assert.equal(sommeDevant(ligneSuivre, "signalements?|quiz"), await pastilleArret("Suivre"), "Suivre : la ligne détaille sa pastille");
  assert.match(await ligneArret("Déposer"), /^(\d+ modules? sans question|Chaque module a des questions)$/);
  assert.match(await ligneArret("Publier"), /^(Aucun module en brouillon|\d+ modules? en brouillon)$/);
  const [, evaluables, auProgramme] = (await ligneArret("Former")).match(/^(\d+) modules? évaluables? sur (\d+)$/) ?? [];
  assert.ok(auProgramme && Number(evaluables) <= Number(auProgramme), "Former : modules évaluables sur modules au programme");
  assert.deepEqual(
    (await page.locator(".a-cote a").allInnerTexts()).map((t) => t.trim()),
    ["Codes d'accès", "Squelette", "Réglages", "Repères"],
    "à côté du circuit",
  );
  assert.equal(await page.locator(".bandeau-titre").getAttribute("href"), "/accueil", "le bandeau ramène à l'accueil");
  // Les logos aussi (02/10/2026, demande directe) : celui de gauche, un vrai lien nommé ; le monogramme de
  // droite, au clic seulement, hors tabulation et tu au lecteur d'écran.
  await page.goto(BASE + "/admin/personnel");
  await page.getByRole("link", { name: /^Hôpitaux de Vendée\b.*Pharmacotechnie.*— accueil$/ }).click();
  await page.waitForURL((u) => new URL(u).pathname === "/accueil");
  assert.equal(await page.locator("a.logo-fin").getAttribute("tabindex"), "-1", "monogramme : hors tabulation");
  assert.equal(await page.locator("a.logo-fin").getAttribute("aria-hidden"), "true", "monogramme : tu au lecteur d'écran");
  await page.goto(BASE + "/admin/signalements");
  await page.locator("a.logo-fin").click();
  await page.waitForURL((u) => new URL(u).pathname === "/accueil");
  await page.setViewportSize({ width: 390, height: 844 });
  // Sur téléphone, le titre quitte l'en-tête : les logos restent, et ramènent à l'accueil.
  await page.goto(BASE + "/admin/personnel");
  assert.ok(!(await page.locator(".bandeau-titre").isVisible()), "téléphone : le titre quitte l'en-tête");
  await page.locator("a.logos").click();
  await page.waitForURL((u) => new URL(u).pathname === "/accueil");
  assert.equal(
    await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth),
    0,
    "accueil sans défilement horizontal à 390 px",
  );
  await page.setViewportSize({ width: 1280, height: 900 });
  await page.goto(BASE + "/accueil");
  await ok("accueil de l'administration (question 113) : À viser, quatre chiffres sur 30 jours, Tous les tests, phrase d'habilitation, stockage et conservation dans Réglages ; le circuit replié en six arrêts, mêmes comptes que « À faire », chaque ligne nommant ce que compte sa pastille, à côté du circuit, sans débord à 390 px ; les logos y ramènent, sur poste comme sur téléphone");
  await page.click("details.accueil-repli > summary");
  await page.locator(".circuit-arret", { hasText: "Vérifier" }).locator("a.circuit-lien").click();
  await page.waitForURL(/\/admin\/questions\?statut=a_verifier$/);
  assert.equal(await bascule.locator("a[aria-current=true]").innerText(), "Arborescence", "l'arrêt « Vérifier » ouvre l'arborescence");
  assert.equal(await page.locator("form.filtres select[name=statut]").inputValue(), "a_verifier", "filtre « à vérifier » gardé");
  assert.ok((await page.locator("details.arbo-question").count()) >= 1, "les questions à vérifier sont dans l'arbre");
  assert.equal(await page.locator("details.arbo-noeud[open]").count(), 0, "sous le filtre aussi, tout est replié");
  assert.ok(
    (await page.locator("details.arbo-filiere > summary .arbo-affichees").allTextContents()).every((t) => /^\d+ questions? affichées?$/.test(t)),
    "chaque filière dit combien de questions elle montre",
  );
  await page.keyboard.press("Control+k");
  await page.waitForSelector(".acces-rapide--ouvert");
  assert.equal(
    await page.locator('a.ar-item:has(.ar-libelle:text-is("Questions et fiches à vérifier"))').getAttribute("href"),
    "/admin/questions?statut=a_verifier",
    "l'accès rapide ouvre l'arborescence",
  );
  await page.keyboard.press("Escape");
  await page.waitForSelector(".acces-rapide", { state: "hidden" });
  await page.goto(BASE + "/admin/questions");
  await page.waitForSelector("section.arborescence");
  assert.equal(await page.locator("section.arbre").count(), 0, "la couverture laisse place à l'arborescence");
  assert.ok((await page.locator("details.arbo-filiere").count()) >= 2, "tronc commun et filières");
  assert.equal(await page.locator("details.arbo-noeud[open]").count(), 0, "par défaut, tout est replié, filières comprises");
  await page.click("section.arborescence a:has-text('Tout déplier')");
  await page.waitForURL(/plis=tout/);
  assert.equal(await page.locator("details.arbo-module:not([open])").count(), 0, "Tout déplier ouvre jusqu'aux modules");
  assert.equal(await page.locator("details.arbo-question[open]").count(), 0, "une question ne s'ouvre qu'à la demande");
  assert.ok(
    (await page.locator(".arbo-liens", { hasText: "figure aussi sous" }).count()) >= 2,
    "un module rattaché à deux niveaux figure sous chacun et le dit",
  );
  await page.click("section.arborescence a:has-text('Tout replier')");
  await page.waitForURL(/plis=aucun/);
  assert.equal(await page.locator("details.arbo-noeud[open]").count(), 0, "Tout replier");
  // Dépli à la main, puis dépôt d'une question depuis la branche du module.
  const ID_BRANCHE = "#arb-_2a__2f_N1a_2f_comportement-zac";
  await page.locator("#arb-_2a_ > summary").click();
  await page.locator("#arb-_2a__2f_N1a > summary").click();
  await page.locator(`${ID_BRANCHE} > summary`).click();
  await page.locator(`${ID_BRANCHE} a:has-text('Nouvelle question ici')`).click();
  await page.waitForURL(/\/admin\/questions\/nouvelle\?module=comportement-zac&retour=/);
  assert.match(
    await page.locator("p.fil a:has-text('Banque de questions')").getAttribute("href"),
    /vue=arbre/,
    "le fil d'Ariane ramène à l'arborescence",
  );
  const ENONCE_ARBRE = `Question déposée depuis l'arborescence (${Date.now()}) ?`;
  await page.fill("textarea[name=enonce]", ENONCE_ARBRE);
  const champsA = page.locator(".proposition--editeur input[type=text]");
  await champsA.nth(0).fill("Oui");
  await champsA.nth(1).fill("Non");
  await page.locator(".proposition--editeur input[type=checkbox]").nth(0).check();
  await page.click("button:has-text('Créer la question')");
  await page.waitForURL(/vue=arbre.*ok=creee/);
  await page.waitForSelector("text=Question créée.");
  /** La branche du geste : rouverte, avec le focus, et en vue. */
  const brancheRevue = async (selecteur, message) => {
    await page.waitForFunction(
      (s) => {
        const n = document.querySelector(s);
        if (!n || !n.open) return false;
        const haut = n.getBoundingClientRect().top;
        return document.activeElement === n.querySelector(":scope > summary") && haut >= 0 && haut < window.innerHeight;
      },
      selecteur,
      { timeout: 5000 },
    ).catch(() => assert.fail(message));
  };
  await brancheRevue(ID_BRANCHE, "après création, la branche du module est rouverte et en vue");
  const noeudArbre = page.locator("details.arbo-question", { hasText: ENONCE_ARBRE });
  assert.equal(await noeudArbre.count(), 1, "la question créée est dans sa branche");
  const idNoeud = `#${await noeudArbre.getAttribute("id")}`;
  await noeudArbre.locator(":scope > summary").click();
  await Promise.all([
    page.waitForResponse((r) => r.request().method() === "POST" && r.status() === 303),
    noeudArbre.locator("button:has-text('Valider')").click(),
  ]);
  await page.locator(`${idNoeud} > summary .etiquette:text-is('Validée')`).waitFor();
  await brancheRevue(idNoeud, "après Valider, la question est rouverte et en vue");
  await page.locator(`${idNoeud} a:has-text('Modifier')`).click();
  await page.waitForURL(/\/admin\/questions\/q-.*retour=/);
  await page.fill("textarea[name=enonce]", ENONCE_ARBRE.replace("?", "(modifiée) ?"));
  await page.click("button:has-text('Enregistrer les modifications')");
  await page.waitForURL(/vue=arbre.*ok=modifiee/);
  await page.locator(`${idNoeud} > summary .etiquette:text-is('À vérifier')`).waitFor();
  await brancheRevue(idNoeud, "après Modifier, la question est rouverte et en vue");
  await Promise.all([
    page.waitForResponse((r) => r.request().method() === "POST" && r.status() === 303),
    page.locator(`${idNoeud} button:has-text('Retirer')`).click(),
  ]);
  await page.locator(`${idNoeud} > summary .etiquette:text-is('Retirée')`).waitFor();
  await brancheRevue(idNoeud, "après Retirer, la question est rouverte et en vue");
  await Promise.all([
    page.waitForResponse((r) => r.request().method() === "POST" && r.status() === 303),
    page.locator(`${idNoeud} button:has-text('Supprimer')`).click(),
  ]);
  await page.locator(idNoeud).waitFor({ state: "detached" });
  await brancheRevue(ID_BRANCHE, "après Supprimer, la branche du module est rouverte et en vue");
  // Un filtre garde la vue et réduit l'arbre aux branches qui portent des questions retenues.
  await page.selectOption("form.filtres select[name=statut]", "valide");
  await page.click("form.filtres button:has-text('Filtrer')");
  await page.waitForURL(/vue=arbre.*statut=valide/);
  const affichees = await page.locator("details.arbo-module > summary .arbo-affichees").allTextContents();
  assert.ok(affichees.length >= 1 && affichees.every((t) => /^\d+ questions? affichées?$/.test(t)), "décompte des questions retenues");
  const statutsRestants = await page.locator("details.arbo-question > summary .etiquette:nth-child(2)").allTextContents();
  assert.ok(statutsRestants.length >= 1 && statutsRestants.every((t) => t === "Validée"), "seules les questions validées restent");
  // Téléphone : quatre étages sans défilement horizontal.
  await page.setViewportSize({ width: 360, height: 780 });
  await page.goto(BASE + "/admin/questions?vue=arbre&plis=tout");
  await page.locator("details.arbo-question").first().locator(":scope > summary").click();
  assert.equal(
    await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth),
    0,
    "arborescence dépliée sans défilement horizontal à 360 px",
  );
  await page.setViewportSize({ width: 1280, height: 900 });
  await rebrancher(codeTuteur);
  await ok("banque en arborescence : vue par défaut, repliée, bascule vers la liste, Tout déplier / Tout replier, module rattaché à deux niveaux signalé, filtres gardés, créer, valider, modifier, retirer et supprimer ramènent à la branche, rouverte, en vue et avec le focus ; rien ne déborde à 360 px");

  // 14a ter bis. gestes en lot (02/10/2026, questions 88 et 89, choix a) : cases dans l'arborescence et la
  //              liste, « Tout sélectionner », case d'un module, Maj + clic ; chaque geste s'ouvre dans une
  //              fenêtre qui dit l'effet avant d'appliquer — classer, poser aussi dans, retirer d'un module,
  //              niveau, statut. Une validée modifiée repasse « à vérifier » et celui qui agit devient l'auteur
  //              courant ; valider en lot suit les quatre yeux question par question ; chaque question changée
  //              va au journal ; le tutorat agit aussi ; sur téléphone, « Actions… » ouvre la liste des gestes.
  //              Lot 2 : recherche, puces, « Plus de filtres et tri », menu. Question 90 : journal filtré par
  //              action, période et question, et lu page après page. Les trois questions sont supprimées à la fin.
  await rebrancher(codeAdmin);
  const JETON_LOT = `lot${Date.now()}`;
  const ENONCES_LOT = [1, 2, 3].map((i) => `Question à reclasser ${i} (${JETON_LOT}) ?`);
  for (const enonce of ENONCES_LOT) {
    await page.goto(BASE + "/admin/questions/nouvelle?module=comportement-zac");
    await page.fill("textarea[name=enonce]", enonce);
    const champsLot = page.locator(".proposition--editeur input[type=text]");
    await champsLot.nth(0).fill("Oui");
    await champsLot.nth(1).fill("Non");
    await page.locator(".proposition--editeur input[type=checkbox]").nth(0).check();
    await page.click("button:has-text('Créer la question')");
    await page.waitForURL(/ok=creee/);
  }
  await page.goto(BASE + "/admin/questions?vue=liste&module=comportement-zac&statut=a_verifier");
  await Promise.all([
    page.waitForResponse((r) => r.request().method() === "POST" && r.status() === 303),
    page.locator(".question-ligne", { hasText: ENONCES_LOT[0] }).locator("form button:has-text('Valider')").click(),
  ]);
  await page.goto(BASE + "/admin/questions?vue=liste&module=comportement-zac");
  const idsLot = [];
  for (const enonce of ENONCES_LOT) {
    idsLot.push(await page.locator(".question-ligne", { hasText: enonce }).locator("input.case-question").getAttribute("value"));
  }
  assert.ok(idsLot.every((id) => /^q-/.test(id)), "une case par question dans la liste, à son identifiant");
  // Arborescence du module : rien de coché, pas de barre.
  await page.goto(BASE + "/admin/questions?module=comportement-zac");
  const barre = page.locator(".barre-selection");
  const fenetreLot = page.locator("dialog.fenetre-lot");
  const compteBarre = (n) => barre.locator(".barre-selection-compte", { hasText: new RegExp(`^${n} sélectionnées?$`) });
  assert.equal(await barre.isVisible(), false, "rien de sélectionné : pas de barre d'actions");
  const afficheesLot = await page.evaluate(() => new Set([...document.querySelectorAll("input.case-question")].map((c) => c.value)).size);
  // Le compte est attendu, pas lu une fois : la page le corrige après son chargement (02/10/2026).
  await page.locator(".case-tout", { hasText: new RegExp(`Tout sélectionner \\(${afficheesLot} affichées?\\)`) }).waitFor();
  await page.locator(".case-tout input").check();
  await compteBarre(afficheesLot).waitFor();
  await barre.locator("button:has-text('Désélectionner')").click();
  await barre.waitFor({ state: "hidden" });
  // Case du module : ses questions affichées, chacune une fois. L'arbre est replié, filtre compris (question 91) :
  // on ouvre la branche du module, qui reste ouverte le temps de la session, retour sur la page compris.
  const BRANCHE_LOT = "arb-_2a__2f_N1a_2f_comportement-zac";
  await page.locator("#arb-_2a_ > summary").click();
  await page.locator("#arb-_2a__2f_N1a > summary").click();
  await page.locator(`#${BRANCHE_LOT} > summary`).click();
  await page.goto(BASE + "/admin/questions?module=comportement-zac");
  await page.locator(`#${BRANCHE_LOT}[open]`).waitFor();
  assert.equal(await page.locator("#arb-_2a__2f_N1a[open]").count(), 1, "la branche ouverte le reste au retour sur la page");
  await ok("arborescence repliée, filtre compris ; une branche ouverte le reste pendant la session (question 91)");
  const dansModule = await page.evaluate(
    (b) => new Set([...document.querySelectorAll(`#${b} input.case-question`)].map((c) => c.value)).size,
    BRANCHE_LOT,
  );
  await page.locator(`input.case-module[data-branche='${BRANCHE_LOT}']`).check();
  await compteBarre(dansModule).waitFor();
  await page.locator(`input.case-module[data-branche='${BRANCHE_LOT}']`).uncheck();
  await barre.waitFor({ state: "hidden" });
  // Maj + clic : la plage entre deux cases.
  const caseLot = (id) => page.locator(`input.case-question[value='${id}']`).first();
  await caseLot(idsLot[0]).click();
  await caseLot(idsLot[2]).click({ modifiers: ["Shift"] });
  await compteBarre(3).waitFor();
  assert.equal(await caseLot(idsLot[1]).isChecked(), true, "Maj + clic coche la question du milieu");
  /** Ouvre la fenêtre d'un geste depuis la barre ; l'effet y est dit avant d'appliquer. */
  const ouvrirGeste = async (libelle) => {
    await barre.locator(".barre-selection-gestes button", { hasText: libelle }).click();
    await fenetreLot.waitFor();
  };
  /** L'effet annoncé, attendu jusqu'à ce qu'il soit celui-là : la fenêtre le recalcule à chaque choix. */
  const effetLot = async (attendu) => {
    const effet = fenetreLot.locator(".fenetre-lot-effet");
    const correspond = (t) => (attendu instanceof RegExp ? attendu.test(t) : t === attendu);
    for (let i = 0; i < 50 && !correspond((await effet.innerText()).trim()); i++) await page.waitForTimeout(100);
    const texte = (await effet.innerText()).trim();
    if (attendu instanceof RegExp) assert.match(texte, attendu, "effet annoncé");
    else assert.equal(texte, attendu, "effet annoncé");
    return texte;
  };
  const boutonAppliquer = fenetreLot.locator("button:has-text('Appliquer')");
  /** Applique le geste ; la banque revient avec le bilan, la sélection vide. */
  const appliquerLot = async () => {
    const avant = page.url();
    await Promise.all([page.waitForURL((u) => u.href !== avant && /ok=lot/.test(u.href)), boutonAppliquer.click()]);
    await barre.waitFor({ state: "hidden" });
    return (await page.locator(".encart--ok").first().innerText()).trim();
  };
  // Classer.
  await ouvrirGeste("Classer dans un module");
  await fenetreLot.locator("select[name=module]").selectOption("critere-b1-02");
  const annonce = await effetLot(/^Classer 3 questions dans « B1-02 — /);
  assert.match(annonce, /^Classer 3 questions dans « B1-02 — /, "nombre et module annoncés");
  assert.match(annonce, /1 validée repassera « à vérifier »/, "la validée est annoncée");
  assert.match(annonce, /Vous deviendrez l'auteur courant des questions déplacées\./);
  await fenetreLot.locator("button", { hasText: /^Appliquer à 3 questions$/ }).waitFor();
  assert.match(await appliquerLot(), /^3 questions classées dans « B1-02 — .+ »\. 1 validée repasse « à vérifier »\.$/);
  await page.goto(BASE + "/admin/questions?vue=liste&module=critere-b1-02");
  for (const enonce of ENONCES_LOT) {
    await page.locator(".question-ligne", { hasText: enonce }).waitFor();
  }
  assert.equal(
    await page.locator(".question-ligne", { hasText: ENONCES_LOT[0] }).locator(".etiquette:text-is('À vérifier')").count(),
    1,
    "la validée reclassée repasse à vérifier",
  );
  await page.goto(BASE + "/admin/questions?vue=liste&module=comportement-zac");
  for (const enonce of ENONCES_LOT) {
    assert.equal(await page.locator(".question-ligne", { hasText: enonce }).count(), 0, "plus dans le module d'origine");
  }
  // Le tutorat classe aussi, depuis la liste ; une question déjà dans le module ne bouge pas.
  await rebrancher(codeTuteur);
  await page.goto(BASE + "/admin/questions?vue=liste&module=critere-b1-02");
  await page.locator(`input.case-question[value='${idsLot[1]}']`).check();
  await page.locator(`input.case-question[value='${idsLot[2]}']`).check();
  await compteBarre(2).waitFor();
  await ouvrirGeste("Classer dans un module");
  await fenetreLot.locator("select[name=module]").selectOption("critere-b1-02");
  await effetLot(/^Rien à classer : les questions choisies sont déjà dans « B1-02 — /);
  assert.equal(await boutonAppliquer.isDisabled(), true, "rien à classer : rien à appliquer");
  await fenetreLot.locator("select[name=module]").selectOption("comportement-zac");
  assert.match(await appliquerLot(), /^2 questions classées dans « B1-01 — /);

  // Lot 2 : la recherche trouve les trois, où qu'elles soient, sans tenir compte de la casse ; une puce la dit.
  await rebrancher(codeAdmin);
  await page.goto(BASE + "/admin/questions?vue=liste");
  await page.fill("form.filtres input[name=q]", JETON_LOT.toUpperCase());
  await page.click("form.filtres button:has-text('Filtrer')");
  await page.waitForURL(new RegExp(`q=${JETON_LOT.toUpperCase()}`));
  assert.equal(await page.locator(".question-ligne").count(), 3, "trois questions trouvées par un mot de l'énoncé");
  await page.locator(".puce", { hasText: `Recherche : « ${JETON_LOT.toUpperCase()} »` }).waitFor();
  const adresseJeton = page.url();
  const cocherLot = async (ids) => {
    for (const id of ids) await page.locator(`input.case-question[value='${id}']`).check();
    await compteBarre(ids.length).waitFor();
  };
  // Poser aussi dans deux modules, cherchés par leur code dans la fenêtre.
  await cocherLot(idsLot);
  await ouvrirGeste("Poser aussi dans");
  await fenetreLot.locator("input[type=search]").fill("B4-02");
  await fenetreLot.locator("input[name=modules][value=critere-b4-02]").check();
  await fenetreLot.locator("input[type=search]").fill("b6-02");
  await fenetreLot.locator("input[name=modules][value=critere-b6-02]").check();
  // Entrée dans la recherche cherche, elle n'applique pas le geste.
  const avantEntree = page.url();
  await fenetreLot.locator("input[type=search]").press("Enter");
  await page.waitForTimeout(300);
  assert.equal(page.url(), avantEntree, "Entrée n'applique pas le geste");
  assert.equal(await fenetreLot.isVisible(), true, "la fenêtre reste ouverte");
  await fenetreLot.locator("input[type=search]").fill("");
  await effetLot(
    "Poser 3 questions aussi dans 2 modules : 6 rattachements nouveaux. Chacune reste dans son module d'origine. Vous deviendrez l'auteur courant des questions modifiées.",
  );
  assert.equal(await appliquerLot(), "3 questions posées aussi dans 2 modules (6 rattachements ajoutés).");
  await page.goto(BASE + `/admin/questions?vue=liste&module=critere-b4-02&q=${JETON_LOT}`);
  assert.equal(await page.locator(".question-ligne .etiquette:text-is('Aussi posée ici')").count(), 3, "posées aussi dans B4-02");
  // Retirer d'un module : seuls ceux où l'une d'elles est aussi posée sont proposés.
  await page.goto(adresseJeton);
  await cocherLot(idsLot);
  await ouvrirGeste("Retirer d'un module");
  assert.deepEqual(
    (await fenetreLot.locator("select[name=module] option").evaluateAll((o) => o.map((x) => x.value))).filter(Boolean).sort(),
    ["critere-b4-02", "critere-b6-02"],
    "les modules où elles sont aussi posées",
  );
  await fenetreLot.locator("select[name=module]").selectOption("critere-b6-02");
  await effetLot(
    /^Retirer « B6-02 — .+ » de 3 questions, qui y sont aussi posées\. Vous deviendrez l'auteur courant des questions modifiées\.$/,
  );
  assert.match(await appliquerLot(), /^« B6-02 — .+ » retiré de 3 questions\.$/);
  await page.goto(BASE + `/admin/questions?vue=liste&module=critere-b6-02&q=${JETON_LOT}`);
  assert.equal(await page.locator(".question-ligne").count(), 0, "plus posées dans B6-02");
  // Niveau, posé par l'administration.
  await page.goto(adresseJeton);
  await cocherLot(idsLot);
  await ouvrirGeste("Niveau");
  await fenetreLot.locator("input[name=niveau][value=initial]").check();
  await effetLot(/^Mettre 3 questions au niveau « .+ »\. Vous deviendrez l'auteur courant des questions modifiées\.$/);
  assert.match(await appliquerLot(), /^3 questions mises au niveau « .+ »\.$/);
  assert.equal(await page.locator(".question-ligne .etiquette:text-is('Niveau à préciser')").count(), 0, "le niveau est posé");
  // Le tutorat change le niveau de deux d'entre elles : il en devient l'auteur courant.
  await rebrancher(codeTuteur);
  await page.goto(adresseJeton);
  await cocherLot([idsLot[1], idsLot[2]]);
  await ouvrirGeste("Niveau");
  await fenetreLot.locator("input[name=niveau][value=intermediaire]").check();
  assert.match(await appliquerLot(), /^2 questions mises au niveau « .+ »\.$/);
  // Valider en lot : les quatre yeux question par question — la sienne est refusée, l'autre validée.
  await cocherLot(idsLot);
  await ouvrirGeste("Statut");
  await fenetreLot.locator("input[name=statut][value=valide]").check();
  await effetLot(
    "Valider 1 question : elle entrera dans les tirages. 2 refusées : vous en êtes l'auteur courant, un autre code doit les valider (règle des quatre yeux).",
  );
  assert.equal(await appliquerLot(), "1 question validée. 2 refusées : un autre code que leur auteur courant doit les valider.");
  // L'administration valide les deux autres, puis une des siennes, tracée « par son auteur ».
  await rebrancher(codeAdmin);
  await page.goto(adresseJeton);
  await cocherLot(idsLot);
  await ouvrirGeste("Statut");
  await fenetreLot.locator("input[name=statut][value=valide]").check();
  await effetLot("Valider 2 questions : elles entreront dans les tirages. 1 l'est déjà : inchangée.");
  assert.equal(await appliquerLot(), "2 questions validées.");
  await cocherLot([idsLot[2]]);
  await ouvrirGeste("Niveau");
  await fenetreLot.locator("input[name=niveau][value=avance]").check();
  await effetLot(
    /^Mettre 1 question au niveau « .+ »\. 1 validée repassera « à vérifier »\. Vous deviendrez l'auteur courant de la question modifiée\.$/,
  );
  assert.match(await appliquerLot(), /^1 question mise au niveau « .+ »\. 1 validée repasse « à vérifier »\.$/);
  await cocherLot([idsLot[2]]);
  await ouvrirGeste("Statut");
  await fenetreLot.locator("input[name=statut][value=valide]").check();
  await effetLot(
    "Valider 1 question : elle entrera dans les tirages. Vous en êtes l'auteur courant : validation tracée « validée par son auteur ».",
  );
  assert.equal(await appliquerLot(), "1 question validée, dont 1 par son auteur.");
  await page
    .locator(".question-ligne", { hasText: ENONCES_LOT[2] })
    .locator(".etiquette:text-is('Validée par son auteur')")
    .waitFor();
  // Remettre à vérifier, puis retirer, en lot.
  await cocherLot(idsLot);
  await ouvrirGeste("Statut");
  await fenetreLot.locator("input[name=statut][value=a_verifier]").check();
  await effetLot("Remettre 3 questions « à vérifier ». 3 validées sortent des tirages jusqu'à leur revalidation.");
  assert.equal(await appliquerLot(), "3 questions remises « à vérifier ». 3 validées sortent des tirages.");
  await cocherLot(idsLot);
  await ouvrirGeste("Statut");
  await fenetreLot.locator("input[name=statut][value=retire]").check();
  assert.equal(await appliquerLot(), "3 questions retirées.");
  assert.equal(await page.locator(".question-ligne .etiquette:text-is('Retirée')").count(), 3);
  // Chaque question changée, et chaque validation refusée, a sa ligne au journal.
  await page.goto(BASE + "/admin/journal");
  for (const [action, minimum] of [
    ["reclassement-question", 3],
    ["rattachement-question:ajout", 3],
    ["rattachement-question:retrait", 3],
    ["niveau-question", 3],
    ["statut-question:refus-quatre-yeux", 2],
    ["statut-question:valide-par-auteur", 1],
    ["statut-question:retire", 3],
  ]) {
    assert.ok((await page.locator(`code:text-is('${action}')`).count()) >= minimum, `journal : ${action}`);
  }
  // Question 90 (choix a) : le journal se filtre — par action, par période à l'heure de Paris, par question depuis
  // la banque — et se lit au-delà des 300 dernières lignes, page après page.
  await page.selectOption("form.filtres-journal select[name=action]", "niveau-question");
  await page.click("form.filtres-journal button:has-text('Filtrer')");
  await page.waitForURL(/\/admin\/journal\?action=niveau-question/);
  const actionsRetenues = await page.locator("table.tableau tbody code").allInnerTexts();
  assert.ok(actionsRetenues.length >= 3 && actionsRetenues.every((a) => a === "niveau-question"), "filtre par action");
  await page.locator(".filtres-journal .legende[role=status]", { hasText: /^\d+ lignes? retenues?/ }).waitFor();
  const jourParis = new Intl.DateTimeFormat("en-CA", { timeZone: "Europe/Paris" }).format(new Date());
  await page.goto(BASE + `/admin/journal?action=niveau-question&du=${jourParis}&au=${jourParis}`);
  assert.ok((await page.locator("table.tableau tbody code").count()) >= 3, "filtre par jour, à l'heure de Paris");
  await page.goto(BASE + "/admin/journal?du=2000-01-01&au=2000-12-31");
  await page.locator(".etat-vide", { hasText: "Aucune ligne pour ces filtres :" }).waitFor();
  assert.equal(await page.locator("table.tableau-journal").count(), 0, "question 184 : journal filtré à vide, sans en-têtes");
  await page.click("form.filtres-journal a:has-text('Tout effacer')");
  await page.waitForURL(/\/admin\/journal$/);
  await page.goto(adresseJeton);
  await page.locator(".question-ligne", { hasText: ENONCES_LOT[0] }).locator("a.lien-journal").click();
  await page.waitForURL(new RegExp(`/admin/journal\\?cible=${idsLot[0]}$`));
  const ciblesRetenues = (await page.locator("table.tableau tbody td:nth-child(4)").allInnerTexts()).map((c) => c.trim());
  assert.ok(ciblesRetenues.length >= 6 && ciblesRetenues.every((c) => c === idsLot[0]), "par question : ses lignes, elles seules");
  // Une action du tableau filtre sur elle, la question gardée.
  // Question 185 : l'action se lit en mots, son code en légende dans la même cellule.
  await page.locator("table.tableau tbody tr:has(code:text-is('niveau-question')) td:nth-child(3) > a").first().click();
  await page.waitForURL(/cible=.*action=|action=.*cible=/);
  assert.ok((await page.locator("table.tableau tbody tr").count()) >= 1, "action et question ensemble");
  await page.goto(BASE + "/admin/journal");
  const totalJournal = Number(/^(\d+) lignes?/.exec((await page.locator(".filtres-journal .legende[role=status]").innerText()).trim())[1]);
  if (totalJournal > 300) {
    assert.equal(await page.locator("table.tableau tbody tr").count(), 300, "300 lignes par page");
    await page.click(".pages-journal a:has-text('Lignes plus anciennes')");
    await page.waitForURL(/\?avant=\d+$/);
    const suivantes = await page.locator("table.tableau tbody tr").count();
    assert.ok(suivantes >= 1 && suivantes <= 300, "la page suivante continue le journal");
    await page.locator(".pages-journal a:has-text('Les plus récentes')").waitFor();
    console.log(`journal : ${totalJournal} lignes, page suivante lue (${suivantes} lignes)`);
  } else {
    console.log(`journal : ${totalJournal} lignes, une seule page`);
  }
  // Téléphone : « Actions… » ouvre la liste des gestes ; la barre et la fenêtre tiennent dans l'écran.
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto(adresseJeton);
  await cocherLot([idsLot[1]]);
  const cadreBarre = await barre.boundingBox();
  assert.ok(cadreBarre && cadreBarre.x >= 0 && cadreBarre.x + cadreBarre.width <= 390 && cadreBarre.y + cadreBarre.height <= 844, "barre dans l'écran à 390 px");
  assert.equal(await barre.locator(".barre-selection-gestes").isVisible(), false, "téléphone : un seul bouton pour les gestes");
  await barre.locator("button:has-text('Actions…')").click();
  await fenetreLot.waitFor();
  assert.equal(await fenetreLot.locator(".fenetre-lot-menu button").count(), 5, "les cinq gestes");
  await fenetreLot.locator(".fenetre-lot-menu button", { hasText: /^Niveau/ }).click();
  await fenetreLot.locator("input[name=niveau][value=initial]").waitFor();
  const cadreFenetre = await fenetreLot.boundingBox();
  assert.ok(
    cadreFenetre && cadreFenetre.x >= 0 && cadreFenetre.x + cadreFenetre.width <= 390 && cadreFenetre.y >= 0 && cadreFenetre.y + cadreFenetre.height <= 844.5,
    "fenêtre dans l'écran à 390 px",
  );
  assert.equal(await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth), 0, "sans défilement horizontal à 390 px");
  await fenetreLot.locator("button:has-text('Annuler')").click();
  await fenetreLot.waitFor({ state: "hidden" });
  await page.setViewportSize({ width: 1280, height: 900 });
  // Lot 2 : en-tête resserré, « Plus de filtres et tri », puces, tri, « Tout effacer », menu.
  await page.goto(BASE + "/admin/questions?vue=liste&tri=enonce&signalees=1");
  assert.equal(await page.locator(".panneau-titre .actions a").count(), 2, "en-tête : deux actions, le reste au menu");
  assert.equal((await page.locator(".filtres-plus .filtres-nb").innerText()).trim(), "2", "deux filtres repliés actifs");
  await page.locator(".puce", { hasText: "Signalées" }).waitFor();
  await page.locator(".puce", { hasText: "Tri : énoncé, de A à Z" }).waitFor();
  for (const ligne of await page.locator(".question-ligne").all()) {
    assert.ok((await ligne.locator(".etiquette", { hasText: "signalement" }).count()) === 1, "seulement des questions signalées");
  }
  await page.click(".puce:has-text('Signalées')");
  await page.waitForURL((u) => !/signalees=/.test(u.href) && /tri=enonce/.test(u.href));
  let modulesTries = 0;
  for (const section of await page.locator("section.section[id^='liste-']").all()) {
    const enonces = await section.locator(".question-enonce").allInnerTexts();
    if (enonces.length >= 2) modulesTries++;
    assert.deepEqual(
      enonces,
      [...enonces].sort((a, b) => a.localeCompare(b, "fr", { sensitivity: "base", numeric: true })),
      "énoncés triés de A à Z dans chaque module",
    );
  }
  assert.ok(modulesTries >= 1, "au moins un module à plusieurs questions, trié");
  // Dépôt : un dépôt encore en banque, ses questions seulement, son nombre dit dans la liste.
  await page.goto(BASE + "/admin/questions?vue=liste");
  await page.locator(".filtres-plus > summary").click();
  const optionDepot = page.locator("select[name=depot] option:not([value='']):not([value=aucun])").first();
  if ((await optionDepot.count()) === 1) {
    const nDepot = Number(/\((\d+)\)$/.exec((await optionDepot.innerText()).trim())[1]);
    await page.selectOption("select[name=depot]", await optionDepot.getAttribute("value"));
    await page.click("form.filtres button:has-text('Filtrer')");
    await page.waitForURL(/depot=dep-/);
    assert.equal(await page.locator(".question-ligne").count(), nDepot, "le filtre « Dépôt » retient les questions du dépôt");
    await page.locator(".puce", { hasText: "Dépôt du " }).waitFor();
  }
  await page.goto(BASE + `/admin/questions?vue=liste&statut=retire&q=${JETON_LOT}`);
  await page.click("a.puces-effacer");
  await page.waitForURL(/\/admin\/questions\?vue=liste$/);
  assert.equal(
    await page.locator("#volet-principal a[href='/admin/questions?statut=a_verifier']", { hasText: "À vérifier" }).count(),
    1,
    "menu : « À vérifier »",
  );
  assert.equal(
    await page.locator("#volet-principal a[href='/admin/questions?signalees=1']", { hasText: "Signalées" }).count(),
    0,
    "menu de l'administration : « Signalées » ne reste que dans la recherche (question 128)",
  );
  // Remise en ordre : les trois questions supprimées.
  for (const enonce of ENONCES_LOT) {
    await page.goto(adresseJeton);
    await Promise.all([
      page.waitForResponse((r) => r.request().method() === "POST" && r.status() === 303),
      page.locator(".question-ligne", { hasText: enonce }).locator("form button:has-text('Supprimer')").click(),
    ]);
  }
  await ok("gestes en lot (questions 88 et 89, choix a) : cases dans l'arborescence et la liste, tout sélectionner, case de module, Maj + clic ; classer, poser aussi dans, retirer d'un module, niveau et statut annoncés avant d'appliquer, validée modifiée repassée à vérifier, quatre yeux question par question, validation par son auteur tracée, journalisés ; tutorat compris ; « Actions… » et fenêtre dans l'écran à 390 px ; recherche, puces, plus de filtres, tri, dépôt et menu (lot 2) ; journal filtré par action, jour, question, et page suivante (question 90)");

  // 14a quater. une question dans plusieurs blocs et plusieurs profils (question 74, choix c) : créée
  //             dans comportement-zac (bloc 1, tronc commun), aussi posée dans un module du bloc 4
  //             (chimiothérapie) et un du bloc 6 (préparatoire), étiquetée bloc 7 et filière
  //             Chimiothérapie. Elle figure sous ses trois modules, se filtre par bloc et par filière,
  //             entre dans le tirage de chaque module, n'est tirée que pour la filière cochée, et le
  //             serveur refuse de la corriger pour une autre. Supprimée à la fin : la suite garde ses comptes.
  await rebrancher(codeAdmin);
  const ENONCE_74 = `Question posée dans trois modules (${Date.now()}) ?`;
  await page.goto(BASE + "/admin/questions/nouvelle?module=comportement-zac");
  await page.fill("textarea[name=enonce]", ENONCE_74);
  const champs74 = page.locator(".proposition--editeur input[type=text]");
  await champs74.nth(0).fill("Oui");
  await champs74.nth(1).fill("Non");
  await page.locator(".proposition--editeur input[type=checkbox]").nth(0).check();
  await page.fill("textarea[name=justification]", "Question commune à trois critères.");
  await page.locator("summary", { hasText: "Aussi posée dans d'autres modules" }).click();
  assert.equal(
    await page.locator("input[name=aussiDans][value=comportement-zac]").isDisabled(),
    true,
    "le module d'origine ne se coche pas une seconde fois",
  );
  // Un repli par bloc, qui dit combien de ses modules sont cochés.
  const bloc4 = page.locator("details.aussi-bloc", { hasText: "Bloc 4 —" });
  await bloc4.locator(":scope > summary").click();
  await page.check("input[name=aussiDans][value=critere-b4-02]");
  await bloc4.locator(":scope > summary", { hasText: "1 coché" }).waitFor();
  await page.locator("details.aussi-bloc", { hasText: "Bloc 6 —" }).locator(":scope > summary").click();
  await page.check("input[name=aussiDans][value=critere-b6-02]");
  await page.locator("summary", { hasText: "Aussi posée dans d'autres modules (2)" }).waitFor();
  await page.check("input[name=blocs][value='7']");
  await page.check("input[name=profilFilieres][value=chimiotherapie]");
  await page.click("button:has-text('Créer la question')");
  await page.waitForURL(/ok=creee/);
  await page.goto(BASE + "/admin/questions?vue=liste&module=comportement-zac");
  const ligne74 = page.locator(".question-ligne", { hasText: ENONCE_74 });
  await ligne74.locator(".etiquette:text-is('Posée dans 3 modules')").waitFor();
  await ligne74.locator(".etiquette:text-is('Profils limités')").waitFor();
  const rattachement74 = (await ligne74.locator(".rattachement-question").innerText()).replace(/\s+/g, " ");
  assert.match(rattachement74, /aussi posée dans : B4-02 — .+ ; B6-02 — /, "les modules où elle est aussi posée, nommés");
  assert.match(rattachement74, /blocs 1, 4, 6, 7/, "blocs de ses modules et de ses étiquettes");
  assert.match(rattachement74, /profils : .*Chimioth.* · tous niveaux/, "étiquettes de profil en clair");
  await Promise.all([
    page.waitForResponse((r) => r.request().method() === "POST" && r.status() === 303),
    ligne74.locator("form button:has-text('Valider')").click(),
  ]);
  await ligne74.locator(".etiquette:text-is('Validée')").waitFor();
  const id74 = new URL(await ligne74.locator("a:has-text('Modifier')").getAttribute("href"), BASE).pathname.split("/").pop();
  // Relue dans l'éditeur, telle qu'enregistrée.
  await page.goto(BASE + `/admin/questions/${id74}`);
  assert.equal(await page.isChecked("input[name=aussiDans][value=critere-b4-02]"), true);
  assert.equal(await page.isChecked("input[name=aussiDans][value=critere-b6-02]"), true);
  assert.equal(await page.isChecked("input[name=blocs][value='7']"), true);
  assert.equal(await page.isChecked("input[name=profilFilieres][value=chimiotherapie]"), true);
  assert.equal(await page.isChecked("input[name=profilFilieres][value=preparatoire]"), false);
  // Liste d'un module où elle est aussi posée : dite comme telle, et comptée dans sa banque.
  await page.goto(BASE + "/admin/questions?vue=liste&module=critere-b4-02");
  await page.locator(".question-ligne", { hasText: ENONCE_74 }).locator(".etiquette:text-is('Aussi posée ici')").waitFor();
  assert.match(
    await page.locator("form.filtres select[name=module] option[value=critere-b4-02]").innerText(),
    /\(1 validée, 0 à vérifier\)/,
    "comptée dans la banque du module où elle est aussi posée",
  );
  // Filtres : bloc lu sur ses modules et ses étiquettes, filière sur ses étiquettes.
  const presente = async (requete) => {
    await page.goto(BASE + "/admin/questions?vue=liste&" + requete);
    return page.locator(".question-ligne", { hasText: ENONCE_74 }).count();
  };
  assert.equal(await presente("bloc=4"), 1, "bloc 4, par son rattachement, listée une fois");
  assert.equal(await presente("bloc=7"), 1, "bloc 7, par son étiquette");
  assert.equal(await presente("bloc=2"), 0, "bloc 2 : ni module ni étiquette");
  assert.equal(await presente("filiere=chimiotherapie"), 1, "filière cochée");
  assert.equal(await presente("filiere=preparatoire"), 0, "filière exclue par son étiquette");
  assert.equal(await page.locator("form.filtres select[name=filiere]").inputValue(), "preparatoire", "filtre gardé");
  // Arborescence : sous chacun de ses trois modules ; hors profil sous la branche du préparatoire.
  await page.goto(BASE + "/admin/questions?vue=arbre&plis=tout");
  assert.equal(await page.locator("details.arbo-question", { hasText: ENONCE_74 }).count(), 3, "sous chacun de ses modules");
  await page
    .locator("#arb-chimiotherapie_2f_N1c_2f_critere-b4-02 details.arbo-question", { hasText: ENONCE_74 })
    .locator(".etiquette:text-is('Aussi posée ici')")
    .waitFor();
  await page
    .locator("#arb-preparatoire_2f_N1b_2f_critere-b6-02 details.arbo-question", { hasText: ENONCE_74 })
    .locator(".etiquette:text-is('Hors du profil de cette branche')")
    .waitFor();
  assert.equal(
    await page
      .locator("#arb-_2a__2f_N1a_2f_comportement-zac details.arbo-question", { hasText: ENONCE_74 })
      .locator(".etiquette:text-is('Hors du profil de cette branche')")
      .count(),
    0,
    "le tronc commun vaut pour toutes les filières",
  );
  // Tirage : la page d'évaluation annonce la question réservée à d'autres profils ; le Complet la compte ou non.
  const completDuProfil = async (filiere) => {
    await page.goto(BASE + `/module/comportement-zac/evaluation?parcours=integration&filiere=${filiere}&niveau=N1a`);
    return Number(/Complet — (\d+) questions?/.exec((await page.locator("fieldset.choix-difficulte label").nth(2).innerText()).replace(/\s+/g, " "))[1]);
  };
  const nbChimio = await completDuProfil("chimiotherapie");
  const nbPrep = await completDuProfil("preparatoire");
  assert.equal(nbChimio - nbPrep, 1, "la question étiquetée Chimiothérapie n'est pas tirée pour le préparatoire");
  await page.waitForSelector("text=1 étiquetée pour d'autres profils (filière ou niveau)");
  // Serveur : même règle, contrôlée, et dite dans le résultat scellé.
  const corriger74 = (corps) => page.request.post(BASE + "/api/evaluation", { data: { reponses: {}, mode: "evaluation", difficulte: "complet", ...corps } });
  const pourChimio = await (await corriger74({ moduleId: "comportement-zac", niveauCible: "N1a", filiere: "chimiotherapie" })).json();
  assert.ok(pourChimio.detail.some((d) => d.questionId === id74), "tirée pour la filière cochée");
  assert.equal(pourChimio.cible.horsProfil, undefined, "rien d'écarté pour ce profil");
  const pourPrep = await (await corriger74({ moduleId: "comportement-zac", niveauCible: "N1a", filiere: "preparatoire" })).json();
  assert.ok(!pourPrep.detail.some((d) => d.questionId === id74), "écartée pour une autre filière");
  assert.equal(pourPrep.cible.horsProfil, 1, "le résultat scellé compte la question écartée");
  assert.equal(typeof pourPrep.cible.filiere, "string", "et nomme la filière du tirage");
  const refus74 = await corriger74({
    moduleId: "comportement-zac",
    niveauCible: "N1a",
    filiere: "preparatoire",
    questionIds: pourChimio.detail.map((d) => d.questionId),
  });
  assert.equal(refus74.status(), 400);
  assert.match((await refus74.json()).erreur, /1 question étiquetée pour d'autres profils/);
  // Elle entre dans le tirage des modules où elle est aussi posée.
  const dansB4 = await (await corriger74({ moduleId: "critere-b4-02", niveauCible: "N1c", filiere: "chimiotherapie" })).json();
  assert.deepEqual(dansB4.detail.map((d) => d.questionId), [id74], "posée dans le module du bloc 4");
  const dansB6 = await corriger74({ moduleId: "critere-b6-02", niveauCible: "N1b", filiere: "preparatoire" });
  assert.equal(dansB6.status(), 400, "dans le module du préparatoire, son étiquette l'écarte du tirage");
  // Remise en ordre : la question est supprimée, ses rattachements avec elle.
  await page.goto(BASE + "/admin/questions?vue=liste&module=comportement-zac");
  await Promise.all([
    page.waitForResponse((r) => r.request().method() === "POST" && r.status() === 303),
    page.locator(".question-ligne", { hasText: ENONCE_74 }).locator("form button:has-text('Supprimer')").click(),
  ]);
  assert.equal(await presente("module=critere-b4-02"), 0, "supprimée, elle quitte aussi les modules où elle était posée");
  await rebrancher(codeTuteur);
  await ok("question dans plusieurs blocs et profils (question 74, choix c) : aussi posée dans deux autres modules, étiquetée bloc 7 et filière Chimiothérapie ; relue dans l'éditeur, comptée dans chaque banque, filtrée par bloc et filière, sous ses trois modules dans l'arborescence et hors profil sous celle du préparatoire ; tirée pour la filière cochée seulement, dite au résultat scellé, refusée par le serveur pour une autre ; supprimée avec ses rattachements");

  // 15. limiteur : 5 échecs bloquent
  await page.evaluate(() => window.scrollTo(0, 0));
  await page.waitForTimeout(500);
  await page.click("button:has-text('quitter')");
  await page.waitForURL(/\/connexion/);

  // 14b. tout le site derrière un code (question 13, choix c) : sans session, documents et API refusés,
  //      pages renvoyées à la connexion avec la page demandée ; santé et données personnelles publiques
  assert.equal((await page.request.get(BASE + lien)).status(), 401, "document déposé refusé sans session");
  assert.equal((await page.request.get(BASE + "/api/images/inconnu")).status(), 401, "API refusée sans session");
  assert.equal((await page.request.get(BASE + "/api/sante")).status(), 200, "page de santé publique");
  // `base_tls` est lu sur une propriété interne de `pg` : « inconnu » signalerait que cette
  // propriété a bougé, pas que la liaison a changé. Le parcours local tourne en clair.
  const etatSante = await (await page.request.get(BASE + "/api/sante")).json();
  assert.ok(
    etatSante.base_tls === "absent" || /^TLS/.test(etatSante.base_tls ?? ""),
    `chiffrement de la liaison constaté, base_tls = ${etatSante.base_tls}`,
  );
  await page.goto(BASE + "/module/comportement-zac");
  await page.waitForURL(/\/connexion\?suite=%2Fmodule%2Fcomportement-zac/);
  await page.goto(BASE + "/");
  await page.waitForURL(/\/connexion$/);
  await page.goto(BASE + "/donnees-personnelles");
  await page.waitForSelector("h1:has-text('Vos données et vos droits')");
  // la connexion renvoie vers la page demandée
  await page.goto(BASE + "/connexion?suite=%2Fmodule%2Fcomportement-zac");
  await page.fill("input[name=code]", codeTuteur);
  await page.click("button:has-text('Entrer')");
  await page.waitForURL(/\/module\/comportement-zac$/);
  await page.waitForSelector("a:has-text('Schéma déposé test')");
  await page.evaluate(() => window.scrollTo(0, 0));
  await page.waitForTimeout(300);
  await page.click("button:has-text('quitter')");
  await page.waitForURL(/\/connexion/);
  await ok("tout le site derrière un code : 401 sur documents et API sans session, pages renvoyées à la connexion, retour à la page demandée après le code");

  // 14c. session liée à son code (question 16, choix b) : révoquer ou supprimer un code ferme ses sessions
  //      à la requête suivante ; réactiver ne rouvre pas les sessions d'avant
  await page.fill("input[name=code]", codeAdmin);
  await page.click("button:has-text('Entrer')");
  await page.waitForURL(/\/accueil$/);
  await page.goto(BASE + "/admin");
  await page.selectOption("select[name=role]", "poste");
  await page.selectOption("select[name=type]", "ASH");
  await page.click("button:has-text(\"Générer le code\")");
  await page.waitForURL(/nouveau=/);
  let codeJetable = new URL(page.url()).searchParams.get("nouveau");
  const libelleJetable = new URL(page.url()).searchParams.get("libelle");
  assert.equal(libelleJetable, "ASH-0", "chaque type compte à partir de 0");
  const ctx2 = await browser.newContext();
  await ctx2.addCookies([{ name: "fp_intro", value: "1", url: BASE }]); // introduction vue (étape 0 bis)
  surveillerTiers(ctx2);
  const page2 = await ctx2.newPage();
  const entrerJetable = async () => {
    await page2.goto(BASE + "/connexion");
    await page2.fill("input[name=code]", codeJetable);
    await page2.click("button:has-text('Entrer')");
    // Accueil après la connexion, pour tous les profils (question 91, choix a) ; un code de poste passe d'abord
    // par l'écran de rattachement (question 121).
    await page2.waitForURL(/\/rattachement$/);
  };
  const apiJetable = async () => (await page2.request.get(BASE + "/api/images/inconnu")).status();
  await entrerJetable();

  // Critère 4 du paquet A : un profil de poste ne voit ni file d'attente ni
  // pastille. Un apprenant n'a pas de file ; lui en montrer une vide lui
  // apprendrait seulement qu'il est surveillé.
  // Première connexion de ce code : sa visite guidée s'ouvre et son voile
  // intercepterait le clic sur le hamburger.
  await page2.waitForSelector(".visite", { timeout: 8000 });
  await page2.keyboard.press("Escape");
  await page2.waitForSelector(".visite-voile", { state: "detached" });
  assert.equal(
    await page2.locator(".bouton-menu-pastille").count(),
    0,
    "aucune pastille d'attente pour un profil de poste",
  );
  await page2.click("button.bouton-menu");
  await page2.waitForSelector(".acces-rapide--ouvert");
  assert.equal(
    await page2.locator(".ar-zone--faire").count(),
    0,
    "aucune file d'attente pour un profil de poste",
  );
  assert.equal(
    await page2.locator(".acces-rapide a[href='/admin/pilotage']").count(),
    0,
    "aucun écran d'administration dans l'accès rapide d'un poste",
  );
  assert.equal(
    await page2.locator(".acces-rapide a[href='/admin/rattachement-questions'], #volet-principal a[href='/admin/rattachement-questions']").count(),
    0,
    "Repères d'un poste : pas d'entrée « Comment sont rattachées les questions ? », réservée à la gestion",
  );
  await page2.keyboard.press("Escape");
  await page2.waitForSelector(".acces-rapide", { state: "hidden" });

  await page2.goto(BASE + "/module/comportement-zac");
  await page2.waitForSelector("h1");
  assert.equal(await apiJetable(), 404, "API servie avec une session valide (identifiant inconnu)");
  await page.goto(BASE + "/admin");
  const carteJetable = page.locator("li.carte", { hasText: libelleJetable });
  await carteJetable.locator("button:has-text('Révoquer')").click();
  await carteJetable.locator("text=révoqué").waitFor();
  assert.equal(await apiJetable(), 401, "API refusée dès la révocation du code");
  await page2.goto(BASE + "/module/comportement-zac");
  await page2.waitForURL(/\/connexion\?erreur=session-fermee&suite=%2Fmodule%2Fcomportement-zac/);
  await page2.waitForSelector("[role=alert]:has-text('Votre session a été fermée')");
  await carteJetable.locator("button:has-text('Réactiver')").click();
  await carteJetable.locator("button:has-text('Révoquer')").waitFor();
  assert.equal(await apiJetable(), 401, "réactiver ne rouvre pas la session d'avant");
  await entrerJetable();
  assert.equal(await apiJetable(), 404, "nouvelle session valide après réactivation");

  // Code perdu ou corrompu (22/09/2026) : l'administration le réinitialise, confirmé par
  // son propre code. Même profil, nouveau code affiché une fois, ancien code mort,
  // sessions ouvertes avec lui fermées. Son propre code ne se réinitialise pas d'ici.
  const idJetable = await carteJetable.locator("input[name=id]").first().inputValue();
  assert.equal(
    await page.locator("li.carte", { hasText: "Administrateur initial" }).locator("summary:has-text('Réinitialiser')").count(),
    0,
    "son propre code ne se réinitialise pas depuis sa session",
  );
  await carteJetable.locator("summary:has-text('Réinitialiser')").click();
  const formeReinit = carteJetable.locator("form:has(button:has-text('Réinitialiser le code'))");
  await formeReinit.locator("input[name=confirmation]").fill(codeAdmin);
  await formeReinit.locator("button:has-text('Réinitialiser le code')").click();
  await page.waitForURL(/reinitialise=1/);
  const ancienJetable = codeJetable;
  codeJetable = new URL(page.url()).searchParams.get("nouveau");
  assert.match(codeJetable, /^[A-Z2-9]{5}-[A-Z2-9]{5}$/);
  assert.notEqual(codeJetable, ancienJetable);
  await page.waitForSelector(`text=Code réinitialisé pour « ${libelleJetable} »`);
  assert.equal(
    await page.locator("li.carte", { hasText: libelleJetable }).locator("input[name=id]").first().inputValue(),
    idJetable,
    "même profil : l'identifiant du code ne change pas",
  );
  assert.equal(await apiJetable(), 401, "la session ouverte avec l'ancien code est fermée");
  await page2.goto(BASE + "/connexion");
  await page2.fill("input[name=code]", ancienJetable);
  await page2.click("button:has-text('Entrer')");
  await page2.waitForURL(/erreur=code-invalide/);
  await entrerJetable();
  assert.equal(await apiJetable(), 404, "le nouveau code ouvre une session");
  await page.goto(BASE + "/admin/journal");
  await page.waitForSelector("code:has-text('reinitialisation-code')");
  await page.goto(BASE + "/admin");
  await ok("code perdu ou corrompu : réinitialisé par l'administration, même profil, ancien code refusé, ses sessions fermées, nouveau code valide ; journalisé");

  // Le tutorat ne bascule pas un code d'administration (21/09/2026) : l'écran ne le lui
  // propose pas, et le serveur refuse la requête forgée. `peutGererRole` manquait à
  // l'action : la protection ne reposait jusque-là que sur ce qui était affiché.
  const carteAdmin = page.locator("li.carte", { hasText: "Administrateur initial" });
  const idAdmin = await carteAdmin.locator("input[name=id]").first().inputValue();
  await rebrancher(codeTuteur);
  await page.goto(BASE + "/admin");
  assert.equal(
    await page.locator("li.carte:has-text('Administrateur initial') button").count(),
    0,
    "le tutorat ne se voit proposer aucune action sur un code d'administration",
  );
  const formeJetableT = page.locator(
    `li.carte:has-text('${libelleJetable}') form:has(button:has-text('Révoquer'))`,
  );
  await formeJetableT.locator("input[name=id]").evaluate((el, v) => {
    el.value = v;
  }, idAdmin);
  await formeJetableT.locator("button:has-text('Révoquer')").click();
  await page.waitForSelector("[role=alert]:has-text('ne permet pas')");
  await page.goto(BASE + "/admin");
  assert.equal(
    await page.locator("li.carte:has-text('Administrateur initial') .etiquette--important").count(),
    0,
    "requête forgée par le tutorat : le code d'administration n'est pas révoqué",
  );
  await rebrancher(codeAdmin);
  await page.goto(BASE + "/admin");
  await ok("bascule d'un code : le rôle de la cible est revérifié côté serveur, la requête forgée est refusée");

  // Révoquer le code de sa propre session demande de le retaper (question 42) : le
  // verrouillage est celui de la suppression, la barrière est la même.
  await carteAdmin.locator("summary:has-text('Révoquer')").click();
  const formeRevocation = carteAdmin.locator("form:has(button:has-text('Révoquer mon code'))");
  await formeRevocation.locator("input[name=confirmation]").fill("ZZZZZ-ZZZZZ");
  await formeRevocation.locator("button:has-text('Révoquer mon code')").click();
  await page.waitForSelector("[role=alert]:has-text('Code incorrect')");
  assert.equal(
    await carteAdmin.locator(".etiquette--important").count(),
    0,
    "code faux : le code de la session n'est pas révoqué",
  );
  assert.equal(
    await page.locator(`li.carte:has-text('${libelleJetable}') summary:has-text('Révoquer')`).count(),
    0,
    "révoquer le code d'un autre reste d'un clic : c'est le geste d'urgence",
  );
  // Suppression d'un code (21/09/2026) : l'administration seule, et jamais au seul clic —
  // l'administrateur retape le code qui a ouvert sa session. Un code faux ne supprime rien,
  // laisse une trace au journal, et compte au limiteur de connexion ; la reconnexion de
  // l'étape 14d efface ce compteur, ce dont dépend le blocage volontaire de l'étape 15.
  // Deux formulaires confirmés par code dans la carte depuis le 22/09/2026
  // (réinitialiser, supprimer) : le champ se cherche dans celui de la suppression.
  const confirmationSuppression = carteJetable.locator(
    "form:has(button:has-text('Supprimer définitivement')) input[name=confirmation]",
  );
  const ouvrirSuppression = async () => {
    await carteJetable.locator("summary:has-text('Supprimer')").click();
    await confirmationSuppression.waitFor();
  };
  await ouvrirSuppression();
  await confirmationSuppression.fill("ZZZZZ-ZZZZZ");
  // L'alerte « Code incorrect » de la révocation ci-dessus est encore à
  // l'écran, et la suppression refusée redirige vers la même adresse : attendre
  // l'alerte ne prouvait pas que l'action avait abouti. On attend sa réponse
  // (redirection 303), sans quoi le journal s'ouvre parfois avant l'écriture.
  await Promise.all([
    page.waitForResponse((r) => r.request().method() === "POST" && r.status() === 303),
    carteJetable.locator("button:has-text('Supprimer définitivement')").click(),
  ]);
  await page.waitForSelector("[role=alert]:has-text('Code incorrect')");
  await page.locator(`li.carte:has-text('${libelleJetable}')`).waitFor();
  assert.equal(await apiJetable(), 404, "code d'administration faux : rien n'est supprimé");
  await page.goto(BASE + "/admin/journal");
  await page.waitForSelector("code:has-text('suppression-code-refusee')");
  await page.goto(BASE + "/admin");
  await ouvrirSuppression();
  await confirmationSuppression.fill(codeAdmin);
  await carteJetable.locator("button:has-text('Supprimer définitivement')").click();
  await page.waitForSelector(`li.carte:has-text('${libelleJetable}')`, { state: "detached" });
  await page.waitForSelector("[role=status]:has-text('Code supprimé')");
  assert.equal(await apiJetable(), 401, "code supprimé : session fermée");

  // Son propre code ne se supprime pas (21/09/2026, question 41) : le bouton est inactif,
  // et le serveur refuse même réactivé dans la page — la protection ne repose jamais sur
  // ce qui est affiché.
  await carteAdmin.locator("summary:has-text('Supprimer')").click();
  const supprimerPropre = carteAdmin.locator("button:has-text('Supprimer définitivement')");
  await supprimerPropre.waitFor();
  assert.ok(await supprimerPropre.isDisabled(), "son propre code : la suppression est inactive");
  assert.equal(
    await carteAdmin
      .locator("form:has(button:has-text('Supprimer définitivement')) input[name=confirmation]")
      .count(),
    0,
    "son propre code : aucun champ de confirmation à la suppression — ce n'est pas une question d'identité",
  );
  await supprimerPropre.evaluate((b) => {
    b.disabled = false;
  });
  await supprimerPropre.click();
  await page.waitForSelector("[role=alert]:has-text('code de votre session')");
  await page.locator("li.carte:has-text('Administrateur initial')").waitFor();
  await page.goto(BASE + "/admin/journal");
  assert.ok(
    (await page.locator("tr:has(code:text-is('suppression-code-refusee'))").count()) >= 2,
    "les deux refus sont au journal : code faux, puis propre code",
  );
  await page.goto(BASE + "/admin");
  await ctx2.close();
  await page.evaluate(() => window.scrollTo(0, 0));
  await page.waitForTimeout(300);
  await page.click("button:has-text('quitter')");
  await page.waitForURL(/\/connexion/);
  await ok("session liée à son code : révocation et suppression ferment la session à la requête suivante, réactivation sans effet sur celle d'avant");
  await ok("suppression d'un code : réservée à l'administration, confirmée par son propre code, refus journalisé ; le code de la session en cours ne se supprime pas, écran et serveur");
  await ok("révocation de son propre code : confirmée par le code, celle d'un autre reste d'un clic");

  // 14d. illustrations de domaine (19/09/2026) : proposées d'après le titre pour les modules déjà
  //      en place, modifiables, et le retrait explicite ne se fait pas rattraper par la proposition
  const vignette = (f) => page.locator(`.titre-vignette img.badge--illustration[src$="/badges/${f}"]`);
  await page.fill("input[name=code]", codeAdmin);
  await page.click("button:has-text('Entrer')");
  await page.waitForURL(/\/accueil$/);
  await page.goto(BASE + "/admin/modules");
  assert.ok(
    (await page.locator('.grille-badges--vignettes img.badge--illustration').count()) >= 20,
    "la banque d'illustrations est proposée au dépôt d'un module",
  );
  await page.fill("input[name=titre]", "Élimination des déchets cytotoxiques");
  await page.fill("input[name=objectif]", "Trier et éliminer les déchets de production.");
  await page.click("button:has-text('Créer le module')");
  await page.waitForURL(/\/admin\/modules\/mod-[A-Za-z0-9_-]+\?ok=cree/);
  const idBadge = page.url().match(/\/admin\/modules\/(mod-[A-Za-z0-9_-]+)/)[1];
  // proposition : aucun badge n'a été choisi, le titre suffit
  await page.goto(BASE + "/module/" + idBadge);
  await vignette("dechets-chimiques.webp").waitFor();
  await page.goto(BASE + "/admin/modules");
  await page.locator("li.carte", { hasText: "Élimination des déchets cytotoxiques" })
    .locator('img.badge--illustration[src$="/badges/dechets-chimiques.webp"]').first().waitFor();
  // la proposition est pré-cochée dans le formulaire, et se remplace
  await page.goto(BASE + "/admin/modules/" + idBadge);
  assert.equal(
    await page.locator('input[name=badge][value="dechets-chimiques"]').first().isChecked(),
    true,
    "proposition pré-cochée à la modification",
  );
  await page.locator('input[name=badge][value="autoclave"]').first().check();
  await page.click("button:has-text('Enregistrer')");
  await page.waitForURL(/ok=/);
  await page.goto(BASE + "/module/" + idBadge);
  await vignette("autoclave.webp").waitFor();
  assert.equal(await vignette("dechets-chimiques.webp").count(), 0, "le choix remplace la proposition");
  // retrait explicite : la proposition ne revient pas à la lecture suivante
  await page.goto(BASE + "/admin/modules/" + idBadge);
  await page.locator('input[name=badge][value="aucun"]').first().check();
  await page.click("button:has-text('Enregistrer')");
  await page.waitForURL(/ok=/);
  await page.goto(BASE + "/module/" + idBadge);
  await page.waitForSelector("h1:has-text('Élimination des déchets cytotoxiques')");
  assert.equal(await page.locator("img.badge--illustration").count(), 0, "badge retiré, proposition non rattrapée");
  await page.evaluate(() => window.scrollTo(0, 0));
  await page.waitForTimeout(300);
  await page.click("button:has-text('quitter')");
  await page.waitForURL(/\/connexion/);
  await ok("illustrations : banque proposée au dépôt, proposée d'après le titre, remplacée au choix, retrait définitif");

  // 14d bis. utilisateur test (23/09/2026, choix a) : l'administrateur parcourt le site en
  //          apprenant jusqu'au rapport émis, et la base n'en garde aucune trace — ni ligne,
  //          ni modification, ni numéro consommé. Un apprenant rattaché sur le poste (AG-002)
  //          n'en reçoit rien : c'est le piège du rattachement qui survit à la déconnexion.
  /** Empreinte de toute la base : contenu de chaque table, ordonné, et état de chaque séquence. */
  const empreinteBase = async () => {
    const { Client } = require("pg");
    const c = new Client({ connectionString: process.env.DATABASE_URL });
    await c.connect();
    try {
      const e = {};
      const tables = await c.query(
        "SELECT table_name AS t FROM information_schema.tables WHERE table_schema = 'public' AND table_type = 'BASE TABLE' ORDER BY 1",
      );
      for (const { t } of tables.rows) {
        const r = await c.query(
          `SELECT count(*)::int AS n, md5(coalesce(string_agg(ligne_e2e::text, E'\\n' ORDER BY ligne_e2e::text), '')) AS h FROM "${t}" ligne_e2e`,
        );
        e[t] = `${r.rows[0].n} lignes ${r.rows[0].h}`;
      }
      const sequences = await c.query(
        "SELECT sequence_name AS s FROM information_schema.sequences WHERE sequence_schema = 'public' ORDER BY 1",
      );
      for (const { s } of sequences.rows) {
        const r = await c.query(`SELECT last_value, is_called FROM "${s}"`);
        e[s] = `${r.rows[0].last_value} ${r.rows[0].is_called}`;
      }
      return e;
    } finally {
      await c.end();
    }
  };
  await page.fill("input[name=code]", codeAdmin);
  await page.click("button:has-text('Entrer')");
  await page.waitForURL(/\/accueil$/);
  await page.goto(BASE + "/#progression");
  await page.fill("#progression input[name=identifiant]", "AG-002");
  await page.click("#progression button:has-text('Reprendre ma progression')");
  await page.waitForURL(/premiere=AG-002/);
  await page.fill("input[name=nouveauCode]", "5678");
  await page.fill("input[name=confirmation]", "5678");
  await page.click("button:has-text('Choisir ce code')");
  await page.waitForURL(/progression=ok/);
  await page.waitForSelector("#progression code:has-text('AG-002')");
  const ecrireProgression = (corps) =>
    page.evaluate(
      async (c) =>
        (await fetch("/api/progression", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(c) })).json(),
      corps,
    );
  // Témoin : hors test, la même écriture est acceptée pour l'apprenant rattaché. Sans lui,
  // le refus observé pendant le test ne prouverait pas que c'est le test qui l'a produit.
  assert.equal(
    (await ecrireProgression({ nature: "lecture", moduleId: "comportement-zac" })).ok,
    true,
    "témoin : lecture notée pour AG-002 hors test",
  );
  const baseAvant = process.env.DATABASE_URL ? await empreinteBase() : null;
  await page.goto(BASE + "/admin");
  // Profil choisi au départ (24/09/2026) : programme et niveau cible s'ouvrent dessus, comme avec un
  // code de poste ; le menu y mène par « Tester en apprenant ».
  assert.equal(await page.locator("#volet-principal a[href='/admin/essai']").count(), 1, "lien « Tester en apprenant » au menu, sous Modules");
  await page.goto(BASE + "/admin/essai");
  const sectionEssai = page.locator("section[aria-labelledby='t-essai']");
  await sectionEssai.locator("select[name=essaiFiliere]").selectOption("chimiotherapie");
  await sectionEssai.locator("select[name=essaiNiveau]").selectOption("N2");
  await page.click("button:has-text('Démarrer un test')");
  // Question 142 (choix a) : le mode test montre la vue de l'agent ; il s'ouvre, comme elle, sur l'accueil en
  // pastilles, au profil choisi, avec le menu réduit de l'agent et sa sortie dans le bandeau.
  await page.waitForURL((u) => u.pathname === "/accueil");
  await fermerVisite();
  await page.waitForSelector(".bandeau-essai:has-text('Mode test')");
  await page.waitForSelector("h2#t-mes-modules:has-text('Mes modules')");
  assert.match((await page.locator(".accueil-titre .sur-titre").textContent()).trim(), /· N2$/, "mode test : l'accueil s'ouvre sur le profil choisi");
  const pastillesEssai = page.locator("ul.grille-pastilles li.pastille-module");
  assert.ok((await pastillesEssai.count()) >= 1, "mode test : les modules du profil, en pastilles");
  const liensEssai = await page.locator("ul.grille-pastilles a").evaluateAll((l) => l.map((a) => a.getAttribute("href")));
  assert.ok(liensEssai.every((h) => /^\/module\/[^/]+\/evaluation$/.test(h)), "mode test : une pastille ouverte mène au quiz, comme chez l'agent");
  assert.equal(await page.locator(".chemin-agent, .chemin").count(), 0, "mode test : plus le chemin en six étapes");
  assert.equal(await page.locator("p.encart:has-text('Mode test sans filière')").count(), 0, "profil choisi : pas d'avis de profil");
  assert.deepEqual(
    await page.locator("#volet-principal a").evaluateAll((l) => l.map((a) => a.getAttribute("href"))),
    ["/accueil", "/", "/reperes", "/donnees-personnelles"],
    "mode test : menu de l'agent, quatre entrées",
  );
  assert.equal(await page.locator(".recherche-entete").count(), 0, "mode test : pas de barre de recherche");
  assert.ok(await page.locator(".bandeau-essai button:has-text('Terminer le test')").isVisible(), "mode test : la sortie reste visible");
  await capture("15-mode-test-bandeau", page.locator(".entete"));
  assert.equal(
    await page.locator("button[aria-label='Utilisateur test — quitter']").count(),
    1,
    "le site est parcouru sous « Utilisateur test »",
  );
  await page.goto(BASE + "/");
  await page.waitForSelector("h1:has-text('Mes résultats')");
  assert.equal(await page.locator("#composer, #modules").count(), 0, "mode test : « Mes résultats », sans composition ni modules");
  await page.waitForSelector("#progression .encart:has-text('Mode test')");
  assert.equal(await page.locator("#progression code:has-text('AG-002')").count(), 0, "rattachement du poste ignoré");
  assert.equal(await page.locator("#volet-principal a[href='/']:has-text('AG-002')").count(), 0, "volet : aucun identifiant rattaché");
  // Question 156 (choix b) : en mode test, « Mes résultats » montre tous les documents, celui des profils
  // Chimiothérapie · N1c compris, bien que le test soit ouvert au profil Chimiothérapie · N2.
  await page.locator("h2:text-is('Tous les documents')").waitFor();
  await page.locator("ul.documents-profil a:has-text('Document profil chimio')").waitFor();
  assert.equal(await page.locator("h2:text-is('Documents du profil')").count(), 0, "mode test : le titre dit « tous »");
  await ok("question 156 : en mode test, « Mes résultats » montre tous les documents, hors du profil choisi compris");
  await page.goto(BASE + "/admin");
  assert.ok(!new URL(page.url()).pathname.startsWith("/admin"), "administration fermée pendant le test");
  await page.waitForSelector(".bandeau-essai");
  // Écritures de progression appelées comme le ferait la page : le cookie de rattachement
  // d'AG-002 est toujours là, le serveur l'ignore.
  for (const corps of [
    { nature: "lecture", moduleId: "comportement-zac" },
    { nature: "entrainement", moduleId: "comportement-zac", justes: 1, total: 1, points: 1, tirage: "e2e" },
    { nature: "en_cours", moduleId: "comportement-zac", etat: null },
  ]) {
    assert.equal((await ecrireProgression(corps)).raison, "non-rattache", "progression écrite pendant le test : " + corps.nature);
  }
  // évaluation complète, corrigée par le serveur, puis signalement retenu
  await page.goto(BASE + "/module/comportement-zac/evaluation");
  // Réglage de l'agent (questions 115 et 142) : trois pastilles, « M'évaluer », le reste dans « Détails ». Le mode
  // test garde l'entraînement (question 140 : `entrainementPermis` hors profil imposé), donc « M'entraîner ».
  const reglageEssai = page.locator("section.reglage-agent");
  await reglageEssai.waitFor();
  assert.equal(await reglageEssai.locator(".reglage-pastilles li").count(), 3, "mode test : réglage en trois pastilles");
  assert.equal(await page.locator("input[name=difficulte], input[name=mode], select[name=niveauCible]").count(), 0, "mode test : aucun choix de tirage ni de mode");
  await reglageEssai.locator("button:text-is(\"M'évaluer\")").waitFor();
  assert.equal(await reglageEssai.locator("button:text-is(\"M'entraîner\")").count(), 1, "mode test : l'entraînement reste permis");
  assert.doesNotMatch(await page.locator("article .panneau-titre").innerText(), /ne vaut pas habilitation/, "mode test : en-tête de l'agent");
  await capture("15d-mode-test-reglage", reglageEssai);
  await reglageEssai.locator("details summary:has-text('Détails')").click();
  assert.doesNotMatch(await reglageEssai.locator(".choix-niveau").innerText(), /Non précisé/, "niveau cible : celui du profil choisi");
  await reglageEssai.locator("button:has-text(\"M'évaluer sur toute la banque\")").click(); // Complet
  await page.waitForSelector("fieldset.question");
  // une réponse au moins : sans elle, « Valider l'évaluation » reste inactif
  await page.locator("fieldset.question").filter({ has: page.locator("label.option") }).first()
    .locator("label.option input").first().check();
  await validerEvaluation();
  await page.waitForSelector(".resultat-entete");
  // Corrigé de l'agent (questions 117 et 142) : pastilles, ni « Nouveau tirage » ni « Revoir le module ».
  await page.waitForSelector(".resultat-entete--agent");
  assert.equal(
    await page.locator(".corrige-pastilles a.corrige-pastille").count(),
    await page.locator(".corrige-question").count(),
    "mode test : une pastille par question",
  );
  assert.equal(await page.locator("button:has-text('Nouveau tirage'), .actions a:has-text('Revoir le module')").count(), 0, "mode test : corrigé réduit");
  assert.equal(await page.locator(".corrige-actions--bas a:has-text('Mes modules')").getAttribute("href"), "/accueil");
  await page.waitForSelector(".encart:has-text('Ce résultat ne vaut pas habilitation')");
  await capture("15e-mode-test-corrige", page.locator("article"));
  const signalerEssai = page.locator("details.corrige-question[open] details.signaler").first();
  await signalerEssai.locator("summary").click();
  await signalerEssai.locator("select").selectOption("Ambigu");
  await signalerEssai.locator("button:has-text('Transmettre')").click();
  await page.waitForSelector("text=le signalement n'est pas transmis");
  // émission : mêmes contrôles qu'en vrai, numéro ESSAI hors séquence, rien d'enregistré
  await page.click("a:has-text('Rapport de session')");
  // #rapport est l'intitulé de la section : l'encart et le formulaire sont dans la carte qui le suit.
  const carteRapport = page.locator("#rapport + section.carte");
  await carteRapport.locator(".encart:has-text('Mode test')").waitFor();
  assert.equal(await carteRapport.locator("input[name=identifiant]").count(), 0, "aucun identifiant d'agent à saisir");
  await page.click("button:has-text('Émettre (test)')");
  await page.waitForSelector("text=émis sous le n° ESSAI-");
  await capture("16-mode-test-emission", carteRapport);
  const numeroTest = /ESSAI-\d{8}-\d{6}/.exec(await page.locator(".ligne-rapport").first().innerText())[0];
  const [dlTest] = await Promise.all([
    page.waitForEvent("download"),
    page.locator(".ligne-rapport button:has-text('Télécharger')").first().click(),
  ]);
  const rapportTest = fs.readFileSync(await dlTest.path(), "utf8");
  assert.ok(rapportTest.includes('<div class="filigrane" aria-hidden="true">ESSAI — sans valeur de preuve</div>'), "filigrane du rapport de test");
  assert.ok(rapportTest.includes(numeroTest), "numéro ESSAI porté par le rapport");
  assert.ok(rapportTest.includes("sans enregistrement : l'application n'en conserve rien"), "rapport de test déclaré non enregistré");
  assert.ok(!rapportTest.includes("Document qualité"), "un rapport de test ne se dit pas document qualité");
  // fin du test : l'administrateur retrouve sa session, la base est celle d'avant
  await page.evaluate(() => window.scrollTo(0, 0));
  await page.waitForTimeout(300);
  await page.click(".bandeau-essai button:has-text('Terminer le test')");
  await page.waitForURL(/\/admin\/essai$/);
  await page.waitForSelector("text=Administrateur initial");
  assert.equal(await page.locator(".bandeau-essai").count(), 0, "bandeau retiré à la fin du test");

  // Interrupteur de la vue apprenant (02/10/2026, question 94, choix a) : en haut du volet sur poste, en
  // tête de l'Accès rapide sous 62 rem ; chaque vue reprend sa page, le profil choisi une fois. Sous
  // l'empreinte de la base, comme le test : la bascule n'écrit rien, journal compris.
  const interrupteur = page.locator("#volet-principal").getByRole("switch", { name: "Vue apprenant" });
  const vueApprenantActive = () => page.locator(".bandeau-essai:has-text('Mode test')").count();
  const profilAccueil = async () => (await page.locator(".accueil-titre .sur-titre").textContent()).trim();
  assert.equal(await interrupteur.getAttribute("aria-checked"), "false", "interrupteur éteint dans la vue d'administration");
  await page.goto(BASE + "/admin/questions?q=habillage");
  await fermerVisite();
  // Défilement sans animation : une animation encore en cours se poursuit dans Chromium après la remise
  // en haut de la vue d'arrivée (constaté le 02/10/2026) ; ce n'est pas ce que l'étape éprouve.
  await page.evaluate(() => window.scrollTo({ top: 400, behavior: "instant" }));
  assert.ok((await page.evaluate(() => window.scrollY)) > 0, "page d'administration défilée avant la bascule");
  await interrupteur.click();
  await page.waitForURL((u) => u.pathname === "/accueil" && u.search === "");
  await page.waitForSelector(".bandeau-essai:has-text('Mode test')");
  await fermerVisite();
  assert.equal(await interrupteur.getAttribute("aria-checked"), "true", "interrupteur allumé dans la vue apprenant");
  assert.equal(await page.evaluate(() => window.scrollY), 0, "la vue d'arrivée s'affiche depuis le haut");
  assert.equal(await page.locator("#volet-principal summary:has-text('Administration')").count(), 0, "volet de l'apprenant");
  assert.equal(await page.locator("button[aria-label='Utilisateur test — quitter']").count(), 1, "vue apprenant sous « Utilisateur test »");
  await capture("15b-interrupteur-vue-apprenant", page.locator("#volet-principal"));
  // Premier passage : rien de gardé ; la vue de l'agent (question 142) n'a plus de profil à choisir à l'écran :
  // celui d'un code qui n'en porte pas, et l'accueil le dit. Une adresse qui porte un profil le fait garder.
  assert.equal(await profilAccueil(), "Poste de travail", "premier passage : aucun profil");
  await page.waitForSelector("p.encart:has-text('Mode test sans filière ou sans niveau')");
  assert.deepEqual(
    await page.locator("#volet-principal a").evaluateAll((l) => l.map((a) => a.getAttribute("href"))),
    ["/accueil", "/", "/reperes", "/donnees-personnelles"],
    "vue apprenant de l'administration : menu de l'agent, l'interrupteur en tête du volet",
  );
  await page.goto(BASE + "/module/comportement-zac?parcours=integration&filiere=chimiotherapie&niveau=N1b");
  await fermerVisite();
  await interrupteur.focus();
  await page.keyboard.press("Space");
  await page.waitForURL((u) => u.pathname === "/admin/questions" && u.searchParams.get("q") === "habillage");
  await page.waitForSelector(".bandeau-essai", { state: "detached" });
  assert.equal(await interrupteur.getAttribute("aria-checked"), "false", "retour à l'administration, à la page quittée");
  assert.ok(await interrupteur.evaluate((b) => b === document.activeElement), "le focus reste sur l'interrupteur");
  await interrupteur.click();
  await page.waitForURL((u) => u.pathname === "/module/comportement-zac");
  await page.waitForSelector(".bandeau-essai");
  await fermerVisite();
  await page.goto(BASE + "/accueil");
  assert.match(await profilAccueil(), /· N1b$/, "la vue apprenant reprend son profil, gardé une fois");
  // Une page sans profil dans l'adresse : reprise telle quelle.
  await page.goto(BASE + "/reperes#niveaux");
  await fermerVisite();
  await interrupteur.click();
  await page.waitForURL((u) => u.pathname === "/admin/questions");
  await interrupteur.click();
  await page.waitForURL((u) => u.pathname === "/reperes");
  await page.waitForSelector(".bandeau-essai");
  // Double clic : une seule bascule, le second clic part de la même vue et n'est pas envoyé.
  await interrupteur.dblclick();
  await page.waitForURL((u) => u.pathname === "/admin/questions");
  await page.waitForTimeout(1500);
  assert.ok(new URL(page.url()).pathname === "/admin/questions" && (await vueApprenantActive()) === 0, "double clic : une seule bascule");
  // Téléphone : le volet n'existe pas, l'interrupteur est en tête de l'Accès rapide, sur sa propre ligne sous le titre
  // (question 192, choix a).
  await page.setViewportSize({ width: 390, height: 844 });
  await page.evaluate(() => window.scrollTo(0, 0));
  await page.waitForTimeout(300);
  assert.equal(await interrupteur.isVisible(), false, "téléphone : volet masqué");
  await page.click("button.bouton-menu");
  await page.waitForSelector(".acces-rapide--ouvert");
  const interrupteurPanneau = page.locator("#acces-rapide").getByRole("switch", { name: "Vue apprenant" });
  assert.equal(await interrupteurPanneau.getAttribute("aria-checked"), "false");
  const lignePanneau = await page.evaluate(() => {
    const e = document.querySelector(".ar-entete");
    const b = document.querySelector(".ar-interrupteur button").getBoundingClientRect();
    const t = document.querySelector(".ar-entete h2").getBoundingClientRect();
    const x = document.querySelector(".ar-fermer").getBoundingClientRect();
    return { sousLeTitre: b.top >= t.bottom && b.top >= x.bottom, cible: Math.round(b.height), deborde: e.scrollWidth > e.clientWidth };
  });
  assert.deepEqual(lignePanneau, { sousLeTitre: true, cible: 44, deborde: false }, "sous le titre et la croix, cible de 44 px, rien ne déborde");
  await capture("15c-interrupteur-vue-telephone", page.locator("#acces-rapide .ar-entete"));
  await interrupteurPanneau.click();
  await page.waitForURL((u) => u.pathname === "/reperes");
  await page.waitForSelector(".bandeau-essai");
  assert.equal(await page.locator(".acces-rapide--ouvert").count(), 0, "un clic ferme le panneau");
  await page.evaluate(() => window.scrollTo(0, 0));
  await page.waitForTimeout(300);
  await page.click("button.bouton-menu");
  await page.waitForSelector(".acces-rapide--ouvert");
  assert.equal(await interrupteurPanneau.getAttribute("aria-checked"), "true");
  await interrupteurPanneau.click();
  await page.waitForURL((u) => u.pathname === "/admin/questions");
  await page.waitForSelector(".bandeau-essai", { state: "detached" });
  await page.setViewportSize({ width: 1280, height: 900 });
  // Poste : le panneau ne le porte pas, et la tabulation y reste enfermée sans lui.
  await page.keyboard.press("Control+k");
  await page.waitForSelector(".acces-rapide--ouvert");
  assert.equal(await interrupteurPanneau.isVisible(), false, "poste : pas d'interrupteur dans le panneau");
  await page.keyboard.press("Shift+Tab");
  await page.keyboard.press("Shift+Tab");
  assert.ok(await page.evaluate(() => document.getElementById("acces-rapide").contains(document.activeElement)), "tabulation enfermée dans le panneau");
  await page.keyboard.press("Escape");
  await page.waitForSelector(".acces-rapide", { state: "hidden" });
  if (baseAvant) {
    const baseApres = await empreinteBase();
    const ecarts = Object.keys({ ...baseAvant, ...baseApres }).filter((k) => baseAvant[k] !== baseApres[k]);
    assert.deepEqual(ecarts, [], "le test a laissé une trace en base : " + ecarts.join(", "));
  }
  await page.goto(BASE + "/#progression");
  await page.click("#progression button:has-text('Se détacher')");
  await page.waitForSelector("#progression button:has-text('Reprendre ma progression')");
  await page.evaluate(() => window.scrollTo(0, 0));
  await page.waitForTimeout(300);
  await page.click("button:has-text('quitter')");
  await page.waitForURL(/\/connexion/);
  // le tutorat démarre et termine un test de la même façon
  await page.fill("input[name=code]", codeTuteur);
  await page.click("button:has-text('Entrer')");
  await page.waitForURL(/\/accueil$/);
  await page.goto(BASE + "/admin/essai");
  assert.equal(await page.getByRole("switch", { name: "Vue apprenant" }).count(), 0, "tutorat : pas d'interrupteur dans sa vue");
  await page.click("button:has-text('Démarrer un test')");
  await page.waitForURL((u) => u.pathname === "/accueil");
  await fermerVisite();
  await page.waitForSelector(".bandeau-essai:has-text('Mode test')");
  assert.equal(await page.locator("button[aria-label='Utilisateur test — quitter']").count(), 1, "tutorat : vue apprenant");
  assert.equal(await page.getByRole("switch", { name: "Vue apprenant" }).count(), 0, "tutorat : pas d'interrupteur de la vue apprenant");
  // Le bandeau est dans l'en-tête, qui se masque au défilement descendant : on remonte d'abord,
  // comme pour l'administrateur plus haut (échec observé le 23/09/2026, bouton hors écran).
  await page.evaluate(() => window.scrollTo(0, 0));
  await page.waitForTimeout(300);
  await page.click(".bandeau-essai button:has-text('Terminer le test')");
  await page.waitForURL(/\/admin\/essai$/);
  assert.equal(await page.locator(".bandeau-essai").count(), 0, "tutorat : bandeau retiré à la fin du test");
  await page.evaluate(() => window.scrollTo(0, 0));
  await page.waitForTimeout(300);
  await page.click("button:has-text('quitter')");
  await page.waitForURL(/\/connexion/);
  await ok(
    `utilisateur test : profil choisi au départ (accueil de l'agent en pastilles et niveau cible, question 142), lien au menu ; menu réduit de l'agent, sortie visible ; ` +
      `réglage en trois pastilles avec « M'entraîner » (entraînement gardé), corrigé réduit ; parcours apprenant jusqu'au rapport ${numeroTest} (filigrane), signalement retenu, ` +
      "rattachement du poste ignoré, administration fermée pendant le test, tutorat compris ; " +
      "interrupteur de la vue apprenant (volet sur poste, Accès rapide sur téléphone, sans hausser sa ligne) : chaque vue reprend sa page depuis le haut, " +
      "le profil gardé depuis l'adresse, avis sans profil, le focus reste, un double clic ne bascule qu'une fois, tutorat sans interrupteur ; " +
      (baseAvant ? "base identique avant et après, table par table et séquence par séquence" : "base NON comparée (DATABASE_URL absente)"),
  );

  // 14d ter. quatre heures sans activité (23/09/2026) : la session et le rattachement de
  //          l'apprenant tombent ; il faut retaper son code d'accès, et l'apprenant le sien.
  //          Quatre heures ne s'attendent pas : le scénario signe, avec le secret du serveur,
  //          des jetons datés d'avant, et avance l'horloge d'un navigateur.
  const { createHmac } = require("node:crypto");
  // Même repli que `secretEffectif` (lib/jeton-web.ts) : serveur et scénario partagent l'environnement.
  const secretServeur =
    process.env.AUTH_SECRET && process.env.AUTH_SECRET.length >= 16
      ? process.env.AUTH_SECRET
      : "developpement-non-securise-definir-AUTH_SECRET";
  const maintenant = () => Math.floor(Date.now() / 1000);
  const lireJeton = async (c, nom) => {
    const v = (await c.cookies(BASE)).find((k) => k.name === nom)?.value;
    return v ? JSON.parse(Buffer.from(v.split(".")[0], "base64url").toString()) : null;
  };
  const poserCookie = async (c, nom, valeur) => {
    await c.addCookies([{ name: nom, value: valeur, url: BASE, httpOnly: true, sameSite: "Lax" }]);
    assert.equal((await c.cookies(BASE)).filter((k) => k.name === nom).length, 1, "un seul cookie " + nom);
  };
  const poserJeton = (c, nom, charge) => {
    const b = Buffer.from(JSON.stringify(charge)).toString("base64url");
    return poserCookie(c, nom, `${b}.${createHmac("sha256", secretServeur).update(b).digest("base64url")}`);
  };
  /** Attend que le signal d'activité de la page ait écrit un cookie qui satisfait `condition`. */
  const attendreActivite = async (c, condition) => {
    for (let i = 0; i < 50; i++) {
      const a = await lireJeton(c, "fp_activite");
      if (a && condition(a)) return a;
      await new Promise((r) => setTimeout(r, 100));
    }
    throw new Error("cookie d'activité attendu : " + JSON.stringify(await lireJeton(c, "fp_activite")));
  };
  await page.fill("input[name=code]", codeAdmin);
  await page.click("button:has-text('Entrer')");
  await page.waitForURL(/\/accueil$/);
  await page.goto(BASE + "/#progression");
  await page.fill("#progression input[name=identifiant]", "AG-002");
  await page.fill("#progression input[name=code]", "5678");
  await page.click("#progression button:has-text('Reprendre ma progression')");
  await page.waitForURL(/progression=ok/);
  await page.waitForSelector("#progression code:has-text('AG-002')");
  const sessionOuverte = await lireJeton(ctx, "fp_session");
  const rattache = await lireJeton(ctx, "fp_progression");
  assert.ok(sessionOuverte.sid && Math.abs(sessionOuverte.vu - maintenant()) < 300, "session : identifiant et activité à l'ouverture");
  assert.ok(rattache.sid && rattache.sid !== sessionOuverte.sid && Math.abs(rattache.vu - maintenant()) < 300, "rattachement : identifiant propre et activité");
  // Ouvrir une page est une activité : le cookie d'activité se lie à la session et au rattachement.
  // Rechargements par `reload` : un `goto` vers la même adresse à ancre ne recharge pas la page.
  await page.goto(BASE + "/");
  await attendreActivite(ctx, (a) => a.sids.includes(sessionOuverte.sid) && a.sids.includes(rattache.sid) && maintenant() - a.vu < 60);
  // Rattachement inactif seul : l'apprenant ressaisit, la session reste.
  const jetonRattache = (await ctx.cookies(BASE)).find((k) => k.name === "fp_progression").value;
  await poserJeton(ctx, "fp_progression", { ...rattache, sid: "rattachement-ancien", vu: maintenant() - 4 * 3600 - 60 });
  await page.reload();
  await page.waitForSelector("#progression button:has-text('Reprendre ma progression')");
  assert.equal(await page.locator("button[aria-label$='quitter']").count(), 1, "rattachement inactif : la session, elle, reste ouverte");
  await poserCookie(ctx, "fp_progression", jetonRattache);
  await page.reload();
  await page.waitForSelector("#progression code:has-text('AG-002')");
  // Session ouverte il y a cinq heures, entretenue depuis par l'activité : elle vaut.
  await poserJeton(ctx, "fp_session", { ...sessionOuverte, vu: maintenant() - 5 * 3600 });
  await page.goto(BASE + "/admin");
  await page.waitForSelector("h1");
  // Le signal d'activité de la page doit être rentré avant qu'on écrive le cookie qu'il écrit.
  await page.waitForLoadState("networkidle");
  assert.equal(new URL(page.url()).pathname, "/admin", "session entretenue par l'activité : elle vaut malgré son ouverture ancienne");
  // Une activité notée pour une autre session ne compte pas : fermée, avec son motif et la page demandée.
  await poserJeton(ctx, "fp_activite", { vu: maintenant(), sids: ["une-autre-session"], exp: maintenant() + 3600 });
  await page.goto(BASE + "/admin/journal");
  await page.waitForURL(/\/connexion\?erreur=inactivite&suite=%2Fadmin%2Fjournal$/);
  await page.waitForSelector("[role=alert]:has-text('quatre heures sans activité')");
  assert.deepEqual(
    (await ctx.cookies(BASE)).map((k) => k.name).filter((n) => /^fp_(session|progression|activite)$/.test(n)),
    [],
    "session, rattachement et activité effacés",
  );
  // Le code retapé ramène à la page demandée ; l'apprenant, lui, ressaisit le sien.
  await page.fill("input[name=code]", codeAdmin);
  await page.click("button:has-text('Entrer')");
  await page.waitForURL(/\/admin\/journal$/);
  await page.goto(BASE + "/#progression");
  await page.waitForSelector("#progression button:has-text('Reprendre ma progression')");
  assert.equal(await page.locator("#progression code:has-text('AG-002')").count(), 0, "rattachement levé avec la session");
  await page.waitForLoadState("networkidle");
  // En API : refus motivé, cookies effacés. La page est quittée d'abord : son signal
  // d'activité ne doit pas entretenir la session pendant qu'on la vieillit.
  const sessionReprise = await lireJeton(ctx, "fp_session");
  assert.notEqual(sessionReprise.sid, sessionOuverte.sid, "nouvelle session, nouvel identifiant");
  await page.goto("about:blank");
  await ctx.clearCookies({ name: "fp_activite" });
  await poserJeton(ctx, "fp_session", { ...sessionReprise, vu: maintenant() - 4 * 3600 - 60 });
  const refusInactif = await page.request.get(BASE + "/api/activite");
  assert.equal(refusInactif.status(), 401, "API : session inactive refusée");
  assert.equal((await refusInactif.json()).code, "inactivite", "API : refus motivé");
  assert.equal(await lireJeton(ctx, "fp_session"), null, "API : session effacée");
  await page.goto(BASE + "/connexion");
  // Un onglet laissé ouvert : l'horloge du navigateur avance de quatre heures.
  const ctx3 = await browser.newContext({ viewport: { width: 1280, height: 900 } });
  await ctx3.addCookies([{ name: "fp_intro", value: "1", url: BASE }]); // introduction vue (étape 0 bis)
  surveillerTiers(ctx3);
  const page3 = await ctx3.newPage();
  page3.on("pageerror", (e) => console.log("ERREUR PAGE:", page3.url(), e.message));
  await page3.clock.install();
  await page3.goto(BASE + "/connexion");
  await page3.fill("input[name=code]", codeAdmin);
  await page3.click("button:has-text('Entrer')");
  await page3.waitForURL(/\/accueil$/);
  await page3.goto(BASE + "/admin/pilotage");
  await page3.waitForSelector("h1");
  await page3.waitForLoadState("networkidle");
  const session3 = await lireJeton(ctx3, "fp_session");
  await attendreActivite(ctx3, (a) => a.sids.includes(session3.sid));
  // Quatre heures sans geste dans cet onglet, mais une session entretenue ailleurs : il reste.
  await Promise.all([
    page3.waitForResponse((r) => r.url() === BASE + "/api/activite" && r.request().method() === "GET" && r.status() === 200),
    page3.clock.fastForward("04:00:30"),
  ]);
  await page3.waitForTimeout(1000);
  assert.equal(new URL(page3.url()).pathname, "/admin/pilotage", "session entretenue ailleurs : l'onglet reste");
  // La même session, sans activité depuis plus de quatre heures : l'onglet se remet seul à la connexion.
  await ctx3.clearCookies({ name: "fp_activite" });
  await poserJeton(ctx3, "fp_session", { ...session3, vu: maintenant() - 4 * 3600 - 60 });
  await page3.clock.fastForward("04:00:30");
  await page3.waitForURL(/\/connexion\?erreur=inactivite&suite=%2Fadmin%2Fpilotage$/);
  await page3.waitForSelector("[role=alert]:has-text('quatre heures sans activité')");
  await ctx3.close();
  await ok(
    "quatre heures sans activité : session et rattachement fermés, code retapé et retour à la page demandée, " +
      "activité liée à ses seuls jetons, refus motivé en API ; onglet laissé ouvert remis seul à la connexion, " +
      "entretenu ailleurs il reste",
  );

  // 14d quater. ordre propre à un apprenant (question 56, choix a) : fixé pour AG-002 sur le
  //             profil Chimiothérapie · N1c ; rattaché, il le voit avant l'ordre du profil,
  //             et le module suivant le suit ; détaché, le profil reprend ; la purge de sa
  //             progression l'emporte. Identifiant clos ou inconnu refusé.
  await page.fill("input[name=code]", codeAdmin);
  await page.click("button:has-text('Entrer')");
  await page.waitForURL(/\/accueil$/);
  await page.goto(BASE + "/admin/ordonnancement");
  await page.selectOption("select[name=filiere]", "chimiotherapie");
  await page.selectOption("select[name=niveau]", "N1c");
  await page.fill("input[name=agent]", "AG-999");
  await page.click("button:has-text('Afficher les modules')");
  await page.waitForSelector("[role=alert]:has-text('Identifiant d\\'apprenant inconnu')");
  assert.equal(await lignesOrdre.count(), 0, "identifiant inconnu : aucune liste à ranger");
  await page.goto(BASE + "/admin/ordonnancement?parcours=integration&filiere=chimiotherapie&niveau=N1c&agent=ag%201");
  await page.waitForSelector("[role=alert]:has-text('Identifiant clos')");
  await page.goto(BASE + "/admin/ordonnancement");
  await page.selectOption("select[name=filiere]", "chimiotherapie");
  await page.selectOption("select[name=niveau]", "N1c");
  await page.fill("input[name=agent]", "ag 2");
  await page.click("button:has-text('Afficher les modules')");
  await page.waitForURL(/agent=ag/i);
  await page.waitForSelector("text=Pas encore d'ordre propre à AG-002");
  const apprenantAvant = await idsOrdre();
  const attenduApprenant = deplacerId(apprenantAvant, apprenantAvant.length - 1, 0);
  await lignesOrdre.last().locator("input.ordonnable-rang").fill("1");
  await lignesOrdre.last().locator("input.ordonnable-rang").press("Enter");
  assert.deepEqual(await idsOrdre(), attenduApprenant, "ordre de l'apprenant : numéro saisi");
  const titresApprenant = await titresOrdre();
  await page.click("button:has-text(\"Enregistrer l'ordre de AG-002\")");
  await page.waitForURL(/ok=apprenant/);
  await page.waitForSelector("text=Ordre propre à AG-002 sur ce profil, fixé le");
  assert.deepEqual(await idsOrdre(), attenduApprenant, "ordre de l'apprenant relu");
  await page.waitForSelector("#t-apprenants + ul a:has-text('AG-002')");
  // Rattaché, l'apprenant voit son ordre, avant celui du profil (qui n'en a pas ici).
  await page.goto(BASE + "/#progression");
  await page.fill("#progression input[name=identifiant]", "AG-002");
  await page.fill("#progression input[name=code]", "5678");
  await page.click("#progression button:has-text('Reprendre ma progression')");
  await page.waitForURL(/progression=ok/);
  await page.locator("#composer select").nth(0).selectOption("chimiotherapie");
  await page.locator("#composer select").nth(1).selectOption("N1c");
  await page.waitForSelector("#modules .compte:has-text('dans votre ordre, fixé par le tutorat')");
  assert.deepEqual(await page.locator("#modules .grille .carte--module h3").allInnerTexts(), titresApprenant, "accueil dans l'ordre de l'apprenant");
  const lienApprenant = await page.locator("#modules .grille a.carte-lien").first().getAttribute("href");
  const rangApprenant = attenduApprenant.indexOf(/\/module\/([^?]+)/.exec(lienApprenant)[1]);
  await page.goto(BASE + lienApprenant);
  const positionApprenant = await page.locator("p.legende:has-text('Parcours :')").innerText();
  assert.ok(positionApprenant.includes(`module ${rangApprenant + 1} sur ${attenduApprenant.length}`), "rang dans l'ordre de l'apprenant : " + positionApprenant);
  if (rangApprenant + 1 < attenduApprenant.length) {
    assert.ok(positionApprenant.includes(`suivant : ${titresApprenant[rangApprenant + 1]}`), "suivant dans l'ordre de l'apprenant : " + positionApprenant);
  }
  // Détaché, le profil reprend : sans ordre de profil, les blocs.
  await page.goto(BASE + "/#progression");
  await page.click("#progression button:has-text('Se détacher')");
  await page.waitForSelector("#progression button:has-text('Reprendre ma progression')");
  await page.goto(BASE + "/?parcours=integration&filiere=chimiotherapie&niveau=N1c");
  await page.waitForSelector("h2:has-text('Socle transversal')");
  assert.equal(await page.locator("#modules .compte:has-text('dans votre ordre')").count(), 0, "détaché : plus d'ordre propre");
  // La purge de la progression de l'apprenant emporte son ordre.
  await page.goto(BASE + "/admin/personnel");
  await page.locator("tr:has(code:has-text('AG-002')) a[href^='/admin/personnel/']").first().click();
  await page.waitForSelector("h2:has-text('Ordre propre des modules')");
  await page.fill("input[name=confirmation]", "AG-002");
  await page.click("button:has-text('Purger')");
  await page.waitForURL(/ok=purge/);
  await page.goto(BASE + "/admin/ordonnancement");
  assert.equal(await page.locator("#t-apprenants").count(), 0, "ordre propre purgé avec la progression");
  await page.goto(BASE + "/admin/journal");
  await page.waitForSelector("code:text-is('ordonnancement:apprenant')");
  await ok("ordre propre à un apprenant : identifiant inconnu ou clos refusé, ordre fixé et relu ; rattaché, il passe avant le profil et le module suivant le suit ; détaché, le profil reprend ; purgé avec sa progression ; journalisé");

  // 14d quinquies. liens vers les modules (tâche 69, recommandation retenue le 23/09/2026) :
  //                un module nommé s'ouvre d'un clic ; un critère « À rédiger » reste du texte.
  //                Rapports et pilotage se vérifient à l'étape 10f : le seul rapport du
  //                parcours est supprimé ensuite.
  await page.goto(BASE + "/admin/signalements");
  assert.ok(
    (await page.locator("li.carte .etape-tete a[href^='/module/']").count()) > 0,
    "signalements : le module de la question s'ouvre",
  );
  await page.goto(BASE + "/reperes#programme");
  const lienCritere = page.locator("section#programme .ligne-critere a[href='/module/comportement-zac']");
  assert.ok((await lienCritere.count()) > 0, "Repères : un critère rédigé ouvre son module");
  assert.equal(
    await page.locator("section#programme .ligne-critere:has(.pastille-etat[data-etat='a-rediger']) a").count(),
    0,
    "Repères : un critère à rédiger reste du texte",
  );
  // Les grands modules du programme complet sont repliés : on déplie celui du critère.
  const blocCritere = page.locator("section#programme details:has(a[href='/module/comportement-zac'])").first();
  if ((await blocCritere.getAttribute("open")) === null) await blocCritere.locator(":scope > summary").click();
  await lienCritere.first().click();
  await page.waitForURL(/\/module\/comportement-zac$/);
  await page.waitForSelector("h1");
  await ok("liens vers les modules : signalements et Repères ouvrent le module ; un critère à rédiger reste du texte (rapports et pilotage : étape 10f)");

  // 14d sexies. statistiques de réussite (question 78, choix a) : un module dédié, trois questions,
  //             cinq agents, sept essais. Trois agents échouent au premier essai, deux d'entre eux
  //             réussissent au second ; deux réussissent d'emblée, l'un rattaché qui émet aussi son
  //             rapport (compté une fois), l'autre sans rattachement, par son seul rapport émis. Le
  //             barème conclut ici à trois questions, pour que ces rapports puissent être émis.
  //             Classement, fiche, banque, page du module, Pilotage et tableurs lisent les mêmes
  //             chiffres ; aucun taux sous cinq agents distincts.
  await page.goto(BASE + "/admin/bareme");
  await page.fill("input[name=minQuestions]", "3");
  await page.click("button:has-text('Enregistrer le barème')");
  await page.waitForURL(/ok=enregistre/);
  await page.goto(BASE + "/admin/modules");
  await page.fill("input[name=titre]", "Module statistiques test");
  await page.fill("input[name=objectif]", "Mesurer la réussite des agents.");
  await page.fill("textarea[name=presentation]", "Module dédié aux statistiques de réussite.");
  await page.check("input[name=filieres][value=chimiotherapie]");
  await page.check("input[name=niveaux][value=N1c]");
  await page.fill("input[name=seuil]", "60");
  await page.click("button:has-text('Créer le module')");
  await page.waitForURL(/\/admin\/modules\/mod-[A-Za-z0-9_-]+\?ok=cree/);
  const idStat = page.url().match(/\/admin\/modules\/(mod-[A-Za-z0-9_-]+)/)[1];
  await page.click("button:has-text('Publier')");
  await page.waitForURL(/ok=publie/);
  const TEXTE_STAT = `QCM 1. Statistiques : quelle est la réponse de référence ?
A. Réponse de référence (V)
B. Piège fréquent (F)
C. Leurre ignoré (F)
D. Autre erreur (F)
Justification : la réponse de référence.
Source : Procédure statistiques — section 2

QIM 2. Statistiques : indiquer les propositions exactes.
A. Énoncé juste alpha (V)
B. Énoncé faux bêta (F)
C. Énoncé juste gamma (V)
Justification : alpha et gamma.
Source : Procédure statistiques — section 2

QCM 3. Statistiques : question que personne ne réussit ?
A. Réponse ignorée de tous (V)
B. Réponse répandue (F)
C. Réponse rare (F)
Justification : un piège de formulation.
Source : Procédure statistiques — section 5`;
  await page.goto(BASE + "/admin/questions/import?module=" + idStat);
  await page.selectOption("select[name=moduleId]", idStat);
  await page.fill("textarea[name=texte]", TEXTE_STAT);
  await page.click("button:has-text('Analyser')");
  await page.waitForSelector("h2:has-text('Aperçu — 3 questions')");
  await page.click("button:has-text('Ajouter à la banque')");
  await page.waitForSelector("text=3 questions ajoutées");
  // L'administration valide ses propres questions (tracé comme tel).
  for (let i = 0; i < 4; i++) {
    await page.goto(BASE + "/admin/questions?vue=liste&module=" + idStat + "&statut=a_verifier");
    const valider = page.locator(".question-ligne form button:has-text('Valider')").first();
    if (!(await valider.count())) break;
    await Promise.all([
      page.waitForResponse((r) => r.request().method() === "POST" && r.status() === 303),
      valider.click(),
    ]);
  }
  await page.goto(BASE + "/admin/questions?vue=liste&module=" + idStat + "&statut=valide");
  assert.equal(await page.locator(".question-ligne").count(), 3, "statistiques : trois questions validées");
  // Avant tout essai : ni ligne de statistiques dans la banque, ni bandeau sur la page du module.
  assert.equal(await page.locator(".stat-question").count(), 0, "banque : rien tant que la question n'a pas été posée");
  await page.goto(BASE + "/module/" + idStat);
  assert.equal(await page.locator(".stat-bandeau").count(), 0, "module jamais évalué : aucun bandeau");

  const agentsStat = [];
  for (let i = 0; i < 5; i++) {
    await page.goto(BASE + "/admin/personnel");
    await page.click("button:has-text('Créer un identifiant')");
    await page.waitForURL(/ok=cree&identifiant=AG-\d+/);
    agentsStat.push(new URL(page.url()).searchParams.get("identifiant"));
  }
  const rattacherStat = async (identifiant) => {
    await page.goto(BASE + "/#progression");
    await page.fill("#progression input[name=identifiant]", identifiant);
    await page.click("#progression button:has-text('Reprendre ma progression')");
    await page.waitForURL(new RegExp("premiere=" + identifiant));
    await page.fill("input[name=nouveauCode]", "2468");
    await page.fill("input[name=confirmation]", "2468");
    await page.click("button:has-text('Choisir ce code')");
    await page.waitForURL(/progression=ok/);
  };
  const detacherStat = async () => {
    await page.goto(BASE + "/#progression");
    await page.click("#progression button:has-text('Se détacher')");
    await page.waitForSelector("#progression button:has-text('Reprendre ma progression')");
  };
  /** Un essai : `faux` est la mauvaise réponse choisie au QCM 1 (échec), `null` pour réussir. */
  const passerStat = async (faux) => {
    await page.goto(BASE + "/module/" + idStat + "/evaluation");
    await page.click("button:has-text('Commencer')");
    await page.waitForSelector("fieldset.question");
    const fs = page.locator("fieldset.question");
    assert.equal(await fs.count(), 3, "statistiques : les trois questions du module sont tirées");
    for (let i = 0; i < 3; i++) {
      const f = fs.nth(i);
      if (await f.locator(".proposition").count()) {
        // L'échec juge vraie la proposition fausse.
        for (const [texte, vrai] of [["Énoncé juste alpha", true], ["Énoncé faux bêta", false], ["Énoncé juste gamma", true]]) {
          await f.locator(".proposition", { hasText: texte }).locator(`label:has-text('${vrai || faux ? "Vrai" : "Faux"}') input`).check();
        }
      } else if ((await f.locator(".question-enonce").innerText()).includes("personne ne réussit")) {
        await f.locator("label.option", { hasText: "Réponse répandue" }).locator("input").check();
      } else {
        await f.locator("label.option", { hasText: faux ?? "Réponse de référence" }).locator("input").check();
      }
    }
    await validerEvaluation();
    await page.waitForSelector(".resultat-entete");
    const obtenu = Number((await page.locator(".resultat-entete .score").innerText()).replace(/[^\d,]/g, "").replace(",", "."));
    assert.ok(faux ? obtenu < 60 : obtenu >= 60, `statistiques : score ${obtenu} % pour un essai ${faux ? "raté" : "réussi"}`);
  };
  const emettreStat = async (identifiant) => {
    // Navigation client : la mémoire de session garde l'essai.
    await page.click("a:has-text('Rapport de session')");
    await page.waitForSelector("#rapport");
    if (identifiant) await page.fill("input[name=identifiant]", identifiant);
    const ligneEmise = page.locator(".ligne-rapport", { hasText: "Module statistiques test" }).last();
    await ligneEmise.locator("button:has-text('Émettre et enregistrer')").click();
    await ligneEmise.locator("text=émis sous le n° RAP-").waitFor();
  };
  // Agents 1 et 2 : raté (piège choisi), puis réussi. Agent 3 : raté, sans reprise.
  for (const [i, faux, reprise] of [[0, "Piège fréquent", true], [1, "Piège fréquent", true], [2, "Autre erreur", false]]) {
    await rattacherStat(agentsStat[i]);
    await passerStat(faux);
    if (reprise) await passerStat(null);
    await detacherStat();
  }
  // Agent 4 : réussi d'emblée, rattaché, et émis — une seule fois compté.
  await rattacherStat(agentsStat[3]);
  await passerStat(null);
  await emettreStat(null);
  await detacherStat();
  // Agent 5 : réussi d'emblée, sans rattachement : son rapport émis est son seul essai connu.
  await passerStat(null);
  await emettreStat(agentsStat[4]);

  // Classement : le plus faible d'abord ; seul module à cinq agents, il ouvre la liste.
  const normal = (s) => (s ?? "").replace(/\s+/g, " ").trim();
  await page.goto(BASE + "/admin/statistiques");
  const ligneStat = page.locator(".liste-stats > li", { hasText: "Module statistiques test" });
  const texteLigneStat = normal(await ligneStat.textContent());
  assert.match(texteLigneStat, /^À revoir/, "classement : module à revoir, sous 60 % au premier essai");
  assert.match(texteLigneStat, /5 agents · 7 essais/, "classement : sept essais, l'évaluation émise comptée une fois");
  assert.match(texteLigneStat, /Premier essai : 40 % IC 95 % 12–77/, "classement : deux premiers essais réussis sur cinq, et leur intervalle");
  assert.match(texteLigneStat, /Final : 80 % IC 95 % 38–96/, "classement : quatre agents sur cinq finissent par réussir");
  assert.equal(normal(await page.locator(".liste-stats > li").first().locator("a").textContent()), "Module statistiques test");
  assert.ok((await page.locator("#volet-principal a[href='/admin/statistiques']").count()) >= 1, "menu Suivi : Statistiques");

  // Fiche du module.
  await ligneStat.locator("a").click();
  await page.waitForURL(new RegExp(`/admin/statistiques/${idStat}$`));
  const cartoucheStat = async (libelle) =>
    normal(await page.locator(".cartouche", { has: page.locator(".cartouche-libelle", { hasText: libelle }) }).locator(".cartouche-valeur").textContent());
  assert.equal(await cartoucheStat("Agents évalués"), "5");
  assert.equal(await cartoucheStat("Réussite au premier essai"), "40 %");
  assert.equal(await cartoucheStat("Réussite finale"), "80 %");
  assert.equal(await cartoucheStat("Essais pour réussir"), "—", "quatre agents ont réussi : pas de moyenne sous cinq");
  const lignesQStat = page.locator("#questions tbody tr");
  assert.equal(await lignesQStat.count(), 3);
  assert.match(normal(await page.locator("#questions .compte").textContent()), /3 question\(s\) · 1 à revoir/);
  // La moins réussie d'abord : personne ne la réussit. Cellules : question, posée, réussie, discrimination, sans réponse.
  const cellulesStat = async (ligne) => (await ligne.locator("td").allTextContents()).map(normal);
  const dure = await cellulesStat(lignesQStat.first());
  assert.match(dure[0], /personne ne réussit.*Très difficile.*vérifier que le module enseigne ce point/, "question très difficile, et quoi en faire");
  assert.deepEqual(dure.slice(1), ["7", "0 % IC 95 % 0–35", "—", "0 %"], "posée sept fois, jamais réussie ; discrimination indéfinie");
  const reference = await cellulesStat(lignesQStat.filter({ hasText: "quelle est la réponse de référence" }));
  assert.deepEqual(reference.slice(1), ["7", "57 % IC 95 % 25–84", "1", "0 %"], "réussie 4 fois sur 7, discrimination 1");
  const manquesStat = normal(await page.locator("#manques").textContent());
  assert.match(manquesStat, /43 %\s*Proposition fausse jugée vraie : Énoncé faux bêta\s*3 sur 7 essais/);
  assert.match(manquesStat, /29 %\s*Mauvaise réponse choisie : Piège fréquent\s*2 sur 7 essais/);
  assert.match(manquesStat, /Mauvaises réponses que personne ne choisit/);
  assert.match(manquesStat, /« Leurre ignoré »/);
  assert.match(manquesStat, /« Réponse rare »/);
  assert.doesNotMatch(manquesStat, /« Autre erreur »/, "choisie une fois sur sept : elle piège encore");
  const sourcesStat = page.locator("#sources li");
  assert.equal(await sourcesStat.count(), 2);
  assert.match(normal(await sourcesStat.first().textContent()), /section 5\s*0 % IC 95 % 0–35 · 1 question$/);
  assert.match(normal(await sourcesStat.nth(1).textContent()), /section 2\s*57 % IC 95 % 33–79 · 2 questions$/);

  // Action d'amélioration : consignée, comparée avant / après, supprimée par l'administration.
  await page.fill("#actions input[name=description]", "Question 3 reformulée");
  await page.click("#actions button:has-text('Consigner')");
  await page.waitForURL(/ok=action/);
  const actionStat = page.locator("#actions li", { hasText: "Question 3 reformulée" });
  assert.match(normal(await actionStat.textContent()), /Avant : — \(0 premier essai, 5 requis\) · Après : 40 % IC 95 % 12–77/);
  await actionStat.locator("button:has-text('Supprimer cette action')").click();
  await page.waitForURL(/ok=suppression/);
  assert.equal(await page.locator("#actions li", { hasText: "Question 3 reformulée" }).count(), 0, "action supprimée");

  // Tableurs : agrégés, aux chiffres de l'écran.
  const csvStat = async (q) => {
    const r = await page.request.get(BASE + "/admin/statistiques/export.csv?" + q);
    assert.equal(r.status(), 200, "tableur " + q);
    assert.match(r.headers()["content-type"], /^text\/csv/);
    return r.text();
  };
  assert.match(await csvStat("type=modules"), new RegExp(`\\r\\nModule statistiques test;${idStat};5;7;5;40;12;77;80;;\\d+;oui\\r\\n`));
  assert.match(await csvStat(`type=questions&module=${idStat}`), /question que personne ne réussit \?;[^;]+;QCM;7;0;0;35;;0;Très difficile/);
  assert.match(await csvStat(`type=elements&module=${idStat}`), /;distracteur;Leurre ignoré;7;0;0;0;0;oui/);
  assert.equal((await page.request.get(BASE + "/admin/statistiques/export.csv?type=elements")).status(), 400, "tableur des réponses : module requis");

  // Banque : la ligne de chaque question, les mêmes repères, le filtre « à revoir ».
  await page.goto(BASE + "/admin/questions?vue=liste&module=" + idStat);
  const ligneDure = page.locator(".question-ligne", { hasText: "personne ne réussit" });
  await ligneDure.locator(".etiquette", { hasText: "À revoir (statistiques)" }).waitFor();
  assert.match(normal(await ligneDure.locator(".stat-question").textContent()), /réussie 0 % \(IC 95 % 0–35\) sur 7 essais · Très difficile/);
  assert.match(await ligneDure.locator(".stat-question a").getAttribute("href"), new RegExp(`^/admin/statistiques/${idStat}#q-`));
  const ligneReference = page.locator(".question-ligne", { hasText: "quelle est la réponse de référence" });
  assert.match(normal(await ligneReference.locator(".stat-question").textContent()), /réussie 57 % \(IC 95 % 25–84\) sur 7 essais · discrimination 1 · Analyse$/, "même discrimination que la fiche, calculée par la base");
  assert.equal(await ligneReference.locator(".etiquette", { hasText: "À revoir (statistiques)" }).count(), 0);
  await page.goto(BASE + "/admin/questions?vue=liste&module=" + idStat + "&stat=a-revoir");
  assert.equal(await page.locator(".question-ligne").count(), 1, "filtre « à revoir » : la seule question très difficile");
  await page.locator(".question-ligne", { hasText: "personne ne réussit" }).waitFor();

  // Page du module (tutorat et administration) et Pilotage.
  await page.goto(BASE + "/module/" + idStat);
  assert.match(normal(await page.locator(".stat-bandeau").textContent()), /réussite au premier essai 40 % \(IC 95 % 12–77\) sur 5 agents · à revoir · Voir l'analyse$/);
  await page.goto(BASE + "/admin/pilotage");
  assert.equal(await page.locator("a[href='/admin/statistiques']", { hasText: "Questions les plus manquées" }).count(), 1, "Pilotage : renvoi aux Statistiques");
  assert.ok((await page.locator(`a[href='/admin/statistiques/${idStat}']`).count()) >= 1, "Pilotage : le module des rapports émis ouvre son analyse");
  await page.goto(BASE + "/admin/journal");
  for (const action of ["statistiques:action", "statistiques:action-supprimee", "export:statistiques"]) {
    await page.waitForSelector(`code:text-is('${action}')`);
  }
  await page.goto(BASE + "/admin/bareme");
  await page.click("button:has-text('Rétablir les valeurs par défaut')");
  await page.waitForURL(/ok=defaut/);

  // 14d sexies bis. lot 4, administration (09/12/2026) : l'écran « Tests » (question 110), la grille agents ×
  //                 modules (118), la liste des rapports paginée et filtrée en base (133), les écrans sans notice
  //                 (123). Les sept essais des statistiques y servent : cinq évaluations conservées non émises, une
  //                 conservée et émise (une seule ligne), un rapport émis sans trace (agent non rattaché).
  const compteLot4 = async () => {
    const t = (await page.locator("form.filtres .filtres-compte").innerText()).trim();
    const m = /^(\d+) \D+ sur (\d+)/.exec(t) ?? /^(\d+) \D+$/.exec(t);
    assert.ok(m, "compte de la barre — " + t);
    return { retenus: Number(m[1]), total: Number(m[2] ?? m[1]) };
  };
  await page.goto(BASE + "/admin/personnel");
  assert.deepEqual(
    (await page.locator("nav.onglets-personnel a").allInnerTexts()).map((t) => t.trim()),
    ["Répertoire", "Grille", "Tests", "Ancienneté"],
    "Personnel : quatre onglets pour l'administration",
  );
  assert.equal(await page.locator(".panneau-titre p").count(), 0, "Personnel : plus de notice (question 123)");
  assert.equal(await page.locator("text=L'identifiant ouvre la fiche de l'agent").count(), 0, "Personnel : notice des identifiants retirée");
  await page.locator("p.legende", { hasText: "la correspondance avec les personnes est tenue par le pharmacien responsable, hors du site." }).waitFor();
  await page.click("nav.onglets-personnel a:has-text('Tests')");
  await page.waitForURL((u) => new URL(u).pathname === "/admin/personnel/tests");
  await page.waitForSelector("h1:has-text('Tests réalisés')");
  assert.ok((await page.locator(".panneau-titre").innerText()).includes("ne vaut pas habilitation"), "Tests : phrase d'habilitation visible");
  const lignesTests = page.locator("table.tableau-tests tbody tr");
  assert.equal(await lignesTests.filter({ hasText: "Entraînement" }).count(), 0, "Tests : pas d'entraînement sans le filtre Nature");
  await page.goto(BASE + "/admin/personnel/tests?module=" + encodeURIComponent(idStat));
  assert.equal(await lignesTests.count(), 7, "Tests : les sept essais du module, l'évaluation émise comptée une fois");
  assert.equal((await compteLot4()).retenus, 7, "Tests : la barre compte ce que montre la liste");
  assert.equal(await lignesTests.filter({ has: page.locator(".etiquette", { hasText: /^brut$/ }) }).count(), 5, "Tests : cinq verdicts bruts, non émis");
  assert.equal(await lignesTests.filter({ has: page.locator(".etiquette", { hasText: /^retenu$/ }) }).count(), 2, "Tests : deux verdicts de rapport");
  const ligneSansTrace = lignesTests.filter({ hasText: agentsStat[4] });
  assert.equal(await ligneSansTrace.count(), 1, "Tests : le rapport sans trace, une ligne");
  const lienRapportStat = await ligneSansTrace.locator("td").first().locator("a").getAttribute("href");
  assert.match(lienRapportStat, /^\/admin\/rapports\/[A-Za-z0-9_-]+$/, "Tests : la ligne d'un test émis ouvre le rapport");
  assert.match(
    await lignesTests.filter({ hasText: agentsStat[2] }).locator("td").first().locator("a").getAttribute("href"),
    /^\/admin\/personnel\/\d+$/,
    "Tests : la ligne d'un test non émis ouvre la fiche de l'agent",
  );
  await page.goto(BASE + "/admin/personnel/tests?etape=non_emis&module=" + encodeURIComponent(idStat));
  assert.equal(await lignesTests.count(), 5, "Tests : étape « non émis »");
  await page.goto(BASE + "/admin/personnel/tests?etape=a_arbitrer&module=" + encodeURIComponent(idStat));
  assert.equal(await lignesTests.count(), 2, "Tests : étape « à arbitrer », en base");
  await page.goto(BASE + "/admin/personnel/tests?module=" + encodeURIComponent(idStat) + "&agent=" + agentsStat[0].toLowerCase());
  assert.equal(await lignesTests.count(), 2, "Tests : un agent, ses deux essais");
  await page.goto(BASE + "/admin/personnel/tests?nature=entrainement");
  assert.equal(await lignesTests.filter({ hasText: "Évaluation" }).count(), 0, "Tests : sous le filtre Nature, les entraînements seuls");
  await page.goto(BASE + "/admin/personnel/tests?suite=" + encodeURIComponent("x' OR '1'='1"));
  assert.equal(await page.locator("nav.pages-journal").count(), 0, "Tests : un curseur forgé est ignoré, première page");
  await ok("écran « Tests » (question 110) : onglet de Personnel, une ligne par test — l'évaluation émise une fois, le rapport sans trace —, verdict brut ou retenu, étape, filtres agent, module, étape et nature en base, la ligne ouvre le rapport ou la fiche ; phrase d'habilitation visible");

  // Grille agents × modules (question 118) : filtre obligatoire, pastilles et leur mot, rapport sans trace signalé.
  await page.goto(BASE + "/admin/personnel/grille");
  await page.locator(".encart", { hasText: "Choisissez une filière ou un bloc." }).waitFor();
  assert.equal(await page.locator("table.grille-agents").count(), 0, "grille : pas sans périmètre");
  await page.goto(BASE + "/admin/personnel/grille?filiere=chimiotherapie");
  await page.locator(".panneau-titre", { hasText: "Avant arbitrage : ne vaut pas habilitation." }).waitFor();
  const colonnesGrille = await page.locator("table.grille-agents thead th").allInnerTexts();
  const iStat = colonnesGrille.findIndex((t) => t.includes("Module statistiques test"));
  assert.ok(iStat > 0, "grille : le module de la filière en colonne");
  const caseGrille = (ag) =>
    page.locator("table.grille-agents tbody tr", { has: page.locator(`th code:text-is("${ag}")`) }).locator("td").nth(iStat - 1);
  const nomCase = async (ag) => (await caseGrille(ag).locator(".pastille-etat").getAttribute("aria-label")) ?? "";
  assert.match(await nomCase(agentsStat[4]), /rapport émis/, "grille : l'agent non rattaché, d'après son rapport émis");
  assert.doesNotMatch(await nomCase(agentsStat[4]), /pas commencé/, "grille : jamais « pas commencé » quand un rapport est émis");
  assert.doesNotMatch(await nomCase(agentsStat[3]), /rapport émis|pas commencé/, "grille : l'agent rattaché, d'après sa trace");
  assert.equal(await caseGrille(agentsStat[3]).locator(".pastille-etat-mot").count(), 1, "grille : la pastille porte son mot");
  await caseGrille(agentsStat[3]).locator("a").click();
  await page.waitForURL((u) => /^\/admin\/personnel\/\d+$/.test(new URL(u).pathname));
  await page.waitForSelector(`h1:has-text('Progression de ${agentsStat[3]}')`);
  assert.equal(await page.locator(".panneau-titre p").count(), 0, "fiche de l'agent : plus de notice (question 123)");
  await ok("grille agents × modules (question 118) : filière ou bloc obligatoire, une pastille et son mot par case, mention « avant arbitrage », agent non rattaché montré d'après son rapport émis, un clic ouvre la fiche de l'agent (sans notice)");

  // Rapports (question 133) : étape et verdict filtrés en base, sur tous les rapports ; sans notice (question 123).
  await page.goto(BASE + "/admin/rapports");
  assert.equal(await page.locator(".panneau-titre p").count(), 0, "Rapports : plus de notice");
  const totalRapports = (await compteLot4()).total;
  const lignesRapportsLot4 = page.locator("table.tableau tbody tr:has(a[href^='/admin/rapports/'])");
  let sommeEtapes = 0;
  for (const option of await page.locator("form.filtres select[name=etape] option:not([value=''])").all()) {
    const valeur = await option.getAttribute("value");
    const annonce = Number(/\((\d+)\)$/.exec((await option.innerText()).trim())[1]);
    await page.goto(BASE + "/admin/rapports?etape=" + valeur);
    assert.equal(await lignesRapportsLot4.count(), annonce, `Rapports : étape ${valeur}, la liste montre le nombre annoncé`);
    if (annonce > 0) assert.equal((await compteLot4()).retenus, annonce);
    sommeEtapes += annonce;
    await page.goto(BASE + "/admin/rapports");
  }
  assert.equal(sommeEtapes, totalRapports, "Rapports : les étapes font le total");
  let sommeVerdicts = 0;
  for (const v of ["acquis", "non_acquis", "non_concluant", "indetermine"]) {
    await page.goto(BASE + "/admin/rapports?verdict=" + v);
    sommeVerdicts += await lignesRapportsLot4.count();
  }
  assert.equal(sommeVerdicts, totalRapports, "Rapports : les verdicts retenus font le total");
  await page.goto(BASE + "/admin/rapports?suite=" + encodeURIComponent("2026-01-01T00:00:00.000000Z~x'--"));
  assert.equal(await lignesRapportsLot4.count(), Math.min(totalRapports, 100), "Rapports : un curseur forgé est ignoré, première page");
  assert.equal(await page.locator("nav.pages-journal").count(), 0, "Rapports : une seule page sous cent rapports");
  // Fiche d'un rapport en attente d'arbitrage : notices retirées, la correspondance tenue hors du site reste.
  await page.goto(BASE + lienRapportStat);
  await page.waitForSelector("h3:has-text('Arbitrage du tuteur')");
  assert.equal(await page.locator("text=l'outil ne tranche pas seul").count(), 0, "fiche : notice de l'arbitrage retirée");
  assert.equal(await page.locator("text=Le site ne connaît l'agent").count(), 0, "fiche : notice de l'édition retirée");
  await page.locator("p.legende", { hasText: "Reportez-vous à la correspondance tenue par le pharmacien responsable." }).waitFor();
  await page.locator("p.legende", { hasText: "Verdict brut : indéterminé" }).waitFor();
  await page.goto(BASE + "/admin");
  assert.equal(await page.locator("text=Un code ouvre un profil, pas un compte").count(), 0, "codes d'accès : notice retirée");
  assert.equal(await page.locator("text=Le site nomme le code").count(), 0, "codes d'accès : aide du type retirée");
  await ok("liste des rapports (question 133) : étape et verdict retenu filtrés en base, chaque option montrant ce qu'elle annonce, curseur forgé ignoré ; écrans de l'administration sans notice, mentions exigées gardées (question 123)");

  // Le tutorat lit les statistiques et consigne une action ; il n'en supprime pas.
  await rebrancher(codeTuteur);
  await page.goto(BASE + "/admin/statistiques/" + idStat);
  assert.equal(
    await page.locator("a:has-text('Ses questions dans la banque')").getAttribute("href"),
    `/admin/questions?module=${encodeURIComponent(idStat)}`,
    "les questions du module, en arborescence",
  );
  await page.fill("#actions input[name=description]", "Section 2 relue avec l'équipe");
  await page.click("#actions button:has-text('Consigner')");
  await page.waitForURL(/ok=action/);
  await page.locator("#actions li", { hasText: "Section 2 relue avec l'équipe" }).waitFor();
  assert.equal(await page.locator("#actions button:has-text('Supprimer cette action')").count(), 0, "tutorat : aucune suppression");
  await ok("statistiques de réussite : sept essais de cinq agents (émis et conservé comptés une fois, rapport seul compté) ; classement, fiche, banque, page du module, Pilotage et tableurs concordent ; premier essai 40 % (IC 12–77), final 80 % ; question très difficile, piège qui accroche, mauvaises réponses que personne ne choisit ; action consignée, comparée, supprimée par l'administration seule ; journalisé");

  // 14d sexies ter. lot 4, tutorat (question 105) : les écrans réservés à l'administration lui sont refusés par le
  //                 serveur ; ses écrans, son menu et son accueil ne changent pas.
  for (const ecran of ["/admin/personnel/tests", "/admin/personnel/grille", "/admin/personnel/anciennete"]) {
    const r = await page.request.get(BASE + ecran, { maxRedirects: 0 });
    assert.ok([303, 307, 308].includes(r.status()), `tutorat : ${ecran} refusé par le serveur (${r.status()})`);
    assert.ok(!new URL(r.headers()["location"] ?? "/", BASE).pathname.startsWith("/admin/personnel/"), `tutorat : ${ecran} renvoyé ailleurs`);
    await page.goto(BASE + ecran);
    assert.notEqual(new URL(page.url()).pathname, ecran, `tutorat : ${ecran} jamais affiché`);
    assert.equal(await page.locator("table.tableau-tests, table.grille-agents, #anciennete .ligne-attente").count(), 0);
  }
  // Question 143 (choix b) : ses notices et sa liste des 300 ont changé (étape suivante) ; le reste ne bouge pas.
  await page.goto(BASE + "/admin/personnel");
  assert.equal(await page.locator("nav.onglets-personnel").count(), 0, "tutorat : pas d'onglets réservés");
  await page.goto(BASE + "/admin/pilotage");
  await page.waitForSelector("h2:has-text('Questions les plus manquées')");
  await page.waitForSelector("#anciennete");
  assert.equal(await page.locator(".liens-attente").count(), 0, "tutorat : sa liste « En attente », pas les liens chiffrés");
  assert.equal(await page.locator("a[href='/admin/statistiques']", { hasText: "Questions les plus manquées" }).count(), 0, "tutorat : pas de renvoi aux Statistiques à la place");
  await page.goto(BASE + "/admin/rapports");
  assert.equal(await page.locator("h2:has-text('Purge manuelle')").count(), 0, "tutorat : pas de purge");
  await page.goto(BASE + "/admin/rapports?avant=2099-01-01");
  assert.equal(await page.locator("h2:has-text('Purge manuelle')").count(), 0, "tutorat : pas de purge, même date en main");
  assert.equal(await page.locator("button:has-text('Supprimer définitivement'), input[name=confirmation]").count(), 0, "tutorat : aucun formulaire de purge");
  assert.equal(await page.locator("#volet-principal a[href='/admin/questions?signalees=1']").count(), 1, "tutorat : « Signalées » au menu");
  assert.equal(await page.locator("#volet-principal a[href='/#modules']").count(), 1, "tutorat : Formation au menu");
  assert.deepEqual(
    (await page.locator("#volet-principal .rail-sous-titre").allTextContents()).map((t) => t.trim()),
    ["Suivi", "Équipe", "Questions", "Modules", "Squelette"],
    "tutorat : ses sous-menus",
  );
  await page.goto(BASE + "/accueil");
  await page.waitForSelector("h1:has-text('Le circuit')");
  await page.locator("main p.legende", { hasText: "Stockage des documents" }).waitFor();
  await page.keyboard.press("Control+k");
  await page.waitForSelector(".acces-rapide--ouvert");
  assert.equal(
    await page.locator('a.ar-item:has(.ar-libelle:text-is("Quiz de plus de 24 mois"))').getAttribute("href"),
    "/admin/pilotage#anciennete",
    "tutorat : les quiz anciens au Pilotage",
  );
  await page.keyboard.press("Escape");
  await page.waitForSelector(".acces-rapide", { state: "hidden" });
  await ok("tutorat (question 105) : Tests, Grille et Ancienneté refusés par le serveur, la purge aussi ; Personnel sans onglets, Pilotage avec ses sections, menu, accueil et « À faire » inchangés");

  // 14d sexies quater. question 143 (choix b) : les notices retirées par la question 123 et la liste des rapports
  //                    paginée de la question 133 valent aussi pour le tutorat, connecté à l'étape précédente. Des
  //                    rapports d'essai, insérés dans la base locale puis retirés, portent la liste au-delà de cent
  //                    et donnent au tuteur un rapport à viser, un à arbitrer et un visé par le tuteur.
  // Personnel et fiche de l'agent : plus de notice ; la correspondance tenue hors du site reste.
  await page.goto(BASE + "/admin/personnel");
  assert.equal(await page.locator(".panneau-titre p").count(), 0, "tutorat, Personnel : plus de notice");
  assert.equal(await page.locator("text=L'identifiant ouvre la fiche de l'agent").count(), 0, "tutorat, Personnel : notice des identifiants retirée");
  await page.locator("p.legende", { hasText: "la correspondance avec les personnes est tenue par le pharmacien responsable, hors du site." }).waitFor();
  await page.locator("table.tableau-agents a[href^='/admin/personnel/']").first().click();
  await page.waitForURL((u) => /^\/admin\/personnel\/\d+$/.test(new URL(u).pathname));
  await page.waitForSelector("h1:has-text('Progression de')");
  assert.equal(await page.locator(".panneau-titre p").count(), 0, "tutorat, fiche de l'agent : plus de notice");
  assert.equal(await page.locator("text=La liste propose les modules que ce code lui ouvre").count(), 0, "tutorat, fiche de l'agent : aide du composeur retirée");
  // Pilotage : plus de notice ; la phrase d'ancienneté et l'explication du verdict restent.
  await page.goto(BASE + "/admin/pilotage");
  assert.equal(await page.locator(".panneau-titre p").count(), 0, "tutorat, Pilotage : plus de notice");
  assert.equal(await page.locator("text=Lu sur les rapports émis").count(), 0, "tutorat, Pilotage : phrase du périmètre retirée");
  assert.equal(await page.locator("text=Le détail par agent et par critère").count(), 0, "tutorat, Pilotage : ligne de fin retirée");
  await page.locator("#anciennete p.legende", { hasText: "Aucune échéance n'est prononcée ici" }).waitFor();
  await page.locator("p.legende", { hasText: "Verdict retenu : celui de l'arbitrage du tuteur" }).waitFor();
  // Codes d'accès : plus de notice ni d'aide ; le refus des rôles hors de sa portée reste.
  await page.goto(BASE + "/admin");
  assert.equal(await page.locator("text=Un code ouvre un profil, pas un compte").count(), 0, "tutorat, codes d'accès : notice retirée");
  assert.equal(await page.locator("text=Le site nomme le code").count(), 0, "tutorat, codes d'accès : aide du type retirée");
  assert.equal(await page.locator("text=Révoquer ou supprimer un code ferme").count(), 0, "tutorat, codes d'accès : aide de la liste retirée");
  await page.locator("span.legende", { hasText: "Les codes d'administration et de tutorat ne vous sont pas accessibles." }).waitFor();
  // Rapports : plus de notice, la liste paginée par cent.
  await page.goto(BASE + "/admin/rapports");
  assert.equal(await page.locator(".panneau-titre p").count(), 0, "tutorat, Rapports : plus de notice");
  assert.equal(await page.locator("text=lus parmi les").count(), 0, "tutorat, Rapports : plus de plafond des 300");
  // Le compte de la barre, page comprise : « 205 rapports · 100 sur cette page », « 104 rapports sur 205 · … ».
  const compte143 = async () => {
    const t = (await page.locator("form.filtres .filtres-compte").innerText()).trim();
    const m = /^(\d+) [^\d·]+?(?: sur (\d+))?(?: · (\d+) sur cette page)?$/.exec(t);
    assert.ok(m, "compte de la barre — " + t);
    return { retenus: Number(m[1]), total: Number(m[2] ?? m[1]), page: m[3] === undefined ? null : Number(m[3]) };
  };
  const totalAvant143 = (await compte143()).total;
  const lignes143 = page.locator("table.tableau tbody tr:has(a[href^='/admin/rapports/'])");
  const urlBase143 = process.env.DATABASE_URL ? new URL(process.env.DATABASE_URL) : null;
  if (urlBase143 && ["localhost", "127.0.0.1", "[::1]"].includes(urlBase143.hostname)) {
    const { Client } = require("pg");
    const c = new Client({ connectionString: process.env.DATABASE_URL });
    await c.connect();
    const AJOUTES = 105;
    try {
      // Un agent qu'aucun code de tutorat ne relie : le tuteur peut viser et arbitrer ses rapports.
      const agent143 = (await c.query(
        "SELECT a.id, a.identifiant FROM agents a WHERE NOT EXISTS (SELECT 1 FROM acces x WHERE x.agent_id = a.id AND x.role = 'tuteur') ORDER BY a.id LIMIT 1",
      )).rows[0];
      assert.ok(agent143, "un agent pour les rapports d'essai");
      for (let k = 0; k < AJOUTES; k++) {
        const justes = k === 2 ? 8 : 10; // 80 % : indéterminé, à arbitrer ; 100 % : acquis
        const detail = Array.from({ length: 10 }, (_, i) => ({ questionId: `e2e-q143-${k}-${i}`, enonce: `Question ${i + 1}`, type: "QCM", note: i < justes ? 1 : 0, max: 1, correct: i < justes, eliminatoire: false, discordances: 0 }));
        // Émis en 2020, minute après minute : après tous les rapports du parcours, donc en page 2.
        const horo = new Date(Date.UTC(2020, 0, 1) + k * 60_000).toISOString();
        const resultat = { moduleId: "e2e-q143", moduleTitre: "Module d'essai de la question 143", critereId: "B1-02", seuilReussite: 80, minQuestions: 10, score: justes * 10, verdict: justes === 10 ? "acquis" : "indetermine", pointsObtenus: justes, pointsTotal: 10, bande: 10, bandeBasse: 70, bandeHaute: 89, concluant: true, echecEliminatoire: false, reussi: justes === 10, horodatageIso: horo, horodatage: horo, detail };
        const statut = k === 0 || k === 2 ? "emis" : k === 1 ? "vise_tuteur" : "clos";
        await c.query(
          `INSERT INTO rapports (id, numero, module_id, module_titre, critere_id, agent_id, agent_identifiant, tirage, resultat, empreinte, statut, emis_le, mise_en_service)
           VALUES ($1, $2, 'e2e-q143', $3, 'B1-02', $4, $5, 'Habilitation · 10 questions', $6::jsonb, $7, $8, $9, '')`,
          [`e2e143-${k}`, `E2E-143-${String(k).padStart(3, "0")}`, resultat.moduleTitre, agent143.id, agent143.identifiant, JSON.stringify(resultat), "cd".repeat(32), statut, horo],
        );
        if (k === 1) {
          await c.query(
            "INSERT INTO visas (rapport_id, qualite, role_session, libelle_session, commentaire, empreinte) VALUES ($1, 'tuteur', 'tuteur', 'PREPARATEUR-0', '', $2)",
            [`e2e143-${k}`, "cd".repeat(32)],
          );
        }
      }
      // Page 1 : cent rapports, le compte de tous, le lien vers les plus anciens ; pas de retour aux plus récents.
      await page.goto(BASE + "/admin/rapports");
      const lu143 = await compte143();
      assert.equal(lu143.total, totalAvant143 + AJOUTES, "tutorat : la barre compte tous les rapports");
      assert.equal(lu143.retenus, totalAvant143 + AJOUTES);
      assert.equal(await lignes143.count(), 100, "tutorat : page 1, cent rapports");
      assert.equal(lu143.page, 100, "tutorat : « 100 sur cette page »");
      assert.equal(await page.locator("nav.pages-journal a:has-text('Les plus récents')").count(), 0, "tutorat : page 1, pas de retour");
      // Page 2 : le reste, jusqu'au plus ancien, et le retour aux plus récents.
      await page.click("nav.pages-journal a:has-text('Rapports plus anciens')");
      await page.waitForURL((u) => new URL(u).searchParams.has("suite"));
      assert.equal(await lignes143.count(), totalAvant143 + AJOUTES - 100, "tutorat : page 2, les rapports restants");
      await page.locator("table.tableau tbody a:text-is('E2E-143-000')").waitFor();
      assert.equal(await page.locator("nav.pages-journal a:has-text('Rapports plus anciens')").count(), 0, "tutorat : page 2, la dernière");
      await page.click("nav.pages-journal a:has-text('Les plus récents')");
      await page.waitForURL((u) => !new URL(u).searchParams.has("suite"));
      assert.equal(await lignes143.count(), 100, "tutorat : retour à la page 1");
      // Curseurs forgés : ignorés, première page — ni erreur, ni autre page.
      for (const forge of ["x' OR '1'='1", "2026-01-01T00:00:00.000000Z~x'--", "2026-02-30T00:00:00.000000Z~e2e143-5", "9999-12-31T23:59:59Z~a"]) {
        await page.goto(BASE + "/admin/rapports?suite=" + encodeURIComponent(forge));
        assert.equal(await lignes143.count(), 100, `tutorat : curseur forgé ignoré (${forge})`);
        assert.equal(await page.locator("nav.pages-journal a:has-text('Les plus récents')").count(), 0, `tutorat : curseur forgé, première page (${forge})`);
      }
      // Étape et verdict retenu filtrés en base, au-delà des cent premiers.
      await page.goto(BASE + "/admin/rapports?module=e2e-q143&etape=a_arbitrer");
      assert.deepEqual((await lignes143.locator("td:first-child a").allInnerTexts()).map((t) => t.trim()), ["E2E-143-002"], "tutorat : étape filtrée en base");
      await page.goto(BASE + "/admin/rapports?module=e2e-q143&verdict=acquis");
      assert.equal((await compte143()).retenus, AJOUTES - 1, "tutorat : verdict retenu filtré en base, sur toutes les pages");
      // Fiche d'un rapport à viser : notices retirées ; l'avertissement du visa, la correspondance et le verdict restent.
      await page.goto(BASE + "/admin/rapports/e2e143-0");
      await page.waitForSelector("h3:has-text('Visa du tuteur (N3)')");
      await page.locator("p.legende", { hasText: `est bien celui de l'agent évalué` }).waitFor();
      // « Prend connaissance du résultat… » reste l'objet du visa, dans le tableau des visas : on cherche la phrase
      // propre à l'aide retirée.
      assert.equal(await page.locator("text=il fixe les questions exclues du calcul").count(), 0, "tutorat, fiche : aide du visa retirée");
      assert.equal(await page.locator("text=Le site ne connaît l'agent").count(), 0, "tutorat, fiche : notice de l'édition retirée");
      assert.equal(await page.locator("text=À recopier dans la cellule").count(), 0, "tutorat, fiche : consigne de la mention retirée");
      await page.locator("p.legende", { hasText: "Reportez-vous à la correspondance tenue par le pharmacien responsable." }).waitFor();
      await page.locator("p.legende", { hasText: "Verdict brut : acquis" }).waitFor();
      // Fiche d'un rapport à arbitrer : aide de l'arbitrage retirée.
      await page.goto(BASE + "/admin/rapports/e2e143-2");
      await page.waitForSelector("h3:has-text('Arbitrage du tuteur')");
      assert.equal(await page.locator("text=l'outil ne tranche pas seul").count(), 0, "tutorat, fiche : aide de l'arbitrage retirée");
      await page.locator("p.legende", { hasText: "Verdict brut : indéterminé" }).waitFor();
      // Fiche d'un rapport visé par le tuteur : le refus du visa du pharmacien reste.
      await page.goto(BASE + "/admin/rapports/e2e143-1");
      await page.locator(".encart", { hasText: "Le visa du pharmacien responsable demande un code d'administration." }).waitFor();
      assert.equal(await page.locator("h3:has-text('Visa du pharmacien responsable')").count(), 0, "tutorat, fiche : pas de visa du pharmacien");
      assert.equal(await page.locator("text=Il ne prononce pas l'habilitation").count(), 0, "tutorat, fiche : la phrase du visa du pharmacien suit son formulaire (question 148)");
    } finally {
      await c.query("DELETE FROM rapports WHERE id LIKE 'e2e143-%'").catch(() => undefined);
      await c.end();
    }
    await page.goto(BASE + "/admin/rapports");
    assert.equal((await compte143()).total, totalAvant143, "rapports d'essai retirés");
  } else {
    // Sans base locale : la liste tient sur une page, un curseur forgé y ramène.
    await page.goto(BASE + "/admin/rapports?suite=" + encodeURIComponent("x' OR '1'='1"));
    assert.equal(await lignes143.count(), Math.min(totalAvant143, 100), "tutorat : curseur forgé ignoré");
  }
  await ok("question 143 : pour le tutorat aussi, Personnel, fiche de l'agent, Rapports, fiche d'un rapport, Pilotage et Codes d'accès sans les notices de la question 123 — correspondance, phrase d'ancienneté, explication du verdict, avertissement du visa et refus gardés ; liste des rapports paginée par cent, page 2 atteinte, curseurs forgés ignorés, étape et verdict filtrés en base");

  // 14d septies. la barre de la banque sur cinq autres listes (question 91, choix a, lot 3) : recherche, listes,
  //              « Plus de filtres », compte retenu, une puce par filtre, « Tout effacer » ; les filtres restent
  //              dans l'adresse. Sous le tutorat, connecté à l'étape précédente.
  const compteFiltres = async () => {
    const t = (await page.locator("form.filtres .filtres-compte").innerText()).trim();
    const m = /^(\d+) \D+ sur (\d+)/.exec(t);
    assert.ok(m, "compte « n sur N » sous un filtre — " + t);
    return { retenus: Number(m[1]), total: Number(m[2]) };
  };
  const premieresEtiquettes = (items) => items.evaluateAll((l) => l.map((li) => li.querySelector(".etiquette")?.textContent?.trim() ?? ""));
  // Codes d'accès : profil, puis état ; deux puces, « Tout effacer ».
  await page.goto(BASE + "/admin?profil=tuteur");
  let compte = await compteFiltres();
  assert.equal(await page.locator("li.carte").count(), compte.retenus, "codes : la liste compte ce que dit la barre");
  assert.ok(compte.retenus >= 1 && compte.retenus < compte.total, "codes : le filtre retient une partie");
  assert.ok((await premieresEtiquettes(page.locator("li.carte"))).every((e) => e === "tuteur"), "codes : tutorat seulement");
  await page.goto(BASE + "/admin?profil=tuteur&etat=actif");
  assert.equal(await page.locator("form.filtres .puce").count(), 2, "codes : une puce par filtre");
  await page.locator("form.filtres .puce", { hasText: "État : actifs" }).click();
  await page.waitForURL((u) => new URL(u).search === "?profil=tuteur");
  await page.goto(BASE + "/admin?profil=tuteur&etat=actif");
  await page.click("form.filtres a.puces-effacer");
  await page.waitForURL((u) => new URL(u).pathname === "/admin" && new URL(u).search === "");
  assert.match((await page.locator("form.filtres .filtres-compte").innerText()).trim(), /^\d+ codes?$/, "codes : sans filtre, le total seul");
  // Rapports : la première étape qui en compte, puis la recherche d'un identifiant d'agent. Les deux rapports
  // émis à l'étape précédente, sur trois questions, peuvent attendre un arbitrage : l'étape se lit à l'écran.
  await page.goto(BASE + "/admin/rapports");
  const etapesRapport = await page.locator("form.filtres select[name=etape] option").evaluateAll((os) =>
    os.map((o) => ({ valeur: o.value, n: Number((/\((\d+)\)$/.exec(o.textContent) ?? [0, 0])[1]) })).filter((o) => o.valeur && o.n > 0),
  );
  assert.ok(etapesRapport.length > 0, "rapports : au moins une étape en compte");
  const lignesRapports = page.locator("table.tableau tbody tr:has(a[href^='/admin/rapports/'])");
  const statutAttendu = { a_arbitrer: /émis/i, a_viser_tuteur: /émis/i, a_viser_pharmacien: /visé par le tuteur/i, clos: /clos/i, annule: /annulé/i };
  for (const etape of etapesRapport) {
    await page.goto(BASE + "/admin/rapports?etape=" + etape.valeur);
    compte = await compteFiltres();
    assert.equal(compte.retenus, etape.n, `rapports : « ${etape.valeur} » retient ce qu'annonce l'option`);
    assert.equal(await lignesRapports.count(), compte.retenus, "rapports : la liste compte ce que dit la barre");
    assert.ok(
      (await lignesRapports.locator("td:nth-child(6)").allInnerTexts()).every((t) => statutAttendu[etape.valeur].test(t)),
      `rapports : le statut de l'étape « ${etape.valeur} »`,
    );
    if (etape.valeur === "a_arbitrer") {
      assert.ok((await lignesRapports.locator("td:nth-child(5)").allInnerTexts()).every((t) => t.includes("arbitrage attendu")), "rapports : à arbitrer, arbitrage attendu");
    }
  }
  await page.goto(BASE + "/admin/rapports?q=" + encodeURIComponent(agentsStat[4]));
  assert.equal(await lignesRapports.count(), 1, "rapports : un identifiant d'agent, son rapport");
  await page.locator("form.filtres .puce", { hasText: "Recherche" }).waitFor();
  // Signalements : clos, puis fiches.
  await page.goto(BASE + "/admin/signalements?etat=clos");
  compte = await compteFiltres();
  assert.equal(await page.locator("li.carte").count(), compte.retenus, "signalements : la liste compte ce que dit la barre");
  assert.ok(
    (await premieresEtiquettes(page.locator("li.carte"))).every((e) => e === "Traité" || e === "Rejeté"),
    "signalements : clos seulement, traités ou rejetés",
  );
  await page.goto(BASE + "/admin/signalements?objet=fiche");
  assert.ok((await page.locator("li.carte").count()) >= 1, "signalements : celui de la fiche de synthèse");
  assert.equal(
    await page.locator("li.carte").count(),
    await page.locator("li.carte:has(.etiquette:text-is('Fiche de synthèse'))").count(),
    "signalements : fiches seulement",
  );
  // Modules : publiés, puis recherche d'un titre.
  await page.goto(BASE + "/admin/modules?statut=publie");
  compte = await compteFiltres();
  assert.equal(await page.locator("li.carte").count(), compte.retenus, "modules : la liste compte ce que dit la barre");
  assert.ok((await premieresEtiquettes(page.locator("li.carte"))).every((e) => e === "Publié"), "modules : publiés seulement");
  await page.goto(BASE + "/admin/modules?q=" + encodeURIComponent("statistiques test"));
  assert.equal(await page.locator("li.carte").count(), 1, "modules : la recherche lit le titre");
  // Documents : généraux, puis fiches de synthèse.
  await page.goto(BASE + "/admin/documents?module=general");
  compte = await compteFiltres();
  assert.ok(compte.retenus >= 1 && compte.retenus < compte.total, "documents : les généraux, une partie");
  assert.ok(
    (await page.locator("li.carte .legende").allInnerTexts()).every((t) => t.startsWith("document général")),
    "documents : généraux seulement",
  );
  await page.goto(BASE + "/admin/documents?nature=synthese");
  assert.ok((await premieresEtiquettes(page.locator("li.carte"))).every((e) => e === "Fiche de synthèse"), "documents : fiches seulement");
  await ok("filtres de la banque sur Codes d'accès, Rapports, Signalements, Modules et Documents : compte retenu, puces, « Tout effacer », filtres dans l'adresse (question 91, lot 3)");

  // 14d octies. la même barre sur les autres écrans (question 91, choix a, lot 3, second volet) : Personnel,
  //             Programmes à la carte, Mises en situation, Filières, Niveaux, programme complet des Repères,
  //             Pilotage, Statistiques. Toujours sous le tutorat ; Rattachement des modules, réservé à
  //             l'administration, est vu à l'étape 12g. Les contrôles lisent les options à l'écran : chaque
  //             valeur retient ses lignes, et leur somme refait le total.
  const sommeDesOptions = async (adresse, nom, lignes, verifier) => {
    const valeurs = await page.locator(`form.filtres select[name=${nom}] option`).evaluateAll((os) => os.map((o) => o.value).filter(Boolean));
    let somme = 0;
    let total = null;
    for (const v of valeurs) {
      await page.goto(BASE + adresse + (adresse.includes("?") ? "&" : "?") + nom + "=" + encodeURIComponent(v));
      const c = await compteFiltres();
      assert.equal(await lignes().count(), c.retenus, `${adresse} : « ${nom} = ${v} », la liste compte ce que dit la barre`);
      if (verifier) await verifier(v);
      somme += c.retenus;
      total = c.total;
    }
    return { somme, total };
  };
  // Personnel : l'identifiant cherché en minuscules ; chaque verdict, ses lignes.
  await page.goto(BASE + "/admin/personnel?agent=" + agentsStat[4].toLowerCase());
  compte = await compteFiltres();
  const lignesRepertoire = () => page.locator("table.tableau").last().locator("tbody tr:has(a[href^='/admin/rapports/'])");
  assert.equal(compte.retenus, 1, "personnel : un rapport émis, une ligne");
  assert.equal(await lignesRepertoire().count(), 1, "personnel : la liste compte ce que dit la barre");
  assert.equal((await lignesRepertoire().first().locator("td code").innerText()).trim(), agentsStat[4], "personnel : l'agent cherché");
  await page.locator("form.filtres .puce", { hasText: "Recherche : « " + agentsStat[4].toLowerCase() + " »" }).waitFor();
  await page.goto(BASE + "/admin/personnel");
  const parVerdict = await sommeDesOptions("/admin/personnel", "verdict", lignesRepertoire, async (v) => {
    const libelle = { acquis: "acquis", non_acquis: "non acquis", indetermine: "indéterminé", non_concluant: "non concluant" }[v];
    const resultats = await lignesRepertoire().locator("td:nth-child(4)").allInnerTexts();
    assert.ok(resultats.every((t) => t.trim().endsWith("% · " + libelle)), `personnel : verdict « ${libelle} » seulement`);
  });
  assert.equal(parVerdict.somme, parVerdict.total, "personnel : les verdicts refont le total");
  // Programmes à la carte : la recherche lit le nom ; les statuts refont le total.
  await page.goto(BASE + "/admin/programmes?q=" + encodeURIComponent("intérimaire"));
  compte = await compteFiltres();
  assert.equal(await page.locator("li.programme-ligne").count(), compte.retenus, "programmes : la liste compte ce que dit la barre");
  assert.ok((await page.locator("li.programme-ligne").allInnerTexts()).every((t) => /Intérimaire test/.test(t)), "programmes : le programme cherché");
  const parStatut = await sommeDesOptions("/admin/programmes", "statut", () => page.locator("li.programme-ligne"));
  assert.equal(parStatut.somme, parStatut.total, "programmes : les statuts refont le total");
  // Mises en situation : deux situations, deux modules ; le filtre par module retient la sienne.
  for (const [mod, titre] of [[idStat, "Situation filtre statistiques"], ["comportement-zac", "Situation filtre sas"]]) {
    await page.goto(BASE + "/admin/questions/situations?module=" + encodeURIComponent(mod));
    const creation = page.locator("section.carte", { hasText: "Nouvelle mise en situation" });
    await creation.locator("input[name=titre]").fill(titre);
    await creation.locator("textarea[name=contexte]").fill("Vignette de contrôle des filtres.\n\nSecond paragraphe de la vignette.");
    await creation.locator("button:has-text('Créer')").click();
    await page.waitForURL(/ok=1/);
  }
  await page.goto(BASE + "/admin/questions/situations?module=" + encodeURIComponent(idStat));
  compte = await compteFiltres();
  assert.ok(compte.retenus >= 1 && compte.retenus < compte.total, "situations : celles du module, une partie");
  assert.ok((await page.locator("ul.liste-nue > li.carte").allInnerTexts()).every((t) => !t.includes("Situation filtre sas")), "situations : l'autre module écarté");
  assert.equal(await page.locator("select[name=moduleId]").inputValue(), idStat, "situations : le module filtré préremplit la création");
  await page.goto(BASE + "/admin/questions/situations?q=" + encodeURIComponent("filtre sas"));
  assert.equal(await page.locator("ul.liste-nue > li.carte").count(), 1, "situations : la recherche lit le titre");
  // Filières et Niveaux : chaque métier, ses entrées ; une recherche.
  const cartesReferentiel = () => page.locator("ul.liste-nue > li.carte");
  for (const adresse of ["/admin/filieres", "/admin/niveaux"]) {
    await page.goto(BASE + adresse);
    const parMetier = await sommeDesOptions(adresse, "metier", cartesReferentiel);
    assert.equal(parMetier.somme, parMetier.total, `${adresse} : les métiers refont le total`);
  }
  await page.goto(BASE + "/admin/filieres?q=chimio");
  compte = await compteFiltres();
  assert.ok(compte.retenus >= 1 && compte.retenus < compte.total, "filières : la recherche retient une partie");
  await page.locator("ul.liste-nue > li.carte", { hasText: "Parcours Chimiothérapie" }).waitFor();
  await page.goto(BASE + "/admin/niveaux?q=N1a");
  compte = await compteFiltres();
  assert.equal(await cartesReferentiel().count(), compte.retenus, "niveaux : la liste compte ce que dit la barre");
  assert.ok(compte.retenus >= 1 && compte.retenus < compte.total, "niveaux : la recherche retient une partie");
  // Repères, programme complet : bloc 1, puis les obligatoires ; la barre ramène à la section.
  const lignesProgramme = () => page.locator("section#programme .ligne-critere");
  await page.goto(BASE + "/reperes?bloc=1#programme");
  compte = await compteFiltres();
  assert.equal(await lignesProgramme().count(), compte.retenus, "repères : le programme compte ce que dit la barre");
  assert.deepEqual(
    (await page.locator("section#programme details.bloc > summary").allInnerTexts()).map((t) => t.split(" —")[0].trim()),
    ["Bloc 1"],
    "repères : le bloc 1 seul",
  );
  assert.equal(await page.locator("section#programme details.bloc[open]").count(), 0, "repères : les blocs restent repliés");
  assert.match(await page.locator("form.filtres").getAttribute("action"), /\/reperes#programme$/, "repères : le formulaire revient à la section");
  assert.match(await page.locator("form.filtres .puce").first().getAttribute("href"), /#programme$/, "repères : la puce aussi");
  await page.goto(BASE + "/reperes?obligatoires=1#programme");
  compte = await compteFiltres();
  assert.equal(await lignesProgramme().count(), compte.retenus, "repères : obligatoires, le compte");
  assert.equal(await page.locator("section#programme .ligne-critere:has(.obligatoire)").count(), compte.retenus, "repères : obligatoires seulement");
  // Pilotage : un module et une période, sous « Plus de filtres » ; « Tout effacer ».
  await page.goto(BASE + "/admin/pilotage?module=" + encodeURIComponent(idStat) + "&periode=30");
  compte = await compteFiltres();
  assert.equal(compte.retenus, 1, "pilotage : un module au périmètre");
  assert.equal((await page.locator("form.filtres .filtres-plus > summary .filtres-nb").innerText()).trim(), "2", "pilotage : deux filtres repliés actifs");
  await page.locator("form.filtres .puce", { hasText: "Période : 30 derniers jours" }).waitFor();
  await page.locator(".filtres-pilotage .legende", { hasText: "Module statistiques test" }).waitFor();
  await page.click("form.filtres a.puces-effacer");
  await page.waitForURL((u) => new URL(u).pathname === "/admin/pilotage" && new URL(u).search === "");
  assert.match((await page.locator("form.filtres .filtres-compte").innerText()).trim(), /^\d+ modules?$/, "pilotage : sans filtre, le total seul");
  // Statistiques : le niveau écarte le module évalué en N1c ; le classement est un tri, sous « Plus de filtres et tri ».
  const lignesStats = () => page.locator(".liste-stats > li");
  await page.goto(BASE + "/admin/statistiques?niveau=N2");
  compte = await compteFiltres();
  assert.equal(await lignesStats().count(), compte.retenus, "statistiques : la liste compte ce que dit la barre");
  assert.equal(await lignesStats().filter({ hasText: "Module statistiques test" }).count(), 0, "statistiques : le module N1c écarté en N2");
  await page.goto(BASE + "/admin/statistiques?niveau=N1c");
  assert.equal(await lignesStats().filter({ hasText: "Module statistiques test" }).count(), 1, "statistiques : retenu en N1c");
  await page.goto(BASE + "/admin/statistiques?ordre=fort");
  await page.locator("form.filtres .puce", { hasText: "Classement : le meilleur d'abord" }).waitFor();
  assert.match((await page.locator("form.filtres .filtres-plus > summary").innerText()).trim(), /^Plus de filtres et tri\s*1$/, "statistiques : le tri compté dans le repli");
  assert.match((await page.locator("form.filtres .filtres-compte").innerText()).trim(), /^\d+ modules? évalués?$/, "statistiques : un tri ne réduit pas la liste, le compte reste entier");
  await ok("filtres de la banque sur Personnel, Programmes, Mises en situation, Filières, Niveaux, Repères, Pilotage et Statistiques : compte retenu, somme des options, puces, « Tout effacer » (question 91, lot 3)");

  // 14d nonies. À compléter (02/10/2026) : les encadrés jaunes se renseignent depuis Réglages › À compléter.
  //    Renseigné, un élément remplace son encadré partout ; un rapport déjà émis garde la procédure de son
  //    émission ; effacé, l'encadré revient. L'administration seule ; chaque geste est journalisé.
  const piedProcedure = () => page.locator("footer p", { hasText: "Procédure de référence" });
  const complement = (cle) => page.locator(`section.complement[id="${cle}"]`);
  const renseigner = async (cle, texte) => {
    await complement(cle).locator("[name=texte]").fill(texte);
    await complement(cle).locator("button:has-text('Enregistrer')").click();
    // Comme ailleurs sur le site, l'ancre de la redirection n'est pas attendue : seul le retour compte.
    await page.waitForURL((u) => new URL(u).searchParams.get("ok") === "renseigne");
  };
  const effacer = async (cle) => {
    await page.goto(BASE + "/admin/complements");
    await complement(cle).locator("button:has-text('Effacer')").click();
    await page.waitForURL((u) => new URL(u).searchParams.get("ok") === "efface");
  };
  // Depuis les statistiques, le tutorat est connecté : l'administration reprend la main.
  await rebrancher(codeAdmin);
  assert.equal(await page.locator("#volet-principal a[href='/admin/complements']").count(), 1, "Réglages › À compléter au menu");
  await page.goto(BASE + "/admin/complements");
  await page.locator("h1", { hasText: "À compléter" }).waitFor();
  const nbComplements = await page.locator("section.complement").count();
  assert.ok(nbComplements >= 8, "la procédure, les cinq mentions RGPD, les données locales du texte et les documents à rattacher");
  assert.equal((await page.locator(".panneau-titre .sur-titre").textContent()).trim(), `0 sur ${nbComplements} renseigné`);
  assert.equal(
    await piedProcedure().locator("a.a-completer-lien[href='/admin/complements#procedure'] .a-preciser").count(),
    1,
    "pied : l'encadré mène l'administration à son champ",
  );
  // La procédure : le pied et la page RGPD la portent ; le rapport émis avant garde « [à compléter] ».
  await renseigner("procedure", "PR-E2E-01 — Habilitation de test");
  await complement("procedure").locator(".etiquette", { hasText: "Renseigné" }).waitFor();
  assert.match(await piedProcedure().innerText(), /Procédure de référence\s*:\s*PR-E2E-01 — Habilitation de test/);
  assert.equal(await piedProcedure().locator(".a-preciser").count(), 0, "pied : plus d'encadré");
  await page.goto(BASE + "/admin/rapports");
  const rapportEmis = (await page.locator("a[href^='/admin/rapports/']").evaluateAll((l) => l.map((a) => a.getAttribute("href")))).find((h) =>
    /^\/admin\/rapports\/[\w-]+$/.test(h),
  );
  assert.ok(rapportEmis, "un rapport émis plus tôt dans le parcours");
  const imprime = await (await page.request.get(BASE + rapportEmis + "/imprimer")).text();
  assert.ok(imprime.includes("procédure [à compléter]"), "un rapport émis avant garde la procédure de son émission");
  assert.ok(!imprime.includes("PR-E2E-01"), "la procédure renseignée après ne réécrit pas le rapport");
  // Une mention RGPD ; les quatre autres restent des encadrés, qui mènent l'administration à leur champ.
  await page.goto(BASE + "/admin/complements");
  await renseigner("rgpd-responsable", "CHD de test, représenté par son directeur.");
  await page.goto(BASE + "/donnees-personnelles");
  assert.equal((await page.locator("dl.rgpd dt:text-is('Responsable') + dd").innerText()).trim(), "CHD de test, représenté par son directeur");
  assert.equal(await page.locator("dl.rgpd a.a-completer-lien .a-preciser").count(), 4, "page RGPD : quatre mentions encore à compléter");
  assert.match(await page.locator("section.carte > p.legende", { hasText: "Procédure" }).innerText(), /Procédure : PR-E2E-01 — Habilitation de test\./);
  // Un document « à rattacher » d'un module rédigé : sa référence remplace l'encadré.
  const cleZac = "ressource:comportement-zac:proc-habillage";
  await page.goto(BASE + "/module/comportement-zac");
  const ligneHabillage = () => page.locator("li", { hasText: "Procédure interne — habillage et circulation en ZAC" });
  assert.equal(await ligneHabillage().locator("a.a-completer-lien .a-preciser", { hasText: "à rattacher" }).count(), 1);
  const encoreARattacher = async () => Number(((await page.locator(".section-titre", { hasText: "Documents rattachés" }).innerText()).match(/(\d+) encore à rattacher/) ?? [0, 0])[1]);
  const avantRattache = await encoreARattacher();
  await page.goto(BASE + "/admin/complements");
  await renseigner(cleZac, "PR-ZAC-07 — Habillage et circulation");
  await page.goto(BASE + "/module/comportement-zac");
  assert.match(await ligneHabillage().innerText(), /PR-ZAC-07 — Habillage et circulation/);
  assert.equal(await ligneHabillage().locator(".a-preciser").count(), 0, "module : la référence remplace l'encadré");
  assert.equal(await encoreARattacher(), avantRattache - 1, "module : un document de moins à rattacher");
  // Une donnée locale du texte : la deuxième du module, à sa place dans sa section ; la première reste à préciser.
  const cleTenue = "texte:comportement-zac:2";
  await page.goto(BASE + "/admin/complements");
  assert.match(await complement(cleTenue).locator("h3").innerText(), /^Tenue exacte, composition des sas et sens de circulation dans l'unité$/);
  await renseigner(cleTenue, "tenue de test, sas de test et circulation de test");
  await page.goto(BASE + "/module/comportement-zac");
  assert.match(await page.locator("section#section-4").innerText(), /sens de circulation dans l'unité : tenue de test, sas de test et circulation de test\./);
  assert.equal(await page.locator("section#section-4 .a-preciser").count(), 0, "texte : la donnée remplace l'encadré");
  assert.equal(
    await page.locator("section#section-2 a.a-completer-lien[href='/admin/complements#texte:comportement-zac:1'] .a-preciser").count(),
    1,
    "texte : la donnée précédente reste à préciser, et mène l'administration à son champ",
  );
  await page.goto(BASE + "/admin/complements");
  assert.equal((await page.locator(".panneau-titre .sur-titre").textContent()).trim(), `4 sur ${nbComplements} renseignés`);
  // Journal ; le tutorat n'y a pas accès.
  await page.goto(BASE + "/admin/journal?action=" + encodeURIComponent("complement:renseigne"));
  for (const cle of ["procedure", "rgpd-responsable", cleZac, cleTenue]) {
    await page.locator("td", { hasText: cle }).first().waitFor();
  }
  await rebrancher(codeTuteur);
  await page.goto(BASE + "/admin/complements");
  assert.notEqual(new URL(page.url()).pathname, "/admin/complements", "le tutorat n'ouvre pas À compléter");
  assert.equal(await page.locator("#volet-principal a[href='/admin/complements']").count(), 0, "ni au menu du tutorat");
  await rebrancher(codeAdmin);
  // Effacés : les encadrés reviennent.
  for (const cle of ["procedure", "rgpd-responsable", cleZac, cleTenue]) await effacer(cle);
  assert.equal(await piedProcedure().locator(".a-preciser").count(), 1, "pied : l'encadré revient");
  assert.equal((await page.locator(".panneau-titre .sur-titre").textContent()).trim(), `0 sur ${nbComplements} renseigné`);
  await page.goto(BASE + "/admin/journal?action=" + encodeURIComponent("complement:efface"));
  await page.locator("td", { hasText: "procedure" }).first().waitFor();
  await ok("à compléter : la procédure, une mention RGPD, une donnée locale du texte et un document à rattacher renseignés depuis le site, visibles au pied, sur la page RGPD et sur le module ; un rapport émis avant garde la sienne ; effacés, les encadrés reviennent ; administration seule, journalisé");

  // 14d decies. Une action faite sous un filtre revient à la liste filtrée (question 92, choix a) ; une
  //    création ramène à la liste entière. Toujours sous l'administration ; chaque geste est défait.
  const revientFiltree = (chemin, attendus) =>
    page.waitForURL((u) => {
      const x = new URL(u);
      return x.pathname === chemin && Object.entries(attendus).every(([k, v]) => x.searchParams.get(k) === v);
    });
  // Codes d'accès : la création ramène à la liste entière ; réinitialiser et supprimer gardent le filtre.
  await page.goto(BASE + "/admin?q=ASH");
  const creationCode = page.locator("form", { has: page.locator("select[name=role]") }).first();
  await creationCode.locator("select[name=role]").selectOption("poste");
  await creationCode.locator("select[name=type]").selectOption("ASH");
  await creationCode.locator("button:has-text('Générer le code')").click();
  await page.waitForURL(/nouveau=/);
  assert.equal(new URL(page.url()).searchParams.get("q"), null, "codes : la création ramène à la liste entière");
  // ASH-0, le code jetable supprimé à l'étape 14c, garde son numéro (question 95, choix a).
  const libelleQ92 = new URL(page.url()).searchParams.get("libelle");
  assert.equal(libelleQ92, "ASH-1", "le numéro d'un code supprimé n'est jamais redonné");
  await page.goto(BASE + "/admin?q=" + encodeURIComponent(libelleQ92) + "&profil=poste");
  const carteCode = page.locator("li.carte", { hasText: libelleQ92 });
  await carteCode.locator("summary:has-text('Réinitialiser')").click();
  await carteCode.locator("form:has(button:has-text('Réinitialiser le code')) input[name=confirmation]").fill(codeAdmin);
  await carteCode.locator("button:has-text('Réinitialiser le code')").click();
  await revientFiltree("/admin", { q: libelleQ92, profil: "poste", reinitialise: "1" });
  assert.match(new URL(page.url()).searchParams.get("nouveau") ?? "", /^[A-Z2-9]{5}-[A-Z2-9]{5}$/, "codes : le nouveau code s'affiche, filtre gardé");
  await carteCode.locator("summary:has-text('Supprimer')").click();
  await carteCode.locator("form:has(button:has-text('Supprimer définitivement')) input[name=confirmation]").fill(codeAdmin);
  await carteCode.locator("button:has-text('Supprimer définitivement')").click();
  await revientFiltree("/admin", { q: libelleQ92, profil: "poste", ok: "code-supprime", nouveau: null });
  await page.locator("li.legende", { hasText: "Aucun code ne correspond à ces filtres." }).waitFor();
  // Signalements : traiter sous « ouverts » et un module ; le signalement traité quitte la liste filtrée.
  const signalementQ92 = await page.evaluate(async () => {
    const r = await fetch("/api/signalement", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ questionId: "zac-q1", moduleId: "comportement-zac", motif: "Ambigu", note: "Signalement retour Q92" }),
    });
    return r.status;
  });
  assert.equal(signalementQ92, 200, "signalement déposé");
  await page.goto(BASE + "/admin/signalements?etat=ouvert&module=comportement-zac");
  await page.locator("li.carte", { hasText: "Signalement retour Q92" }).locator("button:has-text('Clore — traité')").click();
  await revientFiltree("/admin/signalements", { etat: "ouvert", module: "comportement-zac" });
  await page.locator("li.carte", { hasText: "Signalement retour Q92" }).waitFor({ state: "detached" });
  // Personnel : rouvrir puis clore AG-001 sous un verdict ; le message nomme l'agent.
  await page.goto(BASE + "/admin/personnel?verdict=acquis");
  const ligneAgent = () => page.locator("table.tableau").first().locator("tr", { hasText: "AG-001" });
  await ligneAgent().locator("button:has-text('Rouvrir')").click();
  await revientFiltree("/admin/personnel", { verdict: "acquis", ok: "rouvert", identifiant: "AG-001" });
  await ligneAgent().locator("button:has-text('Clore')").click();
  await revientFiltree("/admin/personnel", { verdict: "acquis", ok: "clos", identifiant: "AG-001" });
  await page.waitForSelector("text=Identifiant AG-001 clos");
  // Rattachement des modules : régler puis rétablir la fiche sous une recherche ; la liste reste ouverte.
  await page.goto(BASE + "/admin/rattachement?q=habillage");
  const premiereLigne = page.locator("details.bloc[open] form.ligne-critere").first();
  const codeCritere = (await premiereLigne.locator(".code").innerText()).trim();
  await premiereLigne.locator("button:has-text('Régler')").click();
  await revientFiltree("/admin/rattachement", { q: "habillage", ok: "seuil" });
  const ligneReglee = page.locator("details.bloc[open] form.ligne-critere", { has: page.locator(`.code:text-is('${codeCritere}')`) });
  await ligneReglee.locator("button:has-text('Rétablir la fiche')").click();
  // L'adresse porte déjà « ok=seuil » : c'est le bouton disparu qui dit la fiche rétablie (comme à l'étape 12g).
  await ligneReglee.locator("button:has-text('Rétablir la fiche')").waitFor({ state: "detached" });
  assert.equal(new URL(page.url()).searchParams.get("q"), "habillage", "rattachement : fiche rétablie, filtre gardé");
  // Filières et Niveaux : enregistrer puis supprimer le dépôt sous une recherche.
  await page.goto(BASE + "/admin/filieres?q=chimio");
  const carteFiliere = page.locator("ul.liste-nue > li.carte", { hasText: "Parcours Chimiothérapie" });
  await carteFiliere.locator("summary:has-text('Modifier')").click();
  await carteFiliere.locator("button:has-text('Enregistrer')").click();
  await revientFiltree("/admin/filieres", { q: "chimio", ok: "filiere" });
  await carteFiliere.locator("summary:has-text('Modifier')").click();
  await carteFiliere.locator("button:has-text('Supprimer le dépôt')").click();
  await revientFiltree("/admin/filieres", { q: "chimio", ok: "filiere-supprimee" });
  await page.goto(BASE + "/admin/niveaux?q=N1a");
  const carteNiveauQ92 = page.locator("ul.liste-nue > li.carte", { has: page.locator(".etiquette:text-is('N1a')") });
  await carteNiveauQ92.locator("summary:has-text('Modifier')").click();
  await carteNiveauQ92.locator("button:has-text('Enregistrer')").click();
  await revientFiltree("/admin/niveaux", { q: "N1a", ok: "niveau" });
  await carteNiveauQ92.locator("summary:has-text('Modifier')").click();
  await carteNiveauQ92.locator("button:has-text('Supprimer le dépôt')").click();
  await revientFiltree("/admin/niveaux", { q: "N1a", ok: "niveau-supprime" });
  // Mises en situation : la recherche reste, aucun module n'est ajouté au filtre.
  await page.goto(BASE + "/admin/questions/situations?q=" + encodeURIComponent("filtre sas"));
  const carteSituation = page.locator("ul.liste-nue > li.carte", { hasText: "Situation filtre sas" });
  await carteSituation.locator("summary:has-text('Modifier')").click();
  await carteSituation.locator("button:has-text('Enregistrer')").click();
  await revientFiltree("/admin/questions/situations", { q: "filtre sas", ok: "1", module: null });
  await carteSituation.locator("summary:has-text('Modifier')").click();
  await carteSituation.locator("button:has-text('Supprimer')").click();
  await revientFiltree("/admin/questions/situations", { q: "filtre sas", ok: null, module: null });
  await page.locator("li.legende", { hasText: "Aucune situation ne correspond à ces filtres." }).waitFor();
  // Modules : repasser en brouillon puis publier sous une recherche.
  await page.goto(BASE + "/admin/modules?q=" + encodeURIComponent("statistiques test"));
  const carteModule = page.locator("li.carte", { hasText: "Module statistiques test" });
  await carteModule.locator("button:has-text('Repasser en brouillon')").click();
  await revientFiltree("/admin/modules", { q: "statistiques test", ok: "brouillon" });
  await carteModule.locator("button:has-text('Publier')").click();
  await revientFiltree("/admin/modules", { q: "statistiques test", ok: "publie" });
  await ok("après une action sous un filtre, retour à la liste filtrée : codes d'accès, signalements, personnel, rattachement, filières, niveaux, mises en situation, modules ; une création ramène à la liste entière (question 92)");

  // Quitter depuis une page sans ancre, comme `rebrancher` : l'adresse « #actions »
  // fait défiler la page après son rendu, en douceur, et ce défilement pouvait
  // l'emporter sur le retour en haut — l'en-tête, masqué à la descente, gardait
  // alors « quitter » hors de l'écran (échec de la passe 2 du 26/09/2026).
  await page.goto(BASE + "/");
  await page.evaluate(() => window.scrollTo(0, 0));
  await page.waitForTimeout(300);
  await page.click("button:has-text('quitter')");
  await page.waitForURL(/\/connexion/);

  // 14d undecies. code de poste relié à un identifiant d'agent (question 99, choix a) : créé relié en
  //          un geste, l'agent n'y saisit que son code personnel — choisi à la première connexion,
  //          dès l'accueil —, un autre identifiant y est refusé par le serveur ; un code existant se
  //          relie puis se délie depuis sa carte ; un code d'administration ne se relie pas (un code de
  //          tutorat le peut depuis la question 104 : étape 14d quaterdecies).
  await page.fill("input[name=code]", codeAdmin);
  await page.click("button:has-text('Entrer')");
  await page.waitForURL(/\/accueil$/);
  await fermerVisite();
  await page.goto(BASE + "/admin");
  const cartesAvantLien = await page.locator("li.carte").count();
  await page.selectOption("select[name=role]", "admin");
  await page.selectOption("select[name=type]", "PHARMACIEN");
  await page.check("input[name=agent]");
  await page.click("button:has-text(\"Générer le code\")");
  await page.waitForURL(/erreur=agent-role/);
  // L'apostrophe du message est typographique : le sélecteur vise la suite du texte.
  await page.waitForSelector("[role=alert]:has-text('ne se relie pas à un identifiant')");
  assert.equal(await page.locator("li.carte").count(), cartesAvantLien, "code d'administration relié : aucun code créé");
  await page.selectOption("select[name=role]", "poste");
  await page.selectOption("select[name=type]", "PREPARATEUR");
  await page.check("input[name=agent]");
  await page.click("button:has-text(\"Générer le code\")");
  await page.waitForURL(/nouveau=.*agent=AG-/);
  const urlRelie = new URL(page.url());
  const codeRelie = urlRelie.searchParams.get("nouveau");
  const libelleRelie = urlRelie.searchParams.get("libelle");
  const agentRelie = urlRelie.searchParams.get("agent");
  assert.match(agentRelie, /^AG-\d{3,}$/, "identifiant suivant, créé avec le code");
  await page.waitForSelector(`p.encart--ok:has-text("Relié à l'identifiant ${agentRelie}")`);
  await page.locator(`li.carte:has(strong:text-is("${libelleRelie}")) code:text-is("${agentRelie}")`).waitFor();
  await page.goto(BASE + "/admin/personnel");
  await page.locator(`tr:has(code:text-is("${agentRelie}")) td:text-is("${libelleRelie}")`).waitFor();

  const ctxRelie = await browser.newContext();
  await ctxRelie.addCookies([{ name: "fp_intro", value: "1", url: BASE }]); // introduction vue (étape 0 bis)
  surveillerTiers(ctxRelie);
  const pr = await ctxRelie.newPage();
  pr.on("pageerror", (e) => console.log("ERREUR PAGE:", pr.url(), e.message));
  const entrerRelie = async () => {
    await pr.goto(BASE + "/connexion");
    await pr.fill("input[name=code]", codeRelie);
    await pr.click("button:has-text('Entrer')");
    // Pas d'agent non rattaché (question 121) : l'écran de rattachement d'abord.
    await pr.waitForURL(/\/rattachement$/);
    // Première connexion de ce profil : sa visite guidée s'ouvre, et son voile intercepterait les clics.
    if (await pr.waitForSelector(".visite", { timeout: 2500 }).then(() => true, () => false)) {
      await pr.keyboard.press("Escape");
      await pr.waitForSelector(".visite-voile", { state: "detached" });
    }
  };
  await entrerRelie();
  // L'écran de rattachement nomme l'identifiant du code et fait choisir le code personnel : rien d'autre à saisir.
  await pr.waitForSelector(`#rattachement:has-text("Première connexion de ${agentRelie}")`);
  assert.equal(await pr.locator("#rattachement input[name=identifiant]").count(), 0, "aucun identifiant à saisir sous un code relié");
  await pr.fill("#rattachement input[name=nouveauCode]", "3579");
  await pr.fill("#rattachement input[name=confirmation]", "3579");
  await pr.click("#rattachement button:has-text('Choisir ce code')");
  await pr.waitForURL(/\/accueil\?progression=ok/);
  await pr.waitForSelector(`#rattachement:has-text("Progression rattachée à ${agentRelie}")`);
  // Détaché depuis « Ma progression », l'agent revient à l'écran de rattachement, où il se rattache par son seul
  // code personnel ; un autre identifiant glissé dans le formulaire est refusé par le serveur, avant toute
  // vérification de code.
  await pr.goto(BASE + "/#progression");
  await pr.click("#progression button:has-text('Se détacher')");
  await pr.waitForURL(/\/rattachement$/);
  await pr.waitForSelector(`#rattachement:has-text("Ce code de poste est relié à ${agentRelie}")`);
  assert.equal(await pr.locator("#rattachement input[name=identifiant]").count(), 0, "rattachement : pas d'identifiant à saisir");
  await pr.locator("#rattachement form").evaluate((f) => {
    const i = document.createElement("input");
    i.type = "hidden";
    i.name = "identifiant";
    i.value = "AG-002";
    f.append(i);
  });
  await pr.fill("#rattachement input[name=code]", "1234");
  await pr.click("#rattachement button:has-text('Rattacher ma progression')");
  await pr.waitForURL(/\/rattachement\?progression=autre-agent/);
  await pr.waitForSelector("#rattachement [role=status]:has-text('relié à un autre identifiant')");
  // Le champ glissé survit à la navigation de l'action : la page est rechargée avant la bonne saisie.
  await pr.goto(BASE + "/rattachement");
  await pr.waitForSelector(`#rattachement:has-text("Ce code de poste est relié à ${agentRelie}")`);
  await pr.fill("#rattachement input[name=code]", "3579");
  await pr.click("#rattachement button:has-text('Rattacher ma progression')");
  await pr.waitForURL(/\/accueil\?progression=ok/);
  await pr.waitForSelector(`#rattachement:has-text("Progression rattachée à ${agentRelie}")`);
  await pr.goto(BASE + "/#progression");
  await pr.waitForSelector(`#progression code:has-text('${agentRelie}')`);
  // Au retour, l'écran de rattachement ne demande plus que le code personnel.
  await pr.evaluate(() => window.scrollTo(0, 0));
  await pr.waitForTimeout(300);
  await pr.click("button:has-text('quitter')");
  await pr.waitForURL(/\/connexion/);
  await entrerRelie();
  await pr.waitForSelector(`#rattachement:has-text("Ce code de poste est relié à ${agentRelie}")`);
  assert.equal(await pr.locator("#rattachement input[name=nouveauCode]").count(), 0, "code déjà choisi : seule la saisie est demandée");
  await pr.fill("#rattachement input[name=code]", "3579");
  await pr.click("#rattachement button:has-text('Rattacher ma progression')");
  await pr.waitForURL(/\/accueil\?progression=ok/);
  await pr.waitForSelector(`#rattachement:has-text("Progression rattachée à ${agentRelie}")`);
  await ctxRelie.close();

  // Un code existant se relie depuis sa carte, puis se délie ; un code d'administration ne se relie pas,
  // même par une requête forgée.
  await page.goto(BASE + "/admin");
  await page.selectOption("select[name=role]", "poste");
  await page.selectOption("select[name=type]", "PREPARATEUR");
  await page.click("button:has-text(\"Générer le code\")");
  await page.waitForURL(/nouveau=/);
  const libellePartage = new URL(page.url()).searchParams.get("libelle");
  assert.equal(new URL(page.url()).searchParams.get("agent"), null, "case décochée : aucun identifiant créé");
  const cartePartage = () => page.locator(`li.carte:has(strong:text-is("${libellePartage}"))`);
  await cartePartage().locator("summary:has-text('Relier à un agent')").click();
  await cartePartage().locator("select[name=agent]").selectOption(agentRelie);
  await cartePartage().locator("button:has-text('Enregistrer')").click();
  await page.waitForURL(/ok=relie/);
  await page.waitForSelector(`[role=status]:has-text("Code « ${libellePartage} » relié à ${agentRelie}")`);
  await cartePartage().locator(`code:text-is("${agentRelie}")`).waitFor();
  const idAdminCarte = await page.locator(`li.carte:has(.etiquette:text-is("admin")) input[name=id]`).first().inputValue();
  await cartePartage().locator("summary:has-text('Agent relié')").click();
  await cartePartage().locator("form:has(select[name=agent]) input[name=id]").evaluate((i, v) => { i.value = v; }, idAdminCarte);
  await cartePartage().locator("button:has-text('Enregistrer')").click();
  await page.waitForURL(/erreur=liaison-role/);
  await page.waitForSelector("[role=alert]:has-text('ne se relie pas à un identifiant')");
  await cartePartage().locator("summary:has-text('Agent relié')").click();
  await cartePartage().locator("select[name=agent]").selectOption("");
  await cartePartage().locator("button:has-text('Enregistrer')").click();
  await page.waitForURL(/ok=delie/);
  await page.waitForSelector(`[role=status]:has-text("Code « ${libellePartage} » délié")`);
  assert.equal(await cartePartage().locator("code").count(), 0, "délié : plus d'identifiant sur la carte");
  await page.goto(BASE + "/");
  await page.evaluate(() => window.scrollTo(0, 0));
  await page.waitForTimeout(300);
  await page.click("button:has-text('quitter')");
  await page.waitForURL(/\/connexion/);
  await ok("code de poste relié (question 99, choix a) : créé relié en un geste, code personnel choisi sur l'écran de rattachement puis seul demandé, détaché il y revient, autre identifiant refusé, code existant relié puis délié, code d'administration refusé");

  // 14d duodecies. profil imposé au code de poste (05/10/2026, demande directe) : un code de poste ne
  //          compose plus son programme — ni filière ni niveau à choisir, ni au programme ni à
  //          l'évaluation ; l'adresse et la requête forgées sont ignorées par le serveur ; le
  //          programme à la carte d'un autre code ne lui est plus montré. La gestion compose encore.
  await page.fill("input[name=code]", codeAdmin);
  await page.click("button:has-text('Entrer')");
  await page.waitForURL(/\/accueil$/);
  await fermerVisite();
  // Un programme à la carte validé, que le code de poste ne porte pas.
  await page.goto(BASE + "/admin/programmes/" + idProgramme);
  await page.click("button:has-text('Valider le programme')");
  await page.waitForURL(/ok=valide/);
  await page.goto(BASE + "/admin");
  await page.selectOption("select[name=role]", "poste");
  await page.selectOption("select[name=type]", "PREPARATEUR");
  await page.selectOption("select[name=filiere]", "chimiotherapie");
  await page.selectOption("select[name=niveau]", "N1a");
  await page.check("input[name=agent]");
  await page.click("button:has-text(\"Générer le code\")");
  await page.waitForURL(/nouveau=.*agent=AG-/);
  const codeImpose = new URL(page.url()).searchParams.get("nouveau");
  const agentImpose = new URL(page.url()).searchParams.get("agent");
  // La gestion compose encore : filière et niveau de l'adresse, choisis à l'écran ; le programme validé est proposé.
  await page.goto(BASE + "/?parcours=integration&filiere=chimiotherapie&niveau=N2");
  assert.equal(await page.locator("#composer select").nth(1).inputValue(), "N2", "administration : le niveau de l'adresse");
  await page.locator(".nav-sections a", { hasText: "Intérimaire test" }).waitFor();
  await page.goto(BASE + "/module/critere-b1-02/evaluation");
  assert.equal(await page.locator("select[name=niveauCible]").count(), 1, "administration : niveau cible au choix");
  // Question 101 (choix b) : un document rattaché au module déposé, coché N1c seulement, donc hors du
  // programme N1a du code ; l'administration, elle, l'ouvre.
  await page.goto(BASE + "/admin/documents");
  await page.setInputFiles("input[name=fichier]", PNG);
  await page.fill("input[name=titre]", "Document hors programme");
  await page.selectOption("select[name=moduleId]", idModule);
  await page.click("button:has-text('Déposer')");
  await page.waitForSelector("text=Document déposé");
  const lienFerme = await page.locator("a:has-text('Document hors programme')").first().getAttribute("href");
  assert.equal((await page.request.get(BASE + lienFerme)).status(), 200, "administration : document servi");
  await page.goto(BASE + "/module/" + idModule);
  await page.waitForSelector("a:has-text('Document hors programme')");
  // Module publié sans question (05/10/2026, demande directe) : au programme N1a du code, rédigé, un document
  // rattaché, mais fermé à l'apprenant tant qu'aucune question n'est validée. L'administration l'ouvre ; le mode
  // test, qui montre ce que verra l'apprenant, non.
  await page.goto(BASE + "/admin/modules");
  await page.fill("input[name=titre]", "Module sans question test");
  await page.fill("input[name=objectif]", "Objectif du module sans question.");
  await page.fill("textarea[name=presentation]", "Présentation du module sans question.");
  await page.check("input[name=filieres][value=chimiotherapie]");
  await page.check("input[name=niveaux][value=N1a]");
  await page.click("button:has-text('Créer le module')");
  await page.waitForURL(/\/admin\/modules\/mod-[A-Za-z0-9_-]+\?ok=cree/);
  const idSansQuestion = page.url().match(/\/admin\/modules\/(mod-[A-Za-z0-9_-]+)/)[1];
  await page.click("button:has-text('Publier')");
  await page.waitForURL(/ok=publie/);
  await page.goto(BASE + "/admin/documents");
  await page.setInputFiles("input[name=fichier]", PNG);
  await page.fill("input[name=titre]", "Document sans question");
  await page.selectOption("select[name=moduleId]", idSansQuestion);
  await page.click("button:has-text('Déposer')");
  await page.waitForSelector("text=Document déposé");
  const lienSansQuestion = await page.locator("a:has-text('Document sans question')").first().getAttribute("href");
  assert.equal((await page.request.get(BASE + lienSansQuestion)).status(), 200, "administration : document du module sans question servi");
  await page.goto(BASE + "/module/" + idSansQuestion);
  await page.waitForSelector("h1:has-text('Module sans question test')");
  await page.waitForSelector("text=Fermé aux apprenants tant qu'aucune question n'est validée");
  await page.goto(BASE + "/?parcours=integration&filiere=chimiotherapie&niveau=N1a");
  assert.equal(
    await page.locator("#modules a.carte-lien:has(h3:has-text('Module sans question test'))").count(),
    1,
    "administration : la carte du module sans question s'ouvre",
  );
  await page.goto(BASE + "/admin/essai");
  const sectionTest = page.locator("section[aria-labelledby='t-essai']");
  await sectionTest.locator("select[name=essaiFiliere]").selectOption("chimiotherapie");
  await sectionTest.locator("select[name=essaiNiveau]").selectOption("N1a");
  await page.click("button:has-text('Démarrer un test')");
  await page.waitForURL((u) => u.pathname === "/accueil");
  await fermerVisite();
  await page.waitForSelector(".bandeau-essai:has-text('Mode test')");
  // Accueil de l'agent (question 142) : le module sans question du profil se voit, grisé, sans lien.
  const pastilleSansQuestion = page.locator("li.pastille-module:has(.pastille-module-titre:text-is('Module sans question test'))");
  assert.equal(await pastilleSansQuestion.count(), 1, "mode test : la pastille se voit");
  assert.equal(await pastilleSansQuestion.evaluate((li) => li.classList.contains("est-ferme")), true, "mode test : grisée");
  assert.equal(await pastilleSansQuestion.locator("a").count(), 0, "mode test : la pastille du module sans question ne s'ouvre pas");
  assert.equal(
    await page.locator("ul.grille-pastilles a[href='/module/comportement-zac/evaluation']").count(),
    1,
    "mode test : la pastille d'un module ouvert du profil mène à son quiz",
  );
  await page.goto(BASE + "/module/" + idSansQuestion);
  await page.waitForSelector("h1:has-text(\"Ce module n'est pas encore ouvert\")");
  await page.evaluate(() => window.scrollTo(0, 0));
  await page.waitForTimeout(300);
  await page.click(".bandeau-essai button:has-text('Terminer le test')");
  await page.waitForURL(/\/admin\/essai$/);

  const ctxImpose = await browser.newContext();
  await ctxImpose.addCookies([{ name: "fp_intro", value: "1", url: BASE }]); // introduction vue (étape 0 bis)
  surveillerTiers(ctxImpose);
  const pi = await ctxImpose.newPage();
  pi.on("pageerror", (e) => console.log("ERREUR PAGE:", pi.url(), e.message));
  await pi.goto(BASE + "/connexion");
  await pi.fill("input[name=code]", codeImpose);
  await pi.click("button:has-text('Entrer')");
  // Pas d'agent non rattaché (question 121) : sous un code relié, l'écran de rattachement d'abord. Avant le
  // rattachement, le serveur refuse évaluation, entraînement, trace et document, même d'un module du programme.
  await pi.waitForURL(/\/rattachement$/);
  if (await pi.waitForSelector(".visite", { timeout: 2500 }).then(() => true, () => false)) {
    await pi.keyboard.press("Escape");
    await pi.waitForSelector(".visite-voile", { state: "detached" });
  }
  for (const mode of ["evaluation", "entrainement"]) {
    const r = await pi.request.post(BASE + "/api/evaluation", { data: { moduleId: "critere-b1-02", reponses: {}, mode, difficulte: "decouverte" } });
    assert.equal(r.status(), 403, "code relié sans rattachement : " + mode + " refusé");
  }
  assert.equal((await pi.request.post(BASE + "/api/progression", { data: { nature: "lecture", moduleId: "comportement-zac" } })).status(), 403, "code relié sans rattachement : trace refusée");
  assert.equal((await pi.request.get(BASE + lien)).status(), 403, "code relié sans rattachement : document du programme refusé");
  await pi.goto(BASE + "/module/comportement-zac/evaluation");
  assert.equal(new URL(pi.url()).pathname, "/rattachement", "code relié sans rattachement : le quiz mène au rattachement");
  await pi.fill("#rattachement input[name=nouveauCode]", "2468");
  await pi.fill("#rattachement input[name=confirmation]", "2468");
  await pi.click("#rattachement button:has-text('Choisir ce code')");
  await pi.waitForURL(/\/accueil\?progression=ok/);
  // « Ce n'est pas moi : me détacher » reste sur le réglage de l'évaluation, et ramène au rattachement.
  await pi.goto(BASE + "/module/comportement-zac/evaluation");
  // Question 172 (choix a) : l'identité tient en une ligne sous « M'évaluer ».
  await pi.getByRole("button", { name: "Ce n'est pas moi : me détacher" }).click();
  await pi.waitForURL(/\/rattachement$/);
  await pi.fill("#rattachement input[name=code]", "2468");
  await pi.click("#rattachement button:has-text('Rattacher ma progression')");
  await pi.waitForURL(/\/accueil\?progression=ok/);
  // Entraînement fermé par défaut (question 140) : un agent sans parcours ne s'entraîne jamais — ni à l'écran, ni
  // par une requête forgée, ni par une trace.
  await pi.goto(BASE + "/module/critere-b1-02/evaluation");
  await pi.waitForSelector("text=Régler l'évaluation");
  assert.equal(await pi.locator("button:has-text(\"M'entraîner\")").count(), 0, "sans parcours : l'évaluation seule, aucun entraînement proposé");
  const entrainementSansParcours = await pi.request.post(BASE + "/api/evaluation", {
    data: { moduleId: "critere-b1-02", reponses: {}, mode: "entrainement", difficulte: "decouverte" },
  });
  assert.equal(entrainementSansParcours.status(), 403, "sans parcours : entraînement refusé par le serveur");
  assert.match((await entrainementSansParcours.json()).erreur, /pas permis l'entraînement/);
  const traceSansParcours = await pi.request.post(BASE + "/api/progression", {
    data: { nature: "entrainement", moduleId: "critere-b1-02", justes: 1, total: 1, points: 1, tirage: "e2e" },
  });
  assert.equal(traceSansParcours.status(), 403, "sans parcours : fin d'entraînement refusée");
  // Menu du poste (question 129) : l'accueil, « Mes résultats », les Repères en une entrée et « Vos données » ; pas de
  // barre de recherche ; Quitter reste (le mode zone est supprimé, question 169).
  await pi.goto(BASE + "/accueil");
  assert.deepEqual(
    await pi.locator("#volet-principal a").evaluateAll((l) => l.map((a) => a.getAttribute("href"))),
    ["/accueil", "/", "/reperes", "/donnees-personnelles"],
    "menu du poste : quatre entrées",
  );
  await pi.locator(`#volet-principal a[href='/']:has-text('Mes résultats'):has-text('${agentImpose}')`).waitFor();
  assert.equal(await pi.locator(".recherche-entete").count(), 0, "menu du poste : pas de barre de recherche");
  assert.equal(await pi.getByRole("button", { name: /Mode zone/ }).count(), 0, "plus de « Mode zone » (question 169)");
  assert.equal(await pi.locator(".entete-actions button[aria-label$='quitter']").count(), 1, "Quitter reste");
  await pi.click("button.bouton-menu");
  await pi.waitForSelector(".acces-rapide--ouvert");
  assert.deepEqual(
    [...new Set(await pi.locator(".acces-rapide a[href]").evaluateAll((l) => l.map((a) => a.getAttribute("href"))))].filter((h) => !h.startsWith("/module/")),
    ["/accueil", "/", "/reperes", "/donnees-personnelles"],
    "accès rapide du poste : les mêmes entrées",
  );
  // Question 180 (choix a) : le tiroir du poste n'a pas de champ de recherche ; à l'ouverture, le panneau prend le
  // focus. Question 168 (choix b) : « Aller à » sans détail sous ses entrées, mesuré dans la même image.
  await pi.waitForFunction(() => {
    const t = document.querySelector(".acces-rapide--ouvert");
    return t && t.getAnimations({ subtree: true }).every((a) => a.playState !== "running");
  });
  const tiroirPoste = await pi.evaluate(() => ({
    recherche: document.querySelectorAll(".acces-rapide .ar-recherche, .acces-rapide input[type=search]").length,
    raccourci: document.querySelectorAll(".acces-rapide .ar-raccourci").length,
    focus: document.activeElement?.id ?? null,
    details: document.querySelectorAll(".acces-rapide .ar-defilant .ar-detail").length,
    entrees: [...document.querySelectorAll(".acces-rapide .ar-defilant a.ar-item")].map((a) => a.textContent.trim()),
  }));
  assert.equal(tiroirPoste.recherche, 0, "question 180 : pas de champ de recherche dans le tiroir du poste");
  assert.equal(tiroirPoste.raccourci, 0, "question 180 : pas de « ⌘K » dans le tiroir du poste");
  assert.equal(tiroirPoste.focus, "acces-rapide", "question 180 : le panneau prend le focus à l'ouverture");
  assert.equal(tiroirPoste.details, 0, "question 168 : aucune entrée de « Aller à » ne porte de détail");
  assert.deepEqual(tiroirPoste.entrees, ["Accueil", "Mes résultats", "Repères", "RGPD"], "question 168 : le seul libellé de chaque entrée");
  await pi.keyboard.press("Escape");
  await pi.waitForSelector(".acces-rapide", { state: "hidden" });
  // Le programme : la composition du code, montrée sur l'accueil, rien à choisir ; le menu ne propose plus de composer.
  assert.equal((await pi.locator(".accueil-titre .sur-titre").textContent()).trim(), "Parcours Chimiothérapie · N1a", "poste : filière et niveau du code");
  assert.equal(await pi.locator("a[href='/#composer']").count(), 0, "poste : plus d'entrée « Composer le programme »");
  // « Mes résultats » (question 127) : / montre le rapport, « Ma progression » et les documents du profil ; ni tuiles,
  // ni recherche, ni carte « Mon programme », ni modules — ils sont sur l'accueil.
  await pi.goto(BASE + "/");
  await pi.waitForSelector("h1:text-is('Mes résultats')");
  await pi.waitForSelector("#rapport");
  await pi.waitForSelector("#progression h2:has-text('Ma progression')");
  await pi.waitForSelector("#rapport + section.carte .legende:has-text('document qualité')");
  assert.ok(
    (await pi.locator("#rapport").evaluate((r) => r.compareDocumentPosition(document.querySelector("#progression")))) & 4, // DOCUMENT_POSITION_FOLLOWING
    "le rapport, puis « Ma progression »",
  );
  for (const absent of ["#composer", "#modules", ".recherche-modules", ".barre-badges", "#resultats > .tuiles", "main input[type=search]"]) {
    assert.equal(await pi.locator(absent).count(), 0, "« Mes résultats » sans " + absent);
  }
  // Question 181 (choix a) : un seul « Se détacher », le bouton ; pluriel accordé ; « Télécharger le rapport de
  // session » en bouton secondaire ; à 390 px, les quatre tuiles de « Ma progression » en 2 × 2, mesurées ensemble.
  {
    const vue = pi.viewportSize();
    await pi.setViewportSize({ width: 390, height: 844 });
    const r = await pi.evaluate(() => {
      const visible = (el) => el.checkVisibility();
      const tuiles = [...document.querySelectorAll("#progression .tuiles .tuile")].map((t) => t.getBoundingClientRect());
      return {
        detacher: [...document.querySelectorAll("main a, main button")].filter((e) => visible(e) && /se détacher/i.test(e.textContent)).map((e) => e.tagName),
        compte: document.querySelector("#rapport .compte").textContent.trim(),
        nbEvaluations: document.querySelectorAll("#rapport + section.carte .ligne-rapport").length,
        telecharger: [...document.querySelectorAll("button")].find((b) => b.textContent.trim() === "Télécharger le rapport de session")?.className,
        colonnes: new Set(tuiles.map((t) => Math.round(t.left))).size,
        lignes: new Set(tuiles.map((t) => Math.round(t.top))).size,
        tuiles: tuiles.length,
        libelles: [...document.querySelectorAll("#progression .tuile")].map((t) => [t.querySelector(".valeur").textContent.trim(), t.querySelector(".libelle").textContent.trim()]),
        debord: document.documentElement.scrollWidth - innerWidth,
      };
    });
    assert.deepEqual(r.detacher, ["BUTTON"], "question 181 : un seul « Se détacher », le bouton");
    assert.doesNotMatch(r.compte, /\(s\)/, "question 181 : pluriel accordé");
    assert.match(r.compte, r.nbEvaluations > 1 ? /^\d+ évaluations/ : /^\d+ évaluation(?!s)/, "question 181 : « évaluation » accordé au nombre");
    assert.match(r.telecharger, /bouton--secondaire/, "question 181 : « Télécharger le rapport de session » en bouton secondaire");
    assert.deepEqual([r.tuiles, r.colonnes, r.lignes], [4, 2, 2], "question 181 : tuiles en 2 × 2 à 390 px");
    for (const [valeur, libelle] of r.libelles.slice(0, 3)) {
      assert.equal(/s$/.test(libelle.split(" ")[0]), Number(valeur) > 1, `question 181 : « ${valeur} ${libelle} » accordé`);
    }
    assert.equal(r.debord, 0, "question 181 : aucun débord à 390 px");
    // Question 176 (choix a) : à 320 px, aucun mot du tableau de « Ma progression » coupé entre deux lettres ; trop
    // large, le tableau défile dans son cadre, la page ne déborde pas. Sans trace, l'état vide, sans en-têtes.
    await pi.setViewportSize({ width: 320, height: 844 });
    const t = await pi.evaluate(() => {
      const table = document.querySelector("#progression table.tableau");
      if (!table) return { table: false, vide: Boolean(document.querySelector("#progression .etat-vide")), entetes: document.querySelectorAll("#progression th").length };
      const coupes = [];
      const w = document.createTreeWalker(table, NodeFilter.SHOW_TEXT);
      for (let n = w.nextNode(); n; n = w.nextNode()) {
        for (const m of n.data.matchAll(/[A-Za-zÀ-ÿ0-9'’]{2,}/g)) {
          const x = document.createRange();
          x.setStart(n, m.index);
          x.setEnd(n, m.index + m[0].length);
          if (new Set([...x.getClientRects()].filter((q) => q.width > 0).map((q) => Math.round(q.top))).size > 1) coupes.push(m[0]);
        }
      }
      const lignes = (td) => {
        const x = document.createRange();
        x.selectNodeContents(td);
        return new Set([...x.getClientRects()].filter((q) => q.width > 0).map((q) => Math.round(q.top))).size;
      };
      return { table: true, coupes, lignesInsecables: Math.max(1, ...[...table.querySelectorAll("tbody td.insecable")].map(lignes)), defile: getComputedStyle(table).overflowX, debord: document.documentElement.scrollWidth - innerWidth };
    });
    if (t.table) {
      assert.deepEqual(t.coupes, [], "question 176 : aucun mot coupé dans le tableau de « Ma progression » à 320 px");
      assert.equal(t.lignesInsecables, 1, "question 176 : date et résultat sur une ligne");
      assert.equal(t.defile, "auto", "question 176 : le tableau défile dans son cadre");
      assert.equal(t.debord, 0, "question 176 : la page ne déborde pas à 320 px");
    } else {
      assert.ok(t.vide && t.entetes === 0, "question 184 : sans trace, l'état vide, sans en-têtes");
    }
    await pi.setViewportSize(vue);
  }
  assert.equal(await pi.locator(".nav-sections a", { hasText: "Intérimaire test" }).count(), 0, "poste : le programme d'un autre code n'est pas proposé");
  // Question 156 (choix b) : la vraie session de poste reste filtrée à son profil (Chimiothérapie · N1a) — le
  // document des profils Chimiothérapie · N1c, montré en mode test, ne lui est pas servi.
  assert.equal(await pi.locator("a:has-text('Document profil chimio')").count(), 0, "poste : document d'un autre niveau absent");
  assert.equal(await pi.locator("h2:text-is('Tous les documents')").count(), 0, "poste : pas de « Tous les documents »");
  assert.ok(!(await pi.content()).includes("Document profil chimio"), "poste : le document hors profil n'est pas même servi");
  // Sans parcours fixé ni programme à la carte, le choix Intégration ou Maintien reste (question 103).
  await pi.locator(".nav-sections a", { hasText: "Maintien d'habilitation" }).waitFor();
  await capture("mes-resultats", pi.locator("main, .cadre").first());
  // L'adresse ne change rien : ni un autre niveau, ni le programme à la carte d'un autre code.
  await pi.goto(BASE + "/?parcours=integration&filiere=chimiotherapie&niveau=N2");
  await pi.waitForSelector("h1:text-is('Mes résultats')");
  assert.equal(await pi.locator("#composer select, select[name=niveauCible]").count(), 0, "poste : ni filière ni niveau à choisir");
  await pi.goto(BASE + "/?programme=" + idProgramme);
  await pi.waitForSelector("h1:text-is('Mes résultats')");
  assert.equal(await pi.locator("text=Intérimaire test").count(), 0, "poste : le programme de l'adresse est ignoré");
  // L'évaluation : le niveau cible du code, montré sans choix, même sous une adresse forgée…
  // Écran « Régler l'évaluation » de l'agent (question 115) : trois pastilles, une phrase de règles, « M'évaluer » ;
  // le reste, niveau cible compris, dans « Détails », replié.
  await pi.goto(BASE + "/module/comportement-zac/evaluation?parcours=integration&filiere=chimiotherapie&niveau=N2");
  const reglage = pi.locator("section.reglage-agent");
  await reglage.waitFor();
  const pastillesReglage = await reglage.locator(".reglage-pastilles li").evaluateAll((l) => l.map((x) => x.innerText.replace(/\s+/g, " ").trim()));
  assert.equal(pastillesReglage.length, 3, "trois pastilles : " + pastillesReglage.join(" | "));
  assert.match(pastillesReglage[0], /^\d+ questions?$/, "pastille : le nombre de questions");
  assert.match(pastillesReglage[1], /^\d+ % seuil de réussite$/, "pastille : le seuil");
  assert.match(pastillesReglage[2], /^\d+ éliminatoires?$/, "pastille : le nombre d'éliminatoires");
  assert.match(await reglage.locator(".reglage-regles").innerText(), /Réussite à \d+\s%\. Une erreur à une éliminatoire = non acquis ; sous \d+ questions, non concluant\./);
  assert.equal(await reglage.locator("button:text-is(\"M'évaluer\")").isEnabled(), true, "« M'évaluer » ouvert");
  assert.equal(await reglage.locator("input[name=difficulte], input[name=mode]").count(), 0, "ni tirage ni mode à choisir");
  const details = reglage.locator("details.aide-repliee");
  assert.equal(await details.evaluate((d) => d.open), false, "« Détails » replié par défaut");
  assert.equal(await details.locator(":scope > summary").innerText(), "Détails");
  await details.locator(":scope > summary").click();
  await details.locator("text=Bande de garde").waitFor();
  await details.locator("button:has-text(\"M'évaluer sur toute la banque\")").waitFor();
  assert.equal(await pi.locator("select[name=niveauCible]").count(), 0, "poste : niveau cible sans choix");
  assert.match(await pi.locator(".choix-niveau .champ").innerText(), /N1a[\s\S]*celui de votre code d'accès/);
  await capture("reglage-agent", reglage);
  // « Ne vaut pas habilitation » à l'écran (question 122) : plus dans l'en-tête de l'évaluation ni dans l'encart du
  // module ; toujours au pied de chaque page (et au corrigé, sur l'accueil : vérifiés à part).
  assert.doesNotMatch(await pi.locator(".panneau-titre").first().innerText(), /ne vaut pas habilitation/, "en-tête de l'évaluation sans la phrase");
  // Question 172 (choix a) : ni phrase de seuil dans l'en-tête ; « M'évaluer » juste après la phrase de règles ;
  // l'identité rattachée en une ligne, dessous.
  assert.doesNotMatch(await pi.locator(".panneau-titre").first().innerText(), /Seuil|éliminatoire/, "question 172 : en-tête sans la phrase de seuil");
  const ordreReglage = await reglage.evaluate((r) =>
    [".reglage-regles", ".reglage-actions", ".reglage-identite"].map((s) => r.querySelector(s)?.getBoundingClientRect().top ?? -1),
  );
  assert.ok(ordreReglage.every((y, i) => y >= 0 && (i === 0 || y > ordreReglage[i - 1])), "question 172 : règles, « M'évaluer », puis l'identité");
  assert.match((await reglage.locator(".reglage-identite").innerText()).replace(/\s+/g, " ").trim(), new RegExp(`^Rattaché à ${agentImpose} · Ce n'est pas moi$`));
  // Question 178 (choix a) : au réglage, fil d'habilitation à 12 px de la page (72 avant), 24 px entre l'en-tête
  // et la carte du réglage (2 avant).
  {
    const e = await pi.evaluate(() => {
      const fil = document.querySelector("main.page > .fil-habilitation");
      let suivant = fil.nextElementSibling;
      while (suivant && !suivant.checkVisibility()) suivant = suivant.nextElementSibling;
      const premier = [...suivant.children].find((c) => c.checkVisibility());
      const panneau = document.querySelector("main.page > article > .panneau-titre");
      let apres = panneau.nextElementSibling;
      while (apres && !(apres.checkVisibility() && apres.getBoundingClientRect().height > 0)) apres = apres.nextElementSibling;
      return {
        fil: Math.round(premier.getBoundingClientRect().top - fil.getBoundingClientRect().bottom),
        cartes: Math.round(apres.getBoundingClientRect().top - panneau.getBoundingClientRect().bottom),
      };
    });
    assert.equal(e.fil, 12, `question 178 : fil d'habilitation à 12 px (${e.fil})`);
    assert.equal(e.cartes, 24, `question 178 : 24 px entre deux blocs (${e.cartes})`);
  }
  await pi.waitForSelector("footer.pied:has-text('ne vaut pas habilitation')");
  await pi.goto(BASE + "/module/comportement-zac");
  assert.doesNotMatch(await pi.locator("article").innerText(), /ne vaut pas habilitation/, "page du module sans la phrase");
  await pi.waitForSelector("footer.pied:has-text('ne vaut pas habilitation')");
  // … et le serveur reprend celui du code, quoi qu'envoie la page. Rattaché (question 121), l'agent voit ses
  // évaluations conservées : la fiche lit plus loin la lecture laissée sur B1-02, module sans évaluation.
  const forgee = await pi.request.post(BASE + "/api/evaluation", {
    data: { moduleId: "comportement-zac", reponses: {}, mode: "evaluation", difficulte: "complet", niveauCible: "N3", filiere: "chimiotherapie" },
  });
  assert.equal(forgee.status(), 200, "correction servie");
  assert.equal((await forgee.json()).cible.niveau, "N1a", "poste : niveau cible du code, pas celui de la requête");
  // Rattaché sous son code relié : un rapport ne s'émet que sous l'identifiant du code (question 99), sans le saisir.
  await pi.goto(BASE + "/module/comportement-zac/evaluation");
  await pi.click("button:text-is(\"M'évaluer\")");
  await pi.waitForSelector("fieldset.question");
  assert.equal(
    (await pi.locator(".barre-passation .legende").last().innerText()).trim(),
    "Avancement de cette session.",
    "barre de passation sans la variante « pas un avancement d'habilitation » (question 122)",
  );
  await pi.locator("fieldset.question label.option input").first().check();
  // Question 171 (choix a) : sous 600 px, la barre de l'évaluation tient sur une ligne — « 1 / 10 » et le bouton ;
  // titre, pastilles et légende masqués à cette largeur. Mesurée dans la même image.
  {
    const vue = pi.viewportSize();
    await pi.setViewportSize({ width: 390, height: 844 });
    const b = await pi.evaluate(() => {
      const r = (s) => document.querySelector(s).getBoundingClientRect();
      const barre = r(".barre-passation--evaluation");
      const court = document.querySelector(".barre-passation-court");
      return {
        hauteur: barre.height,
        court: court.textContent.trim(),
        courtVisible: court.checkVisibility(),
        detailVisible: document.querySelector(".barre-passation-detail").getBoundingClientRect().width > 1,
        memeLigne: Math.abs(r(".barre-passation-court").top + r(".barre-passation-court").height / 2 - (r(".barre-passation--evaluation button").top + r(".barre-passation--evaluation button").height / 2)) < 2,
        total: document.querySelectorAll("fieldset.question").length,
      };
    });
    assert.equal(b.court, `1 / ${b.total}`, "question 171 : le compte court");
    assert.ok(b.courtVisible && !b.detailVisible && b.memeLigne, "question 171 : une ligne, le compte et le bouton");
    assert.ok(b.hauteur <= 80, `question 171 : barre d'une ligne (${b.hauteur} px)`);
    await pi.setViewportSize(vue);
    assert.equal(await pi.locator(".barre-passation-court").isVisible(), false, "question 171 : sur poste, la barre entière");
  }
  await pi.click("button:has-text(\"Valider l'évaluation\")");
  await pi.waitForSelector(".recap");
  await pi.click(".recap button:has-text('Valider définitivement')");
  await pi.waitForSelector(".resultat-entete");
  // Corrigé en pastilles (question 117) : verdict et score en grand, une pastille par question (juste ou fausse,
  // nom lu, lien vers son détail), seules les ratées dépliées ; explication du verdict et phrase d'habilitation en
  // clair ; « Module suivant », « Rapport de session », « Mes modules » — pas « Refaire les ratées » sans permission.
  const entete = pi.locator(".resultat-entete--agent");
  await entete.locator("h2").waitFor();
  assert.match(await entete.locator(".score").innerText(), /^\d+\s%$/);
  const nbPosees = await pi.locator(".corrige-question").count();
  const pastillesCorrige = pi.locator(".corrige-pastilles a.corrige-pastille");
  assert.equal(await pastillesCorrige.count(), nbPosees, "une pastille par question");
  assert.ok(nbPosees >= 2, "au moins deux questions au corrigé");
  const lu = await pastillesCorrige.evaluateAll((l) => l.map((a) => [a.getAttribute("aria-label"), a.getAttribute("href"), a.classList.contains("corrige-pastille--juste")]));
  const ouvertes = await pi.locator(".corrige-question").evaluateAll((l) => l.map((d) => [d.id, d.open]));
  lu.forEach(([nom, href, juste], i) => {
    assert.equal(nom, `Question ${i + 1} : ${juste ? "juste" : "fausse"}`, "pastille : nom lu");
    assert.equal(href, `#corrige-${i + 1}`, "pastille : lien vers son détail");
    assert.deepEqual(ouvertes[i], [`corrige-${i + 1}`, !juste], "seules les ratées sont dépliées : question " + (i + 1));
  });
  const juste = lu.findIndex(([, , j]) => j);
  if (juste >= 0) {
    await pastillesCorrige.nth(juste).click();
    assert.equal(await pi.locator(`#corrige-${juste + 1}`).evaluate((d) => d.open), true, "une juste se déplie au besoin, depuis sa pastille");
  }
  await pi.waitForSelector(".encart:has-text('ne vaut pas habilitation')");
  assert.ok((await pi.locator(".resultat-entete--agent + p.encart").innerText()).trim().length > 0, "explication du verdict en clair");
  // Question 152 (choix b) : un échec dit à l'agent ce qu'il peut faire, sans le mot « tirage » de la gestion.
  assert.equal((await entete.locator("h2").innerText()).trim(), "Critère non acquis", "corrigé de l'agent : un échec (une seule réponse sur dix)");
  const explicationAgent = (await pi.locator(".resultat-entete--agent + p.encart").innerText()).trim();
  assert.ok(explicationAgent.endsWith("Reprenez le module, puis repassez le quiz."), "agent : nouvelle consigne — " + explicationAgent);
  assert.doesNotMatch(explicationAgent, /tirage/, "agent : plus « Reprise du module puis nouveau tirage »");
  // Question 170 (choix a) : la rangée d'actions est reprise sous le verdict et les pastilles, et gardée en bas.
  for (const position of ["haut", "bas"]) {
    for (const libelle of ["Rapport de session", "Mes modules"]) {
      await pi.locator(`.corrige-actions--${position} a:has-text('${libelle}')`).waitFor();
    }
    assert.equal(await pi.locator(`.corrige-actions--${position} a:has-text('Mes modules')`).getAttribute("href"), "/accueil");
  }
  const rangees = await pi.evaluate(() => {
    const haut = (s) => document.querySelector(s).getBoundingClientRect().top + scrollY;
    return {
      pastilles: haut(".corrige-pastilles"),
      actionsHaut: haut(".corrige-actions--haut"),
      premiereQuestion: haut(".corrige-question"),
      actionsBas: haut(".corrige-actions--bas"),
      // Sans `\s`, qui prendrait aussi les espaces insécables.
      encart: document.querySelector(".corrige-actions--bas").previousElementSibling.textContent.replace(/[ \n\t]+/g, " "),
    };
  });
  assert.ok(
    rangees.pastilles < rangees.actionsHaut && rangees.actionsHaut < rangees.premiereQuestion && rangees.premiereQuestion < rangees.actionsBas,
    "question 170 : actions sous les pastilles, avant les questions, et de nouveau en bas",
  );
  // Espaces insécables : « Mes résultats » ne se coupe pas avant son guillemet fermant.
  assert.ok(rangees.encart.includes("«\u00a0Mes résultats\u00a0»"), "question 170 : espaces insécables dans les guillemets");
  // Question 179 (choix a) : le verdict à la couleur et au pictogramme de son état — un échec, rouge.
  const verdict = await entete.locator("h2.verdict-titre").evaluate((h) => ({
    couleur: getComputedStyle(h).color,
    picto: Boolean(h.querySelector("svg.verdict-picto path, svg.verdict-picto circle")),
  }));
  assert.deepEqual(verdict, { couleur: "rgb(153, 39, 31)", picto: true }, "question 179 : « Critère non acquis » en rouge, avec son pictogramme");
  assert.equal(await pi.locator("button:has-text('Refaire les ratées'), button:has-text('Retravailler')").count(), 0, "sans permission : pas de rejeu des ratées");
  assert.equal(await pi.locator("button:has-text('Nouveau tirage')").count(), 0);
  await capture("corrige-agent", pi.locator("main, article").first());
  await pi.click("a:has-text('Rapport de session')");
  await pi.waitForSelector("#rapport");
  assert.equal(await pi.getAttribute("input[name=identifiant][readonly]", "value"), agentImpose, "rattaché : l'identifiant du code, verrouillé");
  await pi.locator(".ligne-rapport button:has-text('Émettre et enregistrer')").last().click();
  await pi.waitForSelector("text=émis sous le n° RAP-");
  // Question 101 (choix b) : hors de son programme, ni page, ni évaluation, ni correction, ni document. Ses modules
  // ouverts sont les pastilles de l'accueil (questions 109 et 127), intégration et maintien réunis.
  const programmePoste = new Set();
  await pi.goto(BASE + "/accueil");
  for (const h of await pi.locator(".grille-pastilles a.pastille-module-corps").evaluateAll((l) => l.map((a) => a.getAttribute("href")))) {
    programmePoste.add(/\/module\/([^/?#]+)/.exec(h)[1]);
  }
  // Question 173 : un module dont la banque ne permet pas encore le tirage de son niveau est fermé sur l'accueil,
  // sans lien, mais son cours reste ouvert : il compte parmi ses modules ouverts.
  for (const id of await pi.locator(".grille-pastilles > li:has(.pastille-etat[aria-label='Fermé — banque en cours'])").evaluateAll((l) => l.map((x) => x.dataset.module))) {
    programmePoste.add(id);
  }
  assert.ok(programmePoste.has("comportement-zac") && !programmePoste.has(idModule), "programme N1a : le socle, pas le module N1c");
  await pi.goto(BASE + "/module/" + idModule);
  await pi.waitForSelector("h1:has-text(\"Ce module n'est pas à votre programme\")");
  assert.equal(await pi.locator("a:has-text('Document hors programme')").count(), 0, "poste : aucun document du module fermé");
  assert.equal(await pi.locator("h2:has-text('Présentation')").count(), 0, "poste : rien du module fermé");
  await pi.goto(BASE + "/module/" + idModule + "/evaluation");
  await pi.waitForSelector("h1:has-text(\"Ce module n'est pas à votre programme\")");
  assert.equal(await pi.locator("button:has-text(\"M'évaluer\")").count(), 0, "poste : aucune évaluation du module fermé");
  const correctionFermee = await pi.request.post(BASE + "/api/evaluation", {
    data: { moduleId: idModule, reponses: {}, mode: "evaluation", difficulte: "complet" },
  });
  assert.equal(correctionFermee.status(), 403, "poste : correction refusée hors programme");
  assert.equal((await pi.request.get(BASE + lienFerme)).status(), 403, "poste : document du module fermé refusé");
  assert.equal((await pi.request.get(BASE + lien)).status(), 200, "poste : document d'un module de son programme servi");
  // Accueil en pastilles (question 109) : le module sans question, au programme, grisé et sans lien.
  await pi.goto(BASE + "/accueil");
  await deplierFermes(pi);
  const tuileSansQuestion = pi.locator(`.grille-pastilles > li[data-module='${idSansQuestion}']`);
  assert.equal(await tuileSansQuestion.locator("a").count(), 0, "accueil : le module sans question sans lien");
  const etatSansQuestion = await lirePastille(tuileSansQuestion);
  assert.deepEqual([etatSansQuestion.etat, etatSansQuestion.detail], ["ferme", "pas encore ouvert"], "accueil : le module sans question « Fermé »");
  // Rattaché, l'agent ne laisse de trace que dans son programme.
  const trace = (moduleId) => pi.request.post(BASE + "/api/progression", { data: { nature: "lecture", moduleId } });
  assert.equal((await trace(idModule)).status(), 403, "poste : aucune trace sur un module fermé");
  assert.deepEqual(await (await trace("critere-b1-02")).json(), { ok: true }, "poste : trace de lecture dans son programme");
  // Module sans question (05/10/2026) : à son programme, visible sur l'accueil, grisé et sans lien (vérifié plus haut) ;
  // page, évaluation, document et trace fermés, avec leur motif.
  assert.equal(await pi.locator(`.grille-pastilles > li[data-module='${idSansQuestion}']`).count(), 1, "poste : le module sans question reste visible");
  for (const largeur of [320, 390]) {
    await pi.goto(BASE + "/accueil");
    await deplierFermes(pi);
    await pi.setViewportSize({ width: largeur, height: 780 });
    await detailEntier(pi.locator(`.grille-pastilles > li[data-module='${idSansQuestion}']`), ".pastille-module", `accueil, ${largeur} px`);
  }
  await pi.setViewportSize({ width: 1280, height: 720 });
  assert.ok(!programmePoste.has(idSansQuestion), "poste : le module sans question n'est pas parmi ses modules ouverts");
  await pi.goto(BASE + "/module/" + idSansQuestion);
  await pi.waitForSelector("h1:has-text(\"Ce module n'est pas encore ouvert\")");
  assert.equal(await pi.locator("a:has-text('Document sans question')").count(), 0, "poste : aucun document du module sans question");
  assert.equal(await pi.locator("h2:has-text('Présentation')").count(), 0, "poste : rien du module sans question");
  await pi.goto(BASE + "/module/" + idSansQuestion + "/evaluation");
  await pi.waitForSelector("h1:has-text(\"Ce module n'est pas encore ouvert\")");
  assert.equal((await pi.request.get(BASE + lienSansQuestion)).status(), 403, "poste : document du module sans question refusé");
  const traceSansQuestion = await trace(idSansQuestion);
  assert.equal(traceSansQuestion.status(), 403, "poste : aucune trace sur un module sans question");
  assert.match((await traceSansQuestion.json()).erreur, /sans question validée/);
  // Chaque module ouvert : précédent, suivant et liens pris parmi ses seuls modules ouverts — jamais un module
  // hors de son programme (question 101), ni un module sans question (05/10/2026).
  for (const id of programmePoste) {
    await pi.goto(BASE + "/module/" + id);
    assert.doesNotMatch(await pi.locator(".panneau-titre h1").first().innerText(), /^Ce module n'est pas/, "module ouvert : " + id);
    for (const h of await pi.locator("main a[href^='/module/'], article a[href^='/module/']").evaluateAll((l) => l.map((a) => a.getAttribute("href")))) {
      assert.ok(programmePoste.has(/\/module\/([^/?#]+)/.exec(h)[1]), `lien de la page de ${id} vers un module fermé : ${h}`);
    }
  }
  await pi.goto(BASE + "/module/comportement-zac");
  await pi.waitForSelector("a:has-text('Schéma déposé test')");
  // Repères : le programme complet reste lisible, sans liens vers les modules.
  await pi.goto(BASE + "/reperes");
  await pi.waitForSelector("#programme h2:has-text('Programme complet')");
  assert.equal(await pi.locator("#programme a[href^='/module/']").count(), 0, "Repères : aucun lien de module pour un poste");
  await ctxImpose.close();
  await page.goto(BASE + "/reperes");
  assert.ok((await page.locator("#programme a[href^='/module/']").count()) > 0, "Repères : la gestion garde les liens");
  await page.goto(BASE + "/");
  await page.evaluate(() => window.scrollTo(0, 0));
  await page.waitForTimeout(300);
  await page.click("button:has-text('quitter')");
  await page.waitForURL(/\/connexion/);
  await ok("profil imposé au code de poste : programme montré sans choix, menu sans « Composer le programme », adresse et requête forgées ignorées, programme d'un autre code caché ; la gestion compose encore ; sans rattachement (question 121), quiz, évaluation, entraînement, trace et document refusés, « me détacher » ramène au rattachement ; menu du poste en quatre entrées, sans barre de recherche (question 129) ; réglage de l'agent en trois pastilles, une phrase de règles et « M'évaluer », le reste dans « Détails » (question 115) ; sous un code relié, rapport émis sous son seul identifiant ; hors programme (question 101, b), page, évaluation, correction, document et trace refusés, liens des Repères ôtés ; module sans question (05/10/2026) visible, grisé et fermé à l'apprenant comme au mode test, ouvert à l'administration, jamais proposé en précédent ni en suivant");

  // 14d terdecies. parcours d'un agent (question 103, choix a, 05/10/2026) : composé sur sa fiche parmi les
  //          modules que son code de poste relié lui ouvre — cochés, rangés, le dernier fermé —, l'aperçu les
  //          montre dans l'ordre ; l'agent, identifié par son code relié avant tout rattachement, ne voit
  //          que ces modules, dans cet ordre, le module fermé grisé et refusé partout (page, évaluation,
  //          correction, trace), un module de son programme hors du parcours refusé aussi ; le module suivant
  //          saute le fermé ; rouvert, il s'ouvre ; parcours retiré, le programme entier revient ; purgé avec
  //          la progression ; journalisé. Depuis le 06/10/2026 : l'avancement de l'agent sur chaque ligne (lecture,
  //          puis verdict daté de l'évaluation passée rattaché, coche de l'aperçu si acquis) et un module hors du
  //          périmètre du code ajouté au parcours, ouvert à l'agent, puis retiré. Retour d'usage du 06/10/2026 :
  //          tout le programme du code est coché au départ, l'ordre rangé s'enregistre sans rien d'autre, et le
  //          glisser suit le pointeur jusqu'au bout, hors de la colonne des poignées.
  await page.fill("input[name=code]", codeAdmin);
  await page.click("button:has-text('Entrer')");
  await page.waitForURL(/\/accueil$/);
  await page.goto(BASE + "/admin/personnel");
  // Depuis Personnel (06/10/2026) : la colonne « Parcours » dit « à composer » pour un identifiant relié à un code, et
  // mène à la section de la fiche.
  const ligneAgentImpose = page.locator(`tr:has(code:has-text('${agentImpose}'))`);
  await ligneAgentImpose.locator("a[href$='#t-parcours-agent']:has-text('à composer')").click();
  await page.waitForSelector("h2:has-text(\"Parcours de l'agent\")");
  const urlFiche = page.url().replace(/[?#].*$/, "");
  await page.waitForSelector("text=Pas de parcours fixé");
  await page.waitForLoadState("networkidle");
  const idsParcours = () => page.locator(".liste-ordonnable li input[type=hidden][name=modules]").evaluateAll((es) => es.map((e) => e.value));
  const candidats = await idsParcours();
  assert.ok(candidats.includes("comportement-zac"), "candidats : le socle N1a du code");
  assert.ok(candidats.includes(idSansQuestion), "candidats : le module sans question, marqué");
  assert.ok(!candidats.includes(idModule), "candidats : pas le module N1c, hors du programme du code");
  const ligneParcours = (id) => page.locator(`.liste-ordonnable li:has(input[name=modules][value='${id}'])`);
  assert.equal(await ligneParcours(idSansQuestion).locator(".etiquette:has-text('sans question')").count(), 1, "module sans question marqué");
  assert.ok((await ligneParcours("comportement-zac").locator(".ordonnable-vignette .badge").count()) === 1, "la vignette du module en tête de ligne");
  // Avancement par module (06/10/2026) : la trace de lecture laissée à l'étape précédente, rien sur les autres ; le
  // module N1c, hors du programme du code, n'est pas dans la liste tant qu'il n'y est pas ajouté.
  // Pastille d'état commune (question 106, choix a) : le libellé daté en est le détail écrit.
  const avancementDe = (id) => lirePastille(ligneParcours(id));
  const avancementLu = await avancementDe("critere-b1-02");
  assert.equal(avancementLu.mot, "En cours", "avancement : une lecture, « En cours »");
  assert.match(avancementLu.detail, /^lu le \d{2}\/\d{2}\/\d{4}$/, "avancement : la lecture conservée, datée");
  const avancementVierge = await avancementDe(idSansQuestion);
  assert.deepEqual([avancementVierge.mot, avancementVierge.detail], ["À faire", "pas commencé"], "avancement : rien sur un module jamais ouvert");
  assert.equal(await page.locator(`.liste-ordonnable li:has(input[name=modules][value='${idModule}'])`).count(), 0, "hors périmètre : absent de la liste avant d'être ajouté");
  const avecQuestions = [];
  for (const id of candidats) {
    if ((await ligneParcours(id).locator(".etiquette:has-text('sans question')").count()) === 0) avecQuestions.push(id);
  }
  const choisis = ["comportement-zac", ...avecQuestions.filter((id) => id !== "comportement-zac").slice(0, 2)];
  assert.ok(choisis.length >= 2, "au moins deux candidats avec questions : " + avecQuestions.join(", "));
  const verrou = choisis[choisis.length - 1];
  // Une case cochée avant l'hydratation serait reprise par React : on vérifie, et on recommence au besoin.
  const cocher = async (loc, valeur) => {
    for (let i = 0; i < 5; i++) {
      if (valeur) await loc.check();
      else await loc.uncheck();
      await page.waitForTimeout(250);
      if ((await loc.isChecked()) === valeur) return;
    }
    throw new Error("case du parcours récalcitrante");
  };
  // Tout le programme du code est au parcours au départ (retour d'usage du 06/10/2026) : c'est ce que l'agent voit ;
  // l'ordre rangé s'enregistre alors sans rien d'autre.
  assert.equal(await page.locator("input[name=parcours]:checked").count(), candidats.length, "au départ : tout le programme coché « au parcours »");
  await page.waitForSelector(`.apercu-parcours-tete [role=status]:has-text('${candidats.length} modules au parcours')`);
  // Glisser : la ligne suit le pointeur jusqu'au bout, même hors de la colonne des poignées — la capture du pointeur
  // se perdait dès que la ligne changeait de place dans la page, et le glisser s'arrêtait au premier déplacement.
  const aGlisser = candidats.find((id, i) => i >= 3 && !choisis.includes(id));
  assert.ok(aGlisser, "un module à glisser, hors des trois retenus");
  await ligneParcours(candidats[1]).evaluate((el) => el.scrollIntoView({ block: "center", behavior: "instant" }));
  const poigneeP = await ligneParcours(aGlisser).locator(".ordonnable-poignee").boundingBox();
  const teteP = await ligneParcours(candidats[0]).boundingBox();
  await page.mouse.move(poigneeP.x + poigneeP.width / 2, poigneeP.y + poigneeP.height / 2);
  await page.mouse.down();
  // La ligne se pose avant la première ligne dont le milieu est sous le pointeur : viser le haut de la première.
  await page.mouse.move(teteP.x + teteP.width / 2, poigneeP.y + poigneeP.height / 2 - 8, { steps: 4 });
  await page.mouse.move(teteP.x + teteP.width / 2, teteP.y + 4, { steps: 16 });
  await page.mouse.up();
  assert.equal((await idsParcours())[0], aGlisser, "glisser par la colonne des titres : la ligne posée en tête");
  assert.equal(await page.locator(".ordonnable--glisse").count(), 0, "glisser : l'état retombe au relâchement");
  // Le socle passe en tête par le numéro saisi ; l'ordre seul s'enregistre, tout le programme au parcours.
  await ligneParcours("comportement-zac").locator("input.ordonnable-rang").fill("1");
  await ligneParcours("comportement-zac").locator("input.ordonnable-rang").press("Enter");
  assert.deepEqual((await idsParcours()).slice(0, 2), ["comportement-zac", aGlisser], "numéro saisi : le socle en tête, la ligne glissée derrière");
  await page.click(`button:has-text("Enregistrer le parcours de ${agentImpose}")`);
  await page.waitForURL(/ok=parcours&n=/);
  await page.waitForSelector(`[role=status]:has-text("Parcours enregistré : ${candidats.length} modules.")`);
  await page.waitForSelector("text=Parcours fixé le");
  assert.deepEqual((await idsParcours()).slice(0, 2), ["comportement-zac", aGlisser], "ordre relu : conservé, tout le programme au parcours");
  assert.equal(await page.locator("input[name=parcours]:checked").count(), candidats.length, "relu : tout le programme encore au parcours");
  // Le parcours se resserre : les autres modules se décochent — plus proposés —, le dernier des retenus se ferme.
  for (const id of candidats) if (!choisis.includes(id)) await cocher(page.locator(`input[name=parcours][value='${id}']`), false);
  await cocher(page.locator(`input[name=fermes][value='${verrou}']`), true);
  assert.equal(await page.locator(`input[name=fermes][value='${candidats.find((id) => !choisis.includes(id))}']`).isDisabled(), true, "fermer suppose d'être au parcours");
  assert.equal((await idsParcours())[0], "comportement-zac", "le socle reste en tête");
  await page.waitForSelector(`.apercu-parcours-tete [role=status]:has-text('${choisis.length} modules au parcours, dont 1 fermé')`);
  const apercuParcours = page.locator("ol.apercu-parcours li");
  assert.equal(await apercuParcours.count(), choisis.length, "aperçu : les modules cochés, dans l'ordre");
  assert.match(await apercuParcours.first().getAttribute("title"), /^1\. /);
  assert.match(await apercuParcours.first().locator(".apercu-titre").innerText(), /Comportement et habillage/, "aperçu : le nom du module sous la vignette");
  assert.equal(await apercuParcours.last().getAttribute("class"), "est-ferme", "aperçu : le module fermé grisé");
  await page.click(`button:has-text("Enregistrer le parcours de ${agentImpose}")`);
  await page.waitForURL(new RegExp(`ok=parcours&n=${choisis.length}&f=1`));
  await page.waitForSelector(`[role=status]:has-text("Parcours enregistré : ${choisis.length} modules, dont 1 fermé")`);
  await page.waitForSelector(`text=${candidats.length - choisis.length} modules de son code restent hors du parcours`);
  assert.deepEqual((await idsParcours()).slice(0, choisis.length), choisis, "parcours relu : ses modules d'abord, dans son ordre");
  assert.equal(await page.locator("input[name=parcours]:checked").count(), choisis.length, "relu : les seuls modules retenus cochés");
  assert.equal(await page.locator(`input[name=fermes][value='${verrou}']`).isChecked(), true, "module fermé relu");
  await page.waitForSelector("button:has-text('le parcours')");
  // Personnel compte le parcours fixé et y mène.
  await page.goto(BASE + "/admin/personnel");
  await ligneAgentImpose.locator(`a[href$='#t-parcours-agent']:has-text('${choisis.length} modules, dont 1 fermé')`).waitFor();
  await page.goto(urlFiche);
  await page.waitForLoadState("networkidle");

  // L'agent, sous son code relié, rattaché par son code personnel (question 121) : le parcours s'applique.
  const ctxParcours = await browser.newContext();
  await ctxParcours.addCookies([{ name: "fp_intro", value: "1", url: BASE }]);
  surveillerTiers(ctxParcours);
  const pp = await ctxParcours.newPage();
  pp.on("pageerror", (e) => console.log("ERREUR PAGE:", pp.url(), e.message));
  await pp.goto(BASE + "/connexion");
  await pp.fill("input[name=code]", codeImpose);
  await pp.click("button:has-text('Entrer')");
  await pp.waitForURL(/\/rattachement$/);
  if (await pp.waitForSelector(".visite", { timeout: 2500 }).then(() => true, () => false)) {
    await pp.keyboard.press("Escape");
    await pp.waitForSelector(".visite-voile", { state: "detached" });
  }
  await pp.fill("#rattachement input[name=code]", "2468");
  await pp.click("#rattachement button:has-text('Rattacher ma progression')");
  await pp.waitForURL(/\/accueil\?progression=ok/);
  // Accueil en pastilles (questions 109 et 112) : les seuls modules du parcours, dans son ordre ; chacun ouvre son quiz,
  // le module fermé grisé, sans lien, « Fermé — par le tutorat » écrit en clair.
  await pp.goto(BASE + "/accueil");
  // Le module fermé, en dernier dans le parcours, vient dans le repli (question 174).
  assert.deepEqual((await grilleAgent(pp, choisis)).tous, choisis, "parcours : ses seuls modules, dans son ordre");
  const pastillesParcours = pp.locator(".grille-pastilles > li");
  const titresParcours = await pastillesParcours.locator(".pastille-module-titre").allInnerTexts();
  const liensParcours = await pp.locator(".grille-pastilles a.pastille-module-corps").evaluateAll((l) => l.map((a) => a.getAttribute("href")));
  // Un module dont la banque ne permet pas encore le tirage de l'agent est fermé lui aussi, sans lien (question 173).
  const enCoursParcours = await banqueEnCours(pp);
  assert.deepEqual(
    liensParcours,
    choisis.slice(0, -1).filter((id) => !enCoursParcours.includes(id)).map((id) => `/module/${id}/evaluation`),
    "pastilles ouvertes dans l'ordre du parcours, le module fermé sans lien",
  );
  const carteVerrou = pp.locator(`.grille-pastilles > li[data-module='${verrou}']`);
  const pastilleVerrou = await lirePastille(carteVerrou);
  assert.deepEqual([pastilleVerrou.etat, pastilleVerrou.mot, pastilleVerrou.detail], ["ferme", "Fermé", "par le tutorat"], "« par le tutorat » écrit en clair");
  // Sur téléphone, le détail passe à la ligne, entier, la pastille reste dans sa case, la page ne déborde pas.
  const vueParcours = pp.viewportSize();
  for (const largeur of [320, 390]) {
    await pp.setViewportSize({ width: largeur, height: 780 });
    await detailEntier(carteVerrou, ".pastille-module", `accueil, ${largeur} px`);
    assert.equal(await pp.evaluate(() => document.documentElement.scrollWidth - innerWidth), 0, `accueil, ${largeur} px : aucun débord`);
  }
  await pp.setViewportSize(vueParcours);
  // « Mes résultats » (question 127) : le parcours fixé, plus de choix Intégration / Maintien.
  await pp.goto(BASE + "/");
  await pp.waitForSelector("h1:text-is('Mes résultats')");
  assert.match(await pp.locator(".panneau-titre .sur-titre").first().textContent(), /votre parcours, fixé par le tutorat/);
  assert.equal(await pp.locator(".nav-sections").count(), 0, "parcours : plus de choix Intégration / Maintien");
  // Le module fermé : page, évaluation et correction refusées, avec le motif.
  await pp.goto(BASE + "/module/" + verrou);
  await pp.waitForSelector("h1:has-text('Ce module est fermé pour le moment')");
  await pp.goto(BASE + "/module/" + verrou + "/evaluation");
  await pp.waitForSelector("h1:has-text('Ce module est fermé pour le moment')");
  const correctionVerrou = await pp.request.post(BASE + "/api/evaluation", {
    data: { moduleId: verrou, reponses: {}, mode: "evaluation", difficulte: "complet" },
  });
  assert.equal(correctionVerrou.status(), 403, "parcours : correction refusée sur le module fermé");
  assert.match((await correctionVerrou.json()).erreur, /tient ce module fermé/);
  // Un module du programme du code que le parcours ne nomme pas : hors parcours.
  const horsParcours = candidats.find((id) => !choisis.includes(id));
  await pp.goto(BASE + "/module/" + horsParcours);
  await pp.waitForSelector("h1:has-text(\"Ce module n'est pas à votre parcours\")");
  // Le premier module : sa page enchaîne dans l'ordre du parcours, en sautant le module fermé.
  await pp.goto(BASE + "/module/comportement-zac");
  const positionParcours = await pp.locator("p.legende:has-text('Parcours :')").innerText();
  assert.ok(positionParcours.includes(`Mon parcours, module 1 sur ${choisis.length}`), "rang dans le parcours : " + positionParcours);
  if (choisis.length >= 3) {
    assert.ok(positionParcours.includes(`suivant : ${titresParcours[1]}`), "suivant dans le parcours : " + positionParcours);
  } else {
    assert.ok(positionParcours.includes("dernier de la liste"), "le module fermé n'est jamais le suivant : " + positionParcours);
  }

  // Rattaché : les traces ne se posent que sur les modules ouverts du parcours.
  const traceParcours = (moduleId) => pp.request.post(BASE + "/api/progression", { data: { nature: "lecture", moduleId } });
  const traceVerrou = await traceParcours(verrou);
  assert.equal(traceVerrou.status(), 403, "parcours : aucune trace sur le module fermé");
  assert.match((await traceVerrou.json()).erreur, /fermé par votre tuteur/);
  const traceHors = await traceParcours(horsParcours);
  assert.equal(traceHors.status(), 403, "parcours : aucune trace hors du parcours");
  assert.match((await traceHors.json()).erreur, /hors de votre parcours/);
  assert.deepEqual(await (await traceParcours("comportement-zac")).json(), { ok: true }, "parcours : trace sur un module ouvert");

  // Évaluation passée rattaché : la fiche la montre en avancement du module, verdict daté et chiffré ; la vignette de
  // l'aperçu porte la coche quand ce verdict est « acquis » (06/10/2026).
  await pp.goto(BASE + "/module/comportement-zac/evaluation");
  await pp.click("button:text-is(\"M'évaluer\")");
  await pp.waitForSelector("fieldset.question");
  await pp.locator("fieldset.question label.option input").first().check();
  await pp.click("button:has-text(\"Valider l'évaluation\")");
  await pp.waitForSelector(".recap");
  await pp.click(".recap button:has-text('Valider définitivement')");
  await pp.waitForSelector(".resultat-entete");
  await page.goto(urlFiche);
  await page.waitForLoadState("networkidle");
  const avancementZac = await avancementDe("comportement-zac");
  const texteZac = `${avancementZac.mot} · ${avancementZac.detail}`;
  assert.match(
    texteZac,
    /^(Acquis · le|À revoir · non acquis le|En attente du tuteur · indéterminé le|En cours · non concluant le) \d{2}\/\d{2}\/\d{4} · \d+ %$/,
    "avancement : le verdict de la dernière évaluation, daté, avec son score, dans sa pastille : " + texteZac,
  );
  // La pastille la plus longue de la fiche (relecture du 08/12/2026) : la ligne reste dans sa carte, l'intitulé lisible,
  // la page sans débord, le détail entier — elle sortait de 18 à 141 px entre 641 et 1 100 px environ.
  const vueFiche = page.viewportSize();
  for (const largeur of [1024, 820, 768, 390]) {
    await page.setViewportSize({ width: largeur, height: 900 });
    const ligne = ligneParcours("comportement-zac");
    const l = await ligne.evaluate((li) => {
      const carte = li.closest("ol").getBoundingClientRect();
      const boite = (s) => li.querySelector(s).getBoundingClientRect();
      return {
        dedans: [li.getBoundingClientRect(), boite(".ordonnable-fleches"), boite(".ordonnable-choix")].every((b) => b.right <= carte.right + 0.5),
        intitule: boite(".ordonnable-texte").width,
        debord: document.documentElement.scrollWidth - window.innerWidth,
      };
    });
    assert.ok(l.dedans, `fiche, ${largeur} px : la ligne, ses choix et ses flèches restent dans la liste`);
    assert.ok(l.intitule >= 100, `fiche, ${largeur} px : l'intitulé du module reste lisible (${l.intitule} px)`);
    assert.equal(l.debord, 0, `fiche, ${largeur} px : aucun débord`);
    await detailEntier(ligne, "li.ordonnable", `fiche, ${largeur} px`);
  }
  await page.setViewportSize(vueFiche);
  const zacAcquis = avancementZac.etat === "acquis";
  assert.equal(await apercuParcours.first().locator(".vignette-coche").count(), zacAcquis ? 1 : 0, "aperçu : la coche suit le verdict");
  assert.match((await page.locator(".apercu-parcours-tete [role=status]").innerText()).trim(), zacAcquis ? /· 1 acquis$/ : /· aucun acquis$/);
  assert.match(await page.locator("section[aria-labelledby='t-parcours-agent'] > p.legende").first().innerText(), zacAcquis ? /Avancement : 1 acquis sur/ : /Avancement : aucun acquis sur/);
  await capture("fiche-parcours-avancement", page.locator("section[aria-labelledby='t-parcours-agent']"));

  // Entraînement fermé par défaut (question 140), même au parcours : ni proposé, ni corrigé, ni tracé. Le tutorat
  // le permet sur un module : l'agent s'y entraîne, et la trace s'enregistre comme avant (question 141) ;
  // décoché, il se referme.
  const entrainementZac = () =>
    pp.request.post(BASE + "/api/evaluation", { data: { moduleId: "comportement-zac", reponses: {}, mode: "entrainement", difficulte: "decouverte" } });
  const traceEntrainementZac = () =>
    pp.request.post(BASE + "/api/progression", {
      data: { nature: "entrainement", moduleId: "comportement-zac", justes: 1, total: 2, points: 1, tirage: "Découverte · e2e" },
    });
  await pp.goto(BASE + "/module/comportement-zac/evaluation");
  await pp.waitForSelector("text=Régler l'évaluation");
  assert.equal(await pp.locator("button:has-text(\"M'entraîner\")").count(), 0, "parcours sans case cochée : aucun entraînement proposé");
  assert.equal((await entrainementZac()).status(), 403, "parcours sans case cochée : entraînement refusé");
  assert.equal((await traceEntrainementZac()).status(), 403, "parcours sans case cochée : trace d'entraînement refusée");
  await page.goto(urlFiche);
  await page.waitForLoadState("networkidle");
  assert.equal(await page.locator("input[name=entrainement]:checked").count(), 0, "fiche : « entraînement permis » décoché par défaut");
  assert.equal(await page.locator(`input[name=entrainement][value='${horsParcours}']`).isDisabled(), true, "entraînement permis : suppose d'être au parcours");
  await cocher(page.locator("input[name=entrainement][value='comportement-zac']"), true);
  await page.click(`button:has-text("Enregistrer le parcours de ${agentImpose}")`);
  await page.waitForURL(/ok=parcours&n=\d+&f=\d+&h=\d+&e=1$/);
  await page.waitForSelector("[role=status]:has-text('1 avec entraînement permis')");
  await page.waitForSelector("text=Entraînement permis sur 1 module.");
  assert.equal(await page.locator("input[name=entrainement][value='comportement-zac']").isChecked(), true, "entraînement permis relu");
  await pp.goto(BASE + "/module/comportement-zac/evaluation");
  await pp.waitForSelector("text=Régler l'évaluation");
  assert.equal(await pp.locator("button:has-text(\"M'entraîner\")").count(), 1, "permis : « M'entraîner » est proposé");
  // Permis, le corrigé propose « Refaire les ratées » (question 117), qui les repasse en entraînement.
  await pp.click("button:text-is(\"M'évaluer\")");
  await pp.waitForSelector("fieldset.question");
  await pp.locator("fieldset.question label.option input").first().check();
  await pp.click("button:has-text(\"Valider l'évaluation\")");
  await pp.waitForSelector(".recap");
  await pp.click(".recap button:has-text('Valider définitivement')");
  await pp.waitForSelector(".resultat-entete--agent");
  assert.ok((await pp.locator(".corrige-pastille--fausse").count()) > 1, "des questions ratées, une seule ayant reçu une réponse");
  await pp.click("button:has-text('Refaire les ratées')");
  await pp.waitForSelector(".barre-passation .legende:has-text('entraînement')");
  await pp.goto(BASE + "/module/comportement-zac/evaluation");
  // « M'entraîner » : tirage Découverte, une question à la fois, correction immédiate.
  await pp.click("button:has-text(\"M'entraîner\")");
  await pp.waitForSelector(".barre-passation .legende:has-text('entraînement')");
  await pp.waitForSelector("button:has-text('Vérifier')");
  assert.equal((await entrainementZac()).status(), 200, "permis : entraînement corrigé");
  assert.deepEqual(await (await traceEntrainementZac()).json(), { ok: true }, "permis : la trace d'entraînement s'enregistre (question 141)");
  await page.goto(urlFiche);
  await page.waitForSelector("table.tableau td:text-is('Entraînement')");
  await cocher(page.locator("input[name=entrainement][value='comportement-zac']"), false);
  await page.click(`button:has-text("Enregistrer le parcours de ${agentImpose}")`);
  await page.waitForURL(/ok=parcours&n=\d+&f=\d+&h=\d+&e=0$/);
  assert.equal((await entrainementZac()).status(), 403, "décoché : l'entraînement se referme");
  await page.waitForSelector("table.tableau td:text-is('Entraînement')");

  // Le tutorat rouvre le module : il s'ouvre à l'agent.
  await page.goto(urlFiche);
  await page.waitForLoadState("networkidle");
  await cocher(page.locator(`input[name=fermes][value='${verrou}']`), false);
  await page.click(`button:has-text("Enregistrer le parcours de ${agentImpose}")`);
  await page.waitForURL(/ok=parcours&n=/);
  await page.waitForSelector(`[role=status]:has-text("Parcours enregistré : ${choisis.length} modules.")`);
  await pp.goto(BASE + "/module/" + verrou);
  assert.doesNotMatch(await pp.locator(".panneau-titre h1").first().innerText(), /^Ce module/, "module rouvert");
  await pp.goto(BASE + "/accueil");
  assert.equal(
    await pp.locator(".grille-pastilles a.pastille-module-corps").count(),
    choisis.length - (await banqueEnCours(pp)).length,
    "rouvert : toutes les pastilles du parcours s'ouvrent, sauf banque en cours",
  );
  // Hors périmètre (06/10/2026) : le module N1c, hors du programme N1a du code, s'ajoute au parcours depuis la
  // fiche, en tête ; l'agent le voit, l'ouvre, s'y évalue et reçoit son document ; retiré du parcours, il lui est
  // de nouveau refusé, hors programme.
  await page.goto(urlFiche);
  await page.waitForLoadState("networkidle");
  const voletHors = page.locator("details.ajout-hors-perimetre");
  assert.match(await voletHors.locator("summary").innerText(), /hors du périmètre de son code \(\d+ disponibles?\)/);
  await voletHors.locator("summary").click();
  await voletHors.locator("input[type=search]").fill("déposé test");
  const aAjouter = voletHors.locator(`.hors-perimetre-liste li[data-module='${idModule}']`);
  await aAjouter.waitFor();
  assert.equal(await voletHors.locator(".hors-perimetre-liste li[data-module]").count(), 1, "recherche : le seul module « déposé test »");
  await aAjouter.locator("button:has-text('Ajouter')").click();
  const ligneHors = ligneParcours(idModule);
  await ligneHors.waitFor();
  assert.equal(await ligneHors.locator(".etiquette:has-text('hors périmètre')").count(), 1, "ajouté : marqué hors périmètre");
  assert.equal(await page.locator(`input[name=parcours][value='${idModule}']`).isChecked(), true, "ajouté : coché au parcours");
  assert.equal(await aAjouter.count(), 0, "ajouté : sorti de la liste à ajouter");
  await ligneHors.locator("input.ordonnable-rang").fill("1");
  await ligneHors.locator("input.ordonnable-rang").press("Enter");
  assert.equal((await idsParcours())[0], idModule, "numéro saisi : le module hors périmètre en tête");
  await page.waitForSelector(`.apercu-parcours-tete [role=status]:has-text('${choisis.length + 1} modules au parcours, dont 1 hors périmètre')`);
  assert.equal(await apercuParcours.first().locator(".apercu-legende:has-text('hors périmètre')").count(), 1, "aperçu : le module hors périmètre marqué");
  await page.click(`button:has-text("Enregistrer le parcours de ${agentImpose}")`);
  await page.waitForURL(/ok=parcours&n=/);
  await page.waitForSelector(`[role=status]:has-text("Parcours enregistré : ${choisis.length + 1} modules, dont 1 hors périmètre.")`);
  await page.waitForSelector("text=dont 1 hors périmètre. Avancement");
  assert.equal((await idsParcours())[0], idModule, "parcours relu : le module hors périmètre en tête de la liste");
  await pp.goto(BASE + "/accueil");
  // Question 173 (choix a) : sa banque ne permet pas le tirage du niveau de l'agent (vérifié plus bas sur le quiz) ;
  // l'accueil le dit « Fermé · banque en cours », grisé, sans lien, dans le repli des modules pas encore ouverts.
  const grilleHors = await grilleAgent(pp, [idModule, ...choisis]);
  const enCoursHors = await banqueEnCours(pp);
  assert.ok(enCoursHors.includes(idModule), "hors périmètre : « banque en cours »");
  assert.deepEqual(grilleHors.fermes, enCoursHors, "hors périmètre : dans le repli, avec les seuls modules à banque en cours");
  const liensHors = await pp.locator(".grille-pastilles a.pastille-module-corps").evaluateAll((l) => l.map((a) => a.getAttribute("href")));
  assert.equal(liensHors.length, choisis.length + 1 - enCoursHors.length, "hors périmètre, banque en cours : pas de pastille ouverte de plus");
  assert.ok(!liensHors.includes(`/module/${idModule}/evaluation`), "hors périmètre, banque en cours : sans lien vers le quiz");
  const carteHors = pp.locator(`.grille-pastilles > li[data-module='${idModule}']`);
  const pastilleHors = await lirePastille(carteHors);
  assert.deepEqual([pastilleHors.etat, pastilleHors.mot, pastilleHors.detail], ["ferme", "Fermé", "banque en cours"], "question 173 : « Fermé · banque en cours »");
  for (const largeur of [320, 390]) {
    await pp.setViewportSize({ width: largeur, height: 780 });
    await detailEntier(carteHors, ".pastille-module", `accueil, banque en cours, ${largeur} px`);
  }
  await pp.setViewportSize(vueParcours);
  await pp.goto(BASE + "/module/" + idModule);
  assert.doesNotMatch(await pp.locator(".panneau-titre h1").first().innerText(), /^Ce module/, "hors périmètre : la page du module s'ouvre");
  assert.ok(
    (await pp.locator("p.legende:has-text('Parcours :')").innerText()).includes(`Mon parcours, module 1 sur ${choisis.length + 1}`),
    "hors périmètre : rang dans le parcours",
  );
  await pp.waitForSelector("a:has-text('Document hors programme')");
  assert.equal((await pp.request.get(BASE + lienFerme)).status(), 200, "hors périmètre : le document du module est servi");
  // Banque insuffisante (question 115) : « M'évaluer » grisé, sa raison en une ligne.
  await pp.goto(BASE + "/module/" + idModule + "/evaluation");
  assert.equal(await pp.locator("button:text-is(\"M'évaluer\")").isDisabled(), true, "banque insuffisante : « M'évaluer » grisé");
  assert.match(await pp.locator(".reglage-raison").innerText(), /« M'évaluer » est fermé : \d+ questions? validées? à votre niveau, \d+ requises\./);
  await capture("reglage-agent-banque-insuffisante", pp.locator("section.reglage-agent"));
  const correctionHors = await pp.request.post(BASE + "/api/evaluation", {
    data: { moduleId: idModule, reponses: {}, mode: "evaluation", difficulte: "complet" },
  });
  assert.equal(correctionHors.status(), 200, "hors périmètre : la correction est servie");
  assert.deepEqual(await (await traceParcours(idModule)).json(), { ok: true }, "hors périmètre : la trace se pose");
  // Retiré du parcours : hors programme de nouveau.
  await page.goto(urlFiche);
  await page.waitForLoadState("networkidle");
  await cocher(page.locator(`input[name=parcours][value='${idModule}']`), false);
  await page.click(`button:has-text("Enregistrer le parcours de ${agentImpose}")`);
  await page.waitForURL(/ok=parcours&n=/);
  await page.waitForSelector(`[role=status]:has-text("Parcours enregistré : ${choisis.length} modules.")`);
  await pp.goto(BASE + "/module/" + idModule);
  await pp.waitForSelector("h1:has-text(\"Ce module n'est pas à votre programme\")");
  // Parcours retiré : le programme entier du code revient.
  await page.click("button:has-text('Retirer le parcours')");
  await page.waitForURL(/ok=parcours-retire/);
  await page.waitForSelector("text=Pas de parcours fixé");
  await pp.goto(BASE + "/accueil");
  const programmeRevenu = await pp.locator(".grille-pastilles > li").evaluateAll((l) => l.map((x) => x.dataset.module));
  assert.ok(programmeRevenu.length > choisis.length && programmeRevenu.includes(horsParcours), "retiré : tout le programme du code revient sur l'accueil");
  await pp.goto(BASE + "/");
  await pp.locator(".nav-sections a:text-is('Intégration')").waitFor();
  await ctxParcours.close();
  // Fixé de nouveau — tout le programme, coché par défaut —, le parcours part avec la purge de la progression.
  await page.waitForLoadState("networkidle");
  assert.equal(await page.locator("input[name=parcours]:checked").count(), candidats.length, "retiré : tout le programme de nouveau coché");
  await page.click(`button:has-text("Enregistrer le parcours de ${agentImpose}")`);
  await page.waitForURL(/ok=parcours&n=/);
  await page.waitForSelector("button:has-text('le parcours')");
  await page.fill("input[name=confirmation]", agentImpose);
  await page.click("button:has-text('Purger')");
  await page.waitForURL(/ok=purge/);
  await page.waitForSelector("text=Pas de parcours fixé");
  await page.goto(BASE + "/admin/journal");
  await page.waitForSelector("code:text-is('parcours:agent')");
  await page.waitForSelector("code:text-is('parcours:agent-retire')");
  await page.goto(BASE + "/");
  await page.evaluate(() => window.scrollTo(0, 0));
  await page.waitForTimeout(300);
  await page.click("button:has-text('quitter')");
  await page.waitForURL(/\/connexion/);
  await ok("parcours d'un agent (question 103, choix a) : tout le programme du code coché au départ, l'ordre seul enregistré et relu, le glisser suivi jusqu'au bout ; resserré sur sa fiche à trois modules de son code relié, rangés, un module fermé, aperçu dans l'ordre ; l'agent, rattaché par son code personnel, voit sur son accueil ses seuls modules dans cet ordre, le fermé grisé et refusé (page, évaluation, correction, trace), le hors-parcours refusé, le suivant saute le fermé ; rouvert, il s'ouvre ; entraînement fermé par défaut, permis par la case de la fiche puis refermé, la trace conservée (questions 140 et 141) ; avancement par module sur la fiche (lecture, verdict daté de l'évaluation passée rattaché, coche de l'aperçu si acquis) ; module hors périmètre ajouté en tête (carte, page, document, évaluation, correction, trace) puis retiré, refusé hors programme ; retiré, le programme revient ; purgé avec la progression ; journalisé");

  // 14d quaterdecies. tuteur en formation (06/10/2026, question 104, choix b) : un code de tutorat se relie à un
  //          identifiant depuis l'administration ; le tuteur garde sa session de tutorat et bascule « En formation »
  //          vers une session de poste de son identifiant — code personnel demandé, traces et rapport conservés
  //          sous l'identifiant, administration fermée —, puis revient ; Personnel marque l'identifiant « tutorat » ;
  //          son parcours relève des pharmaciens (un tuteur lit la fiche sans composer) ; ses rapports ne se visent
  //          ni ne s'arbitrent par un tuteur, et nul ne vise son propre rapport.
  await page.fill("input[name=code]", codeAdmin);
  await page.click("button:has-text('Entrer')");
  await page.waitForURL(/\/accueil$/);
  await fermerVisite();
  await page.goto(BASE + "/admin");
  await page.selectOption("select[name=role]", "tuteur");
  await page.selectOption("select[name=type]", "PREPARATEUR");
  await page.selectOption("select[name=filiere]", "chimiotherapie");
  await page.selectOption("select[name=niveau]", "N1a");
  await page.check("input[name=agent]");
  await page.click("button:has-text(\"Générer le code\")");
  await page.waitForURL(/nouveau=.*agent=AG-/);
  const urlTuteurRelie = new URL(page.url());
  const codeTuteurRelie = urlTuteurRelie.searchParams.get("nouveau");
  const libelleTuteurRelie = urlTuteurRelie.searchParams.get("libelle");
  const agentTuteur = urlTuteurRelie.searchParams.get("agent");
  await page.locator(`li.carte:has(strong:text-is("${libelleTuteurRelie}")) code:text-is("${agentTuteur}")`).waitFor();
  // Personnel : l'identifiant porte le code et l'étiquette « tutorat » ; pour un pharmacien, la fiche compose.
  await page.goto(BASE + "/admin/personnel");
  const ligneTuteur = page.locator(`tr:has(code:text-is("${agentTuteur}"))`);
  await ligneTuteur.locator(".etiquette:text-is('tutorat')").waitFor();
  await ligneTuteur.locator("a[href$='#t-parcours-agent']:has-text('à composer')").click();
  await page.waitForSelector("h2:has-text(\"Parcours de l'agent\")");
  const urlFicheTuteur = page.url().replace(/[?#].*$/, "");
  await page.waitForSelector("text=Identifiant d'un tuteur");
  assert.equal(await page.locator("button:has-text('Enregistrer le parcours de')").count(), 1, "pharmacien : le composeur du parcours d'un tuteur");

  // Le tuteur relié : session de tutorat, bascule « En formation » éteinte, aucun code personnel demandé.
  const ctxTuteur = await browser.newContext();
  await ctxTuteur.addCookies([{ name: "fp_intro", value: "1", url: BASE }]);
  surveillerTiers(ctxTuteur);
  const pt = await ctxTuteur.newPage();
  pt.on("pageerror", (e) => console.log("ERREUR PAGE:", pt.url(), e.message));
  await pt.goto(BASE + "/connexion");
  await pt.fill("input[name=code]", codeTuteurRelie);
  await pt.click("button:has-text('Entrer')");
  await pt.waitForURL(/\/accueil$/);
  if (await pt.waitForSelector(".visite", { timeout: 2500 }).then(() => true, () => false)) {
    await pt.keyboard.press("Escape");
    await pt.waitForSelector(".visite-voile", { state: "detached" });
  }
  const basculeFormation = () => pt.locator(".interrupteur-vue--volet button[role=switch]");
  await basculeFormation().waitFor();
  assert.equal((await basculeFormation().innerText()).trim(), "En formation", "le tuteur relié a sa bascule");
  assert.equal(await basculeFormation().getAttribute("aria-checked"), "false", "éteinte : session de tutorat");
  assert.equal(await pt.locator("#rattachement").count(), 0, "formateur : l'accueil ne demande aucun code personnel");
  await pt.goto(BASE + "/admin/personnel");
  await pt.waitForSelector("h1:has-text('Personnel')");
  // En formation : l'écran de rattachement (question 121) nomme l'identifiant et fait choisir le code personnel ; le
  // bandeau le dit.
  await pt.goto(BASE + "/accueil");
  await basculeFormation().click();
  await pt.waitForSelector(".bandeau-formation:has-text('En formation')");
  // Première page de ce profil (poste) : sa visite guidée s'ouvre, et son voile animé gênerait les clics.
  if (await pt.waitForSelector(".visite", { timeout: 2500 }).then(() => true, () => false)) {
    await pt.keyboard.press("Escape");
    await pt.waitForSelector(".visite-voile", { state: "detached" });
  }
  await pt.waitForURL(/\/rattachement$/);
  await pt.waitForSelector(`#rattachement:has-text("Première connexion de ${agentTuteur}")`);
  assert.equal(await basculeFormation().getAttribute("aria-checked"), "true", "allumée : en formation");
  await pt.fill("#rattachement input[name=nouveauCode]", "4680");
  await pt.fill("#rattachement input[name=confirmation]", "4680");
  await pt.click("#rattachement button:has-text('Choisir ce code')");
  await pt.waitForURL(/\/accueil\?progression=ok/);
  await pt.waitForSelector(`#rattachement:has-text("Progression rattachée à ${agentTuteur}")`);
  assert.deepEqual(
    await (await pt.request.post(BASE + "/api/progression", { data: { nature: "lecture", moduleId: "comportement-zac" } })).json(),
    { ok: true },
    "en formation : la lecture se conserve sous l'identifiant du tuteur",
  );
  await pt.goto(BASE + "/admin/personnel");
  await pt.waitForURL(/\/accueil/);
  // Une évaluation passée en formation : le rapport s'émet sous l'identifiant du tuteur.
  await pt.goto(BASE + "/module/comportement-zac/evaluation");
  await pt.click("button:text-is(\"M'évaluer\")");
  await pt.waitForSelector("fieldset.question");
  await pt.locator("fieldset.question label.option input").first().check();
  await pt.click("button:has-text(\"Valider l'évaluation\")");
  await pt.waitForSelector(".recap");
  await pt.click(".recap button:has-text('Valider définitivement')");
  await pt.waitForSelector(".resultat-entete");
  // Le rapport s'émet depuis « Mes évaluations », relu depuis les traces de l'identifiant : rattaché, aucun
  // identifiant à saisir.
  await pt.goto(BASE + "/#rapport");
  await pt.waitForSelector("#rapport");
  await pt.click("button:has-text('Émettre et enregistrer')");
  await pt.waitForSelector("text=émis sous le n° RAP-");
  // Retour au tutorat par le bandeau : la session de tutorat revient, l'agent est détaché.
  await pt.goto(BASE + "/accueil");
  await pt.click(".bandeau-formation button:has-text('Revenir au tutorat')");
  await pt.waitForURL(/\/accueil$/);
  await pt.waitForSelector("h1:has-text('Le circuit')");
  assert.equal(await pt.locator(".bandeau-formation").count(), 0, "formateur : plus de bandeau");
  assert.equal(await basculeFormation().getAttribute("aria-checked"), "false", "éteinte de nouveau");
  // Supervision : un tuteur lit la fiche d'un tuteur — la sienne — sans composer.
  await pt.goto(urlFicheTuteur);
  await pt.waitForSelector("text=Son parcours se compose et se retire par un pharmacien");
  assert.equal(await pt.locator("button:has-text('Enregistrer le parcours de')").count(), 0, "tuteur : pas de composeur sur la fiche d'un tuteur");
  await pt.waitForSelector("table.tableau td:has-text('Lecture')");
  // Le rapport du tuteur : le pharmacien le vise ou l'arbitre ; un autre tuteur, ou lui-même, ne le peut pas.
  await page.goto(BASE + "/admin/rapports");
  const lienRapportTuteur = await page.locator(`tr:has(code:text-is("${agentTuteur}")) a[href^='/admin/rapports/']`).first().getAttribute("href");
  assert.ok(lienRapportTuteur, "le rapport émis en formation est au registre, sous l'identifiant du tuteur");
  await page.goto(BASE + lienRapportTuteur);
  const boutonsDecision = (p) => p.locator("button:has-text('Apposer le visa tuteur'), button:has-text(\"l'arbitrage\")");
  const decisionOuverte = (await boutonsDecision(page).count()) > 0;
  await pt.goto(BASE + lienRapportTuteur);
  assert.equal(await boutonsDecision(pt).count(), 0, "propre rapport : ni visa ni arbitrage");
  if (decisionOuverte) await pt.waitForSelector("[role=status]:has-text('votre propre identifiant')");
  await ctxTuteur.close();
  const ctxAutreTuteur = await browser.newContext();
  await ctxAutreTuteur.addCookies([{ name: "fp_intro", value: "1", url: BASE }]);
  surveillerTiers(ctxAutreTuteur);
  const pa = await ctxAutreTuteur.newPage();
  pa.on("pageerror", (e) => console.log("ERREUR PAGE:", pa.url(), e.message));
  await pa.goto(BASE + "/connexion");
  await pa.fill("input[name=code]", codeTuteur);
  await pa.click("button:has-text('Entrer')");
  await pa.waitForURL(/\/accueil$/);
  await pa.goto(BASE + lienRapportTuteur);
  await pa.waitForSelector(`code:has-text("${agentTuteur}")`);
  assert.equal(await boutonsDecision(pa).count(), 0, "rapport d'un tuteur : un autre tuteur ne vise ni n'arbitre");
  if (decisionOuverte) await pa.waitForSelector("[role=status]:has-text(\"celui d'un tuteur\")");
  await ctxAutreTuteur.close();
  await page.goto(BASE + "/admin/journal");
  await page.waitForSelector("code:text-is('formation:entree')");
  await page.waitForSelector("code:text-is('formation:sortie')");
  await page.goto(BASE + "/");
  await page.evaluate(() => window.scrollTo(0, 0));
  await page.waitForTimeout(300);
  await page.click("button:has-text('quitter')");
  await page.waitForURL(/\/connexion/);
  await ok("tuteur en formation (question 104, choix b) : code de tutorat créé relié depuis l'administration, identifiant marqué « tutorat », composeur réservé au pharmacien ; bascule « En formation » : code personnel choisi sur l'écran de rattachement, lecture et rapport conservés sous l'identifiant, administration fermée, retour au tutorat par le bandeau ; un tuteur lit la fiche d'un tuteur sans composer ; ni visa ni arbitrage par un tuteur sur le rapport d'un tuteur, ni sur son propre rapport ; bascules au journal");

  // 14e. en-têtes de sécurité (19/09/2026) : la pile technique n'est plus annoncée, et aucune
  //      autre origine ne peut enfermer le site dans une iframe (détournement de clic)
  for (const u of ["/connexion", "/api/sante"]) {
    const h = (await page.request.get(BASE + u)).headers();
    assert.equal(h["x-powered-by"], undefined, "X-Powered-By retiré sur " + u);
    assert.match(h["content-security-policy"] ?? "", /frame-ancestors 'self'/, "frame-ancestors sur " + u);
    assert.equal(h["x-frame-options"], "SAMEORIGIN", "X-Frame-Options sur " + u);
  }
  const champCadre = () => page.frameLocator("iframe#cadre-test").locator("input[name=code]").count();
  // Témoin : la même page, encadrée depuis le site lui-même, s'affiche. Sans lui, un test qui
  // ne voit rien dans l'iframe ne prouverait pas que c'est la politique qui l'a refusée.
  await page.goto(BASE + "/connexion");
  await page.evaluate((src) => {
    const f = document.createElement("iframe");
    f.id = "cadre-test";
    f.src = src;
    document.body.appendChild(f);
  }, BASE + "/connexion");
  await page.waitForTimeout(1500);
  assert.equal(await champCadre(), 1, "même origine : la page s'affiche dans l'iframe (documents de synthèse PDF)");
  // Une page servie par une autre origine (autre port, autre hôte) n'obtient rien.
  const pirate = http.createServer((_req, res) => {
    res.writeHead(200, { "Content-Type": "text/html; charset=utf-8" });
    res.end(`<!doctype html><title>origine tierce</title><iframe id="cadre-test" src="${BASE}/connexion"></iframe>`);
  });
  await new Promise((r) => pirate.listen(0, "127.0.0.1", r));
  originesAdmises.add("http://127.0.0.1:" + pirate.address().port);
  await page.goto("http://127.0.0.1:" + pirate.address().port + "/");
  await page.waitForTimeout(1500);
  assert.equal(await champCadre(), 0, "autre origine : le site refuse d'être encadré");
  await new Promise((r) => pirate.close(r));
  await page.goto(BASE + "/connexion");
  await ok("en-têtes : pile technique non annoncée, encadrement refusé à toute autre origine, même origine préservée");
  // L'URL ne change pas d'un échec à l'autre : attendre la réponse de l'action,
  // pas une navigation, sinon les soumissions se chevauchent.
  const soumettreCode = async (code) => {
    await page.fill("input[name=code]", code);
    await Promise.all([
      page.waitForResponse((r) => r.request().method() === "POST" && r.status() === 303),
      page.click("button:has-text('Entrer')"),
    ]);
    await page.waitForLoadState("networkidle");
    // L'envoi suivant attend la fin de celui-ci : tant que le bouton est occupé, la page se
    // redessine encore et peut vider le code déjà tapé ; le champ requis vide n'envoie alors
    // rien (3 rejeux sur 85 le 01/10/2026, aucun sur 150 avec cette attente).
    await page.locator("button:has-text('Entrer'):not([aria-busy])").waitFor();
  };
  for (let i = 0; i < 5; i++) {
    await soumettreCode("AAAAA-AAAAA");
    await page.waitForSelector("[role=alert]");
  }
  await soumettreCode(codeAdmin);
  await page.waitForURL(/erreur=bloque/);
  await page.waitForSelector("[role=alert]:has-text('Trop de tentatives')");
  await ok("limiteur : adresse bloquée après cinq échecs");

  assert.deepEqual([...tiers], [], `requêtes hors du site : ${[...tiers].join(", ")}`);
  await ok("aucune ressource tierce : polices servies par le site, aucune requête hors de son origine");

  await browser.close();
  console.log("\nE2E terminé : " + etapes.length + " étapes réussies");
})().catch((e) => {
  console.error("ÉCHEC E2E :", e);
  process.exit(1);
});
