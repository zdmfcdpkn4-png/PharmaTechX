import { test } from "node:test";
import assert from "node:assert/strict";
import { existsSync, readFileSync, readdirSync, statSync } from "node:fs";
import path from "node:path";
import { itemsAFaire, nomAccessible, type ComptesAttente } from "../content/acces-rapide";
import { tirageHabilitationPossible, type QuestionTirable } from "../content/tirage";
import { ouvertsPuisFermes } from "../content/tableau";
import { PASTILLE_BANQUE_EN_COURS, etatDuVerdict, nomAccessible as nomPastille } from "../content/pastille-etat";

/**
 * Lot A de la sous-session de design (questions 168 à 175, 179 à 183 et 192,
 * réalisées le 11/12/2026). Le parcours de bout en bout mesure le rendu ; ces
 * tests tiennent les règles et les textes.
 */

const racine = new URL("..", import.meta.url).pathname;
const lire = (f: string) => readFileSync(path.join(racine, f), "utf8");
const css = lire("app/globals.css");

const PLEIN: ComptesAttente = { signalements: 3, contenusAVerifier: 12, rapportsAViser: 38, verdictsAArbitrer: 14, quizAnciens: 4 };

/** Le bloc d'une `@media` qui commence par `debut`, jusqu'à son accolade fermante. */
function blocMedia(debut: string): string {
  const i = css.indexOf(debut);
  assert.ok(i >= 0, `bloc absent : ${debut}`);
  return css.slice(i, css.indexOf("\n}\n", i));
}

test("question 168 : « Aller à » sans détail, « Reprendre » garde le sien", () => {
  const ar = lire("components/AccesRapide.tsx");
  const lien = ar.slice(ar.indexOf("const lienAller = "), ar.indexOf("const suivre = "));
  assert.doesNotMatch(lien, /ar-detail/, "plus de détail sous un lien de « Aller à »");
  assert.equal((ar.match(/className="ar-detail"/g) ?? []).length, 1, "le détail ne reste qu'à « Reprendre »");
  assert.doesNotMatch(ar, /sousTitreOnglet/, "le sous-titre de l'onglet n'est plus lu par le tiroir");
  // Le volet garde le détail.
  assert.match(lire("components/Navigation.tsx"), /sousTitreOnglet\(g\.titre, l\.libelle\)/);
});

test("question 169 : le mode zone est supprimé — composant, réglage, règles et bouton", () => {
  assert.equal(existsSync(path.join(racine, "components/ModeZone.tsx")), false);
  const fichiers = (dossier: string): string[] =>
    readdirSync(path.join(racine, dossier)).flatMap((n) => {
      const f = path.join(dossier, n);
      return statSync(path.join(racine, f)).isDirectory() ? fichiers(f) : /\.(tsx?|css|js)$/.test(n) ? [f] : [];
    });
  for (const f of ["app", "components", "content", "lib"].flatMap(fichiers)) {
    const t = lire(f);
    for (const motif of [/data-zone/, /fp-mode-zone/, /bouton-zone/, /ModeZone/]) assert.doesNotMatch(t, motif, `${f} : ${motif}`);
  }
  // La cible tactile reste à 44 px (question 139).
  assert.match(css, /--cible: 44px;/);
});

test("question 170 : le corrigé de l'agent reprend ses actions sous le verdict et les pastilles, et les garde en bas", () => {
  const ev = lire("components/Evaluation.tsx");
  const agent = ev.slice(ev.indexOf("if (vueAgent) {\n      const ouvrirQuestion"), ev.indexOf("    return (\n      <>\n        <div className={`resultat-entete ${classeVerdict}`}"));
  const pastilles = agent.indexOf('<nav className="corrige-pastilles"');
  const haut = agent.indexOf('{actionsAgent("haut")}');
  const questions = agent.indexOf("{resultat.detail.map((d, i) => (\n            <details");
  const bas = agent.indexOf('{actionsAgent("bas")}');
  assert.ok(pastilles > 0 && pastilles < haut && haut < questions && questions < bas, "pastilles, actions, questions, actions");
  // Espace insécable de part et d'autre de « Mes résultats ».
  assert.match(agent, /«&nbsp;Mes résultats&nbsp;»/);
});

