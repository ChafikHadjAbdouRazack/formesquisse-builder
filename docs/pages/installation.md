## Installation

Le paquet fournit un module ESM, les déclarations TypeScript et les styles. Utilisez les mêmes versions de React et React DOM 19.

```sh
npm install formesquisse-builder
```

**Version publiée — 0.1.0.** L’exemple ci-dessous fonctionne avec cette version. La documentation de la branche présente aussi la **0.2.0 en préparation**, dont la soumission par API, les extensions et la coédition. Pour les essayer, ouvrez la [démo](./demo/) ou, avec accès au dépôt, utilisez [l’archive candidate](https://github.com/ChafikHadjAbdouRazack/formesquisse-builder/blob/main/docs/validation-livraison.md).

## Monter l’éditeur

```tsx
import { FormesquisseBuilder } from 'formesquisse-builder';
import 'formesquisse-builder/editor.css';

export function Editeur() {
  return <FormesquisseBuilder />;
}
```

L’éditeur ouvre une première page vide. Avec un rendu serveur, montez-le côté client après hydratation. Pour conserver le brouillon, fournissez `document` et enregistrez la définition reçue par `onChange`.

## Choisir votre parcours

- [Créer une demande de devis](./guide/) et tester ses conditions sur mobile.
- [Consulter la référence React](./api/) pour connecter la sauvegarde, les fichiers et les réponses.
- [Vérifier la compatibilité JSON](./compatibilite/) avant d’importer un formulaire SurveyJS existant.

Dans la [démo](./demo/), les brouillons restent dans le navigateur. Les destinations de collecte sont simulées. Utilisez des données fictives.
