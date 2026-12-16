## Installation

Le paquet fournit un module ESM, les déclarations TypeScript et les styles. Utilisez les mêmes versions de React et React DOM 19.

```sh
npm install formesquisse-builder
```

La [version 0.2.1 sur npm](https://www.npmjs.com/package/formesquisse-builder/v/0.2.1) inclut la soumission par API, les extensions et le premier contrat de coédition. La commande ci-dessus installe la dernière version publiée.

La démo et la référence suivent la branche du projet. Pour essayer la recherche de propriétés ou les sessions distantes de la 0.3.0 en préparation, suivez la [recette de l’archive](https://github.com/ChafikHadjAbdouRazack/formesquisse-builder/blob/main/docs/validation-livraison.md).

En 0.2.0, contrôlez les [listes de choix distantes](./guide/#contrôler-les-choix-distants) après avoir dupliqué une page, renommé ou supprimé un champ.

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
