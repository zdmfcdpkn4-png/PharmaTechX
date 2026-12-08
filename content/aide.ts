/**
 * Aide repliée (08/12/2026, question 108, choix a) — la règle, sans
 * navigateur.
 *
 * Une ligne d'aide visible au plus par bloc ; le reste passe dans le
 * composant commun `components/Aide.tsx`, replié par défaut. Certaines
 * mentions ne s'y rangent jamais : elles restent visibles en toutes
 * circonstances. Chacune est repérée ici par un motif cherché dans le texte
 * source placé dans un `<Aide>` (`test/aide.test.ts`).
 */
export interface MentionJamaisRepliee {
  /** Ce qui reste visible, et pourquoi. */
  quoi: string;
  motif: RegExp;
}

export const MENTIONS_JAMAIS_REPLIEES: readonly MentionJamaisRepliee[] = [
  { quoi: "le bandeau « Mode test : rien n'est enregistré »", motif: /rien n(?:'|&apos;|’)est enregistré|Mode test/i },
  { quoi: "l'information RGPD de la connexion", motif: /RGPD/ },
  { quoi: "l'explication du verdict (lib/decision.ts)", motif: /expliquerVerdict/ },
  { quoi: "la mention « document qualité »", motif: /document qualité/i },
  { quoi: "la phrase « ne vaut pas habilitation »", motif: /ne vaut pas habilitation/i },
];

/** Les mentions qui ne doivent pas se trouver dans ce texte replié. */
export function mentionsRepliees(texte: string): string[] {
  return MENTIONS_JAMAIS_REPLIEES.filter((m) => m.motif.test(texte)).map((m) => m.quoi);
}

/**
 * Le contenu de chaque `<Aide …>…</Aide>` d'un fichier source (TSX). Les
 * aides ne s'emboîtent pas : la première fermeture clôt le bloc.
 */
export function blocsAide(source: string): string[] {
  const blocs: string[] = [];
  const re = /<Aide\b[^>]*>([\s\S]*?)<\/Aide>/g;
  for (let m = re.exec(source); m; m = re.exec(source)) blocs.push(m[0]);
  return blocs;
}