test("question 171 : sous 600 px, la barre de l'évaluation tient sur une ligne — le compte et le bouton", () => {
  const ev = lire("components/Evaluation.tsx");
  assert.match(ev, /className="barre-passation barre-passation--evaluation"/);
  assert.match(ev, /<p className="barre-passation-court" aria-hidden="true">\s*\{repondues\} \/ \{posees\.length\}/);
  const bloc = blocMedia("@media (max-width: 37.4375rem) {\n  .barre-passation--evaluation");
  assert.match(bloc, /\.barre-passation--evaluation \.barre-passation-detail \{[^}]*clip-path: inset\(50%\)/, "détail masqué à l'écran, lu par le lecteur d'écran");
  assert.match(bloc, /\.barre-passation--evaluation \.barre-passation-court \{ display: block;/);
  assert.match(bloc, /flex-wrap: nowrap/);
  // Hors de cette largeur, le compte court n'apparaît pas.
  assert.match(css, /\n\.barre-passation-court \{ display: none; margin: 0; \}/);
});

test("question 172 : « M'évaluer » après la phrase de règles, l'identité en une ligne dessous, sans phrase de seuil en tête", () => {
  const ev = lire("components/Evaluation.tsx");
  const reglage = ev.slice(ev.indexOf('<section className="carte reglage-agent"'), ev.indexOf('<Aide titre="Détails">'));
  const regles = reglage.indexOf('className="reglage-regles"');
  const actions = reglage.indexOf('className="actions reglage-actions"');
  const identite = reglage.indexOf('className="reglage-identite"');
  const schema = reglage.indexOf("schémas à découvrir");
  assert.ok(regles > 0 && regles < actions && actions < identite && identite < schema, "règles, bouton, identité, schéma");
  assert.match(reglage, /aria-label="Ce n'est pas moi : me détacher"/);
  // En-tête de l'évaluation : la phrase de seuil n'est plus écrite pour l'agent.
  const page = lire("app/module/[id]/evaluation/page.tsx");
  assert.match(page, /\{vue \? null : \(\s*<p>\s*Seuil \{mod\.seuilReussite\}/);
});

test("question 173 : le tirage Habilitation ne s'ouvre qu'avec le minimum concluant, au profil et hors signalement", () => {
  const banque = (n: number, extra: Partial<QuestionTirable> = {}): QuestionTirable[] =>
    Array.from({ length: n }, (_, i) => ({ id: `q${i}`, situation: null, ...extra }));
  const o = { nb: 10, minQuestions: 10, plafond: null, repartition: null, signalees: [] as string[], profil: { filiere: "chimiotherapie", niveau: "N1a" } };
  assert.equal(tirageHabilitationPossible(banque(10), o), true, "10 questions pour 10 requises");
  assert.equal(tirageHabilitationPossible(banque(9), o), false, "9 questions pour 10 requises : banque en cours");
  assert.equal(tirageHabilitationPossible(banque(10), { ...o, signalees: ["q0"] }), false, "une question au signalement ouvert écartée");
  const autreNiveau = banque(10, { profils: { filieres: [], niveaux: ["N2"] } });
  assert.equal(tirageHabilitationPossible(autreNiveau, o), false, "étiquetées pour un autre niveau : non admises");
  assert.equal(tirageHabilitationPossible(banque(10, { niveauQuestion: "avance" }), { ...o, plafond: "initial" }), false, "au-dessus du plafond");
  // La pastille de l'accueil dit la raison en clair.
  assert.equal(nomPastille(PASTILLE_BANQUE_EN_COURS), "Fermé — banque en cours");
  // L'accueil de l'agent la calcule pour ses seuls modules qui s'ouvriraient.
  const accueil = lire("app/accueil/page.tsx");
  assert.match(accueil, /modulesABanqueInsuffisante\(\s*session,\s*programme\.filter\(\(m\) => moduleOuvrable\(m, true\)\)/);
  assert.match(lire("lib/arrivee.ts"), /tirageHabilitationPossible\(banque, \{\s*nb: bareme\.tirages\.habilitation,\s*minQuestions: bareme\.minQuestions,/);
});

test("question 174 : ouverts d'abord, dans l'ordre du parcours ; les fermés ensuite, dans le même ordre", () => {
  const m = (id: string, x: { evaluable?: boolean; ferme?: boolean; banqueEnCours?: boolean } = {}) => ({
    id,
    evaluable: x.evaluable ?? true,
    redige: true,
    ferme: x.ferme,
    banqueEnCours: x.banqueEnCours,
  });
  const { ouverts, fermes } = ouvertsPuisFermes([
    m("a", { evaluable: false }),
    m("b"),
    m("c", { ferme: true }),
    m("d", { banqueEnCours: true }),
    m("e"),
  ]);
  assert.deepEqual(ouverts.map((x) => x.id), ["b", "e"]);
  assert.deepEqual(fermes.map((x) => x.id), ["a", "c", "d"]);
  const grille = lire("components/GrilleModules.tsx");
  assert.match(grille, /<details className="modules-fermes">\s*<summary>Pas encore ouverts \(\{fermes\.length\}\)<\/summary>/, "repli fermé par défaut");
});

test("question 175 : sans illustration, la vignette porte le pictogramme « Modules » du menu, plus un point", () => {
  const grille = lire("components/GrilleModules.tsx");
  assert.match(grille, /<span className="vignette-vide">\s*<PictoMenu theme="modules" taille=\{32\} \/>\s*<\/span>/);
  assert.doesNotMatch(grille, /vignette-vide">·</);
});

test("question 179 : le verdict prend la couleur et le pictogramme de son état", () => {
  assert.equal(etatDuVerdict("acquis"), "acquis");
  assert.equal(etatDuVerdict("non_acquis"), "a-revoir");
  assert.equal(etatDuVerdict("indetermine"), "en-attente");
  assert.equal(etatDuVerdict("non_concluant"), "en-cours");
  assert.match(css, /\.resultat-entete--acquis \.verdict-titre \{ color: var\(--succes\); \}/);
  assert.match(css, /\.resultat-entete--refuse \.verdict-titre \{ color: var\(--echec\); \}/);
  assert.match(css, /\.resultat-entete--indetermine \.verdict-titre \{ color: var\(--alerte\); \}/);
  const ev = lire("components/Evaluation.tsx");
  assert.equal((ev.match(/<h2 className="verdict-titre"/g) ?? []).length, 2, "corrigé de l'agent et corrigé de la gestion");
  assert.match(ev, /<PictoEtat etat=\{etatDuVerdict\(decision\.verdictBrut\)\}/);
});

test("question 180 : pas de recherche dans le tiroir du poste ; « ⌘K » masqué au pointeur tactile", () => {
  assert.match(lire("app/layout.tsx"), /recherche=\{!vue\}/);
  const ar = lire("components/AccesRapide.tsx");
  assert.match(ar, /\{avecRecherche \? \(\s*<div className="ar-recherche">/);
  const bloc = blocMedia("@media (pointer: coarse) {\n  .ar-raccourci");
  assert.match(bloc, /\.ar-raccourci \{ display: none; \}/);
});

test("question 181 : « Mes résultats » de l'agent sans doublon, tuiles en 2 × 2, pluriel accordé", () => {
  const tdb = lire("components/TableauDeBord.tsx");
  assert.doesNotMatch(tdb, /évaluation\(s\)/);
  assert.match(tdb, /\{resultats\.length\} évaluation\{resultats\.length > 1 \? "s" : ""\}/);
  assert.match(tdb, /\{vueResultats \? null : \(\s*<>\s*\{" "\}\s*<Link href="\/#progression">Se détacher<\/Link>/, "un seul « Se détacher » pour l'agent");
  assert.match(tdb, /className=\{vueResultats \? "bouton bouton--secondaire" : "bouton"\}[\s\S]{0,200}Télécharger le rapport de session/);
  const prog = lire("components/Progression.tsx");
  assert.match(prog, /<div className="tuiles tuiles--deux">/);
  assert.match(prog, /pluriel\(stats\.lectures, "module lu", "modules lus"\)/);
  assert.match(blocMedia("@media (max-width: 40rem) {\n  .tuiles--deux"), /grid-template-columns: repeat\(2, minmax\(0, 1fr\)\)/);
});

test("question 182 : bandeaux de « Aller à » en casse normale, graisse 700, à 4 px les uns des autres", () => {
  const regle = css.slice(css.indexOf("\n.ar-groupe {"), css.indexOf("}", css.indexOf("\n.ar-groupe {")));
  assert.doesNotMatch(regle, /text-transform/);
  assert.doesNotMatch(regle, /letter-spacing/);
  assert.match(regle, /font-weight: 700;/);
  // 2 px de marge et 2 px d'écart de zone sur poste ; sous 62 rem, l'écart de zone (4 px) seul.
  assert.match(regle, /margin: 0\.125rem 0 0;/);
  assert.match(css, /\.ar-zone \{ display: flex; flex-direction: column; gap: 0\.125rem;/);
  assert.match(css, /  \.ar-zone \{ gap: 0\.25rem; \}\n  \.ar-groupe \{ margin-top: 0; \}/);
});

test("question 183 : les libellés des compteurs disent ce qu'ils comptent", () => {
  const admin = itemsAFaire("admin", PLEIN, true).find((i) => i.cle === "rapportsAViser")!;
  assert.equal(admin.libelle, "Rapports à viser (tuteur et pharmacien)");
  assert.equal(admin.court, "À viser", "la pastille courte ne change pas");
  assert.equal(nomAccessible(admin), "Rapports à viser (tuteur et pharmacien), 38 en attente");
  // Le tutorat ne vise pas pour le pharmacien : son libellé ne change pas.
  assert.equal(itemsAFaire("tuteur", PLEIN, true).find((i) => i.cle === "rapportsAViser")!.libelle, "Rapports à viser");
  const accueil = lire("app/accueil/page.tsx");
  assert.match(accueil, /<h2 id="t-a-viser">À viser par le pharmacien : \{attente === null \? "—" : aViser\.length\}<\/h2>/);
  assert.match(accueil, /`\$\{visasEtArbitrages\} en attente d'un visa ou d'un arbitrage`/);
  assert.match(accueil, /visasEtArbitrages=\{conservation \? comptes\.rapportsAViser \+ comptes\.verdictsAArbitrer : 0\}/);
});

test("question 192 : sur écran étroit ou tactile, l'interrupteur de vue a sa ligne sous le titre, pleine largeur, 44 px", () => {
  const bloc = blocMedia("@media (max-width: 61.9375rem), (pointer: coarse) {\n  .ar-entete:has(.ar-interrupteur)");
  assert.match(bloc, /\.ar-entete:has\(\.ar-interrupteur\) \{ flex-wrap: wrap;/);
  assert.match(bloc, /\.ar-interrupteur \{ order: 1; flex: 1 0 100%;/, "après le titre et la croix, sur sa propre ligne");
  assert.match(bloc, /justify-content: space-between;\s*width: 100%;\s*min-height: var\(--cible\);/, "libellé à gauche, curseur à droite, 44 px");
  // Sur poste, le volet le porte : masqué dans le tiroir.
  assert.match(css, /@media \(min-width: 62rem\) \{\n  \.ar-interrupteur \{ display: none; \}\n\}/);
});
