# Recette de parité React · PR 56

**Fusion bloquée.** Le 13 décembre 2026, la base `c4debe3` contient les PR 30 à 55. La soumission publique (57) et le choix de la destination (58) manquent encore. Après leur fusion, intégrer `main` dans cette branche, compléter les deux lignes et rejouer la recette sur le nouveau commit.

## Résultats de la grille de la PR 29

Les numéros renvoient aux lignes de [l’inventaire](inventaire-parite-creator.md). Les résultats concernent les exemples du dépôt avec SurveyJS 3.3.0. **U** désigne les [tests unitaires](../packages/builder/test), **C** les [parcours Chromium](../tests/e2e/livraison.spec.ts). Les limites indiquées restent à vérifier manuellement quand elles concernent la livraison.

| PR | Contrôle | Résultat et limites |
| --- | --- | --- |
| 30 | Échange Creator | U · Après modification du titre français, les réponses individuelles et de groupe, les deux messages de fin, le thème et les extensions sont conservés. Rendu du type externe conditionné à son enregistrement. Retour dans Creator à confirmer. |
| 31 | Réglages et navigation | C · Fin, redirection et réimport vérifiés. |
| 32 | Groupes et grille | C · Déplacement clavier, focus et disposition conservés. |
| 33 | Saisies | C · Masque et bornes calculées rejoués. |
| 34 | Choix locaux et dépendants | C · Valeurs et dépendances retrouvées après réimport. |
| 34 | Choix distants | C · Réponse valide, liste vide et erreur HTTP simulées. |
| 35 | Sept types | U/C · Oui/non accepte faux, multisélection limitée, curseur et expression recalculent le prix. HTML, image et filtre restent hors des réponses. |
| 36 | Champs enrichis | U · Valeurs natives et échelles conservées. Revoir les réglages visuels du classement, des images et des zones groupées. |
| 37 | Sources de règles | U/C · Portées, filtres, renommage et références absentes contrôlés. |
| 38 | Matrices et panneaux | C · Cellules conditionnelles et occurrences calculées rejouées. |
| 38 | Enregistrements | U · Tri, pagination et filtre préservent les données. Réglages avancés via JSON. |
| 39 | Validations | C · Erreurs croisées, cellules et sous-champs vérifiés après réimport. |
| 40 | Déclencheurs et calculs | U/C · Sauts, copies, calculs et références imbriquées contrôlés. |
| 41 | Quiz | U · Durées conservées et scores de 1/2 et 2/2. Expiration en temps réel à confirmer. |
| 42 | Fichiers et signatures | C · Limites, retrait et références avec stockage de test. |
| 43 | Thème | C · En-tête et styles réimportés indépendamment. |
| 44 | Traductions | C · CSV, filtres, repli et fin localisée contrôlés. |
| 45 | Interface | C · Langue, direction et style indépendants du questionnaire. |
| 46 | Aperçu | C · Visibilité, zoom et sélection du concepteur contrôlés. |
| 47 | JSON | C · Diagnostic, application et annulation vérifiés. |
| 48 | Palette | C · Types de l’hôte conservés après réimport. |
| 49 | Propriétés | C · Valeurs personnalisées retrouvées après historique et réimport. |
| 50 | Extensions | C · Refus atomiques et ordre des événements contrôlés. |
| 51 | Préréglages | [Chromium](../tests/e2e/prereglages.spec.ts) · Transfert auteur et relecteur sans modification du formulaire. |
| 52 | Sauvegarde | C · Relance, regroupement et réponses tardives contrôlés. |
| 53 | React 19 et SSR | [Compatibilité](../tests/e2e/compatibilite.spec.ts) · Archive installée hors monorepo, édition et réimport sur Chromium, Firefox et WebKit. |
| 54–55 | Collaboration et présence | [Chromium](../tests/e2e/coedition.spec.ts) · Déplacements, reprise, conflit, annulation, lecture seule et sauvegarde dans deux instances en mémoire. |
| 56 | Livraison | C · Devis du MVP et atelier avancé vérifiés dans l’exemple indépendant. Pages et npm à contrôler après livraison. |
| 57 | API publique | Bloqué · Gestionnaire et relance absents. |
| 58 | Destination | Bloqué · Sélecteur et résolution par l’hôte absents. |

Angular, Vue et JavaScript natif restent hors du périmètre de cette livraison React.

## Condition avant fusion

- [ ] Intégrer 57 puis 58. Vérifier dans le réseau qu’un formulaire invalide et l’aperçu n’envoient rien. Avec une réponse lente, plusieurs clics produisent un seul POST. Après erreur HTTP puis réseau, **Réessayer** au clavier renvoie les mêmes réponses et références sans nouveau téléversement.
- [ ] Choisir A puis B, sauvegarder, recharger et réimporter. Seul l’identifiant est exporté. Chaque envoi atteint uniquement la destination choisie. Désactiver B bloque tout envoi sans repli. Retirer la sélection rétablit le comportement initial.
- [ ] Obtenir une [CI](../.github/workflows/ci.yml) verte sur le dernier commit et utiliser son artefact **paquet-npm** pour [le devis et l’atelier](validation-livraison.md). Vérifier également [les deux imports de la grille](inventaire-parite-creator.md#validation-avant-fusion), les champs enrichis et le quiz minuté.
- [ ] Dans la démo de branche, ouvrir **Essayer l’exemple Creator**. Modifier le titre français en « Nom du contact ». Exporter séparément le schéma et le thème, puis [les charger dans Creator et revenir](compatibilite-json.md#validation-avant-fusion-de-la-pr-30). Comparer les réponses, le violet, « Full name » et les deux fins. En groupe, seule la réponse supplémentaire `organisation` est attendue.
- [ ] Dans **Tester la coédition**, déconnecter Benoît, changer son courriel et modifier le nom chez Aïcha. Reconnecter Benoît, monter le courriel, vérifier la même révision et l’annulation locale. Enregistrer et recharger. [Parcours à deux](../README.md#tester-la-coédition-dans-la-démo)
- [ ] Reporter dans la PR le commit, le lien CI et les résultats manuels avant de sortir du brouillon.

Pour reproduire localement avec Node 24, exécuter dans cet ordre les commandes de la CI avec les trois navigateurs Playwright installés.

```sh
npm ci
npm run check
npm run build
npm run build:pages
npm test
npm run test:package
npm run test:e2e
```

## Après fusion et approbation de la release

Contrôler le déploiement de `main` par **CI**, ouvrir le [guide](https://chafikhadjabdourazack.github.io/formesquisse-builder/) et la [démo](https://chafikhadjabdourazack.github.io/formesquisse-builder/demo/), puis rejouer Creator et la coédition. Pour une version inédite, utiliser [Publication npm](../.github/workflows/publication-npm.yml) sur le tag validé, d’abord avec `publier=false`. Après accord de publication et publication réussie, [installer la version exacte](../README.md#vérification-dans-le-registre) et consigner la version, l’URL et les résultats du devis et de l’atelier.
