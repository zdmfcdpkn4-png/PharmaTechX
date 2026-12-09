import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { decider, expliquerVerdict, type QuestionNotee } from "../lib/decision";
import { CONSIGNE_ECHEC_AGENT, CONSIGNE_ECHEC_GESTION, expliquerVerdictAgent } from "../lib/verdict-agent";

/**
 * Question 152 (choix b) : dans la seule vue de l'agent, l'explication d'un
 * échec finit par « Reprenez le module, puis repassez le quiz. » ; la gestion
 * et le rapport gardent « Reprise du module puis nouveau tirage. ».
 */

function tirage(notes: number[], eliminatoireRatee = false): QuestionNotee[] {
  return notes.map((note, i) => ({
    questionId: `q${i + 1}`,
    note,
    eliminatoire: i === 0,
    correct: note >= 1 && !(i === 0 && eliminatoireRatee),
  }));
}

const ECHEC_ELIMINATOIRE = decider(tirage([0, ...Array(9).fill(1)], true), 80);
const SOUS_LA_BANDE = decider(tirage([...Array(6).fill(1), ...Array(4).fill(0)]), 80);

test("question 152 : les deux échecs disent à l'agent de reprendre le module et de repasser le quiz", () => {
  assert.equal(ECHEC_ELIMINATOIRE.verdictBrut, "non_acquis");
  assert.equal(ECHEC_ELIMINATOIRE.echecEliminatoire, true);
  assert.equal(SOUS_LA_BANDE.verdictBrut, "non_acquis");
  assert.equal(SOUS_LA_BANDE.echecEliminatoire, false);
  assert.equal(
    expliquerVerdictAgent(ECHEC_ELIMINATOIRE),
    "Échec sur une question éliminatoire : le critère est non acquis quel que soit le score global. Reprenez le module, puis repassez le quiz.",
  );
  assert.equal(
    expliquerVerdictAgent(SOUS_LA_BANDE),
    "Le score est sous la bande de garde (70 à 89 %) : le seuil n'est pas atteint. Reprenez le module, puis repassez le quiz.",
  );
  for (const d of [ECHEC_ELIMINATOIRE, SOUS_LA_BANDE]) {
    const agent = expliquerVerdictAgent(d);
    assert.ok(agent.endsWith(CONSIGNE_ECHEC_AGENT));
    assert.doesNotMatch(agent, /tirage/, "plus de mot de gestion dans la vue de l'agent");
    // Le début de la phrase est celui de `lib/decision.ts`, mot pour mot.
    const gestion = expliquerVerdict(d);
    assert.equal(agent.slice(0, -CONSIGNE_ECHEC_AGENT.length), gestion.slice(0, -CONSIGNE_ECHEC_GESTION.length));
  }
});

test("question 152 : la gestion garde « Reprise du module puis nouveau tirage. », les autres verdicts ne changent pas", () => {
  // Si `lib/decision.ts` changeait sa phrase, ce test le signalerait : le remplacement ne se ferait plus.
  for (const d of [ECHEC_ELIMINATOIRE, SOUS_LA_BANDE]) assert.ok(expliquerVerdict(d).endsWith(CONSIGNE_ECHEC_GESTION));
  const autres = [
    decider(tirage(Array(10).fill(1)), 80), // acquis
    decider(tirage([...Array(8).fill(1), ...Array(2).fill(0)]), 80), // indéterminé
    decider(tirage(Array(5).fill(1)), 80), // non concluant
  ];
  assert.deepEqual(autres.map((d) => d.verdictBrut), ["acquis", "indetermine", "non_concluant"]);
  for (const d of autres) assert.equal(expliquerVerdictAgent(d), expliquerVerdict(d));
});

test("question 152 : la vue de l'agent seule affiche la consigne de l'agent ; gestion et fiche du rapport gardent celle de lib/decision.ts", () => {
  const evaluation = readFileSync("components/Evaluation.tsx", "utf8");
  const debutAgent = evaluation.indexOf("if (vueAgent) {\n      const ouvrirQuestion");
  assert.ok(debutAgent > 0, "corrigé de l'agent trouvé");
  const finAgent = evaluation.indexOf("\n    return (", debutAgent);
  const agent = evaluation.slice(debutAgent, finAgent);
  const gestion = evaluation.slice(finAgent, evaluation.indexOf("\n  }", finAgent + 10) + 1);
  assert.match(agent, /\{expliquerVerdictAgent\(decision\)\}/);
  assert.doesNotMatch(agent, /\{expliquerVerdict\(decision\)\}/);
  assert.match(gestion, /\{expliquerVerdict\(decision\)\}/);
  assert.equal(evaluation.match(/expliquerVerdictAgent\(/g)?.length, 1, "un seul affichage remplacé");
  assert.match(readFileSync("app/admin/rapports/[id]/page.tsx", "utf8"), /\{expliquerVerdict\(d\)\}/, "fiche du rapport inchangée");
  assert.doesNotMatch(readFileSync("lib/decision.ts", "utf8"), /Reprenez le module/, "lib/decision.ts non touché");
});
