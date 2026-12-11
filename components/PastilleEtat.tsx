import type { ReactNode } from "react";
import { motPastille, nomAccessible, type EtatAffiche, type Pastille } from "@/content/pastille-etat";

/**
 * Pastille d'état d'un module (08/12/2026, question 106, choix a) : la même
 * pour l'agent, le tutorat et l'administration. Elle porte ensemble un
 * pictogramme, un mot court et une couleur des jetons (`.pastille-etat--…`,
 * `app/globals.css`) ; le détail fin suit le mot, écrit. La règle qui range
 * chaque état dans l'un des six est dans `content/pastille-etat.ts`.
 *
 * Pictogrammes dessinés ici, comme ceux de `Badge.tsx` : SVG monochrome
 * (`currentColor`) sur une grille de 24, lisibles en noir et blanc. Chacun a
 * sa forme, pour que deux états ne se distinguent jamais par la seule couleur.
 *
 * Nom accessible : le mot et son détail (`nomAccessible`), sur l'ensemble
 * (`role="img"`) — ce que l'écran montre, rien de plus, rien dans une
 * infobulle.
 */
const PICTOGRAMMES: Record<EtatAffiche, ReactNode> = {
  // Cercle vide : rien n'est commencé.
  "a-faire": <circle cx="12" cy="12" r="8" />,
  // Cercle à moitié plein : entamé.
  "en-cours": (
    <>
      <circle cx="12" cy="12" r="8" />
      <path d="M12 4a8 8 0 0 1 0 16z" fill="currentColor" />
    </>
  ),
  // Sablier : la main est au tuteur.
  "en-attente": (
    <>
      <path d="M6.5 3.5h11M6.5 20.5h11" />
      <path d="M8 3.5c0 4 4 5.5 4 8.5s-4 4.5-4 8.5M16 3.5c0 4-4 5.5-4 8.5s4 4.5 4 8.5" />
    </>
  ),
  // Coche dans un cercle.
  acquis: (
    <>
      <circle cx="12" cy="12" r="8" />
      <path d="m8.2 12.3 2.6 2.6 5-5.3" />
    </>
  ),
  // Flèche qui revient : à reprendre.
  "a-revoir": (
    <>
      <path d="M19 12a7 7 0 1 1-2.1-5" />
      <path d="M17.5 3v4h-4" />
    </>
  ),
  // Cadenas.
  ferme: (
    <>
      <rect x="5.5" y="11" width="13" height="9" rx="1.5" />
      <path d="M8.5 11V8a3.5 3.5 0 0 1 7 0v3" />
    </>
  ),
  // Crayon : réservé au tutorat et à l'administration, hors des six.
  "a-rediger": (
    <>
      <path d="M4 20h4L19 9l-4-4L4 16z" />
      <path d="m13.5 6.5 4 4" />
    </>
  ),
};

/**
 * Le pictogramme seul, décoratif : le titre du verdict d'un corrigé le porte
 * devant son mot (question 179, choix a).
 */
export function PictoEtat({ etat, taille = 14, className }: { etat: EtatAffiche; taille?: number; className?: string }) {
  return (
    <svg
      className={className}
      viewBox="0 0 24 24"
      width={taille}
      height={taille}
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      focusable="false"
    >
      {PICTOGRAMMES[etat]}
    </svg>
  );
}

export function PastilleEtat({ pastille }: { pastille: Pastille }) {
  const { etat, detail } = pastille;
  return (
    <span className={`pastille-etat pastille-etat--${etat}`} data-etat={etat} role="img" aria-label={nomAccessible(pastille)}>
      <svg
        className="pastille-etat-picto"
        viewBox="0 0 24 24"
        width="14"
        height="14"
        fill="none"
        stroke="currentColor"
        strokeWidth="2"
        strokeLinecap="round"
        strokeLinejoin="round"
        aria-hidden="true"
        focusable="false"
      >
        {PICTOGRAMMES[etat]}
      </svg>
      <span className="pastille-etat-mot">{motPastille(etat)}</span>
      {detail ? <span className="pastille-etat-detail">{detail}</span> : null}
    </span>
  );
}
