import Link from "next/link";
import { getSession, LIBELLES_ROLE } from "@/lib/auth";
import { baseConfiguree } from "@/lib/db";
import { conservationActive, modeConservation } from "@/lib/config";
import { modeStockage } from "@/lib/stockage";
import { comptesAttente } from "@/lib/attente";
import { arriveeDuPoste, modulesABanqueInsuffisante } from "@/lib/arrivee";
import { comptesParModule, totauxQuestions } from "@/content/banque-db";
import { listerModulesDeposes, versModule } from "@/content/modules-db";
import { modulesDuCodeRegles } from "@/content/store";
import { AUCUN_COMPTE, itemsAFaire, totalEnAttente } from "@/content/acces-rapide";
import { aCoteDuCircuit, arretsCircuit, etatModules } from "@/content/accueil";
import { ouvrable as moduleOuvrable } from "@/content/tableau";
import { getReferentiel } from "@/content/referentiel-db";
import { Badge } from "@/components/Badge";
import { CheminAgent } from "@/components/CheminAgent";
import { GrilleModules } from "@/components/GrilleModules";
import { vueDeLAgent } from "@/lib/profil-impose";
import { exigerRattachement, rattachement } from "@/lib/progression";
import { comptesPilotage, rapportsEnAttente, SANS_FILTRE } from "@/lib/pilotage-db";
import { Cartouche, TONS_VERDICT } from "@/components/Graphiques";
import { LienModule } from "@/components/LienModule";
import { getTousModulesAvecDeposes } from "@/content/store";
import { JOURS_ACCUEIL, PLAFOND_A_VISER, chiffresAccueil, rapportsAViser } from "@/content/administration";
import type { ArretCircuit, ACote } from "@/content/accueil";
import { EtatVide } from "@/components/EtatVide";
import { ETATS_VIDES } from "@/content/etats-vides";

export const dynamic = "force-dynamic";

/**
 * Accueil après la connexion (question 91, choix a, 02/10/2026) : « le
 * chemin ». Chaque profil a le sien — l'agent, ses six étapes d'habilitation ;
 * le tutorat et l'administration, le circuit d'une question et d'un rapport.
 * Le bandeau, le menu et l'accès rapide ne changent pas ; le programme garde
 * son adresse (`/`). Les médaillons sont ceux du site, toujours légendés : rien
 * ne repose sur l'image seule.
 *
 * Pour l'agent — code de poste, tuteur en formation —, l'accueil est la grille
 * de ses modules en pastilles (question 109, choix a, 08/12/2026) ; le chemin
 * se réduit à une ligne. Le mode test montre la même grille, sur le profil
 * choisi au départ du test (question 142, choix a, 09/12/2026). Le site sans
 * base garde le chemin ; le tutorat, son circuit.
 *
 * Pour l'administration (question 113, choix a, 09/12/2026), ses visas et ses
 * résultats d'abord : « À viser », quatre chiffres sur 30 jours lus comme le
 * Pilotage, le lien « Tous les tests » ; le circuit passe dans un repli. La
 * phrase d'habilitation reste ; stockage et conservation sont dits dans
 * Réglages (Barème).
 */
export default async function Accueil({
  searchParams,
}: {
  /** Retour de l'écran de rattachement (question 121) : la confirmation s'affiche ici. */
  searchParams: Promise<{ progression?: string }>;
}) {
  const session = await getSession();
  if (!session || session.role === "poste") return <AccueilPoste session={session} p={await searchParams} />;
  return <AccueilGestion role={session.role} />;
}

