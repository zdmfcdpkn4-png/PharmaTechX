import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync, readdirSync, statSync } from "node:fs";
import path from "node:path";
import { MENTIONS_JAMAIS_REPLIEES, blocsAide, mentionsRepliees } from "../content/aide";

// ── Aide repliée commune (08/12/2026, question 108, choix a)

const RACINE = ".";

function sources(dossier: string): string[] {
  const out: string[] = [];
  for (const nom of readdirSync(dossier)) {
    const p = path.join(dossier, nom);
    if (statSync(p).isDirectory()) out.push(...sources(p));
    else if (/\.tsx$/.test(nom)) out.push(p);
  }
  return out;
}

test("chaque mention toujours visible est repérée par son motif", () => {
  assert.deepEqual(mentionsRepliees("<strong>Mode test</strong> : rien n&apos;est enregistré."), [
    "le bandeau « Mode test : rien n'est enregistré »",
  ]);
  assert.deepEqual(mentionsRepliees("Onglet RGPD"), ["l'information RGPD de la connexion"]);
  assert.deepEqual(mentionsRepliees("{expliquerVerdict(decision)}"), ["l'explication du verdict (lib/decision.ts)"]);
  assert.deepEqual(mentionsRepliees("Le rapport est un document qualité"), ["la mention « document qualité »"]);
  assert.deepEqual(mentionsRepliees("Valider un module à l'écran ne vaut pas habilitation."), [
    "la phrase « ne vaut pas habilitation »",
  ]);
  assert.deepEqual(mentionsRepliees("Dix caractères, séparés par un tiret."), []);
  assert.equal(MENTIONS_JAMAIS_REPLIEES.length, 5);
});

test("blocsAide isole le contenu de chaque aide repliée", () => {
  const src = `<p>visible</p><Aide titre="Détail">un</Aide><Aide>deux\nlignes</Aide>`;
  assert.deepEqual(blocsAide(src), [`<Aide titre="Détail">un</Aide>`, `<Aide>deux\nlignes</Aide>`]);
  assert.deepEqual(blocsAide("<Aider>rien</Aider>"), []);
});

test("aucune mention toujours visible n'est rangée dans une aide repliée", () => {
  const fautes: string[] = [];
  for (const f of [...sources(path.join(RACINE, "app")), ...sources(path.join(RACINE, "components"))]) {
    for (const bloc of blocsAide(readFileSync(f, "utf8"))) {
      for (const m of mentionsRepliees(bloc)) fautes.push(`${path.relative(RACINE, f)} : ${m}`);
    }
  }
  assert.deepEqual(fautes, []);
});

test("le composant Aide est replié par défaut et sans état côté client", () => {
  const src = readFileSync(path.join(RACINE, "components", "Aide.tsx"), "utf8");
  assert.match(src, /<details className="aide-repliee">/, "élément natif, sans attribut open");
  assert.doesNotMatch(src, /\bopen\b=|"use client"/);
  const css = readFileSync(path.join(RACINE, "app", "globals.css"), "utf8");
  assert.match(css, /\.aide-repliee > summary \{[^}]*min-height: var\(--cible\)/, "cible d'au moins 44 px");
});
