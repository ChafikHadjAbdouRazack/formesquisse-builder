# Livraison de Formesquisse Builder

Avant de préparer un tag, validez les [tests](../CONTRIBUTING.md#vérifications) et la [recette de l’archive](validation-livraison.md) sur le même commit. Mettez à jour le manifeste du paquet, la dépendance de la démo, le verrou npm, les exemples d’installation et les notes de version. Une publication npm est définitive.

## Avant de rendre le dépôt public

- Vérifiez l’historique complet, les captures, les journaux et les artefacts accessibles depuis le dépôt. Traitez les éventuelles données privées avant l’ouverture.
- Activez le signalement privé ou indiquez un canal joignable dans [SECURITY.md](../SECURITY.md). Vérifiez les mentions de licence dans la démo compilée.
- Confirmez que les versions indiquées dans le README, le guide d’installation et la référence React correspondent au registre. Tant que la version candidate reste inédite, identifiez les fonctions réservées à cette version.
- Après le changement de visibilité, ouvrez les liens du README, les exemples JSON, le site et la démo dans une fenêtre sans session GitHub. Vérifiez **Essayer l’exemple Creator** et **Tester la coédition**.

## Site GitHub Pages

Le site regroupe le guide d’installation React, l’API, la grille de compatibilité JSON et la démo. Pour essayer le site avec le même préfixe qu’en production, exécutez les commandes suivantes depuis la racine du dépôt.

```sh
npm ci
npm run build
npm run build:pages
python3 -m http.server 4176 --bind 127.0.0.1 --directory dist/pages
```

Ouvrez `http://127.0.0.1:4176/formesquisse-builder/`. Vous pouvez aussi télécharger l’artefact **site-github-pages** de la CI, l’extraire et servir le dossier qui contient `formesquisse-builder/` avec la même commande. Depuis le guide, ouvrez **API**, **Compatibilité JSON**, puis **Ouvrir la démo**. Actualisez la démo. Ajoutez un champ **Texte**, ouvrez **Aperçu**, exportez le JSON et réimportez-le pour retrouver le champ.

Après fusion, choisissez **Settings → Pages → Build and deployment → Source → GitHub Actions**. Pour le premier déploiement, allez dans **Actions → CI → Run workflow**, sélectionnez `main` et cochez **Déployer le guide et la démo sur GitHub Pages depuis main**. Une fois la source configurée, la CI déploie automatiquement les modifications intégrées à `main`. Ouvrez l’URL fournie par le job de déploiement dans une fenêtre privée et rejouez le parcours de la démo. Une offre GitHub compatible avec Pages est nécessaire pour publier depuis un dépôt privé. [Documentation GitHub Pages](https://docs.github.com/en/pages/getting-started-with-github-pages/using-custom-workflows-with-github-pages)

## Publication

Le manifeste npm identifie le paquet React `formesquisse-builder@0.2.0` sous licence MIT. Pour valider une PR, installez l’archive **paquet-npm** de sa CI dans une application React propre et rejouez les parcours de référence. [Validation de l’archive](validation-livraison.md)

Après fusion et accord de publication, créez le tag correspondant à la version du manifeste sur le commit de `main` validé par la CI. La version 0.1.0 est déjà publiée. Depuis le commit validé, vérifiez que la version est disponible et que le commit correspond à la tête distante avant de créer le tag.

```sh
git fetch origin main &&
version=$(node -p "require('./packages/builder/package.json').version") &&
test "$(git rev-parse HEAD)" = "$(git rev-parse origin/main)" &&
versions=$(npm view formesquisse-builder versions --json --registry=https://registry.npmjs.org/) &&
echo "$versions" | node -e 'if (JSON.parse(require("node:fs").readFileSync(0)).includes(process.argv[1])) process.exit(1)' "$version" &&
git tag -a "v$version" HEAD -m "formesquisse-builder $version" &&
git push origin "refs/tags/v$version" &&
gh workflow run publication-npm.yml --ref "v$version" -f publier=false
```

Le workflow **Publication npm** vérifie que le tag correspond à la tête de main et à une version inédite, puis compile le projet, crée l’archive, l’installe dans l’exemple React propre et exécute les tests Chromium et les parcours de compatibilité Firefox et WebKit. Le résumé contient le tag, le commit, le nom, la version et le SHA-256 de l’archive. Avec `publier=false`, récupérez le `.tgz` dans l’artefact de l’exécution réussie, nommé **paquet-npm-1** au premier essai. [Déclenchement manuel d’un workflow](https://cli.github.com/manual/gh_workflow_run)

### Configurer la publication de confiance

Dans **npmjs.com → formesquisse-builder → Settings → Trusted publishing**, ajoutez **GitHub Actions**. Renseignez `ChafikHadjAbdouRazack` comme propriétaire, `formesquisse-builder` comme dépôt et `publication-npm.yml` comme fichier de workflow. Laissez le champ d’environnement vide et activez **Allow npm publish**. Vérifiez que le rôle et les droits du workflow sont actifs dans le registre. [Publication de confiance npm](https://docs.npmjs.com/trusted-publishers/)

Pour chaque version stable validée, lancez le même workflow sur son tag avec `-f publier=true`. GitHub Actions transmet l’archive testée au job de publication, qui s’authentifie auprès de npm par OIDC.

### Vérification dans le registre

Relevez la version du tag approuvé sur [npm](https://www.npmjs.com/package/formesquisse-builder). Depuis la racine du dépôt sur ce tag, installez cette version exacte dans une copie propre de l’exemple React.

```sh
version=$(node -p "require('./packages/builder/package.json').version")
application=$(mktemp -d)
cp -R examples/react/src examples/react/{index.html,package.json,tsconfig.json,vite.config.ts} "$application/"
cd "$application"
npm view "formesquisse-builder@$version" version --registry=https://registry.npmjs.org/
npm install --save-exact "formesquisse-builder@$version" --registry=https://registry.npmjs.org/
npm run build
npm exec -- vite preview
```

Rejouez les [parcours de référence](validation-livraison.md) avec le paquet installé depuis le registre. Comparez le SHA-256 du fichier téléchargé au résumé du workflow qui a publié le paquet.

```sh
npm pack "formesquisse-builder@$version" --ignore-scripts --registry=https://registry.npmjs.org/
shasum -a 256 "formesquisse-builder-$version.tgz"
```

Une fois la publication confirmée, actualisez [le README](../README.md), le guide d’installation dans `docs/pages/installation.md`, la [référence React](api-react.md) et les [notes de version](notes-de-version.md). Après le déploiement, vérifiez le guide en navigation privée.
