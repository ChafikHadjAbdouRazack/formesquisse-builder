# Formesquisse Builder

Éditeur visuel React en français et en anglais pour créer des formulaires multipages, définir des conditions et des déclencheurs, tester le rendu et échanger le document SurveyJS en JSON.

```sh
npm install formesquisse-builder
```

Le paquet requiert React et React DOM 19. Il fournit des modules ESM, des déclarations TypeScript et les styles de l’éditeur. Avec un rendu serveur, chargez le module dans un effet côté client après hydratation. [Matrice et exemple SSR](https://github.com/ChafikHadjAbdouRazack/formesquisse-builder#compatibilité-react-et-navigateurs)

```tsx
import { FormesquisseBuilder } from 'formesquisse-builder';
import 'formesquisse-builder/editor.css';

export function Editeur() {
  return <FormesquisseBuilder />;
}
```

L’application hôte peut fournir `document`, recevoir les changements avec `onChange` et afficher son état de sauvegarde avec `saveStatus`. `parseFormesquisseDocument` valide la structure d’un document JSON avant son chargement. L’onglet **Thème** enregistre le thème appliqué dans `document.formesquisseTheme` et peut l’exporter séparément au format SurveyJS `ITheme`.

La prop `configuration` permet de choisir les onglets, les types de la palette et les propriétés visibles dans le concepteur. L’application peut fournir des modèles de champs ou passer l’éditeur en lecture seule. [Configuration et exemple React](https://github.com/ChafikHadjAbdouRazack/formesquisse-builder#configuration-de-lintégrateur)

`configuration.jsonEditor` accepte un composant React typé avec `FormesquisseJsonEditorProps` pour personnaliser la zone de saisie JSON. Formesquisse gère les diagnostics, l’application au brouillon et l’historique. [Contrat et exemple CodeMirror](https://github.com/ChafikHadjAbdouRazack/formesquisse-builder#remplacer-la-zone-de-saisie-json)

Pour adapter une instance, passez `configuration={{ locale: 'en', messages: { 'Aperçu': 'Test this form' }, direction: 'rtl', appearance: { accentColor: '#632bb0' } }}`. Le dictionnaire utilise les textes sources français comme clés. Le questionnaire conserve sa langue, ses traductions et son thème. [Langue et apparence de l’éditeur](https://github.com/ChafikHadjAbdouRazack/formesquisse-builder#langue-et-apparence-de-léditeur)

Avec `configuration.extensions` et le type `FormesquisseExtensions`, ajoutez des onglets et des actions, validez les modifications avant leur inscription dans l’historique et observez la sélection et le modèle d’aperçu. [Onglets, actions et événements](https://github.com/ChafikHadjAbdouRazack/formesquisse-builder#onglets-actions-et-événements)

Pour le rendu seul, passez `schema` et importez `formesquisse-builder/survey.css`. Le composant applique à ce formulaire le thème du schéma ou celui passé dans `theme`. `parseFormesquisseTheme` valide un fichier de thème autonome avant son utilisation.

[Guide d’intégration et compatibilité](https://github.com/ChafikHadjAbdouRazack/formesquisse-builder#intégration-react)

[Licence MIT](LICENSE)

Avec `FormesquissePresetEditor`, modifiez, exportez et importez les réglages d’interface indépendamment du document. Utilisez `createFormesquissePreset()` pour initialiser le profil, `parseFormesquissePreset(texte)` pour lire un fichier et `configurationFromPreset(profil, configurationHôte)` pour appliquer les restrictions locales. [Exemple React et format JSON](https://github.com/ChafikHadjAbdouRazack/formesquisse-builder#préréglages-dinterface)

### Sauvegarde gérée par l’éditeur

Passez `persistence={{ saveDocument, saveTheme, autoSaveDelay: 600, onError }}` pour afficher les commandes de sauvegarde. Omettez `autoSaveDelay` pour le mode manuel et `saveTheme` pour conserver le thème dans le document. Chaque fonction de sauvegarde reçoit une copie de la valeur et un contexte `{ target, revision, signal }`. Retournez une promesse qui rejette en cas d’échec. Avec `saveTheme`, la suppression du thème transmet `undefined`. Le document complet reste disponible dans `onChange`. En présence de `persistence`, l’éditeur gère lui-même l’affichage et ignore `saveStatus`.

### Soumission publique

En mode `schema`, fournissez `onSubmit={envoyer}` avec le type `FormesquisseSubmitHandler`. La fonction asynchrone reçoit `(reponses, { submissionId })`. Rejetez la promesse sur une erreur HTTP ou réseau pour proposer **Réessayer** avec les mêmes données, références de pièces et clé d’idempotence. L’aperçu interne reste local. [Exemple POST JSON](https://github.com/ChafikHadjAbdouRazack/formesquisse-builder#soumission-des-réponses-à-une-api)

### Destination des réponses

Passez `destinations={[{ id: 'api-a', label: 'API A' }]}` à l’éditeur et au rendu public. **Réglages → Destination des réponses** enregistre `formesquisseDestinationId` dans le document transmis par `onChange`. Au rendu public, résolvez `onSubmit(reponses, { destinationId, submissionId })` vers une API autorisée. Les destinations inconnues ou désactivées sont bloquées sans repli. [Exemple d’intégration](https://github.com/ChafikHadjAbdouRazack/formesquisse-builder#destination-des-réponses)

### Collaboration

Avec `createFormesquisseCollaboration`, reliez le document contrôlé à un transport fourni par votre application. Appelez `edit(document)` sur les changements locaux et `sync()` à la reconnexion ou sur notification. Consultez `takeConflicts()` pour signaler les propriétés écartées. La révision partagée est indépendante de la sauvegarde durable. [Contrat, exemple et règles de reprise](https://github.com/ChafikHadjAbdouRazack/formesquisse-builder#contrat-de-collaboration)
