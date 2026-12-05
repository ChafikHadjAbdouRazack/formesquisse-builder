# Formesquisse Builder

Formesquisse Builder est un projet d’éditeur de formulaires open source pour React. La démo Vite affiche un formulaire de deux pages en français à partir d’un schéma JSON SurveyJS.

## Démarrage

Installez Node.js 24 avec npm. Si vous utilisez nvm, `nvm install` sélectionne la version indiquée dans `.nvmrc`. Depuis la racine d’un clone, exécutez les commandes suivantes.

```sh
npm ci
npm run dev
```

Ouvrez l’adresse affichée par Vite. La démo s’ouvre sur **Vos coordonnées**. Arrêtez le serveur avec Ctrl+C.

## Tester le formulaire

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

Importez la feuille de styles et passez le schéma JSON à `FormesquisseBuilder`. Gardez le même objet `schema` pendant la saisie. Le remplacer redémarre le formulaire. [Documentation des schémas SurveyJS](https://surveyjs.io/form-library/documentation/get-started-react#create-a-model)

```tsx
import { FormesquisseBuilder } from 'formesquisse-builder';
import 'formesquisse-builder/survey.css';
import schema from './contact-survey.json';

export function Apercu() {
  return <FormesquisseBuilder schema={schema} />;
}
```

Le projet est distribué sous [licence MIT](LICENSE).
