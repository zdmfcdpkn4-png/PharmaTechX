import { redirect } from "next/navigation";
import { getSession } from "@/lib/auth";
import { baseConfiguree } from "@/lib/db";
import { conservationActive } from "@/lib/config";
import { rattachementExige } from "@/lib/liaison";
import { rattachement, relieAuRattachement } from "@/lib/progression";
import { texteProgression } from "@/components/Progression";
import { RattachementRelie } from "@/components/RattachementRelie";
import { FormulaireIdentifiant, FormulairePremiere } from "@/components/FormulaireRattachement";
import { Aide } from "@/components/Aide";

export const dynamic = "force-dynamic";

/**
 * Écran de rattachement de l'apprenant (question 121, 08/12/2026 : « pas de
 * possibilité d'agent non rattaché »). Quand la conservation est active, une
 * session de poste y arrive avant tout module, quiz ou lecture : identifiant
 * d'agent et code personnel — sous un code relié à un identifiant (question
 * 99), le code personnel seul. Rattaché, l'apprenant passe à l'accueil ; « Ce
 * n'est pas moi : me détacher » le ramène ici. Hors du champ de la question —
 * tutorat, administration, mode test, conservation « aucune » —, l'écran n'a
 * pas lieu d'être : retour à l'accueil.
 */
export default async function PageRattachement({
  searchParams,
}: {
  searchParams: Promise<{ progression?: string; minutes?: string; premiere?: string }>;
}) {
  const session = await getSession();
  if (!rattachementExige(session, baseConfiguree(), conservationActive())) redirect("/accueil");
  if (await rattachement()) redirect("/accueil");
  const p = await searchParams;
  const relie = await relieAuRattachement().catch(() => null);
  const texte = texteProgression(p.progression, p.minutes);
  const classe = p.progression === "ok" ? "encart encart--ok" : "encart encart--attention";
  // Étape « première fois » d'un code partagé : l'identifiant vient de la réponse du serveur, au format AG-001.
  const premiere = !relie && p.premiere && /^AG-\d{3,}$/.test(p.premiere) ? p.premiere : null;

  return (
    <>
      <section className="panneau-titre">
        <p className="sur-titre">{session?.libelle ?? "Poste de travail"}</p>
        <h1>Qui êtes-vous ?</h1>
        <p>Votre identifiant d&apos;agent et votre code personnel d&apos;abord : vos modules s&apos;ouvrent ensuite.</p>
      </section>
      {relie ? (
        <RattachementRelie
          identifiant={relie.identifiant}
          actif={relie.actif}
          codeDefini={relie.codeDefini}
          depuis="rattachement"
          texte={texte}
          classe={classe}
        />
      ) : (
        <section className="carte" id="rattachement" aria-label="Rattacher ma progression">
          {texte && (
            <p className={classe} role="status">
              {texte}
            </p>
          )}
          {premiere ? (
            <>
              <p>
                <strong>Première fois pour {premiere}</strong> : choisissez un code personnel de 4 à 8 chiffres.
              </p>
              <FormulairePremiere identifiant={premiere} depuis="rattachement" />
            </>
          ) : (
            <>
              <p>Saisissez l&apos;identifiant remis par votre tuteur (AG-001…) ; la première fois, laissez le code vide.</p>
              <FormulaireIdentifiant depuis="rattachement" />
            </>
          )}
        </section>
      )}
      <Aide titre="Pourquoi cet écran ?">
        <p>
          Vos évaluations, entraînements et lectures sont conservés sous votre identifiant : sans lui, rien ne
          s&apos;enregistre, et rien ne s&apos;ouvre.
        </p>
        <p>
          Le code personnel protège votre progression sur un poste partagé : ne le confiez à personne. Oublié, votre
          tuteur le réinitialise.
        </p>
        <p>
          En partant, « Quitter » vous détache. Sinon, le rattachement tombe seul après quatre heures sans activité,
          douze heures au plus.
        </p>
      </Aide>
    </>
  );
}