/** Le circuit d'une question et d'un rapport, et ce qui est à côté (question 91). */
function Circuit({ arrets, aCote }: { arrets: ArretCircuit[]; aCote: ACote[] }) {
  return (
    <>
      <ol className="circuit">
        {arrets.map((a, i) => (
          <li key={a.cle} className={`circuit-arret${a.lien ? "" : " circuit-arret--hors"}`}>
            <span className="circuit-medaillon">
              <Badge nom={a.medaillon} taille={88} />
              {a.enAttente > 0 && (
                <span className="circuit-compte" aria-hidden="true">
                  {a.enAttente}
                </span>
              )}
            </span>
            <span className="circuit-titre">
              {a.lien ? (
                <Link href={a.lien.href} className="circuit-lien">
                  {a.titre}
                  <span className="lecture-seule">
                    {" "}— arrêt {i + 1} sur {arrets.length}, {a.lien.libelle}
                    {a.enAttente > 0 ? `, ${a.enAttente} en attente` : ""}
                  </span>
                </Link>
              ) : (
                a.titre
              )}
            </span>
            <span className="circuit-detail">{a.detail}</span>
            {a.autres.length > 0 && (
              <span className="circuit-autres">
                {a.autres.map((l) => (
                  <Link key={l.href} href={l.href}>
                    {l.libelle}
                  </Link>
                ))}
              </span>
            )}
          </li>
        ))}
      </ol>

      <h2 className="circuit-sous">À côté du circuit</h2>
      <ul className="a-cote">
        {aCote.map((x) => (
          <li key={x.href}>
            <Link href={x.href} className="a-cote-lien">
              <Badge nom={x.medaillon} taille={44} />
              <span>{x.titre}</span>
            </Link>
          </li>
        ))}
      </ul>
    </>
  );
}

async function AccueilPoste({
  session,
  p,
}: {
  session: Awaited<ReturnType<typeof getSession>>;
  p: { progression?: string };
}) {
  // Pas d'agent non rattaché (question 121) : l'écran de rattachement d'abord.
  await exigerRattachement();
  const conservation = modeConservation() === "pseudonyme" && baseConfiguree();
  const [{ programme, evaluation, requete, questionsRequises }, { filieres }, ratt] = await Promise.all([
    arriveeDuPoste(session),
    getReferentiel(),
    conservation ? rattachement() : Promise.resolve(null),
  ]);
  const filiere = filieres.find((f) => f.id === session?.filiere)?.libelle;
  const profil = [filiere, session?.niveau].filter(Boolean).join(" · ");
  const confirmation = ratt && p.progression === "ok" && (
    <p className="encart encart--ok" role="status" id="rattachement">
      Progression rattachée à <code>{ratt.identifiant}</code> : vos évaluations, entraînements et lectures sont
      conservés sous cet identifiant.
    </p>
  );
  // L'agent (question 109) : ses modules en pastilles, dans l'ordre de son parcours ; le chemin en une ligne. Le
  // mode test aussi (question 142) : la présentation de l'agent, sans ses contrôles (`vueDeLAgent`).
  if (vueDeLAgent(session, baseConfiguree())) {
    const essaiSansProfil = Boolean(session?.essai) && !(session?.filiere && session?.niveau);
    // Question 173 (choix a) : un module dont le tirage de son niveau ne peut pas conclure est « Fermé · banque en
    // cours ». Calculé pour les seuls modules qui s'ouvriraient ; une lecture en échec ne ferme rien.
    const enCours = await modulesABanqueInsuffisante(
      session,
      programme.filter((m) => moduleOuvrable(m, true)).map((m) => m.id),
    ).catch(() => new Set<string>());
    const modules = programme.map((m) => (enCours.has(m.id) ? { ...m, banqueEnCours: true } : m));
    return (
      <>
        <section className="panneau-titre accueil-titre">
          <p className="sur-titre">{profil || "Poste de travail"}</p>
          <h1>Mon habilitation</h1>
          <p>
            Étapes 1 et 2 sur 6 : <Link href="/reperes#dispositif">le dispositif</Link>.{" "}
            <strong>Valider un module à l&apos;écran ne vaut pas habilitation.</strong>
          </p>
        </section>
        {confirmation}
        {essaiSansProfil && (
          <p className="encart" role="note">
            Mode test sans filière ou sans niveau : le programme est celui d&apos;un code qui n&apos;en porte pas. Pour un
            autre profil, terminez le test et choisissez-le au départ.
          </p>
        )}
        <section className="carte accueil-carte" aria-labelledby="t-mes-modules">
          <h2 id="t-mes-modules">Mes modules</h2>
          {programme.length > 0 ? (
            <>
              <p className="legende">Touchez un module pour passer son quiz ; grisé, il n&apos;est pas encore ouvert.</p>
              <GrilleModules modules={modules} />
            </>
          ) : (
            <EtatVide phrase={ETATS_VIDES.programme} />
          )}
        </section>
        <p className="accueil-liens">
          <Link href="/">Mes résultats</Link>
          <Link href="/donnees-personnelles">Vos données</Link>
        </p>
      </>
    );
  }
  return (
    <>
      <section className="panneau-titre accueil-titre">
        <p className="sur-titre">{profil || "Poste de travail"}</p>
        <h1>Mon habilitation</h1>
        <p>
          Six étapes ; ce site couvre les deux premières.{" "}
          <strong>Valider un module à l&apos;écran ne vaut pas habilitation.</strong>
        </p>
      </section>
      {confirmation}
      <section className="carte accueil-carte" aria-label="Les six étapes de l'habilitation">
        <CheminAgent programme={programme} evaluation={evaluation} requete={requete} questionsRequises={questionsRequises} />
      </section>
      <p className="accueil-liens">
        <Link href={`/${requete}`}>Mon programme</Link>
        <Link href="/reperes#dispositif">Le dispositif</Link>
        <Link href="/donnees-personnelles">Vos données</Link>
      </p>
    </>
  );
}

