import { expliquerVerdict, type Decision } from "./decision";

/**
 * Explication du verdict dans la seule vue de l'agent (question 152, choix b).
 *
 * Le corrigé de l'agent n'a plus de bouton « Nouveau tirage » (question 117) :
 * la consigne de fin d'un échec, écrite pour la gestion, y devient une
 * consigne adressée à l'agent. `lib/decision.ts` n'est pas touché : la
 * gestion et le rapport gardent leur phrase, seul l'affichage de l'agent la
 * remplace.
 *
 * Sûreté du remplacement : seule la fin exacte est remplacée, et seulement
 * pour un verdict brut non acquis (échec éliminatoire, score sous la bande de
 * garde). Si la phrase de `lib/decision.ts` venait à changer, rien n'est
 * remplacé et l'explication d'origine s'affiche telle quelle ; le test
 * `test/verdict-agent.test.ts` signale alors l'écart.
 *
 * Module pur, lisible par un composant client.
 */

/** Fin de l'explication d'un échec, telle que l'écrit `lib/decision.ts` pour la gestion. */
export const CONSIGNE_ECHEC_GESTION = "Reprise du module puis nouveau tirage.";

/** La même consigne, adressée à l'agent. */
export const CONSIGNE_ECHEC_AGENT = "Reprenez le module, puis repassez le quiz.";

export function expliquerVerdictAgent(d: Decision): string {
  const phrase = expliquerVerdict(d);
  if (d.verdictBrut !== "non_acquis" || !phrase.endsWith(CONSIGNE_ECHEC_GESTION)) return phrase;
  return phrase.slice(0, phrase.length - CONSIGNE_ECHEC_GESTION.length) + CONSIGNE_ECHEC_AGENT;
}
