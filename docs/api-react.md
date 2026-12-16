# Référence React

Cette référence décrit la **0.3.0 en préparation**. La [version 0.2.1 publiée sur npm](https://www.npmjs.com/package/formesquisse-builder/v/0.2.1) propose le transport de documents complets. Les sessions avec abonnement, les identités de structure, la reprise et l’historique partagé nécessitent [l’archive de la branche](validation-livraison.md). Consultez le [guide d’installation](../README.md#installation) et les [précautions concernant les choix distants](guide.md#contrôler-les-choix-distants).

| Besoin | Référence |
| --- | --- |
| Monter l’éditeur, suivre le document | [Composant React](#api) · [Navigateurs et SSR](#compatibilité-react-et-navigateurs) |
| Enregistrer | [Sauvegarde](#sauvegarde-manuelle-et-automatique) · [Collaboration](#contrat-de-collaboration) |
| Afficher le questionnaire | [Rendu](#rendu-du-formulaire) · [Soumission](#soumission-des-réponses-à-une-api) · [Destination](#destination-des-réponses) |
| Gérer les pièces jointes | [Fichiers et signatures](#fichiers-et-signatures-dans-lapplication-hôte) |
| Personnaliser | [Configuration](#configuration-de-lintégrateur) · [Palette](#palette-et-types-personnalisés) · [Extensions](#onglets-actions-et-événements) |
| Échanger des données | [Thème](#format-du-thème) · [Traductions](#formats-json-et-csv) · [Compatibilité](compatibilite-json.md) |

## API

Importez `formesquisse-builder/editor.css` et montez `<FormesquisseBuilder />` pour ouvrir un brouillon vide. Le paquet exporte aussi les types `FormesquisseBuilderProps`, `FormesquisseDocument` et `FormesquisseSaveStatus`.

Pour intégrer la sauvegarde, fournissez le document SurveyJS courant dans `document`. Le composant appelle `onChange` après les modifications dans le concepteur, les imports confirmés, l’application du JSON et les actions **Annuler** ou **Rétablir**. Reportez le document reçu dans l’état React de l’application, puis reliez-le à sa sauvegarde. Fournir un document différent du brouillon courant démarre un nouvel historique. `parseFormesquisseDocument(texte)` vérifie la structure d’un document reçu sous forme de texte JSON.

L’application pilote `saveStatus` avec `{ state: 'saving' }` pendant l’enregistrement, `{ state: 'saved' }` après réussite ou `{ state: 'error', onRetry }` en cas d’échec. Le bouton **Réessayer** appelle `onRetry` pour enregistrer le brouillon courant. Un `message` facultatif permet de préciser l’erreur. Omettez `saveStatus` si l’application affiche la sauvegarde ailleurs.

```tsx
import { FormesquisseBuilder } from 'formesquisse-builder';
import type { FormesquisseDocument, FormesquisseSaveStatus } from 'formesquisse-builder';
import 'formesquisse-builder/editor.css';

export function Editeur({ document, onChange, saveStatus }: {
  document?: FormesquisseDocument;
  onChange: (document: FormesquisseDocument) => void;
  saveStatus?: FormesquisseSaveStatus;
}) {
  return <FormesquisseBuilder document={document} onChange={onChange} saveStatus={saveStatus} />;
}
```

## Sauvegarde manuelle et automatique

Avec `persistence`, l’éditeur affiche ses propres commandes et états de sauvegarde. Omettez cette propriété pour continuer à piloter `saveStatus`. Le chargement initial ne déclenche aucun envoi. En lecture seule, les commandes et l’envoi automatique sont suspendus.

```tsx
import type { FormesquissePersistence } from 'formesquisse-builder';

const persistence: FormesquissePersistence = {
  autoSaveDelay: 600,
  async saveDocument(document, { signal }) {
    const response = await fetch('/api/brouillon', {
      method: 'PUT', signal, headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(document),
    });
    if (!response.ok) throw new Error('Enregistrement refusé');
  },
  onError(error, { target, revision }) {
    console.error(target, revision, error);
  },
};
```

Passez `persistence={persistence}` au composant. Omettez `autoSaveDelay` pour enregistrer uniquement sur commande. Sinon, indiquez le délai en millisecondes après la dernière modification. Le bouton permet aussi d’enregistrer immédiatement. En cas d’échec, **Réessayer** envoie la version courante.

Par défaut, `saveDocument` reçoit le document complet. Ajoutez `saveTheme(theme, contexte)` pour extraire uniquement `formesquisseTheme` de cette copie et enregistrer le thème indépendamment. La réinitialisation transmet `undefined`. Reconstituez le document complet au chargement. Les exports et `onChange` conservent le thème.

Les deux fonctions peuvent être synchrones ou retourner une promesse. Le contexte `FormesquisseSaveContext` précise la cible (`document` ou `theme`), le numéro d’envoi `revision` propre à la cible et à l’instance, et un `AbortSignal`. Une nouvelle modification de la même cible ou le démontage annule le signal. L’éditeur ignore les réponses obsolètes, y compris pour `onError`. Un serveur peut déjà avoir reçu la requête. Prévoyez un contrôle de version côté stockage pour empêcher une ancienne écriture de remplacer la dernière.

Dans la [démo de sauvegarde](../apps/demo/src/save-demo.tsx), lancez `npm run dev` et ajoutez `?mode=sauvegarde` à l’adresse affichée. Le stockage local de test est indépendant du brouillon habituel. Les cases d’échec et de retard s’appliquent au prochain envoi uniquement.

## Rendu du formulaire

Depuis la version 0.2.0, donnez un titre au formulaire avec `publicHeading="Inscription"` ou passez `publicHeading={null}` si la page possède déjà son propre titre. Pour `locale: "en"`, le titre par défaut et les messages d’envoi sont en anglais. Les autres langues utilisent le français pour ces messages.

Pour afficher un formulaire SurveyJS interactif, importez `formesquisse-builder/survey.css` et passez le schéma JSON à `FormesquisseBuilder`. Gardez le même objet `schema` pendant la saisie. Le remplacer redémarre le formulaire. [Documentation des schémas SurveyJS](https://surveyjs.io/form-library/documentation/get-started-react#create-a-model)

```tsx
import { FormesquisseBuilder } from 'formesquisse-builder';
import 'formesquisse-builder/survey.css';
import schema from './contact-survey.json';

export function Apercu() {
  return <FormesquisseBuilder schema={schema} />;
}
```

En mode `schema`, le composant lit `formesquisseTheme` dans un document exporté. Pour afficher un thème fourni à part, passez `theme={parseFormesquisseTheme(texte)}`. Ce thème prend la priorité sur celui du document et s’applique à cette instance du formulaire. Le type `FormesquisseTheme` correspond à `ITheme`. Dans une intégration SurveyJS directe, passez le fichier de thème à `model.applyTheme(theme)`. [Thèmes SurveyJS](https://surveyjs.io/documentation/themes-and-custom-styles)

Le rendu `schema` suit la propriété `locale` du document et les traductions qu’il contient. Le sélecteur de langue de l’aperçu intégré permet de tester les autres langues tout en conservant les réponses de test. [Formats JSON et CSV](#formats-json-et-csv)

### Soumission des réponses à une API

En mode `schema`, passez `onSubmit` pour recevoir les réponses finales après validation et calculs. L’application choisit l’URL et l’authentification. L’exemple utilise la session de même origine. Traitez les erreurs HTTP explicitement, car `fetch` peut résoudre sa promesse malgré un refus du serveur.

```tsx
import { FormesquisseBuilder, type FormesquisseSubmitHandler } from 'formesquisse-builder';
import 'formesquisse-builder/survey.css';
import schema from './contact-survey.json';

const envoyer: FormesquisseSubmitHandler = async (reponses, { submissionId }) => {
  const resultat = await fetch('/api/reponses', {
    method: 'POST',
    credentials: 'same-origin',
    headers: { 'Content-Type': 'application/json', 'Idempotency-Key': submissionId },
    body: JSON.stringify(reponses),
  });
  if (!resultat.ok) throw new Error('Soumission refusée');
};

export function Contact() {
  return <FormesquisseBuilder schema={schema} onSubmit={envoyer} />;
}
```

Pendant **Envoi en cours**, le formulaire ne peut plus être soumis. Une promesse résolue déclenche la confirmation et la redirection éventuelle. Une exception ou une promesse rejetée affiche une alerte et place le focus sur **Réessayer**. Chaque relance utilise le gestionnaire initial, une copie des mêmes réponses et le même `submissionId`. Avec le stockage hôte, activez `waitForUpload` pour attendre les références des pièces. La relance ne téléverse aucun fichier.

L’API peut mémoriser la clé d’idempotence pour le répondant et le formulaire concernés et restituer le résultat d’un envoi déjà traité. Cela évite un doublon si la réponse réseau se perd après enregistrement. L’instantané et la clé restent en mémoire jusqu’au démontage ou au remplacement du formulaire. Gardez les objets de schéma et de thème stables pendant l’envoi. L’application doit gérer elle-même les délais d’attente réseau.

Avec `onSubmit`, le gestionnaire remplace l’envoi natif `surveyPostId`. Sans gestionnaire, SurveyJS conserve son fonctionnement habituel. L’aperçu interne ignore `onSubmit`. [Recette sur le paquet installé](validation-livraison.md#soumission-api-du-formulaire-public)

### Destination des réponses

L’intégrateur fournit la même liste `destinations` à l’éditeur et au composant public. Dans **Réglages → Destination des réponses → Point de collecte**, l’auteur choisit un libellé ou **Aucune destination sélectionnée**. Chaque entrée de type `FormesquisseDestination` possède un `id` texte stable et unique, un `label` et, éventuellement, `disabled: true`.

```tsx
import { FormesquisseBuilder, type FormesquisseDocument, type FormesquisseSubmitHandler } from 'formesquisse-builder';

const destinations = [{ id: 'api-a', label: 'API A' }, { id: 'api-b', label: 'API B' }];
const chemins = new Map([['api-a', '/collecte/a'], ['api-b', '/collecte/b']]);

export function EditeurCollecte({ document, sauvegarder }: {
  document: FormesquisseDocument;
  sauvegarder: (document: FormesquisseDocument) => void;
}) {
  return <FormesquisseBuilder document={document} destinations={destinations} onChange={sauvegarder} />;
}

const collecter: FormesquisseSubmitHandler = async (reponses, { destinationId, submissionId }) => {
  const chemin = destinationId === undefined ? '/api/reponses' : chemins.get(destinationId);
  if (!chemin) throw new Error('Destination indisponible');
  const resultat = await fetch(chemin, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', 'Idempotency-Key': submissionId },
    body: JSON.stringify(reponses),
  });
  if (!resultat.ok) throw new Error('Soumission refusée');
};

export function FormulairePublic({ document }: { document: FormesquisseDocument }) {
  return <FormesquisseBuilder schema={document} destinations={destinations} onSubmit={collecter} />;
}
```

`onChange`, la sauvegarde et **Exporter le JSON** conservent uniquement `formesquisseDestinationId` pour ce choix. Le retrait supprime la clé. **Exporter pour Creator** exclut les métadonnées Formesquisse. L’aperçu interne ne sollicite aucune destination.

Une destination inconnue ou désactivée reste dans le document avec un avertissement. L’auteur peut la remplacer ou la retirer. Au rendu public, un identifiant absent de la liste, désactivé ou dupliqué, ou l’absence de gestionnaire pour une destination sélectionnée, bloque l’envoi sans repli. La disponibilité est vérifiée à nouveau à chaque relance. Sans identifiant, le comportement antérieur est conservé, avec ou sans gestionnaire.

Utilisez des identifiants opaques. Résolvez-les vers des chemins autorisés par l’application et vérifiez côté serveur les droits et la destination pour ce formulaire. Conservez les URL privées et les secrets côté serveur. [Recette avec deux API de test](validation-livraison.md#destination-des-réponses)

## Fichiers et signatures dans l’application hôte

**Contenu dans les réponses** correspond à `storeDataAsText: true`, la valeur par défaut de SurveyJS. Un champ fichier produit un tableau d’objets `{ name, type, content }` avec le contenu encodé dans `content`. Une signature produit une URL `data:` dans le format choisi. **Application hôte** correspond à `storeDataAsText: false`. Le champ fichier conserve le même tableau, avec les identifiants ou liens fournis par l’hôte dans `content`. La signature contient uniquement l’identifiant ou le lien. Pour une signature stockée par l’hôte, SurveyJS déclenche le dépôt lorsque le répondant quitte le pavé. [API fichier](https://surveyjs.io/form-library/documentation/api-reference/file-model) · [API signature](https://surveyjs.io/form-library/documentation/api-reference/signature-pad-model)

En mode `schema`, passez `attachmentHandlers` au composant avec les gestionnaires SurveyJS ci-dessous. À partir de la version 0.2.0, le renouvellement de ces fonctions conserve le modèle et les réponses en cours. En 0.1.0, gardez des fonctions stables. **Attendre la fin du téléversement** (`waitForUpload`) bloque la progression pendant l’envoi. Le passage au stockage hôte l’active si le réglage était absent du JSON. Le stockage et la durée de vie des pièces sont gérés par l’application. Validez côté serveur le type réel, la taille et l’accès aux fichiers. Le filtre du sélecteur sert à orienter le choix dans le navigateur. [Événements SurveyJS](https://surveyjs.io/form-library/documentation/api-reference/survey-data-model#onUploadFiles)

| Gestionnaire | Contrat |
| --- | --- |
| `onUploadFiles` | Recevez `files: File[]`, le nom du champ et l’origine dans `sourceType`. Appelez `callback([{ file, content }])` avec les fichiers d’origine et leurs identifiants ou liens. Signalez un échec avec `callback('error', message)`. Pour une réussite partielle, passez les réussites et un tableau de messages en deuxième argument. |
| `onDownloadFile` | Si `content` est un identifiant, résolvez-le et appelez `callback('success', urlData)` pour afficher la pièce. Pour une signature, fournissez l’image encodée en URL `data:`. Sans gestionnaire, SurveyJS essaie d’afficher le lien fourni au dépôt. |
| `onClearFiles` | `fileName` désigne le fichier à retirer. Avec `fileName` à `null`, traitez toutes les pièces de `value`. Cette valeur est un tableau pour les fichiers, un identifiant pour une signature stockée par l’hôte, ou une valeur vide au début d’un remplacement. Acquittez l’opération avec `callback('success', value)` ou signalez l’échec avec `callback('error', message)`. |

Dans cet exemple, l’application fournit `deposer`, `lire` et `retirer`. `deposer` reçoit les fichiers et renvoie le tableau `{ file, content }`. `lire` résout une référence en URL `data:` et `retirer` traite la suppression des références de la saisie en cours. Les mêmes fonctions peuvent être enregistrées sur un `SurveyModel` dans une intégration SurveyJS directe.

```tsx
import { FormesquisseBuilder } from 'formesquisse-builder';
import type { FormesquisseAttachmentHandlers } from 'formesquisse-builder';
import 'formesquisse-builder/survey.css';
import schema from './dossier.json';
import { deposer, lire, retirer } from './stockage';

const attachmentHandlers: FormesquisseAttachmentHandlers = {
  async onUploadFiles(_, { files, name, sourceType, callback }) {
    try {
      callback(await deposer(files, { champ: name, origine: sourceType }));
    } catch {
      callback('error', 'Le téléversement a échoué.');
    }
  },
  async onDownloadFile(_, { content, callback }) {
    try {
      callback('success', await lire(content));
    } catch {
      callback('error', 'La pièce jointe est indisponible.');
    }
  },
  async onClearFiles(_, { question, value, fileName, callback }) {
    try {
      if (!question.storeDataAsText && value) await retirer(value, fileName);
      callback('success', value);
    } catch {
      callback('error', 'La pièce jointe n’a pas pu être retirée.');
    }
  },
};

export function Dossier() {
  return <FormesquisseBuilder schema={schema} attachmentHandlers={attachmentHandlers} />;
}
```

Les aperçus de l’éditeur utilisent la mémoire du navigateur pour les deux modes de stockage. **Réinitialiser les réponses** et la fermeture de l’aperçu mettent fin à l’essai. L’export JSON contient la définition du formulaire et ses réglages de stockage. Les données de test restent dans le modèle d’aperçu.

## Configuration de l’intégrateur

Passez `configuration` à chaque instance de l’éditeur. Le choix de l’application hôte reste dans ses props. Le document SurveyJS contient les champs ajoutés à partir des modèles et leurs réglages.

```tsx
import { FormesquisseBuilder } from 'formesquisse-builder';
import type { FormesquisseEditorConfiguration } from 'formesquisse-builder';
import 'formesquisse-builder/editor.css';

const configuration: FormesquisseEditorConfiguration = {
  tabs: ['designer', 'theme', 'translations'],
  paletteTypes: ['text', 'boolean'],
  designerProperties: ['title', 'isRequired'],
  fieldTemplates: [{
    id: 'accord-de-rappel',
    label: 'Accord de rappel',
    definition: {
      type: 'boolean',
      title: 'Acceptez-vous d’être rappelé ?',
      displayMode: 'radio',
      labelTrue: 'Oui, rappelez-moi',
      labelFalse: 'Non, merci',
    },
  }],
};

export function Editeur({ readOnly }: { readOnly: boolean }) {
  return <FormesquisseBuilder configuration={{ ...configuration, readOnly }} />;
}
```

| Option | Effet dans l’éditeur |
| --- | --- |
| `tabs` | Liste des onglets autorisés parmi `designer`, `settings`, `rules`, `theme`, `translations` et `json`. Une liste vide masque les onglets. Si l’onglet actif disparaît, le premier disponible prend le relais. |
| `paletteTypes` | Liste des types proposés pour l’ajout et la duplication dans le concepteur. Identifiez les nombres et les dates par `number` et `date`, et les panneaux par `panel` et `paneldynamic`. Les éléments déjà présents restent accessibles selon leur compatibilité. |
| `palette` | Catégories, ordre, libellés, sous-entrées repliables et mode compact. |
| `designerProperties` | Champs visibles dans le concepteur. `title`, `description`, `name` et `isRequired` règlent les champs généraux. `typeSettings` couvre les options propres au type et les occurrences des panneaux. `startWithNewLine` règle le retour à la ligne et `layout` donne accès aux largeurs, aux colonnes et à l’alignement. `validators`, `visibleIf`, `enableIf` et `requiredIf` régissent les validations et conditions. `pageSettings` donne accès aux réglages de navigation des pages. |
| `fieldTemplates` | Entrées supplémentaires de la palette. Chaque modèle a un `id` unique, un `label`, une `description` facultative pour la palette et une `definition` SurveyJS. |
| `readOnly` | Désactive les modifications, le glisser-déposer, les imports, l’historique et la relance de sauvegarde. Les onglets autorisés, la navigation entre pages, l’aperçu interactif et les exports restent accessibles. |

Omettez une liste pour exposer les options habituelles. Une liste vide de types ou de propriétés retire les commandes correspondantes. Les listes configurent le concepteur et les onglets. Si vous voulez retirer l’édition directe du document, excluez **JSON** de `tabs`. L’import du JSON reste une commande de l’éditeur en mode modifiable.

Chaque insertion copie la définition du modèle, génère un nom technique et utilise le libellé du modèle si le titre est absent. Préparez les modèles avec des valeurs JSON. Le nom `name` et l’identifiant de réponse `valueName` du modèle cèdent la place au nom généré. Un modèle est visible lorsque son type est autorisé dans la palette et instanciable par la Form Library. Pour un type ajouté par l’application, enregistrez son modèle et son rendu dans les mêmes instances de SurveyJS avant de monter l’éditeur ou le formulaire public. Un type personnalisé utilise les réglages de sa définition pour le rendu et les conserve dans le document. [Types spécialisés SurveyJS](https://surveyjs.io/form-library/documentation/customize-question-types/create-specialized-question-types) · [Champ Oui/Non SurveyJS](https://surveyjs.io/form-library/documentation/api-reference/boolean-question-model)

### Préréglages d’interface

Dans la démo, ouvrez **Options de la démo → Préréglages d’interface**. Choisissez **Auteur** pour partir de tous les outils ou **Relecteur** pour garder le concepteur en lecture seule avec le libellé et la description. Modifiez le nom et les options puis exportez la sélection. Dans une autre instance, importez le fichier, vérifiez les réglages et cliquez sur **Appliquer le préréglage**. Vous pouvez rétablir les réglages actifs avant application. La démo garde le profil en mémoire jusqu’au rechargement.

```tsx
import { useState } from 'react';
import {
  configurationFromPreset, createFormesquissePreset, FormesquisseBuilder, FormesquissePresetEditor,
} from 'formesquisse-builder';
import 'formesquisse-builder/editor.css';

function Atelier() {
  const [profil, appliquer] = useState(() => createFormesquissePreset());
  return <>
    <FormesquissePresetEditor value={profil} onApply={appliquer} />
    <FormesquisseBuilder configuration={configurationFromPreset(profil)} />
  </>;
}
```

Le [fichier Relecteur](exemples/prereglage-relecteur.json) illustre les champs requis de la version 1. `parseFormesquissePreset(texte)` vérifie le nom, la version, la langue (fr ou en), le sens, les onglets natifs (au moins un), les types natifs, les propriétés, la lecture seule, la palette compacte, les panneaux et la navigation. Les clés inconnues et les doublons dans les listes sont refusés. Le formulaire, les réponses et le thème restent séparés.

Passez la configuration de l’hôte en second argument de `configurationFromPreset`. Ses listes autorisées limitent les choix du profil et sa lecture seule reste prioritaire. Les extensions, catégories de palette, composants, dictionnaires et actions personnalisées restent fournis par l’hôte. Celui-ci doit contrôler ses actions et les droits d’écriture. Réservez la gestion des profils aux personnes habilitées. En lecture seule, l’aperçu et l’export du formulaire restent accessibles.

### Palette et types personnalisés

Passez les catégories dans l’ordre voulu. Chaque catégorie peut contenir des types natifs, des références aux identifiants de `fieldTemplates` et des groupes repliables. Les catégories ont des identifiants distincts. Les groupes ont des identifiants distincts dans leur catégorie.

```tsx
const palette: FormesquissePaletteConfiguration = {
  compact: true,
  categories: [{
    id: 'contact',
    label: 'Contact',
    items: [
      { type: 'text', label: 'Réponse courte' },
      {
        id: 'modeles-contact',
        label: 'Modèles de contact',
        items: [{ template: 'coordonnees' }],
      },
    ],
  }],
};
```

Passez cet objet à `configuration.palette`. Le premier emplacement d’une entrée prévaut et les entrées autorisées sans emplacement explicite suivent les catégories dans leur ordre habituel. Les références indisponibles sont ignorées et les groupes ou catégories vides sont masqués. Le libellé personnalisé s’applique à la palette. En mode compact, les libellés restent visibles et les descriptions sont masquées.

Pour ajouter un type spécialisé, enregistrez-le dans `ComponentCollection.Instance` avec `questionJSON`. Pour un type composite, fournissez `elementsJSON` avec les champs internes et leurs noms stables. Utilisez le nom enregistré comme `definition.type` dans `fieldTemplates`. Si `paletteTypes` est renseigné, ajoutez-y également ce nom. Le JSON du formulaire exporté contient le type et les réglages de la question. Enregistrez les mêmes composants dans chaque application qui ouvre l’export, y compris en mode public. [Exemple React](../examples/react/src/custom-palette.ts) · [Formulaire de référence](exemples/palette-personnalisee.json) · [Types spécialisés SurveyJS](https://surveyjs.io/form-library/documentation/customize-question-types/create-specialized-question-types) · [Types composites SurveyJS](https://surveyjs.io/form-library/documentation/customize-question-types/create-composite-question-types)

Pour tester avec l’archive dans l’application React indépendante, exécutez `npm ci`, `npm run build` et `npm run test:package`. Lancez ensuite `npm run preview -- --outDir ../../dist/verification --host 127.0.0.1 --port 4175` et ouvrez `http://127.0.0.1:4175/exemple-react/`. Cochez **Utiliser la palette personnalisée**, ouvrez **Contact → Modèles de contact** et ajoutez **Coordonnées complètes**.

### Propriétés personnalisées

`configuration.propertyGroups` affiche les groupes et leurs propriétés dans l’ordre des tableaux. Ciblez les réglages du formulaire avec `target: 'survey'`, les propriétés d’une page avec `target: 'page'` ou un type d’élément exact avec `target: { type: 'formesquisse-coordonnees' }`. Pour chaque propriété, indiquez le nom de la clé JSON, le libellé, une aide facultative (`description`) et le composant React `editor`. Les groupes sont propres à l’instance hôte. La première occurrence d’un nom pour une cible prévaut. Si vous utilisez `designerProperties`, ajoutez-y `customProperties` pour afficher ces groupes.

Le composant reçoit `value`, `onChange`, `readOnly`, `id`, `labelledBy` et, si une aide est fournie, `describedBy`. Reliez ces identifiants au contrôle pour donner accès au libellé et à l’aide. La valeur lue est de type `unknown` pour laisser le composant traiter les données importées. Appelez `onChange` avec une valeur JSON, ou avec `undefined` pour retirer la propriété. La valeur rejoint le brouillon, `onChange` de l’éditeur, l’historique et les exports. Les noms de structure et les propriétés natives gardent leurs contrôles existants.

Enregistrez également la propriété avec `Serializer.addProperty` dans chaque application qui doit l’exploiter sur un modèle SurveyJS. Une clé supplémentaire peut aussi servir uniquement de métadonnée dans le document. Dans l’exemple React indépendant, activez **Utiliser la palette personnalisée**, ajoutez **Coordonnées complètes**, puis sélectionnez un **Canal de suivi**. Le groupe **Intégration** de l’onglet **Réglages** édite la référence du formulaire. [Exemple de configuration et de contrôles](../examples/react/src/custom-properties.tsx)

### Onglets, actions et événements

Utilisez `FormesquisseEditorOperation` pour les éléments de `change.operations` et `FormesquisseCollaborationOperation` pour les écritures de `transport.commit`. Le nom `FormesquisseOperation` reste un alias du second type.

Passez un objet `FormesquisseExtensions` à `configuration.extensions`. Les onglets de l’hôte suivent les onglets natifs visibles et partagent leur navigation au clavier. Chaque onglet reçoit un composant React. Les actions apparaissent dans la barre supérieure. Utilisez des identifiants uniques et des libellés dans la langue de votre application.

```tsx
import type { FormesquisseExtensions } from 'formesquisse-builder';

const extensions: FormesquisseExtensions = {
  tabs: [{ id: 'resume', label: 'Résumé', component: ({ selection }) =>
    <p>Page {selection.pageIndex + 1}</p> }],
  actions: [{
    id: 'inspect', label: 'Inspecter',
    disabled: ({ selection }) => selection.kind !== 'element',
    run: ({ selection }) => console.log(selection.properties),
  }],
  validate({ operations }) {
    if (operations.some(({ kind, target }) =>
      (kind === 'add' || kind === 'move') && target.pageIndex === 0 && target.properties.type === 'boolean'
    )) return 'Les questions Oui / Non sont réservées aux pages suivantes.';
  },
};
```

Les composants et les actions reçoivent une copie du document, la sélection et `readOnly`. Les actions de consultation restent disponibles en lecture seule. Utilisez `disabled` pour désactiver celles qui écrivent dans votre application.

1. Avant l’écriture dans l’historique, `validate` reçoit les documents `before` et `after`, la source (`editor`, `import`, `json`, `undo` ou `redo`) et les opérations. Renvoyez un message non vide pour refuser tout le changement ou `undefined` pour l’accepter. Vous pouvez adapter la règle à la source. Un refus conserve la sélection, l’historique et la saisie JSON et affiche le motif.
2. Après validation et rendu, l’éditeur appelle sa prop `onChange(document)`, puis `extensions.onChange(change)`, puis `onSelectionChange(context)` si la sélection a changé. Une simple sélection déclenche uniquement ce dernier événement. Le montage et les refus ne déclenchent aucun de ces événements.
3. `onPreviewModel(model)` donne accès au modèle SurveyJS de l’aperçu à l’ouverture et à chaque réinitialisation des réponses.

Les opérations décrivent les différences entre les deux états. `target` indique le formulaire, la page ou l’élément, ses propriétés, sa page, les panneaux parents et sa position (indices à partir de zéro). `previous` décrit la cible avant modification. Un ajout ou changement de type produit `add`, chaque clé modifiée ou retirée produit `property`, une suppression produit `remove`. Un changement de position ou de conteneur produit `move`, y compris pour les voisins décalés. Pour les remplacements et l’historique, les noms techniques dans leur portée répétable servent au rapprochement. Un renommage peut donc apparaître comme une suppression et un ajout. Pour une contrainte globale, contrôlez directement `after`. Le document initial ou remplacé par la prop `document` reste sous le contrôle de l’hôte.

Dans [l’exemple React](../examples/react/src/extensions.tsx), cochez **Activer les extensions**. Essayez **Oui / Non** sur la première page, puis sur une deuxième page. Utilisez **Marquer la sélection**, tentez de déplacer la question vers la première page et consultez le [Journal](captures/pr-50-extensions.png).

### Langue et apparence de l’éditeur

Les réglages ci-dessous s’appliquent à chaque instance de l’éditeur. L’interface est en français par défaut. Le questionnaire et son aperçu répondant suivent toujours leur propre propriété `locale`, leurs traductions et leur thème SurveyJS.

```tsx
const configuration: FormesquisseEditorConfiguration = {
  locale: 'en',
  messages: { 'Aperçu': 'Test this form' },
  direction: 'rtl',
  appearance: {
    accentColor: '#632bb0',
    accentTextColor: '#fff',
    textColor: '#271a3d',
    borderColor: '#bba3d6',
    panelBackground: '#f7f0ff',
    panelRadius: '1.25rem',
  },
};
```

- `locale` accepte une balise de langue BCP 47. `fr` et `en` sont fournis, y compris les variantes régionales de ces langues. Pour une autre langue, fournissez ses traductions dans `messages`. Une clé manquante utilise le texte intégré s’il existe, puis le français.
- `messages` associe le texte source français exact au libellé de l’intégrateur, y compris les libellés accessibles et les messages dynamiques. `formesquisseEnglishMessages` expose les traductions anglaises et leurs clés. Conservez les paramètres numérotés comme `{0}` dans vos traductions. Par exemple, `{ 'Supprimer « {0} » ?': 'Delete “{0}”?' }` reçoit le titre de l’élément en cours. Le contenu fourni par le questionnaire ou l’hôte conserve ses propres textes.
- `direction` vaut `ltr` par défaut. En `rtl`, la palette passe à droite, les propriétés à gauche et les flèches horizontales suivent l’ordre visuel des onglets. **Début** et **Fin** sélectionnent le premier et le dernier onglet.
- `appearance` accepte des couleurs CSS et un rayon CSS pour les panneaux. Vérifiez le contraste entre les couleurs d’accent et de texte. Les préférences restent dans les props de l’hôte et ne sont pas ajoutées au JSON du formulaire.

Pour essayer dans la démo, lancez `npm ci` puis `npm run dev` et importez [Inscription à l’atelier](exemples/traductions-atelier.json).

1. Dépliez **Options de la démo → Langue et apparence de l’éditeur** et sélectionnez **English**. Vérifiez **Designer**, **Question types** et **Preview**. Cochez **Libellé d’aperçu personnalisé** pour retrouver **Test this form**.
2. Passez **Sens de lecture de l’éditeur** à **De droite à gauche**. Sur ordinateur, vérifiez la position des deux panneaux. Depuis **Designer**, la flèche gauche doit activer **Settings**, puis la flèche droite revenir à **Designer**. À largeur mobile, ouvrez **Toolbox** au clavier et fermez-le avec **Close toolbox**. Le focus revient au bouton d’ouverture.
3. Choisissez une couleur principale dans **Theme**, puis activez **Style violet** dans les réglages de la démo. Ouvrez **Test this form**. Les commandes d’aperçu suivent l’éditeur, le questionnaire reste en français, sa couleur reste celle du thème SurveyJS et l’en-tête de la démo conserve son style.

### Aperçu et réglages du concepteur

```tsx
const configuration: FormesquisseEditorConfiguration = {
  preview: { inspectHiddenElements: true, zoom: true, pageNavigation: 'stepper' },
  designer: { pageNavigation: 'select', palette: 'hidden', properties: 'collapsible' },
};
```

- `preview.inspectHiddenElements` et `preview.zoom` sont actifs par défaut. Le zoom de 50 à 150 % s’applique au cadre de l’appareil et reste disponible pendant l’essai.
- `preview.pageNavigation` propose `select` par défaut, `stepper` pour des flèches ou `form` pour utiliser seulement la navigation du questionnaire.
- `designer.pageNavigation` propose `buttons` par défaut, avec des cibles de glisser-déposer entre pages, ou `select` pour un sélecteur. Les commandes de déplacement des champs restent accessibles dans les propriétés.
- `designer.palette` et `designer.properties` acceptent `auto` (par défaut), `collapsible` ou `hidden`. Au-delà de 51 rem de largeur disponible dans l’éditeur, les panneaux automatiques sont ouverts et se replient indépendamment. À largeur réduite, un seul panneau s’ouvre à la fois. Le mode `collapsible` démarre fermé même sur grand écran. Le mode `hidden` retire le panneau et sa commande. La configuration reste dans l’application hôte.

### Remplacer la zone de saisie JSON

Passez un composant React à `configuration.jsonEditor`. Déclarez-le en dehors du composant hôte pour conserver son instance pendant la saisie. Sans cette option, l’onglet **JSON** utilise la zone de texte intégrée.

```tsx
import { FormesquisseBuilder } from 'formesquisse-builder';
import { CodeMirrorJsonEditor } from './code-mirror-json-editor';

<FormesquisseBuilder configuration={{ jsonEditor: CodeMirrorJsonEditor }} />;
```

| Prop de `FormesquisseJsonEditorProps` | Contrat |
| --- | --- |
| `value` | Texte complet à afficher, y compris après rechargement, application ou annulation. |
| `onChange` | Transmettre le nouveau texte complet lors d’une saisie de l’auteur, y compris un JSON partiel ou invalide. |
| `readOnly` | Verrouiller la modification dans le contrôle de saisie et garder le texte consultable. |
| `invalid` | Reporter l’état via `aria-invalid` sur le contrôle. |
| `id`, `labelledBy`, `describedBy` | Utiliser ces identifiants sur le contrôle et les attributs `aria-labelledby` et `aria-describedby` pour l’associer au libellé, à l’aide et au diagnostic. |

Formesquisse valide le texte et met à jour le brouillon via **Appliquer le JSON**. Cette action crée une seule entrée d’historique. Le composant hôte reçoit ses mises à jour par `value`, tandis que `FormesquisseBuilder.onChange` reçoit le document appliqué. L’exemple installe CodeMirror dans l’application hôte et permet de comparer les deux zones de saisie avec **Utiliser CodeMirror pour le JSON**. [Adaptateur CodeMirror](../examples/react/src/code-mirror-json-editor.tsx)

## Format du thème

**Exporter le thème** télécharge un objet SurveyJS `ITheme` autonome nommé `theme.json`. **Importer le thème** charge cet objet et crée une étape dans l’historique du brouillon. Le fichier doit être un objet JSON avec au moins un réglage `ITheme` reconnu. `cssVariables` associe des noms de propriétés CSS personnalisées à des chaînes. Les propriétés supplémentaires sont conservées à l’export. Le rendu utilise les réglages d’apparence reconnus par la Form Library. [Format SurveyJS `ITheme`](https://surveyjs.io/form-library/documentation/api-reference/itheme) · [Variables SurveyJS](https://surveyjs.io/documentation/design-tokens-css-customization)

**Exporter le JSON** inclut le thème appliqué dans la propriété de racine `formesquisseTheme`. Cette propriété accompagne le document reçu par `onChange` et enregistré dans le navigateur par la démo. **Réinitialiser le thème** retire cette propriété et rétablit l’apparence standard de SurveyJS. Choisir un préréglage remplace les réglages du thème courant. **Annuler** permet de les récupérer.

Le titre, la description et le logo appartiennent au schéma du formulaire. Le thème règle leur présentation. L’option **Image fixe** dépend du mode de défilement de SurveyJS. Pour observer cet effet dans un rendu autonome, réglez `fitToContainer` sur `false` dans le schéma.

Pour ouvrir le formulaire dans SurveyJS Creator, téléchargez son schéma avec **JSON → Exporter pour Creator** et le fichier de thème avec **Thème → Exporter le thème**. [Guide d’échange avec Creator](compatibilite-json.md#échange-avec-surveyjs-creator)

## Formats JSON et CSV

La **Langue d’ouverture** correspond à `locale` dans le JSON SurveyJS. Les textes traduits utilisent des objets tels que `{"default":"Nom complet","en":"Full name"}`. Le texte `default` sert de repli pour les langues dont la traduction est vide. Les langues ajoutées par l’éditeur sont mémorisées dans `formesquisseLocales`, y compris avant la première traduction. Cette propriété et les textes localisés suivent le brouillon transmis à `onChange` et exporté en JSON. **Retirer cette langue** retire ses traductions des champs exposés dans l’onglet et peut être annulé. [Localisation SurveyJS](https://surveyjs.io/form-library/documentation/survey-localization)

Le CSV est encodé en UTF-8. L’éditeur exporte avec des virgules et accepte aussi les points-virgules à l’import. Conservez la colonne `champ`, qui identifie chaque texte à partir des noms techniques et valeurs d’option du formulaire. Les pages sans nom unique, les validateurs et les messages de fin conditionnels sont repérés par leur position. Modifiez `default` ou une colonne de langue comme `fr` ou `en`. Une cellule vidée retire la traduction de cette langue. Les champs et langues dont la ligne ou la colonne est omise gardent leur valeur. Les guillemets et retours à la ligne sont pris en charge. Le fichier complet est vérifié avant son application au brouillon.

## Contrat de collaboration

Une session représente un auteur sur un formulaire. L’application fournit le transport et choisit quand appeler `sync()` (après une saisie, sur notification distante, périodiquement et à la reconnexion).

```ts
import { createFormesquisseCollaboration } from 'formesquisse-builder';
import type { FormesquisseTransport } from 'formesquisse-builder';

async function ouvrir(transport: FormesquisseTransport) {
  const session = createFormesquisseCollaboration(await transport.read(), transport);
  return {
    session,
    onChange: session.edit,
    async actualiser() {
      await session.sync();
      return { document: session.document, conflits: session.takeConflicts() };
    },
  };
}
```

Initialisez l’état React avec `session.document`. Dans `onChange`, appelez `session.edit(document)` et mettez à jour cet état. Après synchronisation, repassez le document obtenu au Builder et signalez les conflits à l’auteur. Une modification distante qui remplace le brouillon réinitialise l’historique local. La présence et la sélection restent hors du document.

**Transport hôte.** Isolez chaque formulaire et vérifiez les droits et le JSON côté serveur. `read()` renvoie la dernière paire cohérente `{ revision, document }`. La révision est un entier croissant à partir de zéro. Une opération `{ id, baseRevision, document }` propose le remplacement complet du JSON, suppressions comprises. Les métadonnées restent hors du JSON SurveyJS. Le troisième argument facultatif de la fabrique fournit des identifiants uniques si `crypto.randomUUID()` est indisponible.

Dans une transaction, `commit` doit respecter cet ordre.

1. Pour un identifiant déjà accepté, vérifier que le contenu est identique et renvoyer `true` sans réécrire. Rejeter la promesse si le contenu diffère.
2. Si la révision de base est dépassée, renvoyer `false`. Pour toute autre erreur, rejeter la promesse.
3. Sinon, adopter le document exact, incrémenter la révision de un, mémoriser l’opération pour les reprises et renvoyer `true`. Notifier les autres clients après validation.

**Conflits.** La session compare la base commune, le brouillon et la dernière version acceptée. Les propriétés indépendantes se combinent. Si les deux auteurs ont changé la même propriété différemment, la valeur déjà acceptée prévaut. `takeConflicts()` renvoie puis vide les chemins écartés, par exemple `["pages", "0", "elements", "0", "title"]`. Sans identités de session, deux modifications concurrentes d’une liste se combinent uniquement si ses membres gardent les mêmes noms uniques, types et positions. Sinon la liste distante entière prévaut, notamment en cas de déplacement, de renommage ou de liste anonyme. La session vérifie la structure du résultat avant envoi.

**Reprise.** En cas de coupure, gardez la session en mémoire et rappelez `sync()`. Un accusé perdu entraîne le renvoi de la même opération avec le même identifiant. Les saisies ultérieures restent locales jusqu’au prochain envoi. Après cinq refus de révision pendant un appel, relancez la synchronisation après un délai. Vérifiez `hasPendingChanges` et consultez les conflits même après une erreur. Recharger la page perd les changements locaux non transmis.

**Sauvegarde.** La révision de session indique la dernière version partagée connue. La synchronisation ne déclenche ni `saveDocument` ni `saveTheme`. L’hôte décide quand enregistrer durablement le document et comment protéger cette écriture des versions périmées. Seule la confirmation de cette sauvegarde justifie l’état « enregistré ».

Pour rejouer la [recette à deux clients](../packages/builder/test/collaboration.test.mjs) avec le formulaire **Demande de devis**, exécutez `npm run build --workspace formesquisse-builder` puis `npx vitest run packages/builder/test/collaboration.test.mjs --reporter=verbose`.

### Sessions distantes par document

Cette extension est disponible dans les sources de développement. Le [client React](../examples/react/src/remote-session.tsx) et le [service Vite](../apps/demo/session-server.ts) illustrent le contrat. Le transport historique reste utilisable avec `read`, `commit` et `session.sync()`.

Pour chaque document, fournissez un transport distinct. Son abonnement facultatif `subscribe(notify, onError)` renvoie une fonction de désabonnement synchrone. Après avoir ouvert le flux, appelez `notify(revision)` avec la révision courante, puis pour chaque écriture validée. Cette première annonce couvre le délai entre la lecture et l’ouverture effective du flux. Le serveur doit rendre l’état annoncé immédiatement lisible. En cas de rupture, appelez `onError(error)`.

```ts
const session = createFormesquisseCollaboration(await transport.read(), transport);
const deconnecter = session.connect(
  () => afficher(session.document, session.revision, session.takeConflicts()),
  erreur => proposerReconnexion(erreur),
);
// Après une modification locale validée
session.edit(documentModifie);
// À la fermeture ou avant de changer de document
deconnecter();
```

- `connect` s’abonne puis relit l’état complet. Les appels à `edit` déclenchent la synchronisation tant que la connexion est active. Sans abonnement, les changements externes nécessitent toujours une relecture explicite par `sync()`.
- Une révision plus récente déclenche une lecture complète, même après un saut. Une annonce reçue pendant la lecture est prise en compte avant le retour à l’hôte. Les doublons et les anciennes annonces sont ignorés. Une révision invalide, une lecture incohérente ou une erreur de transport ferme la connexion et appelle le gestionnaire d’erreur. Attendez la fin d’une synchronisation manuelle avant de vous connecter. Une seule connexion est admise par session.
- La fermeture interrompt les requêtes via le dernier argument facultatif `AbortSignal` de `read` et `commit`. Elle ignore les réponses tardives. Une écriture peut déjà avoir été acceptée côté serveur. Reconnectez la **même session** avec `connect` pour reprendre son opération avec le même identifiant.
- Dans React, retournez la fonction de fermeture depuis `useEffect`. Donnez au Builder une clé par document. Avec `preserveSelection`, une mise à jour indépendante conserve la sélection et le focus du concepteur quand les identifiants locaux, noms, types et emplacements concordent. Un remplacement distant réinitialise l’historique et ne rappelle pas `onChange`.

#### Vérifier trois profils de navigateur

Depuis la racine du dépôt avec Node.js 24, exécutez `npm ci` puis `npm run dev:coedition`. Utilisez des données fictives. Ce service de développement en mémoire n’authentifie personne. Le redémarrage du serveur efface les devis et, sans reprise activée, recharger la page fait perdre les modifications non transmises. Les échanges portent sur le schéma, la révision et la présence. Gardez les réponses, pièces jointes et secrets hors du schéma.

1. Ouvrez [le devis A](http://127.0.0.1:5176/?mode=coedition&devis=A) dans deux profils distincts et [le devis B](http://127.0.0.1:5176/?mode=coedition&devis=B) dans un troisième.
2. Dans le second profil, placez le curseur dans **Libellé** pour **Adresse e-mail**. Dans le premier, renommez **Nom complet** en **Identité**. Vérifiez la mise à jour sans rechargement et le maintien du focus dans le second profil. Chaque révision est volontairement annoncée deux fois. Les deux compteurs doivent se stabiliser à la même valeur. Le devis B reste intact.
3. Dans le second profil, choisissez **Déconnecter** et modifiez le libellé du courriel. Dans le premier, modifiez à nouveau le nom. Choisissez **Reconnecter** dans le second. Vérifiez les deux modifications et la même révision dans les deux profils.
4. Pour le mode historique, lancez `npm run dev` et suivez la recette ci-dessous. GitHub Pages conserve ce mode local. Le [test Chromium](../tests/e2e/coedition.spec.ts) associe la démo et l’exemple React compilés depuis la même archive avec le service de test.

Le [devis C](validation-livraison.md#devis-c-dans-deux-profils) contient en plus le panneau statique `projet`. Pour intégrer ce parcours, conservez les identités de structure lors du déplacement du panneau et de ses enfants. À la reconnexion, comparez les révisions avant de confirmer une écriture. Pour rouvrir une sauvegarde, vérifiez le document, la session et la révision du reçu. Le [client de référence](../examples/react/src/remote-session.tsx) distingue la synchronisation de l’enregistrement.

[Voir la capture du devis A avec compteur de révision et commande de déconnexion](captures/pr-60-sessions.png).

#### Présence et droits par devis

1. Avec `npm run dev:coedition`, ouvrez [Aïcha](http://127.0.0.1:5176/?mode=coedition&devis=A) et [Benoît](http://127.0.0.1:5176/?mode=coedition&devis=A&auteur=benoit) dans deux profils. Dupliquez l’onglet de Benoît. Les deux numéros d’onglet diffèrent. Pour tester l’anglais et le sens droite à gauche, ajoutez `&lang=en&dir=rtl`.
2. Chez Benoît, gardez le curseur dans **Libellé** du courriel. Chez Aïcha, sélectionnez **Nom complet**. La carte indique **contact › nom** sans déplacer le curseur de Benoît. Chez Benoît, activez **Rejoindre nom** avec Entrée. Vérifiez la sélection et le focus sur la question. La révision reste identique.
3. Pendant que Benoît saisit un libellé, cochez **Benoît en lecture seule** chez Aïcha. Les deux onglets de Benoît passent en consultation. Les frappes déjà acceptées restent partagées. Une écriture arrivée après le retrait est refusée et son dernier brouillon reste copiable localement. Modifiez le courriel chez Aïcha. Benoît reçoit le changement et peut utiliser **Aperçu**. Rétablir ses droits ne renvoie pas la proposition refusée.
4. Fermez un onglet. Sa carte disparaît à la fermeture du flux. Si la coupure reste invisible au serveur, la présence expire après 8 secondes sans signal, avec un contrôle toutes les 500 ms. Comptez jusqu’à 8,5 secondes après le dernier signal reçu. Un onglet suspendu peut expirer. Utilisez **Reconnecter** pour reprendre la session.

[Voir la sélection distante et le mode lecture seule](captures/pr-61-presence.png) · [Vue mobile](captures/pr-61-mobile.png).

Le Builder expose deux propriétés facultatives. Passez un callback stable à `onLocationChange` pour recevoir la sélection initiale et ses changements sous la forme `{ page: 'contact', path: ['nom'] }`. Le chemin contient les noms successifs des panneaux puis de l’élément. Il est vide pour une page. Une sélection sans nom donne `null`. Transmettez une référence React `navigationRef` de type `FormesquisseNavigation` et appelez `navigationRef.current?.join(location)` uniquement sur demande. Une cible absente ou ambiguë, un aperçu ouvert ou une confirmation en cours donne `false`. Les noms peuvent changer avec la structure. La présence reste hors du JSON, de l’historique et des sauvegardes.

Le service de démonstration simule des identités choisies par URL. Chaque flux reçoit une clé éphémère privée et un numéro public. Le client signale sa sélection à chaque changement et toutes les deux secondes. Seule Aïcha peut changer le droit de Benoît sur le devis courant. En production, l’hôte doit authentifier chaque auteur, limiter les lectures et abonnements au document autorisé et revérifier le droit d’écriture dans chaque transaction, y compris lors d’une reprise. Appliquez aussi `configuration.readOnly` dans l’interface.

Pour un refus définitif, faites lever `FormesquisseWriteDenied` par `commit`. La session continue de lire les révisions. Récupérez le dernier brouillon refusé avec `session.takeRefusedDraft()` lors de la notification suivante. Cette lecture vide la copie en mémoire. Réservez `false` aux révisions périmées et les autres erreurs aux interruptions, afin de conserver les reprises idempotentes.

### Fusion des modifications de structure

Pour activer ce mode, l’hôte crée une seule fois `structure = createFormesquisseStructure(document)` à l’ouverture du document partagé. Conservez et transmettez ensemble `{ revision, document, structure }`. Chaque `commit` doit contrôler les droits, la révision et l’unicité de l’opération, valider la table et la conserver avec le schéma de façon atomique. Une nouvelle lecture de la même révision doit restituer la même table. Les transports qui omettent toujours `structure` gardent le comportement historique.

`structure` contient un identifiant unique par page, panneau et question, dans l’ordre du parcours en profondeur, parent avant enfants. La page implicite d’un formulaire à liste racine compte aussi. Seul `session.document` est destiné à l’export SurveyJS.

Dans le concepteur, branchez `onSessionEdit={session.edit}` et réservez `onChange` aux autres usages. Pour une intégration sans React, `session.edit(document, indices)` attend pour chaque entrée sa position précédente à partir de zéro ou `-1` pour une création. Par exemple, passer de page, nom, courriel à page, courriel, copie, nom donne `[0, 2, -1, 1]`. Pour une simple saisie, `session.edit(document)` suffit. Lors d’un remplacement JSON complet, fournissez de nouvelles identités si la provenance est inconnue.

Les propriétés suivent leur élément pendant les déplacements et renommages. Deux groupes ajoutés avant le même voisin conservé, ou en fin de liste, se classent selon l’identifiant de leur premier élément par ordre lexical. Un nouvel élément local qui porterait le même nom technique reçoit un suffixe disponible comme `_2`. Les références SurveyJS reconnues suivent leur cible, y compris dans les conditions. Les chaînes littérales et métadonnées personnalisées restent intactes.

`takeConflicts()` indique l’identité et la propriété en concurrence, ou `order` pour un ordre incompatible. En cas d’ambiguïté globale (parent disparu, référence dont la cible a disparu, noms répétés entre modèles dynamiques), la session conserve la version acceptée et signale `structure`. Les expressions propres à une extension hôte ne sont pas interprétées.

#### Recette avant fusion de la PR 62

1. Avec `npm run dev:coedition`, ouvrez [Aïcha](http://127.0.0.1:5176/?mode=coedition&devis=A) et [Benoît](http://127.0.0.1:5176/?mode=coedition&devis=A&auteur=benoit) dans deux profils. Déconnectez Benoît avec le bouton de la démo, puis saisissez un texte d’aide sur **Adresse e-mail**.
2. Chez Aïcha, sélectionnez **Adresse e-mail** puis **Monter**. Reconnectez Benoît. Vérifiez dans les deux profils que la question est en tête, avec son aide et la même révision.
3. Déconnectez à nouveau Benoît. Dans chaque profil, dupliquez la même question et donnez aux copies deux libellés distincts. Reconnectez Benoît. Vérifiez une occurrence de chaque copie, le même ordre et deux noms techniques distincts après rechargement.
4. Exécutez `npm run build --workspace formesquisse-builder` puis `npx vitest run packages/builder/test/structure.test.mjs --reporter=verbose`. Vérifiez notamment la copie suivie du renommage, la suppression concurrente, les ordres incompatibles et l’absence d’identités dans le schéma.

### Résoudre les conflits de coédition

La session garde les propositions en mémoire jusqu’à la décision de l’auteur ou la destruction de la session. Un rechargement les perd. Chaque entrée de `session.conflicts` contient une copie de la base, du brouillon local (`proposal`) et de la révision partagée examinée (`accepted`). Lire ou vider les chemins avec `takeConflicts()` laisse ces comparaisons disponibles.

- Affichez `names`, `property` et `values` dans l’ordre base, proposition, partage. Une valeur absente vaut `undefined`. Pour récupérer le formulaire local complet, exportez uniquement `JSON.stringify(conflict.proposal.document)`.
- `session.keepShared(conflict.id)` ferme ce conflit localement, sans écriture.
- Après confirmation, appelez `await session.reapply(conflict.id, conflict.accepted.revision)`. Suspendez les saisies pendant cet appel. La session relit le document et le transport doit contrôler les droits et la révision atomiquement à chaque `commit`. Le résultat `review` impose de relire les comparaisons et de demander une nouvelle décision. `busy` indique une session occupée ou un conflit déjà fermé. `denied` conserve la proposition après refus de l’hôte. `applied` confirme l’acceptation. En cas d’erreur réseau, reprenez la synchronisation avec la même session.
- Une propriété suit son identité de session. La restauration d’un élément supprimé peut inclure son panneau et ses enfants. Si la cible est ambiguë, `wholeDocument` annonce un remplacement complet. Montrez alors les trois documents et prévenez l’auteur que cette action peut écraser d’autres changements. Le résultat `confirm` exige un accord explicite avant de passer `true` en troisième argument de `reapply`. L’auteur peut toujours télécharger sa copie et garder le partage.

#### Recette avant fusion de la PR 63

1. Lancez `npm run dev:coedition` et ouvrez [Aïcha](http://127.0.0.1:5176/?mode=coedition&devis=A) et [Benoît](http://127.0.0.1:5176/?mode=coedition&devis=A&auteur=benoit) dans deux profils. Déconnectez Benoît avec le bouton de la démo. Remplacez **Nom complet** par **Nom local** chez Benoît et **Identité** chez Aïcha. Reconnectez Benoît.
2. Vérifiez le chemin, les trois libellés et la copie JSON de Benoît. Chez Aïcha, modifiez encore le libellé. **Comparer à nouveau** doit montrer le dernier texte sans publier. Activez la lecture seule de Benoît, vérifiez que la copie reste accessible et la publication désactivée. Réactivez l’édition puis réappliquez au clavier. Vérifiez la convergence des deux profils.
3. Ajoutez un **Panneau** chez Aïcha et attendez sa réception. Déconnectez Benoît, changez son **Titre du panneau** puis supprimez le panneau chez Aïcha. Reconnectez Benoît. Téléchargez la seconde proposition et vérifiez que le panneau reste absent du partage. **Garder la version partagée** doit fermer le conflit sans changer de révision.
4. Rejouez le dernier scénario avec **Restaurer cet élément**. Vérifiez une seule restauration, la même révision et la conservation des autres champs. Contrôlez également l’affichage étroit et les deux fichiers téléchargés, sans identités de session.

### Reprendre un brouillon après une coupure

La reprise est facultative. Le quatrième argument de `createFormesquisseCollaboration` reçoit un stockage synchrone de l’hôte et une décision d’accès fraîche. Avant de créer la session, vérifiez le droit de lecture, obtenez la version partagée et contrôlez le droit de reprise pour cet utilisateur, ce document et cette session. Ne déduisez jamais les droits du stockage.

```ts
const recovery = {
  get storage() { return window.sessionStorage },
  userId: account.id,
  documentId: quote.id,
  sessionId: room.id,
  ttlMs: 30 * 60_000,
  canResume: permissions.canResume,
  onStatus: showRecoveryStatus,
}
const session = createFormesquisseCollaboration(snapshot, transport, undefined, recovery)
```

- Fournissez des identifiants stables et non secrets. Changez de session lorsque l’historique repart à zéro. Isolez aussi les onglets si plusieurs auteurs ou fenêtres partagent le même support. Les clés distinctes évitent une confusion de brouillons. Tout script de même origine peut lire le stockage Web. En production, choisissez un support adapté aux données et purgez au changement de compte avec `purgeFormesquisseDraft(recovery)` après avoir arrêté l’ancienne session. Traitez les erreurs de suppression.
- Chaque modification conserve la base, la dernière proposition, les identités de structure et les conflits ouverts. Avant envoi, la session conserve aussi le contenu exact et l’identifiant de l’opération incertaine. Gardez le registre d’idempotence côté hôte pendant toute la fenêtre de reprise. Contrôlez les droits à chaque envoi, y compris les répétitions.
- Lisez `session.recoveryStatus` à l’ouverture. Avec `stored`, présentez `session.document` puis appelez `session.connect` à la reconnexion. Suspendez l’édition pendant `session.resolvingConflict`. Un accusé incertain est redemandé avant la lecture et la fusion à trois versions. Un conflit reste disponible jusqu’à la décision de l’auteur.
- La durée repart à chaque écriture locale. À l’ouverture, la session écarte et supprime une copie expirée (`expired`), invalide (`invalid`) ou interdite (`denied`). Après synchronisation sans conflit, elle efface la copie (`empty`). Un stockage absent (`disabled`) ou inaccessible (`unavailable`) laisse l’édition en mémoire. Prévenez avant tout rechargement. Pour une suppression physique à échéance, programmez aussi le nettoyage côté hôte.
- Distinguez connexion, échec, `session.hasPendingChanges`, synchronisation et sauvegarde durable. La démo conserve uniquement le brouillon dans l’onglet et le partage en mémoire sur le serveur. Elle simule la coupure avec **Déconnecter**. Recharger nécessite toujours le serveur local pour servir la page et vérifier la session. Les auteurs fictifs de la démo ne constituent pas une authentification.

#### Recette avant fusion de la PR 64

1. Lancez `npm run dev:coedition`. Ouvrez [Aïcha](http://127.0.0.1:5176/?mode=coedition&devis=A) et [Benoît avec reprise](http://127.0.0.1:5176/?mode=coedition&devis=A&auteur=benoit&reprise=1) dans deux profils. Vérifiez l’avertissement sans reprise chez Aïcha.
2. Déconnectez Benoît, modifiez **Adresse e-mail** et rechargez le même onglet. Retrouvez la saisie hors ligne, en attente et enregistrée localement. Retirez `auteur=benoit` dans ce même onglet en conservant `reprise=1`. La copie doit rester invisible. Revenez à l’URL de Benoît.
3. Modifiez **Nom complet** chez Aïcha. Reconnectez Benoît. Vérifiez les deux modifications, la même révision et la disparition du brouillon local. Refaites le parcours avec le même libellé pour vérifier la comparaison.
4. Dans un second onglet de Benoît, maintenez sa présence. Déconnectez le premier, saisissez une modification puis activez la lecture seule chez Aïcha. Rechargez le premier onglet. Vérifiez le refus de reprise et l’absence de publication. Réactivez l’édition.
5. Exécutez `npm run test:package` après le build puis `npm run test:e2e -- coedition.spec.ts -g "retrouve la saisie"`. Le navigateur laisse le serveur accepter la requête, coupe la réponse et recharge. Deux envois identiques doivent produire une seule révision supplémentaire. Vérifiez aussi avec `npm test` l’expiration, la purge et le quota épuisé.

### Annuler et enregistrer en session distante

Passez la session structurée à `sessionHistory` et transmettez les trois arguments de `onSessionEdit` à `session.edit(document, indices, group)`. Conservez une instance par document et par auteur. À chaque notification de `connect`, affichez `session.document`. Hors ligne, désactivez les commandes comme dans le [client React](../examples/react/src/remote-session.tsx). Sans cette option, le remplacement du document conserve le comportement historique.

- Les piles de cette instance conservent jusqu’à 100 actions locales acceptées. Les frappes consécutives dans une même saisie sont regroupées. Un lot fusionné sur une nouvelle base ou récupéré après rechargement constitue une action. Recharger ne restaure pas les piles.
- `session.canChangeHistory('undo' | 'redo')` indique la disponibilité d’une action. `await session.changeHistory(direction, validate)` vérifie son applicabilité sur la version partagée. La fonction facultative reçoit le document proposé et retourne un booléen. Le Builder appelle la validation de l’hôte puis signale une opération acceptée avec sa source. Ne renvoyez pas cette notification à `session.edit`.
- L’hôte vérifie les droits et la révision dans le même commit. Une révision périmée, une propriété en conflit ou des déplacements dont les repères ont changé bloquent l’opération entière. Attendez la synchronisation et traitez les conflits avant de réessayer. Une erreur réseau suit la procédure de reprise. Les identités de session permettent de retrouver la sélection après déplacement. Si elle disparaît, **Rejoindre la page** ramène le focus sur la page de repli.

**Sauvegarde de démonstration** — Le service vérifie le devis, la session, les droits et la révision avant de copier le schéma partagé. Le client compare la confirmation à la demande et à la révision affichée. Une ancienne confirmation donne accès à la copie en lecture seule sans déclarer la version courante enregistrée. Les copies disparaissent au redémarrage du service local. En production, l’hôte assure la persistance et ne confirme qu’après écriture durable.

1. Lancez `npm run dev:coedition`. Ouvrez [Aïcha](http://127.0.0.1:5176/?mode=coedition&devis=A) et [Benoît](http://127.0.0.1:5176/?mode=coedition&devis=A&auteur=benoit) dans deux profils. Aïcha sélectionne **Adresse e-mail** puis **Monter**. Benoît modifie le texte d’aide du même champ.
2. Chez Aïcha, utilisez **Annuler**. Le champ reste sélectionné et retrouve la deuxième place dans les deux profils avec l’aide de Benoît. Enregistrez la révision puis utilisez **Rétablir**. Rechargez la copie enregistrée et comparez l’ordre avec la session active.
3. Modifiez le même libellé successivement chez Aïcha puis Benoît. L’annulation chez Aïcha doit signaler le blocage et laisser la saisie de Benoît intacte. Dupliquez une question puis annulez la duplication pour tester le repli.
4. Après compilation et vérification du paquet, `npm run test:e2e -- coedition.spec.ts -g "annule son déplacement"` retarde la confirmation pendant le rétablissement et vérifie la copie après actualisation.

### Tester la coédition dans la démo

Lancez `npm run dev` et ouvrez **Tester la coédition** (`?mode=coedition`). Les cartes Aïcha et Benoît permettent de passer au clavier ou à la souris entre deux instances React montées dans la même page. Chaque carte indique la connexion, la révision connue et la sélection par nom technique. Le [transport en mémoire](../apps/demo/src/collaboration-demo.tsx) est propre à cette page. Deux onglets distincts ne communiquent pas.

1. Sélectionnez Benoît, puis « Adresse e-mail ». Déconnectez Benoît et saisissez « Courriel professionnel » dans **Libellé**. Sa sélection devient invisible pour Aïcha.
2. Avec Aïcha, changez « Nom complet » en « Nom et prénom ». Reconnectez Benoît. Les deux libellés doivent apparaître. Si les deux auteurs ont modifié le même libellé, la version déjà partagée reste visible et le chemin écarté s’affiche chez l’auteur qui se reconnecte.
3. Avec Benoît, sélectionnez « Courriel professionnel » et utilisez **Monter**. Chez Aïcha, vérifiez l’ordre et activez **Lecture seule**. Elle peut sélectionner et recevoir les changements. Elle ne peut ni modifier, ni annuler, ni sauvegarder. Le changement de mode attend la synchronisation des modifications locales.
4. Chez Benoît, **Annuler** puis **Rétablir** partagent chaque nouvel état. Le remplacement du brouillon par une version distante réinitialise la sélection sur la première page et efface les deux piles d’historique. Aïcha ne peut donc pas annuler le déplacement de Benoît.
5. Avec Benoît, cliquez sur **Enregistrer la révision partagée**. Rechargez la page et vérifiez les libellés et l’ordre. Seul le JSON partagé est enregistré dans `localStorage`, sous une clé distincte du brouillon ordinaire. La révision repart à zéro. Les changements hors ligne ou non enregistrés sont perdus au rechargement.

La lecture seule simule un rôle dans la démo. L’application hôte reste responsable des autorisations et de la persistance entre utilisateurs.

## Compatibilité React et navigateurs

Le paquet ESM déclare `react` et `react-dom` en `^19.0.0`. Installez les deux à la même version. La démo et les deux configurations ci-dessous installent le même fichier `.tgz` avec Node.js 24 dans trois répertoires temporaires indépendants. Le script compare l’intégrité SHA-512 du verrou npm de chaque installation aux octets de cette archive. Chaque ligne correspond à une application testée.

| React et React DOM | Compilation | Rendu | Parcours Playwright |
| --- | --- | --- | --- |
| 19.3.1 | [TypeScript et Vite 8](../examples/react) | Montage dans le navigateur | Chromium, Firefox, WebKit |
| 19.0.0 | [esbuild 0.27.0](../examples/ssr) | HTML produit dans Node, hydratation puis montage côté client | Chromium, Firefox, WebKit |

La suite complète tourne sous Chromium. Les douze parcours ciblés des exemples vérifient l’édition, l’aperçu, le réimport et le même atelier bilingue sur les trois moteurs. Ils contrôlent le passage au parcours de groupe, la conservation de la saisie après changement de langue et le saut vers les coordonnées pour une inscription individuelle. Les moteurs sont ceux de la version de Playwright verrouillée par le dépôt. Ces essais ne couvrent ni les appareils mobiles réels ni toutes les versions intermédiaires de React.

**Rendu côté serveur.** Dans [l’application SSR](../examples/ssr/app.mjs), le serveur et le premier rendu client affichent le même texte d’attente. [Le serveur](../examples/ssr/build.mjs) utilise `renderToString` à la compilation. [Le client](../examples/ssr/client.mjs) importe les feuilles de style et appelle `hydrateRoot`. Seul l’effet exécuté après le montage lance `import('formesquisse-builder')`. Conservez cette séparation dans votre application et accédez au stockage du navigateur uniquement côté client. Le rendu serveur de l’éditeur lui-même reste hors du périmètre testé.