async function AccueilGestion({ role }: { role: "tuteur" | "admin" }) {
  const conservation = conservationActive();
  const base = baseConfiguree();
  const [comptes, totaux, deposes, code, banque] = await Promise.all([
    base ? comptesAttente(role, conservation).catch(() => AUCUN_COMPTE) : Promise.resolve(AUCUN_COMPTE),
    base ? totauxQuestions().catch(() => null) : Promise.resolve({ valides: 0, aVerifier: 0 }),
    base ? listerModulesDeposes().catch(() => null) : Promise.resolve([]),
    modulesDuCodeRegles().catch(() => null),
    base ? comptesParModule().catch(() => null) : Promise.resolve<Record<string, { valides: number; aVerifier: number }>>({}),
  ]);
  const brouillons = (deposes ?? []).filter((d) => d.statut === "brouillon").length;
  // Sans l'une des trois lectures, l'état des modules ne se dit pas, plutôt que de se dire faux.
  const modules = deposes && code && banque ? etatModules([...code, ...deposes.map(versModule)], banque) : null;
  const arrets = arretsCircuit(role, comptes, conservation, {
    banque: totaux && { validees: totaux.valides, aVerifier: totaux.aVerifier },
    brouillons,
    modules,
  });
  // Le même total que « À faire », dans l'accès rapide : mêmes comptes, même somme.
  const total = totalEnAttente(itemsAFaire(role, comptes, conservation));
  // Administration (question 183, choix a) : le sur-titre dit ce qu'il compte — les visas et les arbitrages
  // en attente, deux des comptes de « À faire » (`lib/attente.ts`), sans les signalements ni les contenus à vérifier.
  if (role === "admin")
    return (
      <AccueilAdministration
        visasEtArbitrages={conservation ? comptes.rapportsAViser + comptes.verdictsAArbitrer : 0}
        conservation={conservation && base}
        arrets={arrets}
      />
    );
  const stockage = modeStockage();
  return (
    <>
      <section className="panneau-titre accueil-titre">
        <p className="sur-titre">
          {LIBELLES_ROLE[role]} · {total === 0 ? "rien en attente" : `${total} en attente`}
        </p>
        <h1>Le circuit</h1>
        <p>D&apos;une question déposée au rapport visé, avec ce qui attend à chaque arrêt.</p>
      </section>

      <section className="carte accueil-carte" aria-label="Le circuit d'une question et d'un rapport">
        <Circuit arrets={arrets} aCote={aCoteDuCircuit(role)} />
      </section>

      <p className="legende">
        Le site couvre les étapes 1 et 2 de l&apos;habilitation : valider un module ne vaut pas habilitation. Stockage des
        documents : {stockage === "blob" ? "Vercel Blob" : stockage === "base" ? "base de données" : "aucun"} ·
        conservation des rapports :{" "}
        {modeConservation() === "pseudonyme"
          ? "pseudonyme (rapports sous identifiant d'agent, circuit de visas)"
          : "aucune (rapport téléchargé, signature papier)"}
        .
      </p>
    </>
  );
}

