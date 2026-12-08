import type { ReactNode } from "react";

/**
 * Aide repliée (08/12/2026, question 108, choix a) : le seul composant pour
 * mettre de côté une explication. Replié par défaut ; la ligne qui l'ouvre
 * (`summary`) mesure au moins 44 px de haut, au doigt comme à la souris.
 *
 * La règle qui va avec : **une ligne d'aide visible au plus par bloc** ; le
 * reste passe ici. Ne se replient jamais (`content/aide.ts`, vérifié par
 * `test/aide.test.ts`) : le bandeau « Mode test : rien n'est enregistré »,
 * l'information RGPD de la connexion, l'explication du verdict
 * (`lib/decision.ts`), toute mention « document qualité » et la phrase
 * « valider un module à l'écran ne vaut pas habilitation », pied de page
 * compris.
 *
 * Élément natif `details` : s'ouvre au clavier, au doigt et au lecteur
 * d'écran sans script, et s'imprime ouvert ou fermé comme le navigateur le
 * décide. Composant serveur : utilisable partout.
 */
export function Aide({ titre = "Aide", children }: { titre?: string; children: ReactNode }) {
  return (
    <details className="aide-repliee">
      <summary>{titre}</summary>
      <div className="aide-repliee-corps">{children}</div>
    </details>
  );
}
