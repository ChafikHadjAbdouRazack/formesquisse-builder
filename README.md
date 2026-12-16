# Formesquisse Builder

Éditeur visuel de formulaires pour **React 19**, distribué sous licence MIT. Créez des questionnaires multipages, définissez des règles et testez les parcours de réponse à partir d’un document JSON SurveyJS.

[Essayer la démo](https://chafikhadjabdourazack.github.io/formesquisse-builder/demo/) · [Documentation en ligne](https://chafikhadjabdourazack.github.io/formesquisse-builder/) · [Guide de conception](docs/guide.md) · [API React](docs/api-react.md) · [npm](https://www.npmjs.com/package/formesquisse-builder) · [Notes de version](docs/notes-de-version.md)

![Demande de devis dans Formesquisse Builder, avec les types de questions, les deux pages et les propriétés du champ sélectionné](docs/captures/concepteur.png)

## Installation

Dans une application qui utilise React et React DOM 19, installez le paquet ESM. Les déclarations TypeScript et les feuilles de style sont incluses.

```sh
npm install formesquisse-builder
```

La [version 0.2.1 publiée sur npm](https://www.npmjs.com/package/formesquisse-builder/v/0.2.1) inclut la collecte par API, les préréglages et la coédition de documents complets.

**0.3.0 en préparation** — La branche ajoute le dépôt précis dans les panneaux, la recherche de propriétés, l’édition sur carte et la coédition avec reprise et résolution de conflits. [Tester l’archive de la branche](docs/validation-livraison.md) · [Notes de version](docs/notes-de-version.md)

**Listes alimentées par une API en 0.2.0** — Vérifiez les références dans `choicesByUrl.url` après une duplication de page, un renommage ou une suppression de champ. Le [guide de conception](docs/guide.md#contrôler-les-choix-distants) explique comment repérer une liste liée au mauvais champ.

## Créer et afficher un formulaire

Sans document initial, le composant s’ouvre sur une page vide. Chaque modification validée transmet la définition du formulaire à `onChange`. Vous pouvez l’enregistrer dans votre application ou la transmettre au rendu répondant avec `schema`.

```tsx
import { useState } from 'react';
import { FormesquisseBuilder, type FormesquisseDocument } from 'formesquisse-builder';
import 'formesquisse-builder/editor.css';

export function Editeur() {
  const [document, setDocument] = useState<FormesquisseDocument>({
    locale: 'fr',
    title: 'Contact',
    elements: [{ type: 'text', name: 'nom', title: 'Votre nom', isRequired: true }],
  });

  return <FormesquisseBuilder document={document} onChange={setDocument} />;
}
```

L’état de cet exemple reste en mémoire. Pour retrouver le formulaire après rechargement, reliez `onChange` à votre stockage. Pour une page de réponse seule, utilisez `<FormesquisseBuilder schema={document} />` et importez `formesquisse-builder/survey.css`. Dans une application avec rendu serveur, [montez le composant côté client](docs/api-react.md#compatibilité-react-et-navigateurs).

## Ce que vous pouvez construire

| Exemple à importer | Fonctions illustrées |
| --- | --- |
| [Demande de devis](docs/exemples/demande-de-devis.json) | Pages, champs obligatoires et question affichée selon le profil |
| [Inscription à un atelier](docs/exemples/inscription-atelier-livraison.json) | Traductions, groupe répétable et matrice de préférences |
| [Réservation de matériel](docs/exemples/validation-des-reservations.json) | Contraintes croisées et validation des cellules |
| [Quiz en deux étapes](docs/exemples/parite-creator-quiz.json) | Minuterie, bonnes réponses et calcul du score |

Téléchargez un fichier JSON, puis choisissez **Importer le JSON** dans la démo. L’aperçu permet de tester les réponses sans modifier la définition du formulaire.

## Intégration et compatibilité

Formesquisse fournit l’interface de conception. [SurveyJS Form Library](https://github.com/surveyjs/survey-library) assure le rendu et l’exécution des règles. Le paquet fonctionne sans SurveyJS Creator. La [grille de compatibilité](docs/compatibilite-json.md) distingue les réglages modifiables, les propriétés préservées et les éléments qui nécessitent une extension.

Votre application garde la responsabilité du stockage, des autorisations et du traitement des réponses.

- [Personnaliser la palette, les propriétés et les onglets](docs/api-react.md#configuration-de-lintégrateur)
- [Enregistrer le brouillon et son thème](docs/api-react.md#sauvegarde-manuelle-et-automatique)
- [Connecter une API de collecte](docs/api-react.md#soumission-des-réponses-à-une-api)
- [Échanger un schéma et un thème avec Creator](docs/compatibilite-json.md#échange-avec-surveyjs-creator)

## Contribuer

Consultez le [guide de contribution](CONTRIBUTING.md) pour lancer la démo, exécuter les tests et proposer une modification. Pour signaler un problème de sécurité, suivez la [procédure de signalement privé](SECURITY.md).

[Licence MIT](LICENSE)
