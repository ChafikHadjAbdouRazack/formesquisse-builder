# Formesquisse Builder

Formesquisse Builder est un projet d’éditeur de formulaires open source pour React. Le socle comprend le paquet TypeScript `formesquisse-builder` et une démo Vite en français qui affiche son premier composant.

## Démarrage

Installez Node.js 24 avec npm. Si vous utilisez nvm, `nvm install` sélectionne la version indiquée dans `.nvmrc`. Depuis la racine d’un clone, exécutez les commandes suivantes.

```sh
npm ci
npm run dev
```

Ouvrez l’adresse affichée par Vite. La page affiche « Formesquisse Builder », le titre « Éditeur de formulaires » et l’état vide en français. Arrêtez le serveur avec Ctrl+C.

## Vérifications

```sh
npm run check
npm run build
npm run preview
```

La première commande vérifie les types du paquet et de la démo. La compilation génère le JavaScript et les déclarations TypeScript dans `packages/builder/dist/`, puis utilise ce paquet compilé pour produire la démo dans `apps/demo/dist/`. La dernière commande sert cette version compilée à l’adresse affichée par Vite. GitHub Actions lance l’installation, la vérification des types et la compilation sur chaque PR vers `main`.

## Structure

- `packages/builder` exporte le composant React `FormesquisseBuilder`.
- `apps/demo` importe le composant via le workspace npm. Le serveur de développement recharge ses sources pendant les modifications.

Le projet est distribué sous [licence MIT](LICENSE).
