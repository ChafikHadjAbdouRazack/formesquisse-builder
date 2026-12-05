# Formesquisse Builder

Formesquisse Builder est un éditeur de formulaires open source pour React. La démo Vite permet de créer plusieurs pages, d’y ajouter des questions et de les déplacer. Elle propose aussi un exemple SurveyJS en français.

## Démarrage

Installez Node.js 24 avec npm. Si vous utilisez nvm, `nvm install` sélectionne la version indiquée dans `.nvmrc`. Depuis la racine d’un clone, exécutez les commandes suivantes.

```sh
npm ci
npm run dev
```

Ouvrez l’adresse affichée par Vite. L’éditeur s’ouvre sur **Page 1**. Arrêtez le serveur avec Ctrl+C.

## Tester l’éditeur

1. Dans **Types de questions**, cliquez sur **Texte**. La question apparaît au centre et son panneau **Propriétés** s’ouvre.
2. Saisissez « Nom complet » dans **Libellé** et cochez **Réponse obligatoire**. Le titre et l’astérisque apparaissent sur la question.
3. Ajoutez un **Choix unique**. Saisissez « Statut » dans **Libellé**, puis « Particulier » et « Entreprise » dans les deux options. Les trois libellés se mettent à jour au centre.
4. Sélectionnez à nouveau **Nom complet**. Les propriétés saisies réapparaissent. Essayez d’attribuer `question_2` à son **Nom technique**. L’éditeur signale le doublon et conserve son dernier nom valide.

## Déplacer une question entre deux pages

1. Après avoir ajouté **Nom complet** puis **Statut** sur **Page 1**, cliquez sur **Modifier la page** et saisissez « Coordonnées » dans **Titre de la page**. Ajoutez une page et nommez-la « Projet ».
2. Revenez sur **Coordonnées**. Faites glisser **Nom complet** par sa poignée sur le bouton de la page **Projet**. La page **Projet** s’ouvre et la question reste sélectionnée.
3. Au clavier, choisissez **Coordonnées** dans **Page de destination**, puis activez **Déplacer**. La question revient en fin de liste. Activez **Monter** pour la replacer devant **Statut**.

## Tester le formulaire SurveyJS

Depuis l’éditeur, cliquez sur **Tester le formulaire SurveyJS** pour ouvrir l’exemple sur **Vos coordonnées**.

1. Laissez **Nom complet** vide et cliquez sur **Suivant**. Vous restez sur **Vos coordonnées** et le message « La réponse à cette question est obligatoire. » s’affiche.
2. Saisissez `Amina Dossou` et cliquez sur **Suivant** pour ouvrir **Préférence de contact**.
3. Choisissez **Non** à la question **Souhaitez-vous être rappelé ?**. Le champ **Numéro de téléphone** est masqué. Choisissez **Oui** et vérifiez que le champ apparaît.
4. Cliquez sur **Terminer** en laissant le numéro vide. Le formulaire signale que **Numéro de téléphone** est obligatoire. Saisissez `+229 01 23 45 67 89` et cliquez à nouveau sur **Terminer**. La confirmation « Merci d'avoir répondu au questionnaire ! » s’affiche.
5. Rechargez la démo et revenez à la deuxième page. Choisissez **Oui**, puis **Non**. Le champ disparaît et **Terminer** mène à la confirmation.

## Vérifications

```sh
npm run check
npm run build
npm run preview
```

La première commande vérifie les types du paquet et de la démo. La compilation génère le JavaScript et les déclarations TypeScript dans `packages/builder/dist/`, puis utilise ce paquet compilé pour produire la démo dans `apps/demo/dist/`. La dernière commande sert cette version compilée à l’adresse affichée par Vite. GitHub Actions lance l’installation, la vérification des types et la compilation sur chaque PR vers `main`.

## Structure

- `packages/builder` exporte le composant React `FormesquisseBuilder`.
- `apps/demo` fournit le schéma de démonstration dans `src/contact-survey.json` et importe le composant via le workspace npm.

## Intégration React

Importez `formesquisse-builder/editor.css` et montez `<FormesquisseBuilder />` pour ouvrir un brouillon vide.

Pour afficher un formulaire SurveyJS interactif, importez `formesquisse-builder/survey.css` et passez le schéma JSON à `FormesquisseBuilder`. Gardez le même objet `schema` pendant la saisie. Le remplacer redémarre le formulaire. [Documentation des schémas SurveyJS](https://surveyjs.io/form-library/documentation/get-started-react#create-a-model)

```tsx
import { FormesquisseBuilder } from 'formesquisse-builder';
import 'formesquisse-builder/survey.css';
import schema from './contact-survey.json';

export function Apercu() {
  return <FormesquisseBuilder schema={schema} />;
}
```

Le projet est distribué sous [licence MIT](LICENSE).
