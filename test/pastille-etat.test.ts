import { test } from "node:test";
import assert from "node:assert/strict";
import {
  ETATS_PASTILLE,
  MOTS_PASTILLE,
  detailSansMot,
  motPastille,
  nomAccessible,
  pastilleDeLAvancement,
  pastilleDuModule,
  type EtatAffiche,
  type EtatPastille,
} from "../content/pastille-etat";
import { LIBELLES_ETAT, type EtatModule } from "../content/tableau";
import { LIBELLES_AVANCEMENT, type EtatAvancement } from "../content/avancement-agent";

// ── Pastille d'état à six états (08/12/2026, question 106, choix a ; question 107, choix a)

test("six états, six mots, une seule table", () => {
  assert.deepEqual(Object.keys(MOTS_PASTILLE).sort(), [...ETATS_PASTILLE].sort());
  assert.deepEqual(
    ETATS_PASTILLE.map((e) => MOTS_PASTILLE[e]),
    ["À faire", "En cours", "En attente du tuteur", "Acquis", "À revoir", "Fermé"],
  );
  assert.equal(new Set(Object.values(MOTS_PASTILLE)).size, 6, "six mots distincts");
  assert.equal(MOTS_PASTILLE.acquis, "Acquis", "question 107 : « Acquis », pas « Validé »");
});

test("écran de l'agent : chaque état de module rangé dans l'un des six, « À rédiger » à part", () => {
  // Le type exige chaque état source : un oubli ne compile pas.
  const attendu = {
    "a-faire": ["a-faire", ""],
    "lecture-seule": ["a-faire", "lecture seule"],
    "en-lecture": ["en-cours", "lecture en cours"],
    "non-concluant": ["en-cours", "non concluant"],
    arbitrage: ["en-attente", "arbitrage en attente"],
    acquis: ["acquis", ""],
    "non-acquis": ["a-revoir", ""],
    ferme: ["ferme", "pas encore ouvert"],
    verrouille: ["ferme", "par le tutorat"],
    "a-rediger": ["a-rediger", ""],
  } satisfies Record<EtatModule, [EtatAffiche, string]>;
  assert.deepEqual(Object.keys(attendu).sort(), Object.keys(LIBELLES_ETAT).sort(), "chaque état de content/tableau.ts couvert");
  for (const [etat, [pastille, detail]] of Object.entries(attendu)) {
    assert.deepEqual(pastilleDuModule(etat as EtatModule), { etat: pastille, detail }, etat);
  }
  for (const etat of Object.keys(LIBELLES_ETAT) as EtatModule[]) {
    const p = pastilleDuModule(etat);
    if (etat === "a-rediger") assert.equal(p.etat, "a-rediger", "réservé au tutorat et à l'administration");
    else assert.ok((ETATS_PASTILLE as readonly string[]).includes(p.etat), `${etat} dans les six`);
  }
  assert.equal(motPastille("a-rediger"), "À rédiger");
});

test("non concluant et fermé par le tutorat ne se confondent plus", () => {
  assert.notEqual(pastilleDuModule("non-concluant").etat, pastilleDuModule("verrouille").etat);
  assert.equal(nomAccessible(pastilleDuModule("verrouille")), "Fermé — par le tutorat", "« par le tutorat » écrit en clair");
  assert.equal(nomAccessible(pastilleDuModule("non-concluant")), "En cours — non concluant");
  // Même pastille pour « non concluant » des deux côtés : plus de gris ici, d'ambre là.
  assert.equal(pastilleDuModule("non-concluant").etat, pastilleDeLAvancement("non_concluant", "Non concluant le 06/10/2026 · 40 %").etat);
});

test("fiche de l'agent : chaque état d'avancement rangé dans l'un des six, jamais l'état réservé", () => {
  const attendu = {
    vierge: "a-faire",
    lu: "en-cours",
    entraine: "en-cours",
    non_concluant: "en-cours",
    indetermine: "en-attente",
    acquis: "acquis",
    non_acquis: "a-revoir",
  } satisfies Record<EtatAvancement, EtatPastille>;
  assert.deepEqual(Object.keys(attendu).sort(), Object.keys(LIBELLES_AVANCEMENT).sort(), "chaque état de content/avancement-agent.ts couvert");
  for (const [etat, pastille] of Object.entries(attendu)) {
    assert.equal(pastilleDeLAvancement(etat as EtatAvancement, LIBELLES_AVANCEMENT[etat as EtatAvancement]).etat, pastille, etat);
  }
});

test("fiche de l'agent : le détail fin reste écrit, daté, sans redire le mot", () => {
  assert.deepEqual(pastilleDeLAvancement("vierge", "Pas commencé"), { etat: "a-faire", detail: "pas commencé" });
  assert.deepEqual(pastilleDeLAvancement("lu", "Lu le 05/10/2026"), { etat: "en-cours", detail: "lu le 05/10/2026" });
  assert.deepEqual(pastilleDeLAvancement("entraine", "Entraîné le 05/10/2026 · 60 %"), { etat: "en-cours", detail: "entraîné le 05/10/2026 · 60 %" });
  assert.deepEqual(pastilleDeLAvancement("indetermine", "Indéterminé le 06/10/2026 · 80 %"), {
    etat: "en-attente",
    detail: "indéterminé le 06/10/2026 · 80 %",
  });
  assert.deepEqual(pastilleDeLAvancement("non_acquis", "Non acquis le 06/10/2026 · 0 %"), { etat: "a-revoir", detail: "non acquis le 06/10/2026 · 0 %" });
  assert.deepEqual(pastilleDeLAvancement("acquis", "Acquis le 06/10/2026 · 85 %"), { etat: "acquis", detail: "le 06/10/2026 · 85 %" });
  assert.equal(nomAccessible(pastilleDeLAvancement("acquis", "Acquis le 06/10/2026 · 85 %")), "Acquis — le 06/10/2026 · 85 %");
});

test("detailSansMot : le mot retiré seulement s'il ouvre le libellé", () => {
  assert.equal(detailSansMot("Acquis", "Acquis"), "");
  assert.equal(detailSansMot("Acquis", "  Acquis le 06/10/2026 "), "le 06/10/2026");
  assert.equal(detailSansMot("Acquis", "Acquise"), "acquise", "un mot plus long n'est pas le mot");
  assert.equal(detailSansMot("À revoir", "Non acquis"), "non acquis");
  assert.equal(detailSansMot("En cours", ""), "");
});

test("nom accessible : le mot seul quand il suffit", () => {
  assert.equal(nomAccessible(pastilleDuModule("acquis")), "Acquis");
  assert.equal(nomAccessible(pastilleDuModule("a-faire")), "À faire");
  assert.equal(nomAccessible(pastilleDuModule("a-rediger")), "À rédiger");
  assert.equal(nomAccessible(pastilleDuModule("arbitrage")), "En attente du tuteur — arbitrage en attente");
});
