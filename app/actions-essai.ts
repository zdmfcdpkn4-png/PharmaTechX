"use server";

import { redirect } from "next/navigation";
import { getSession, remplacerSession, sessionRequise } from "@/lib/auth";
import { adresseDuSite, basculerVue, sessionDEssai, sessionRetablie } from "@/lib/essai";
import { getReferentiel } from "@/content/referentiel-db";

/**
 * Mode test (23/09/2026, choix a) : un tuteur ou un administrateur parcourt le
 * site comme un apprenant, sous « Utilisateur test », jusqu'au rapport émis.
 *
 * Aucune des deux actions n'écrit au journal : le test ne laisse pas de trace
 * en base. Restent, comme pour toute session, la connexion du testeur à son
 * propre nom de profil et la date d'usage de son code.
 */
export async function actionDemarrerEssai(formData?: FormData) {
  const s = await sessionRequise("tuteur");
  // Profil facultatif (24/09/2026) : une filière et un niveau du référentiel
  // servi, comme sur un code de poste ; le socle n'est pas une filière de poste.
  // Champs nommés à part : la page portait aussi le formulaire des codes d'accès.
  const { filieres, niveaux } = await getReferentiel();
  const lu = (cle: string) => String(formData?.get(cle) ?? "").trim();
  const filiere = filieres.find((f) => f.id !== "socle" && f.id === lu("essaiFiliere"))?.id ?? null;
  const niveau = niveaux.find((n) => String(n.code) === lu("essaiNiveau")) ? lu("essaiNiveau") : null;
  // L'interrupteur de la vue apprenant (question 94) ramènera là d'où le test est parti : cette page.
  const essai = sessionDEssai({ ...s, vues: { ...s.vues, admin: "/admin/essai" } }, { filiere, niveau });
  if (essai) await remplacerSession(essai);
  // Le test montre la vue de l'agent (question 142, choix a) : il s'ouvre, comme elle, sur l'accueil en pastilles.
  redirect("/accueil");
}

export async function actionTerminerEssai() {
  const s = await getSession();
  const retablie = s ? sessionRetablie(s) : null;
  if (!retablie) redirect("/");
  await remplacerSession(retablie);
  // Retour là d'où le test est parti : la page du test (question 91), ou la page d'administration
  // quittée par l'interrupteur de la vue apprenant (question 94).
  redirect(adresseDuSite(retablie.vues?.admin) ?? "/admin/essai");
}

/**
 * Interrupteur de la vue apprenant (02/10/2026, question 94, choix a) : réservé à
 * l'administration, il entre dans le mode test et en sort, chaque vue reprenant là
 * où on l'a quittée (`basculerVue`, `lib/essai.ts`). Pas plus de journal que pour le
 * test lui-même.
 */
export async function actionBasculerVue(formData: FormData) {
  const s = await getSession();
  if (!s) redirect("/connexion");
  const { filieres, niveaux } = await getReferentiel();
  const r = basculerVue(
    s,
    {
      ici: formData.get("ici"),
      ecran: formData.get("ecran") === "1" ? { filiere: formData.get("filiere"), niveau: formData.get("niveau") } : null,
    },
    { filieres: filieres.filter((f) => f.id !== "socle").map((f) => f.id), niveaux: niveaux.map((n) => String(n.code)) },
  );
  if (!r) redirect("/");
  await remplacerSession(r.session);
  redirect(r.cible);
}
