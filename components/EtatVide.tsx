import Link from "next/link";

/**
 * État vide (question 184, choix a, 11/12/2026) : le seul composant pour dire
 * « rien ». Une phrase d'une ligne, qui dit pourquoi c'est vide et quoi faire,
 * suivie d'un lien s'il y a lieu. Un tableau sans ligne ne s'affiche pas :
 * l'état vide prend sa place, en-têtes de colonnes compris.
 *
 * `phrase` se termine sans point quand un lien suit (« … : » + lien) ; le
 * composant n'ajoute rien. Les phrases tiennent sur une ligne sur poste
 * (question 123) ; `test/lot-b-design.test.ts` en borne la longueur.
 * Composant serveur, utilisable partout ; `role` reste au choix de l'écran.
 */
export function EtatVide({
  phrase,
  lien,
  li = false,
}: {
  phrase: string;
  lien?: { href: string; texte: string };
  /** Dans une liste (`ul`) : rendu en `li` pour garder un balisage valide. */
  li?: boolean;
}) {
  const contenu = (
    <>
      {phrase}
      {lien ? (
        <>
          {" "}
          <Link href={lien.href}>{lien.texte}</Link>
        </>
      ) : null}
    </>
  );
  return li ? <li className="etat-vide">{contenu}</li> : <p className="etat-vide">{contenu}</p>;
}
