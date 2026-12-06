# Formesquisse Builder

Éditeur visuel React en français pour créer des formulaires multipages, définir des conditions et des déclencheurs, tester le rendu et échanger le document SurveyJS en JSON.

```sh
npm install formesquisse-builder
```

Le paquet requiert React et React DOM 19. Il fournit des modules ESM, des déclarations TypeScript et les styles de l’éditeur.

```tsx
import { FormesquisseBuilder } from 'formesquisse-builder';
import 'formesquisse-builder/editor.css';

export function Editeur() {
  return <FormesquisseBuilder />;
}
```

L’application hôte peut fournir `document`, recevoir les changements avec `onChange` et afficher son état de sauvegarde avec `saveStatus`. `parseFormesquisseDocument` valide la structure d’un document JSON avant son chargement. Pour le rendu seul, passez `schema` et importez `formesquisse-builder/survey.css`.

[Guide d’intégration et compatibilité](https://github.com/ChafikHadjAbdouRazack/formesquisse-builder#intégration-react)

[Licence MIT](LICENSE)
