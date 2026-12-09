"use client";

import Link from "next/link";
import { useSessionFormation } from "./SessionFormation";
import { useLecturesEntamees } from "./useLectures";
import { VignetteModule } from "./VignetteModule";
import { PastilleEtat } from "./PastilleEtat";
import type { EtapeReprise } from "./Reprendre";
import { etatModule, ouvrable } from "@/content/tableau";
import { nomAccessible, pastilleDuModule } from "@/content/pastille-etat";

/**
 * Accueil de l'agent en pastilles (question 109, choix a, 08/12/2026) : une
 * pastille par module de son programme, dans l'ordre de son parcours
 * (question 103) — vignette de 72 px, titre court, pastille d'état (question
 * 106). Le nom accessible porte le titre et l'état. Un module sans question,
 * ou fermé par le tutorat, reste grisé et sans lien. Toucher une pastille
 * ouvre le lancement du quiz du module (question 112, choix a), où « Revoir
 * le module » mène au cours.
 *
 * L'état vient de la mémoire de session (`SessionFormation`) — l'historique
 * conservé de l'agent rattaché — et des repères de lecture de ce poste,
 * comme sur les cartes du programme.
 */
export function GrilleModules({ modules }: { modules: EtapeReprise[] }) {
  const { dernierPourModule } = useSessionFormation();
  const lectures = useLecturesEntamees();
  return (
    <ul className="grille-pastilles">
      {modules.map((m) => {
        const dernier = dernierPourModule(m.id);
        const ouvre = ouvrable(m, true);
        const pastille = pastilleDuModule(
          etatModule({ nbQuestions: m.evaluable ? 1 : 0, redige: m.redige }, dernier, lectures.has(m.id), true, Boolean(m.ferme)),
        );
        const contenu = (
          <>
            <span className="pastille-module-vignette" aria-hidden="true">
              <VignetteModule
                badge={m.badge}
                taille={72}
                acquis={dernier?.reussi === true}
                secours={<span className="vignette-vide">·</span>}
              />
            </span>
            <span className="pastille-module-titre">{m.titre}</span>
            <PastilleEtat pastille={pastille} />
          </>
        );
        return (
          <li key={m.id} className={`pastille-module${ouvre ? "" : " est-ferme"}`} data-module={m.id}>
            {ouvre ? (
              <Link href={`/module/${m.id}/evaluation`} className="pastille-module-corps" aria-label={`${m.titre} — ${nomAccessible(pastille)}`}>
                {contenu}
              </Link>
            ) : (
              <div className="pastille-module-corps">{contenu}</div>
            )}
          </li>
        );
      })}
    </ul>
  );
}
