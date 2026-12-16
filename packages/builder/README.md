# Formesquisse Builder

Éditeur visuel de formulaires pour React 19 et TypeScript. Concevez des questionnaires multipages, des règles conditionnelles et des formulaires multilingues au format JSON SurveyJS.

[Démo](https://chafikhadjabdourazack.github.io/formesquisse-builder/demo/) · [Concevoir un formulaire](https://chafikhadjabdourazack.github.io/formesquisse-builder/guide/) · [Documentation](https://chafikhadjabdourazack.github.io/formesquisse-builder/) · [API React](https://chafikhadjabdourazack.github.io/formesquisse-builder/api/)

## Installation

Dans une application React avec React DOM 19, installez le paquet et importez les styles de l’éditeur.

```sh
npm install formesquisse-builder
```

```tsx
import { FormesquisseBuilder } from 'formesquisse-builder';
import 'formesquisse-builder/editor.css';

export function Editeur() {
  return <FormesquisseBuilder />;
}
```

## Intégration React

- **Édition** — Passez la définition dans `document` et conservez les changements reçus par `onChange`. Utilisez `parseFormesquisseDocument` pour lire une définition JSON.
- **Rendu** — Passez la définition dans `schema`. Une page de réponse seule peut importer uniquement `formesquisse-builder/survey.css`. Gardez le schéma et le thème stables pendant la saisie.
- **Collecte** — Avec `onSubmit`, transmettez les réponses à votre API après validation. En cas d’échec, la relance conserve les réponses et l’identifiant de soumission.
- **Personnalisation** — Adaptez la palette, la langue, les propriétés et les actions avec `configuration`. Connectez votre stockage avec `persistence`.
- **Rendu serveur** — Chargez le composant côté client après hydratation.

## Concevoir et coéditer en 0.3.0

Déposez **Date** dans un panneau ou choisissez **Insérer à…** au clavier. Dans **Propriétés**, recherchez `isRequired` puis appuyez sur Entrée pour atteindre **Réponse obligatoire**. La carte permet aussi de modifier le libellé. Échap annule la saisie.

Le transport historique `read` et `commit` reste utilisable. Pour fusionner les déplacements avec les modifications de texte, créez les identités avec `createFormesquisseStructure` et conservez ensemble la révision, le document et la structure. L’application fournit le transport, les droits et le stockage de reprise facultatif. Les identités de session restent hors du JSON du formulaire.

Si vous reprenez des formulaires créés en 0.2.0, [contrôlez les URL des listes distantes](https://chafikhadjabdourazack.github.io/formesquisse-builder/guide/#contrôler-les-choix-distants) après copie ou renommage. Les documents existants ne sont pas réécrits automatiquement.

[Compatibilité JSON](https://chafikhadjabdourazack.github.io/formesquisse-builder/compatibilite/) · [Code source](https://github.com/ChafikHadjAbdouRazack/formesquisse-builder) · [Licence MIT](https://chafikhadjabdourazack.github.io/formesquisse-builder/licence.txt) · [Signaler une faille](https://chafikhadjabdourazack.github.io/formesquisse-builder/securite/)
