"use client";

import Link from "next/link";
import { useSessionFormation } from "./SessionFormation";
import { useLecturesEntamees } from "./useLectures";
import { VignetteModule } from "./VignetteModule";
import { PastilleEtat } from "./PastilleEtat";
import { PictoMenu } from "./PictoMenu";
import type { EtapeReprise } from "./Reprendre";
import { etatModule, ouvertsPuisFermes } from "@/content/tableau";
import { PASTILLE_BANQUE_EN_COURS, nomAccessible, pastilleDuModule } from "@/content/pastille-etat";

/**
 * Accueil de l'agent en pastilles (question 109, choix a, 08/12/2026) : une
 * pastille par module de son programme — vignette de 72 px, titre court,
 * pastille d'état (question 106). Le nom accessible porte le titre et l'état.
 * Toucher une pastille ouvre le lancement du quiz du module (question 112,
 * choix a), où « Revoir le module » mène au cours.
 *
 * Ouverts d'abord (question 174, choix a, 10/12/2026), dans l'ordre de son
 * parcours (question 103) ; les autres — sans question, fermés par le
 * tutorat, ou dont la banque ne permet pas encore le tirage de son niveau
 * (question 173, « Fermé · banque en cours ») — dans un repli « Pas encore
 * ouverts (N) », fermé par défaut, grisés et sans lien.
 *
 * Vignette de secours (question 175, choix a) : sans illustration, le
 * pictogramme du thème « Modules » du menu (question 77), au lieu d'un point.
 *
 * L'état vient de la mémoire de session (`SessionFormation`) — l'historique
 * conservé de l'agent rattaché — et des repères de lecture de ce poste,
 * comme sur les cartes du programme.
 */
export function GrilleModules({ modules }: { modules: EtapeReprise[] }) {
  const { dernierPourModule } = useSessionFormation();
  const lectures = useLecturesEntamees();
  const { ouverts, fermes } = ouvertsPuisFermes(modules);
  const pastilleModule = (m: EtapeReprise, ouvre: boolean) => {
    const dernier = dernierPourModule(m.id);
    // Fermé par le tutorat d'abord, comme partout ; puis la banque en cours.
    const pastille =
      !m.ferme && m.banqueEnCours
        ? PASTILLE_BANQUE_EN_COURS
        : pastilleDuModule(
            etatModule({ nbQuestions: m.evaluable ? 1 : 0, redige: m.redige }, dernier, lectures.has(m.id), true, Boolean(m.ferme)),
          );
    const contenu = (
      <>
        <span className="pastille-module-vignette" aria-hidden="true">
          <VignetteModule
            badge={m.badge}
            taille={72}
            acquis={dernier?.reussi === true}
            secours={
              <span className="vignette-vide">
                <PictoMenu theme="modules" taille={32} />
              </span>
            }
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
  };
  return (
    <>
      {ouverts.length > 0 && <ul className="grille-pastilles">{ouverts.map((m) => pastilleModule(m, true))}</ul>}
      {fermes.length > 0 && (
        <details className="modules-fermes">
          <summary>Pas encore ouverts ({fermes.length})</summary>
          <ul className="grille-pastilles">{fermes.map((m) => pastilleModule(m, false))}</ul>
        </details>
      )}
    </>
  );
}
