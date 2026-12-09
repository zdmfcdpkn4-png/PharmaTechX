import Link from "next/link";
import { actionDefinirCode, actionRattacher } from "@/app/actions-progression";
import { BoutonEnvoi } from "./BoutonEnvoi";

/**
 * Formulaires du rattachement sous un code partagé (question 11, choix c) :
 * identifiant d'agent et code personnel, puis, la première fois, le choix du
 * code. Posés dans « Ma progression » pour la gestion, et sur l'écran de
 * rattachement de l'apprenant (question 121) ; la réponse revient à la page
 * qui les a posés (`depuis`).
 */
export type DepuisRattachement = "programme" | "rattachement";

export function FormulaireIdentifiant({ depuis }: { depuis: DepuisRattachement }) {
  return (
    <form action={actionRattacher}>
      <input type="hidden" name="depuis" value={depuis} />
      <div className="rangee">
        <label className="champ">
          <span>Identifiant d&apos;agent</span>
          <input type="text" name="identifiant" placeholder="AG-001" required autoComplete="off" maxLength={20} />
        </label>
        <label className="champ">
          <span>Code personnel</span>
          <input type="password" name="code" inputMode="numeric" pattern="[0-9]{4,8}" maxLength={8} autoComplete="current-password" placeholder="Vide la première fois" />
        </label>
      </div>
      <div className="actions">
        <BoutonEnvoi>Reprendre ma progression</BoutonEnvoi>
      </div>
    </form>
  );
}

export function FormulairePremiere({ identifiant, depuis }: { identifiant: string; depuis: DepuisRattachement }) {
  return (
    <form action={actionDefinirCode}>
      <input type="hidden" name="identifiant" value={identifiant} />
      <input type="hidden" name="depuis" value={depuis} />
      <div className="rangee">
        <label className="champ">
          <span>Code personnel (4 à 8 chiffres)</span>
          <input type="password" name="nouveauCode" inputMode="numeric" pattern="[0-9]{4,8}" minLength={4} maxLength={8} required autoComplete="new-password" />
        </label>
        <label className="champ">
          <span>Confirmez le code</span>
          <input type="password" name="confirmation" inputMode="numeric" pattern="[0-9]{4,8}" minLength={4} maxLength={8} required autoComplete="new-password" />
        </label>
      </div>
      <div className="actions">
        <button type="submit" className="bouton">Choisir ce code et rattacher ma progression</button>
        <Link href={depuis === "rattachement" ? "/rattachement" : "/#progression"} className="bouton bouton--secondaire">
          Annuler
        </Link>
      </div>
    </form>
  );
}
