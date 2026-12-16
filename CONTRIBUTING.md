# Contribuer à Formesquisse Builder

## Démarrage

Utilisez Node.js 24 et npm. Depuis la racine du dépôt, exécutez les commandes suivantes.

```sh
npm ci
npm run dev
```

Ouvrez l’adresse indiquée par Vite et [créez un formulaire](docs/guide.md). Le brouillon est conservé dans le navigateur. Utilisez des données fictives et effacez-le dans **Options de la démo** après vos essais.

Pour tester les [sessions distantes dans trois profils](docs/api-react.md#sessions-distantes-par-document), lancez `npm run dev:coedition`.

## Proposer un changement

- Décrivez le problème, l’environnement et les étapes de reproduction. Pour un problème de sécurité, utilisez la [procédure de signalement privé](SECURITY.md).
- Partez de `main` sur une branche dédiée. Ajoutez un test qui couvre le comportement attendu et vérifiez les documents créés avec les versions précédentes.
- Pour une évolution du concepteur, vérifiez la navigation au clavier, le focus, la lecture seule et le rendu mobile. Ajoutez les libellés anglais et joignez des captures avant et après.
- Mettez à jour le [guide](docs/guide.md), la [référence React](docs/api-react.md) ou la [grille JSON](docs/compatibilite-json.md) selon la modification.
- Dans la demande de fusion, indiquez les tests exécutés et les vérifications restant à faire. Gardez les archives et les traces locales hors du commit.

## Vérifications

```sh
npm run check
npm run build
npm run build:pages
npm test
npm run test:package
npx playwright install --only-shell chromium firefox webkit
npm run test:e2e
```

La compilation génère le JavaScript et les déclarations TypeScript dans `packages/builder/dist/`, puis produit la démo dans `apps/demo/dist/`. `npm run build:pages` vérifie aussi les liens locaux et les ancres du site et des fichiers Markdown. Vitest vérifie l’historique, les expressions avec le moteur SurveyJS et la conservation du JSON. `npm run test:package` crée l’archive dans `dist/npm/`, l’installe dans trois répertoires isolés hors du dépôt et compile la démo et les exemples React et SSR. Pour [rejouer une archive de CI](docs/validation-livraison.md) sans la recréer, passez son chemin à `npm run test:package -- /chemin/vers/archive.tgz`. Playwright utilise Chromium pour tester l’aller-retour JSON, le clavier, l’aperçu mobile et l’intégration du paquet.

Le job **Installation, types et compilation** exécute ces contrôles à chaque PR vers `main`. Une exécution réussie fournit quatre artefacts. `paquet-npm` contient le fichier `.tgz` et son empreinte dans `SHA256SUMS`. `recette` contient les exports de référence et la capture du conflit. `sites-compiles` contient la démo et les deux exemples compilés. `site-github-pages` contient le site prêt à déployer. Pour tester la démo locale seule, lancez `npm run preview` et ouvrez l’adresse affichée.

Les parcours **Inscription à un atelier** et **Demande de devis** vérifient le paquet installé dans l’application React indépendante. [Valider l’archive de la CI](docs/validation-livraison.md) · [Notes de version](docs/notes-de-version.md)

## Structure

- `packages/builder` exporte le composant React `FormesquisseBuilder`.
- `apps/demo` fournit le schéma de démonstration dans `src/contact-survey.json` et importe le composant via le workspace npm.
- `examples/react` montre l’intégration dans un projet autonome et la sauvegarde pilotée par l’application hôte.

Consultez les [parcours détaillés](docs/parcours.md) pour tester un cas particulier et la [procédure de livraison](docs/publication.md) pour les opérations de publication.