/**
 * L'arrivée du pharmacien (question 113, choix a) : les rapports qui attendent
 * son visa, cliquables ; quatre chiffres sur 30 jours au verdict retenu après
 * arbitrage, comme le Pilotage ; le lien vers tous les tests ; le circuit
 * replié. Sans conservation des rapports, ni visa ni chiffres à montrer.
 */
async function AccueilAdministration({
  visasEtArbitrages,
  conservation,
  arrets,
}: {
  visasEtArbitrages: number;
  conservation: boolean;
  arrets: ArretCircuit[];
}) {
  const depuis = new Date(Date.now() - JOURS_ACCUEIL * 86_400_000).toISOString();
  const [attente, comptes, modules] = conservation
    ? await Promise.all([
        rapportsEnAttente(SANS_FILTRE).catch(() => null),
        comptesPilotage({ modules: null, criteres: null, depuis }).catch(() => null),
        getTousModulesAvecDeposes().catch(() => []),
      ])
    : [null, null, []];
  const aViser = attente ? rapportsAViser(attente) : [];
  const ouvrable = (id: string) => (modules.some((m) => m.id === id) ? id : null);
  return (
    <>
      <section className="panneau-titre accueil-titre">
        <p className="sur-titre">
          {LIBELLES_ROLE.admin} ·{" "}
          {visasEtArbitrages === 0 ? "aucun visa ni arbitrage en attente" : `${visasEtArbitrages} en attente d'un visa ou d'un arbitrage`}
        </p>
        {/* Question 149 (choix b) : « Accueil », comme pour les autres rôles ; le contenu ne change pas. */}
        <h1>Accueil</h1>
        <p>
          <strong>Valider un module à l&apos;écran ne vaut pas habilitation.</strong>
        </p>
      </section>

      {conservation && (
        <section className="carte" aria-labelledby="t-a-viser">
          {/* Question 183 (choix a) : le titre dit ce qu'il compte, les seuls visas du pharmacien. */}
          <div className="section-titre">
            <h2 id="t-a-viser">À viser par le pharmacien : {attente === null ? "—" : aViser.length}</h2>
          </div>
          {attente === null ? (
            <p className="encart encart--attention" role="status">Les rapports en attente n&apos;ont pas pu être lus.</p>
          ) : aViser.length === 0 ? (
            <EtatVide phrase={ETATS_VIDES.aViser} />
          ) : (
            <>
              <ul className="a-viser">
                {aViser.slice(0, PLAFOND_A_VISER).map((r) => (
                  <li key={r.id}>
                    <Link href={`/admin/rapports/${r.id}`}>{r.numero}</Link>
                    <code>{r.agent_identifiant}</code>
                    <span className="legende">
                      <LienModule id={ouvrable(r.module_id)}>{r.module_titre}</LienModule>
                    </span>
                    <span className="legende">
                      émis le {new Date(r.emis_le).toLocaleDateString("fr-FR", { timeZone: "Europe/Paris" })}
                      {r.verrouille ? " · verrouillé par un signalement" : ""}
                    </span>
                  </li>
                ))}
              </ul>
              {aViser.length > PLAFOND_A_VISER && (
                <p className="liens-renvoi">
                  <Link href="/admin/rapports?etape=a_viser_pharmacien">Les {aViser.length} rapports à viser</Link>
                </p>
              )}
            </>
          )}
        </section>
      )}

      {conservation && comptes && (
        <section aria-labelledby="t-trente-jours">
          <h2 id="t-trente-jours" className="lecture-seule">
            Les {JOURS_ACCUEIL} derniers jours
          </h2>
          <div className="grille-cartouches">
            {chiffresAccueil(comptes).map((c, i) => (
              <Cartouche
                key={c.libelle}
                valeur={c.valeur}
                unite={c.unite}
                libelle={c.libelle}
                precision={c.precision}
                ton={i === 1 ? TONS_VERDICT.acquis : undefined}
              />
            ))}
          </div>
        </section>
      )}

      {conservation && (
        <p className="liens-renvoi">
          <Link href="/admin/personnel/tests">Tous les tests</Link>
        </p>
      )}

      <details className="carte accueil-carte accueil-repli">
        <summary>Le circuit</summary>
        <Circuit arrets={arrets} aCote={aCoteDuCircuit("admin")} />
      </details>
    </>
  );
}
