import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync, readdirSync, statSync } from "node:fs";
import path from "node:path";
import { libelleLienAttente, perimetreHorsRapports } from "../lib/pilotage";
import { sousTitreOnglet } from "../lib/rail";
import { groupesGestion, libelleAccueilGestion, type EtatMenuGestion } from "../content/menu-gestion";
import { ETAPES_RAPPORT } from "../content/filtres-listes";

/**
 * Questions tranchées à la relecture du lot 4 (09/12/2026) et réalisées :
 * liens « En attente d'un acte » sans chiffre sous un filtre que Rapports n'a
 * pas (146), phrase « Il ne prononce pas l'habilitation. » au visa du
 * pharmacien (148), accueil du pharmacien nommé « Accueil » (149).
 */

const lire = (f: string) => readFileSync(f, "utf8");

// ──────────────────────────────────────────────────────────────── question 146

test("question 146 : sous un filtre filière, niveau ou bloc, les liens « En attente d'un acte » perdent leur chiffre", () => {
  assert.equal(perimetreHorsRapports({ filiere: "", niveau: "", bloc: null }), false, "sans filtre : les chiffres restent");
  assert.equal(perimetreHorsRapports({ filiere: "chimiotherapie", niveau: "", bloc: null }), true);
  assert.equal(perimetreHorsRapports({ filiere: "", niveau: "N2", bloc: null }), true);
  assert.equal(perimetreHorsRapports({ filiere: "", niveau: "", bloc: 1 }), true);
  assert.equal(perimetreHorsRapports({ filiere: "", niveau: "", bloc: 0 }), true, "le bloc 0 est un filtre");
  const etapes = ETAPES_RAPPORT.filter((e) => ["a_arbitrer", "a_viser_tuteur", "a_viser_pharmacien"].includes(e.valeur));
  // Sans chiffre, le texte du lien — son nom accessible — n'annonce aucun nombre.
  assert.deepEqual(
    etapes.map((e) => libelleLienAttente(e.libelle, null)),
    ["À arbitrer", "À viser par le tuteur", "À viser par le pharmacien"],
  );
  for (const e of etapes) assert.doesNotMatch(libelleLienAttente(e.libelle, null), /\d/);
  // Avec chiffre, inchangé : « 1 à viser par le pharmacien », zéro compris.
  assert.equal(libelleLienAttente("À viser par le pharmacien", 1), "1 à viser par le pharmacien");
  assert.equal(libelleLienAttente("À arbitrer", 0), "0 à arbitrer");
});

test("question 146 : le Pilotage tranche sur filière, niveau et bloc ; la cible des liens ne change pas", () => {
  const p = lire("app/admin/pilotage/page.tsx");
  assert.match(p, /const sansNombre = perimetreHorsRapports\(\{ filiere, niveau, bloc \}\);/);
  assert.match(p, /admin && !sansNombre \? comptesParEtape\(\{ moduleId: moduleId \|\| undefined, du: duRapports \}\) : Promise\.resolve\(null\)/, "comptes non lus sous ces filtres");
  assert.match(p, /const n = sansNombre \? null : \(parEtape\?\.\[e\] \?\? 0\);/);
  assert.match(p, /<Link href=\{adresseFiltree\("\/admin\/rapports", params\)\}>\{libelleLienAttente\(libelle, n\)\}<\/Link>/);
  // Cible : l'étape, et le module et le début de la période s'ils sont choisis, comme avant.
  assert.match(p, /const params: \[string, string\]\[\] = \[\["etape", e\]\];\s*if \(moduleId\) params\.push\(\["module", moduleId\]\);\s*if \(duRapports\) params\.push\(\["du", duRapports\]\);/);
});

// ──────────────────────────────────────────────────────────────── question 148

test("question 148 : « Il ne prononce pas l'habilitation. » sur une ligne, au bouton du visa du pharmacien", () => {
  const fiche = lire("app/admin/rapports/[id]/page.tsx");
  assert.equal(fiche.split("Il ne prononce pas l&apos;habilitation.").length - 1, 1, "une seule fois");
  const debut = fiche.indexOf("{peutViserPharmacien && !refus && (");
  const fin = fiche.indexOf("</section>", debut);
  assert.ok(debut > 0 && fin > debut);
  const visa = fiche.slice(debut, fin);
  assert.match(
    visa,
    /<div className="actions">\s*<button type="submit" className="bouton">Apposer le visa pharmacien et clore<\/button>\s*<span className="legende">Il ne prononce pas l&apos;habilitation\.<\/span>\s*<\/div>/,
  );
  // Là où le formulaire paraît : le visa du pharmacien reste réservé à l'administration.
  assert.match(fiche, /const peutViserPharmacien = r\.statut === "vise_tuteur" && !verrouSignalement && session\.role === "admin";/);
});

// ──────────────────────────────────────────────────────────────── question 149

const ETAT: EtatMenuGestion = {
  role: "admin",
  conservation: true,
  progressionVisible: true,
  comptes: { signalements: 0, contenusAVerifier: 0, actesRapports: 0 },
};

test("question 149 : l'accueil du pharmacien s'appelle « Accueil », titre de la page et menu", () => {
  assert.equal(libelleAccueilGestion("admin"), "Accueil");
  assert.equal(libelleAccueilGestion("tuteur"), "Le circuit", "le tutorat ne change pas");
  const accueil = groupesGestion(ETAT).find((g) => g.id === "accueil")!;
  assert.equal(accueil.titre, "Accueil");
  assert.deepEqual(accueil.liens, [{ href: "/accueil", libelle: "Accueil" }]);
  // Sous-titre : rien, plutôt qu'une répétition ; celui du tutorat et du RGPD reste.
  assert.equal(sousTitreOnglet(accueil.titre, accueil.liens![0].libelle), null);
  const tuteur = groupesGestion({ ...ETAT, role: "tuteur" }).find((g) => g.id === "accueil")!;
  assert.equal(sousTitreOnglet(tuteur.titre, tuteur.liens![0].libelle), "Le circuit");
  assert.equal(sousTitreOnglet("RGPD", "Vos données et vos droits"), "Vos données et vos droits");
  // Le volet lit cette règle.
  assert.match(lire("components/Navigation.tsx"), /const detail = sousTitreOnglet\(g\.titre, l\.libelle\);/);
  // « Aller à » n'affiche plus de détail (question 168, choix b) : le volet seul le garde.
  assert.match(lire("components/AccesRapide.tsx"), /zone: "aller", libelle: g\.titre, href: l\.href, groupe: l\.libelle/);
  // Le titre de la page ; le reste ne change pas (« À viser » — par le pharmacien depuis la question 183 —, chiffres,
  // « Tous les tests », circuit replié).
  const page = lire("app/accueil/page.tsx");
  const admin = page.slice(page.indexOf("async function AccueilAdministration"));
  assert.match(admin, /<h1>Accueil<\/h1>/);
  for (const x of ['<h2 id="t-a-viser">À viser par le pharmacien : ', "chiffresAccueil(comptes)", "Tous les tests", "accueil-repli"]) {
    assert.ok(admin.includes(x), x);
  }
});

test("question 149 : « Visas et résultats » n'est plus écrit nulle part dans le site", () => {
  const fichiers = (dossier: string): string[] =>
    readdirSync(dossier).flatMap((n) => {
      const f = path.join(dossier, n);
      return statSync(f).isDirectory() ? fichiers(f) : /\.(tsx?|css)$/.test(n) ? [f] : [];
    });
  for (const f of ["app", "components", "content", "lib"].flatMap(fichiers)) {
    assert.ok(!lire(f).includes("Visas et résultats"), f);
  }
});
