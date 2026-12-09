import Link from "next/link";
import { ONGLETS_PERSONNEL } from "@/content/administration";

/**
 * Onglets de Personnel, pour l'administration seule (lot 4, questions 110, 118
 * et 132) : Répertoire, Grille, Tests, Ancienneté. Le tutorat ne les voit pas,
 * et le serveur lui refuse les trois derniers écrans.
 */
export function OngletsPersonnel({ courant }: { courant: (typeof ONGLETS_PERSONNEL)[number]["href"] }) {
  return (
    <nav className="bascule-vue onglets-personnel" aria-label="Personnel">
      {ONGLETS_PERSONNEL.map((o) => (
        <Link key={o.href} href={o.href} aria-current={o.href === courant ? "page" : undefined}>
          {o.libelle}
        </Link>
      ))}
    </nav>
  );
}
