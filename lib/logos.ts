import "server-only";
import { readFile } from "node:fs/promises";
import path from "node:path";

/** Logos du rapport encodés en data URI, lus une fois depuis `public/`. */
export interface LogosRapport {
  hdv?: string;
  pharmaco?: string;
  /** Second logo d'unité, à l'extrémité droite de l'en-tête (19/09/2026). */
  pharmacoP?: string;
}

let cache: Promise<LogosRapport> | null = null;

/**
 * Décision du 18/09/2026 (question 20, choix c) : chaque rendu du rapport,
 * sur le site comme en dehors, incorpore les logos pour rester lisible sans
 * le site pendant toute sa durée de conservation. Un logo illisible est omis
 * du résultat, et le rendu retombe alors sur l'adresse du fichier ; la
 * lecture est alors retentée au rendu suivant.
 */
export function logosIncorpores(): Promise<LogosRapport> {
  cache ??= (async () => {
    const lire = async (nom: string): Promise<string | undefined> => {
      try {
        const octets = await readFile(path.join(process.cwd(), "public", nom));
        return `data:image/png;base64,${octets.toString("base64")}`;
      } catch {
        return undefined;
      }
    };
    const [hdv, pharmaco, pharmacoP] = await Promise.all([
      lire("hdv.png"),
      lire("pharmaco-web.png"),
      lire("pharmaco-p.png"),
    ]);
    if (!hdv || !pharmaco || !pharmacoP) cache = null;
    return {
      ...(hdv ? { hdv } : {}),
      ...(pharmaco ? { pharmaco } : {}),
      ...(pharmacoP ? { pharmacoP } : {}),
    };
  })();
  return cache;
}

/** Fichier de la police embarquée par le rapport (question 189, choix a) : Inter, sous-ensemble latin, graisse variable. */
export const FICHIER_POLICE_RAPPORT = "polices/inter/inter-latin-wght-normal.woff2";

let cachePolice: Promise<string | undefined> | null = null;

/**
 * Inter latin en data URI (question 189, choix a, 11/12/2026), comme les logos
 * (question 20) : un rapport imprimé hors du site, sur un poste sans Aptos ni
 * Inter, garde la police dans laquelle sa mise en page a été mesurée. 48 256
 * octets, ≈ 64 Ko une fois encodés. Illisible, la police est omise et le rendu
 * retombe sur l'adresse du fichier ; la lecture est retentée au rendu suivant.
 */
export function policeIncorporee(): Promise<string | undefined> {
  cachePolice ??= (async () => {
    try {
      const octets = await readFile(path.join(process.cwd(), "public", FICHIER_POLICE_RAPPORT));
      return `data:font/woff2;base64,${octets.toString("base64")}`;
    } catch {
      cachePolice = null;
      return undefined;
    }
  })();
  return cachePolice;
}
