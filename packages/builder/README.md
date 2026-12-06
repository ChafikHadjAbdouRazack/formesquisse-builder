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

L’application hôte peut fournir `document`, recevoir les changements avec `onChange` et afficher son état de sauvegarde avec `saveStatus`. `parseFormesquisseDocument` valide la structure d’un document JSON avant son chargement. L’onglet **Thème** enregistre le thème appliqué dans `document.formesquisseTheme` et peut l’exporter séparément au format SurveyJS `ITheme`.

Pour le rendu seul, passez `schema` et importez `formesquisse-builder/survey.css`. Le composant applique à ce formulaire le thème du schéma ou celui passé dans `theme`. `parseFormesquisseTheme` valide un fichier de thème autonome avant son utilisation.

[Guide d’intégration et compatibilité](https://github.com/ChafikHadjAbdouRazack/formesquisse-builder#intégration-react)

[Licence MIT](LICENSE)
