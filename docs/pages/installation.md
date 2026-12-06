## Installer dans un projet React

L’éditeur requiert React et React DOM 19. Dans une application avec rendu serveur, montez le composant côté client.

Si vous avez accès au dépôt, téléchargez l’artefact **paquet-npm** d’une exécution réussie de la CI. Décompressez-le et installez le fichier `.tgz` depuis votre application React. [Exécutions de la CI](https://github.com/ChafikHadjAbdouRazack/formesquisse-builder/actions/workflows/ci.yml)

```sh
npm install ./formesquisse-builder-0.1.0.tgz
```

Après publication du paquet sur npm, utilisez `npm install formesquisse-builder`.

Importez les styles de l’éditeur et ajoutez le composant à votre application.

```tsx
import { FormesquisseBuilder } from 'formesquisse-builder';
import 'formesquisse-builder/editor.css';

export function Editeur() {
  return <FormesquisseBuilder />;
}
```

Pour raccorder la sauvegarde à votre application ou afficher un formulaire existant, consultez la [référence de l’API React](./api/).

## Essayer la démo

1. Ouvrez la [démo React](./demo/), puis ajoutez une question **Texte** depuis **Types de questions**.
2. Saisissez « Nom complet » dans **Libellé**. Ouvrez **Aperçu** pour tester le champ, puis revenez à l’éditeur.
3. Cliquez sur **Exporter le JSON**. Importez ce fichier avec **Importer le JSON**, confirmez avec **Remplacer le brouillon** et retrouvez la question en aperçu.

Le navigateur conserve le brouillon après actualisation. Vous pouvez aussi importer le [formulaire Demande de devis](./exemples/demande-de-devis.json) pour essayer un formulaire à deux pages avec une condition d’affichage.
