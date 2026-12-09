/**
 * Statut du dispositif — décision du 18/09/2026 (question 7, choix b) : le
 * rapport d'évaluation est une preuve opposable de l'étape 2 (évaluation des
 * connaissances) au dossier d'habilitation, en audit BPP 2023 et ISO 9001. Il
 * ne vaut jamais habilitation : les étapes 3 à 6 se déroulent hors du site.
 *
 * Ce que le code garantit : la mention sur chaque écran et chaque rapport, la
 * référence de la procédure interne (`PROCEDURE_HABILITATION`), des dates à
 * l'horloge du serveur (ISO 8601 en UTC dans les archives, heure de Paris à
 * l'affichage), l'empreinte, le registre et le journal. Ce qu'il ne garantit
 * pas et qui reste à établir hors du site : la source de temps de
 * l'hébergeur, la durée de référence de conservation, les sauvegardes, la
 * procédure elle-même — voir `docs/QUESTIONS-OUVERTES.md`, point A.3.
 *
 * Module sans dépendance serveur : lu par le constructeur de rapport, côté
 * navigateur comme côté serveur.
 */
export const STATUT_DISPOSITIF = {
  court: "Document qualité — preuve de l'étape 2",
  long: "preuve opposable de l'étape 2 de l'habilitation (évaluation des connaissances) en audit BPP 2023 et ISO 9001",
  decideLe: "18/09/2026",
} as const;

/** Tant que la mise en service n'est pas prononcée (`MISE_EN_SERVICE` absente). */
export const STATUT_ESSAI = {
  court: "Phase d'essai — ne vaut pas preuve",
  long: "site en phase d'essai : aucun rapport ne vaut preuve tant que la mise en service n'est pas prononcée",
} as const;

/** « 01/10/2026 » pour « 2026-10-01 » ; la valeur telle quelle si elle n'a pas ce format. */
export function dateMiseEnServiceLisible(iso: string): string {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(iso);
  return m ? `${m[3]}/${m[2]}/${m[1]}` : iso;
}

/** Jour civil d'un instant à l'heure de Paris (« 2026-10-01 ») ; `null` s'il n'est pas lisible. */
export function jourDeParis(instant: string | Date): string | null {
  const d = instant instanceof Date ? instant : new Date(instant);
  if (Number.isNaN(d.getTime())) return null;
  return new Intl.DateTimeFormat("en-CA", { timeZone: "Europe/Paris", year: "numeric", month: "2-digit", day: "2-digit" }).format(d);
}

/**
 * Statut scellé à l'émission d'un rapport (question 136, choix b ; question
 * 158, choix c, 09/12/2026) : la date de `MISE_EN_SERVICE` dès qu'elle est
 * renseignée — « en service », quel que soit le jour d'émission —, sinon une
 * chaîne vide — phase d'essai. Renseigner la date vaut mise en service ; la
 * phase d'essai se fait sans date. Aucune comparaison de dates : une valeur
 * conforme au format mais impossible (« 2026-13-45 ») est scellée telle quelle,
 * sans faire échouer l'émission (`lib/rapports.ts`).
 */
export function statutScelleAEmission(enVigueur: string | null): string {
  return enVigueur ?? "";
}

/**
 * Règle de repli des rapports émis avant le scellement (colonne NULL,
 * question 136), gardée pour eux seuls (question 165, choix a) : la date de
 * mise en service s'ils ont été émis ce jour-là ou après (heure de Paris),
 * sinon `null` — phase d'essai. Les émissions nouvelles suivent
 * `statutScelleAEmission`, sans comparaison de dates.
 */
export function miseEnServiceAEmission(emisLe: string | Date, enVigueur: string | null): string | null {
  if (!enVigueur) return null;
  const jour = jourDeParis(emisLe);
  return jour !== null && jour >= enVigueur ? enVigueur : null;
}

/**
 * Mise en service qu'imprime un rapport enregistré, et que lisent sa mention
 * de preuve, les écrans de l'administration, le registre CSV et le JSON du
 * paquet (questions 136 et 161) : celle scellée à l'émission — une chaîne vide
 * dit « phase d'essai » ; un rapport émis avant le scellement (`null`) la
 * déduit de sa date d'émission comparée au jour de `MISE_EN_SERVICE`, au
 * rendu, sans rien écrire en base (question 165, choix a).
 */
export function miseEnServiceDuRapport(scellee: string | null, emisLe: string, enVigueur: string | null): string | null {
  return scellee === null ? miseEnServiceAEmission(emisLe, enVigueur) : scellee || null;
}

/** Statut lisible au registre CSV et au JSON du paquet (question 161, choix b), lu sur `miseEnServiceDuRapport`. */
export function libelleStatutService(miseEnService: string | null): "en service" | "phase d'essai" {
  return miseEnService ? "en service" : "phase d'essai";
}

export const PROCEDURE_A_COMPLETER = "[à compléter]";

/** Référence affichée de la procédure interne ; le marqueur reste visible tant qu'elle n'est pas renseignée. */
export function libelleProcedure(reference: string | null | undefined): string {
  const r = (reference ?? "").trim();
  return r || PROCEDURE_A_COMPLETER;
}
