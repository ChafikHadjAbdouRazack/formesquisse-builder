# Livraison de Formesquisse Builder

Avant de publier, validez les [tests](../CONTRIBUTING.md#vérifications) et la [recette de l’archive](validation-livraison.md) sur le même commit. Mettez à jour le manifeste du paquet, la dépendance de la démo, le verrou npm, les exemples d’installation et les notes de version. Une publication npm est définitive.

## Préparer une ouverture séparée

- Gardez le dépôt de développement privé. Préparez une distribution à partir des fichiers suivis du commit validé avec `git archive`. Initialisez un dépôt neuf dans un dossier indépendant, configurez son adresse GitHub `noreply` et vérifiez qu’il contient un seul commit racine. Ne transférez ni ancien dossier `.git`, ni branches, tags, journaux ou artefacts de travail.
- Conservez l’adresse [ChafikHadjAbdouRazack/formesquisse-builder](https://github.com/ChafikHadjAbdouRazack/formesquisse-builder), le [site Pages](https://chafikhadjabdourazack.github.io/formesquisse-builder/) et le [nom npm](https://www.npmjs.com/package/formesquisse-builder). Les URL du dépôt et du site figurent dans le [manifeste du paquet](../packages/builder/package.json).
- Tant que le dépôt privé occupe cette adresse, gardez la copie indépendante hors ligne. Le passage au public exige une décision distincte sur l’emplacement de l’historique privé. Vérifiez la destination de chaque clone avant tout envoi. Ne publiez jamais le dépôt qui contient l’historique privé.
- Après le premier envoi autorisé et la première CI réussie du dépôt public, lancez `bash scripts/protect-repository.sh ChafikHadjAbdouRazack/formesquisse-builder` depuis son clone avec GitHub CLI authentifié en administrateur et `jq`. Le script ajoute les règles absentes et active le signalement privé sur une cible publique. Il ne change jamais la visibilité. Contrôlez les éventuelles règles préexistantes.
- Confirmez que les versions indiquées dans le README, le guide d’installation et la référence React correspondent au registre. Tant que la version candidate reste inédite, identifiez les fonctions réservées à cette version.
- Avant l’annonce, vérifiez **Settings → Rules → Rulesets** et le contrôle **Installation, types et compilation** sur une PR. Pour le [signalement privé](https://docs.github.com/en/code-security/how-tos/report-and-fix-vulnerabilities/configure-vulnerability-reporting/configure-for-a-repository), vérifiez **Settings → Advanced Security → Private vulnerability reporting**. Testez le [lien de signalement](../SECURITY.md) avec un compte sans droit d’administration, sans envoyer de rapport.
- Ouvrez les liens du README, les exemples JSON, le site et la démo sans session GitHub. Vérifiez **Essayer l’exemple Creator** et **Tester la coédition**.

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

Le workflow lit le nom et la version dans le [manifeste du paquet](../packages/builder/package.json). Pour préparer une nouvelle version, actualisez ce manifeste, la dépendance de la démo et le verrou npm dans la PR. Le numéro reste un choix du mainteneur.

### Vérification automatique

La CI des PR et de `main` simule la publication de l’archive après les tests. Si la version existe déjà sur npm, seule la simulation est ignorée. Le résumé indique le résultat et, pour une version inédite, le tag cible, le commit et le SHA-256 du fichier. Utilisez l’artefact **paquet-npm** pour la [recette manuelle](validation-livraison.md).

### Publier depuis main

1. Après fusion et accord de livraison, ouvrez [Actions → Publication npm](https://github.com/ChafikHadjAbdouRazack/formesquisse-builder/actions/workflows/publication-npm.yml) sur le dépôt configuré dans npm, puis **Run workflow**. Gardez **main** comme branche.
2. Cochez **Créer le tag et publier sur npm après vérification**, puis lancez le workflow. Laissez cette case décochée pour une simulation seule, sans écriture Git ni publication.
3. Retrouvez le résultat dans le résumé. L’artefact **paquet-npm-1** contient l’archive vérifiée lors de la première tentative.

Le workflow contrôle la version et le commit, compile la bibliothèque et le site, teste l’archive dans les applications externes, exécute Playwright puis simule la commande npm. Quand la publication est demandée, il crée ensuite le tag annoté correspondant, par exemple `v0.2.0`, et l’envoie sur GitHub. Le job npm contrôle l’empreinte de l’archive, le tag distant et la tête de `main` avant de publier ce même fichier par OIDC.

**Reprise** — Une nouvelle exécution sur le même commit réutilise le tag existant. Si npm refuse la publication, vérifiez d’abord le registre et la configuration de confiance. Si le tag pointe ailleurs, le workflow s’arrête sans le déplacer. Si `main` a avancé, vérifiez la nouvelle révision et choisissez un numéro libre si nécessaire. Le lancement depuis un tag existant reste accepté pour la version attendue à la tête de `main`.

### Configurer la publication de confiance

Dans **npmjs.com → formesquisse-builder → Settings → Trusted publishing**, vérifiez le propriétaire `ChafikHadjAbdouRazack` et le dépôt de livraison `formesquisse-builder`, avec `publication-npm.yml` comme fichier de workflow. Laissez le champ d’environnement vide et activez **Allow npm publish**. Vérifiez que le rôle et les droits du workflow sont actifs dans le registre. [Publication de confiance npm](https://docs.npmjs.com/trusted-publishers/)

Les règles du dépôt doivent autoriser la création des tags de version par GitHub Actions. Seul le job de création du tag demande `contents: write`. Le job de publication utilise `id-token: write` pour npm. Une simulation réussie ne vérifie pas ces deux autorisations.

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
