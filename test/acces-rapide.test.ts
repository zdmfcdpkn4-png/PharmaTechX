import test from "node:test";
import assert from "node:assert/strict";
import {
  AUCUN_COMPTE,
  PLAFOND_A_FAIRE,
  caractereDeRecherche,
  fileNonVide,
  itemsAFaire,
  nomAccessible,
  totalEnAttente,
  type ComptesAttente,
} from "../content/acces-rapide";

const PLEIN: ComptesAttente = {
  signalements: 3,
  contenusAVerifier: 12,
  rapportsAViser: 2,
  verdictsAArbitrer: 1,
  quizAnciens: 4,
};

test("un profil de poste n'a pas de file d'attente", () => {
  assert.deepEqual(itemsAFaire("poste", PLEIN, true), []);
  assert.equal(fileNonVide(itemsAFaire("poste", PLEIN, true)), false);
});

test("l'ordre des items ne dépend d'aucun compteur (critère 7)", () => {
  const ordre = (c: ComptesAttente) => itemsAFaire("tuteur", c, true).map((i) => i.cle);
  // « Quiz de plus de 24 mois » a été ajouté en **fin** de file le 22/09/2026 :
  // les quatre premiers gardent leur rang, donc leur place sous la main.
  const attendu = ["rapportsAViser", "verdictsAArbitrer", "signalements", "contenusAVerifier", "quizAnciens"];
  assert.deepEqual(ordre(PLEIN), attendu);
  assert.deepEqual(ordre(AUCUN_COMPTE), attendu, "tous les compteurs à zéro : même ordre");
  assert.deepEqual(
    ordre({ signalements: 99, contenusAVerifier: 0, rapportsAViser: 0, verdictsAArbitrer: 0, quizAnciens: 0 }),
    attendu,
    "un compteur élevé ne remonte pas son item",
  );
});

test("tutorat et administration portent la même liste, dans le même ordre", () => {
  assert.deepEqual(
    itemsAFaire("tuteur", PLEIN, true).map((i) => i.cle),
    itemsAFaire("admin", PLEIN, true).map((i) => i.cle),
  );
});

test("un item à zéro reste dans la liste (critère 3)", () => {
  const items = itemsAFaire("admin", AUCUN_COMPTE, true);
  assert.equal(items.length, 5);
  assert.ok(items.every((i) => i.nombre === 0));
  assert.ok(items.some((i) => i.cle === "signalements"), "l'item existe même à zéro");
});

test("sans conservation, les écrans de rapports n'existent pas : pas d'item", () => {
  const cles = itemsAFaire("admin", PLEIN, false).map((i) => i.cle);
  assert.deepEqual(cles, ["signalements", "contenusAVerifier"]);
});

test("jamais plus de cinq items", () => {
  for (const profil of ["poste", "tuteur", "admin"] as const) {
    assert.ok(itemsAFaire(profil, PLEIN, true).length <= PLAFOND_A_FAIRE);
  }
});

test("la pastille du déclencheur ne s'allume que si un item est non nul", () => {
  assert.equal(fileNonVide(itemsAFaire("admin", AUCUN_COMPTE, true)), false);
  assert.equal(fileNonVide(itemsAFaire("admin", PLEIN, true)), true);
  assert.equal(
    fileNonVide(itemsAFaire("admin", { ...AUCUN_COMPTE, signalements: 1 }, true)),
    true,
  );
});

test("« À faire » replié porte le total de la file, zéro compris (question 75)", () => {
  assert.equal(totalEnAttente(itemsAFaire("admin", PLEIN, true)), 22);
  assert.equal(totalEnAttente(itemsAFaire("admin", PLEIN, false)), 15, "sans conservation, sans les rapports ni les quiz anciens");
  assert.equal(totalEnAttente(itemsAFaire("admin", AUCUN_COMPTE, true)), 0);
  assert.equal(nomAccessible({ libelle: "À faire", nombre: 0 }), "À faire, aucun");
});

test("le compteur est dans le nom accessible, y compris à zéro", () => {
  assert.equal(nomAccessible({ libelle: "Signalements ouverts", nombre: 3 }), "Signalements ouverts, 3 en attente");
  assert.equal(nomAccessible({ libelle: "Signalements ouverts", nombre: 0 }), "Signalements ouverts, aucun");
});

test("chaque item porte un écran atteignable", () => {
  for (const i of itemsAFaire("admin", PLEIN, true)) {
    assert.match(i.href, /^\/admin\//, `href de ${i.cle}`);
    assert.ok(i.libelle.length > 0);
  }
});

test("barre de l'en-tête : une lettre tapée devient le début de la recherche, une touche de commande non (question 93)", () => {
  const touche = (key: string, mods: Partial<{ ctrlKey: boolean; metaKey: boolean; altKey: boolean }> = {}) =>
    caractereDeRecherche({ key, ctrlKey: false, metaKey: false, altKey: false, ...mods });
  for (const k of ["j", "J", "é", "ç", "3", "-", "«"]) assert.equal(touche(k), k, k);
  for (const k of ["Enter", "Tab", "Escape", "ArrowDown", "Backspace", "Dead", "Shift", " ", "/"]) {
    assert.equal(touche(k), null, `« ${k} » n'entre pas dans la recherche`);
  }
  assert.equal(touche("k", { ctrlKey: true }), null, "Ctrl+K reste le raccourci");
  assert.equal(touche("k", { metaKey: true }), null, "⌘K aussi");
  assert.equal(touche("@", { ctrlKey: true, altKey: true }), null, "AltGr (Ctrl+Alt) : écarté");
});

// Question 167 (choix c, 10/12/2026) : « À faire » en grille de pastilles sur écran tactile ou étroit.
test("question 167 : chaque item de « À faire » a un libellé court, le libellé entier reste le nom lu", () => {
  for (const profil of ["tuteur", "admin"] as const) {
    for (const i of itemsAFaire(profil, PLEIN, true)) {
      assert.ok(i.court && i.court.length > 0 && i.court.length <= 16, `${profil} ${i.cle} : libellé court de 16 caractères au plus`);
      assert.notEqual(i.court, i.libelle);
      assert.match(nomAccessible({ libelle: i.libelle, nombre: i.nombre }), new RegExp(`^${i.libelle.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}, `));
    }
  }
});

test("question 167 : la grille ne s'applique qu'à « À faire », sur écran tactile ou étroit, sans toucher la cible", async () => {
  const { readFileSync } = await import("node:fs");
  const css = readFileSync(new URL("../app/globals.css", import.meta.url), "utf8");
  const bloc = css.slice(css.indexOf("@media (max-width: 61.9375rem), (pointer: coarse) {\n  .ar-zone--faire"));
  assert.ok(bloc.length > 0, "bloc de la question 167 présent");
  const fin = bloc.indexOf("\n}\n");
  const regles = bloc.slice(0, fin);
  assert.match(regles, /\.ar-zone--faire \.ar-zone-liens:not\(\[hidden\]\) \{\s*display: grid;/);
  assert.match(regles, /min-height: var\(--cible\)/);
  assert.doesNotMatch(regles, /min-height: (?!var\(--cible\))/);
  for (const ligne of regles.split("\n").filter((l) => l.trim().endsWith("{"))) {
    assert.match(ligne, /\.ar-zone--faire|@media/, `règle hors de « À faire » : ${ligne}`);
  }
});
