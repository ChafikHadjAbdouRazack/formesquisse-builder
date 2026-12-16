# Compatibilité JSON du Builder React

L’éditeur utilise SurveyJS Form Library **3.3.0** pour le moteur (`survey-core`) et le rendu React (`survey-react-ui`). [Manifeste du paquet](../packages/builder/package.json) · [Verrou npm](../package-lock.json) · [SurveyJS pour React](https://surveyjs.io/form-library/documentation/get-started-react)

L’inventaire de parité détaille les écarts avec SurveyJS Creator, les exemples pour les reproduire et les PR qui les couvrent. [Inventaire de parité](inventaire-parite-creator.md)

## Grille de compatibilité

La colonne **Préservé** décrit le contenu du JSON exporté après l’import et une modification ailleurs dans le formulaire. La comparaison porte sur les valeurs, les propriétés et l’ordre des tableaux. Le téléchargement reformate le fichier.

| Élément SurveyJS | Éditable | Préservé dans le JSON | Rendu dans l’aperçu |
| --- | --- | --- | --- |
| Structure `pages` ou `elements` à la racine et alias `questions` | Ajout, duplication et réorganisation de pages. Éléments des pages ou des panneaux statiques. | La forme d’origine et l’ordre sont conservés lors d’une édition de libellé. Ajouter une page à un document avec liste à la racine le convertit en `pages`. | Navigation multipage ou page unique. |
| Document SurveyJS dans l’onglet **JSON** | Modification directe avec diagnostics de syntaxe et de structure avant application au brouillon. L’application du JSON forme une action d’historique. | Les propriétés supplémentaires restent dans le document tant qu’elles figurent dans le JSON appliqué. | Après application, l’aperçu utilise le document courant et les types disponibles dans la Form Library. |
| Réglages du formulaire et des pages | Onglet **Réglages** pour la numérotation, la progression, les libellés, le logo, la page de départ, la fin et la redirection. **Propriétés** d’une page pour ses boutons et libellés de navigation. | Propriétés natives SurveyJS et conservation des textes dans les autres langues, des règles conditionnelles et des extensions. | Rendu du formulaire en aperçu. Redirection relative ou HTTP(S) dans le composant public `schema`. [Renommage des références de fin](parcours.md#vérifier-les-références-des-redirections). [Parcours de recette](parcours.md#vérifier-les-réglages-du-formulaire) |
| Quiz et résultat | **Évaluation** pour `correctAnswer`, **Réglages → Minuterie du quiz** pour les durées et l’affichage du compteur, **Navigation de la page** pour la durée spécifique et **Fin du formulaire** pour le résultat avec références de score. | Valeurs de réponse typées, durées et contenu HTML conservés à l’export. Les anciens noms de propriétés de la minuterie sont conservés tant que le réglage correspondant reste intact. | SurveyJS gère l’écran de départ, le compteur, l’expiration et le score. [Parcours de recette](parcours.md#vérifier-un-quiz-minuté) |
| Texte, texte long, nombre et date | Format de saisie, texte indicatif, valeurs initiales fixes ou calculées, pas numérique et bornes statiques ou calculées. Masques à motif, date et heure, nombre et devise pour les saisies texte et téléphone. | Oui, y compris les traductions, l’alias `placeHolder` et les extensions de `maskSettings`. | Champs, expressions et masques natifs de la Form Library. |
| Choix unique, choix multiple et liste déroulante | Options statiques à valeurs typées, tri, options spéciales et conditions. Source par question ou API avec correspondance des champs. [Parcours de recette](parcours.md#vérifier-les-options-de-choix-avancées) | Les valeurs gardent leur type et les objets d’option gardent leurs propriétés supplémentaires. | Choix natifs de la Form Library. |
| Types natifs `boolean`, `tagbox`, `slider`, `expression`, `image`, `filter` | Insertion depuis la palette et réglages dans **Propriétés**. | Propriétés natives conservées avec les réglages complémentaires importés. | Les questions utilisent les valeurs SurveyJS. L’image et le filtre agissent sur l’affichage. [Recette des types natifs](parcours.md#vérifier-les-sept-types-natifs) |
| Type ajouté par l’application | Insertion par un modèle de champ lorsque le type est autorisé et reconnu par le moteur. | Définition et nom technique conservés. | L’application enregistre le type dans SurveyJS. [Configuration de l’intégrateur](api-react.md#configuration-de-lintégrateur) |
| Notation `rating` | Format, présentation, bornes et pas d’une échelle générée, valeurs et libellés d’une échelle personnalisée. | Valeurs typées, libellés localisés, métadonnées des notes et propriétés historiques. | Valeur de la note sélectionnée. |
| Classement `ranking` | Options statiques, classement complet ou partiel, disposition, limites et textes des listes du classement partiel. | Valeurs des options, traductions et propriétés supplémentaires. | Tableau des valeurs dans l’ordre choisi. |
| Sélection d’images `imagepicker` | Options avec libellé et adresse, choix simple ou multiple, type de média, ajustement, colonnes et dimensions fixes ou adaptatives. | Valeurs des options, adresses, libellés localisés et propriétés supplémentaires. | Choix identifié par son libellé. La réponse est une valeur ou un tableau de valeurs. |
| Groupe de zones de texte `multipletext` | Libellés, type de saisie, texte indicatif, obligation, message, longueur maximale et validateurs simples par zone, nombre de colonnes. | Noms des zones servant de clés, titres localisés, validateurs importés et propriétés supplémentaires. | Objet avec les réponses indexées par nom de zone. |
| Matrice à choix unique `matrix` | Ajout, suppression, libellés et visibilité des lignes et des colonnes. Obligation sur chaque ligne. | Valeurs techniques, textes localisés, métadonnées et réglages de cellules importés. | Un objet qui associe chaque ligne à la valeur choisie. |
| Matrice à choix multiple `matrixdropdown` | Lignes fixes, colonnes et choix statiques ou repris d’une question. Visibilité et activation des lignes et des cellules, obligation conditionnelle et validations de cellule. | Clés des lignes et colonnes, options, propriétés supplémentaires et expressions de cellule. | Un objet de lignes dont chacune contient les réponses par colonne. |
| Matrice à lignes dynamiques `matrixdynamic` | Colonnes et réglages de cellule, filtres par expression et nombre de lignes calculé avec minimum et maximum. | Noms de colonne, options, règles et réglages importés, dont les expressions de nombre de lignes. | Un tableau dont la taille suit les actions du répondant ou le résultat du calcul dans les bornes définies. |
| Fichier `file` | Source et caméra préférée, catégories et extensions, sélection multiple, limites de taille et de nombre, aperçu, messages et confirmation de retrait, stockage et attente du téléversement. | L’édition des messages change le texte par défaut et conserve les traductions importées. Les propriétés supplémentaires restent dans le JSON. | SurveyJS propose la sélection de fichiers si la caméra est indisponible. En aperçu, les fichiers restent en mémoire. |
| Signature `signaturepad` | Dimensions, adaptation à la largeur, format, image et couleur du fond, couleur et largeurs du trait, effacement, stockage et attente du téléversement. | Les réglages du pavé et les propriétés supplémentaires restent dans le JSON. | Le tracé et l’effacement utilisent le pavé SurveyJS. [Contrat de stockage](api-react.md#fichiers-et-signatures-dans-lapplication-hôte) |
| `visibleIf`, `requiredIf` et `enableIf` | Comparaisons simples et groupes ET/OU sur les pages déclarées dans `pages`, les panneaux et les questions compatibles. Les sources visuelles sont le texte, le texte long, le nombre, la date et les choix statiques compatibles. | Syntaxe originale et références conservées pour les autres expressions. Les calculs, les références à des propriétés de réponses et les références entre occurrences se règlent en JSON. | La visibilité, la saisie et l’obligation suivent les réponses. Les champs d’un modèle répétable peuvent lire les réponses du formulaire et de l’occurrence courante. |
| Tableau `triggers` | Saut vers une question, fin anticipée, valeur fixe, copie de réponse et exécution d’une expression. Critères ET/OU ou expression SurveyJS et sélection de réponses imbriquées compatibles pour l’affectation et la copie. | Ordre du tableau, chemins indexés importés, propriétés supplémentaires et déclencheurs non reconnus. Les définitions non reconnues restent accessibles dans **JSON**. | La bibliothèque exécute les actions. Après suppression d’une question cible ou d’un sous-champ cible, la liste des déclencheurs signale la destination introuvable. |
| `calculatedValues` et textes dynamiques | **Règles → Calculs** règle le nom, l’expression et l’inclusion dans les réponses. Le concepteur insère des références dans les titres et descriptions éditables. | Propriétés supplémentaires, calculs à la soumission et textes localisés conservés. Le concepteur signale les noms en conflit, la syntaxe invalide et les dépendances circulaires. | Les calculs et les substitutions de texte sont exécutés par SurveyJS. |
| `formesquisseTheme` et fichier `theme.json` | **Thème** propose les variantes SurveyJS et règle les couleurs, la police et l’espacement. | Le thème suit le document et peut aussi être échangé séparément au format `ITheme`. Les réglages importés supplémentaires sont conservés lors d’une modification ciblée. | L’apparence s’applique au formulaire en aperçu et au rendu autonome `schema`. [Contrat JSON du thème](api-react.md#format-du-thème) |
| Bornes numériques et messages d’erreur | Bornes statiques `min` et `max` d’une question **Nombre**, leurs messages et celui d’une réponse obligatoire vide. | Bornes calculées et objets de traduction. Les validateurs `numeric` importés se règlent dans l’onglet **JSON**. | La valeur hors plage ou la réponse manquante affiche le message de la question. |
| Tableau `validators` d’une question texte, texte long ou d’une zone de texte groupée | Règles simples `text`, `regex` et `email` avec message personnalisé. | Ordre du tableau, expressions, messages localisés et réglages importés conservés sur les autres entrées. | La longueur, le format et les validateurs importés reconnus par la Form Library s’appliquent en aperçu. |
| Panneau statique `panel` et mise en page | Création, imbrication, déplacement, retour à la ligne, largeurs `width`, `minWidth`, `maxWidth`, grille `gridLayoutEnabled` avec `gridLayoutColumns` et `colSpan`, alignement des titres et `colCount` des options compatibles. | Ordre, listes `elements` ou `questions`, noms techniques, expressions et métadonnées du panneau, de ses enfants et de ses colonnes. | Le moteur place les groupes imbriqués et adapte les champs à la largeur disponible. [Parcours de recette](parcours.md#vérifier-la-mise-en-page-des-panneaux) |
| Panneau répétable `paneldynamic` | Titre, description, modèle `templateElements`, bornes, nombre initial ou calculé et visibilité conditionnelle de chaque occurrence. | Noms des champs, alias `questions`, expressions et propriétés importées. Les liaisons de données importées et les réglages propres à l’application hôte se règlent en JSON. | Chaque occurrence utilise le même modèle. Les réponses sont regroupées par occurrence et les boutons d’ajout et de retrait suivent les bornes. |
| Bloc `html` | Insertion depuis la palette et édition de **Contenu HTML** avec références. | Configuration complète. | Le moteur évalue le texte dynamique et filtre le HTML avant affichage. |
| Textes localisés et `formesquisseLocales` | **Traductions** gère la langue d’ouverture, le texte de repli et les traductions des titres, aides, textes de navigation, messages de fin, blocs HTML, options statiques et messages des champs exposés. Filtres par page et état, contrôle et échange CSV. | Les langues et leurs textes suivent le JSON. Les propriétés inconnues, les valeurs de réponse et les propriétés localisées non exposées sont conservées. | **Aperçu** permet de passer d’une langue à l’autre avec les mêmes réponses. La Form Library utilise le texte `default` quand aucune traduction ne s’applique. [Formats JSON et CSV](api-react.md#formats-json-et-csv) |
| Métadonnées inconnues, par exemple `referenceExterne`, ou type d’élément non enregistré | Lecture seule. L’éditeur affiche une carte pour un type non pris en charge. | Le JSON exporté contient les métadonnées et le bloc complet. | Le moteur ignore les métadonnées et les types qu’il ne reconnaît pas. |

L’import contrôle la syntaxe, la présence d’une liste d’éléments ou de pages et les noms en double dans le formulaire. Chaque modèle répétable possède ses propres noms. Un modèle dont la structure est ambiguë ou contient un nom en double reste en lecture seule et sa définition complète est exportée. L’aperçu dépend des fonctionnalités enregistrées dans le moteur. Les exemples couvrent des formulaires autonomes. Les sources de choix distantes se vérifient dans l’aperçu depuis une API accessible au navigateur. Les intégrations personnalisées se vérifient dans leur application hôte.

Les champs enrichis peuvent recevoir une condition d’affichage. Les expressions importées qui utilisent leurs réponses restent disponibles dans l’onglet JSON. [Notation](https://surveyjs.io/form-library/documentation/api-reference/rating-scale-question-model) · [Classement](https://surveyjs.io/form-library/documentation/api-reference/ranking-question-model) · [Sélection d’images](https://surveyjs.io/form-library/examples/image-picker-question/documentation) · [Zones de texte](https://surveyjs.io/form-library/documentation/api-reference/multipletextitemmodel)

Les types de cellules proposés pour les colonnes sont les cases à cocher, les boutons radio, les listes, le texte, le texte long, le booléen, la notation et le curseur. Une cellule texte peut afficher une saisie numérique, de date, de courriel, de téléphone ou d’adresse web. Les types importés tels que les cellules calculées se règlent dans l’onglet JSON. Dans une colonne de choix, le concepteur peut reprendre les réponses d’une question de choix compatible ou filtrer les options de la cellule par expression. Le concepteur bloque une suppression qui touche une expression importée qu’il détecte. [Choix unique](https://surveyjs.io/form-library/examples/single-selection-matrix-table-question/documentation) · [Choix multiple](https://surveyjs.io/form-library/examples/multi-select-matrix-question/documentation) · [Lignes dynamiques](https://surveyjs.io/form-library/examples/dynamic-matrix-add-new-rows/documentation)

Modifiez les textes déjà localisés dans **Traductions**. Les réponses d’essai restent dans l’aperçu. La soumission, les redirections et le cookie de fin de formulaire y sont désactivés. [Expressions et textes dynamiques SurveyJS](https://surveyjs.io/form-library/documentation/design-survey/conditional-logic) · [Traductions SurveyJS](https://surveyjs.io/form-library/documentation/survey-localization)

La langue, la page affichée, le profil d’écran et l’orientation de l’**Aperçu** sont des réglages de la session de test. Les options de l’application hôte, dont la palette, les modèles de champs et la lecture seule, sont fournies à l’éditeur via `configuration`. Elles restent dans l’application.

## Ce qui reste dans la session

Une date déposée dans un panneau devient une question `text` avec `inputType: "date"` dans ses `elements`. La case **Réponse obligatoire** écrit `isRequired` et le texte d’aide écrit `description`. Les identités de coédition, les participants, la file de reprise, les filtres de recherche et les panneaux ouverts restent hors du formulaire exporté. La [recette du devis C](validation-livraison.md#devis-c-dans-deux-profils) compare l’ordre et le contenu de la copie enregistrée.

Le même [atelier bilingue](exemples/apercu-avance-atelier.json) sert aux exemples React et SSR après hydratation. Pour contrôler le comportement, changez de langue après avoir renseigné l’organisation puis réinitialisez les réponses et choisissez **Individual**. Vous devez atteindre directement **Contact details**. Les variantes Angular, Vue et JavaScript natif ne sont pas fournies dans ce dépôt.

## Échange avec SurveyJS Creator

| Fichier | Exporter depuis Formesquisse | Charger dans Creator |
| --- | --- | --- |
| `formulaire-surveyjs.json` | **JSON → Exporter pour Creator** télécharge le schéma du brouillon appliqué. Il contient les pages, la logique, `locale`, les textes localisés et les extensions du formulaire. Les métadonnées Formesquisse de racine sont retirées. | Coller le contenu dans **JSON Editor** ou l’affecter à `creator.JSON`. |
| `theme.json` | **Thème → Exporter le thème** télécharge le thème appliqué au format SurveyJS `ITheme`. | **Themes → Import** ou `creator.theme = theme`. |
| `formulaire.json` | **Exporter le JSON** télécharge le document de sauvegarde. `formesquisseDestinationId` conserve le choix du point de collecte. `formesquisseTheme` contient le thème et `formesquisseLocales` mémorise les langues ajoutées dans l’éditeur, y compris les langues encore sans traduction. | Garder ce fichier pour la réédition dans Formesquisse. Dans une intégration Creator, affecter séparément le schéma et le thème. |

Pour revenir depuis Creator, exportez le schéma via `creator.JSON` et le thème via `creator.theme` ou **Themes → Export**. Dans Formesquisse, chargez-les avec **Importer le JSON** puis **Thème → Importer le thème**. Les traductions intégrées au schéma restent dans leurs objets localisés. Le sélecteur de langue de l’aperçu tient aussi compte de la langue associée à `default` dans un schéma multilingue. [JSON et thème dans Creator](https://surveyjs.io/survey-creator/documentation/api-reference/surveycreator) · [Import et export des thèmes](https://surveyjs.io/survey-creator/documentation/end-user-guide/user-interface#theme-tab)

**Compatibilité SurveyJS** indique le chemin des propriétés et des types d’éléments inconnus du moteur installé. Les deux exports de formulaire conservent ces données. Le moteur ignore un élément tant que son type est absent de l’application hôte. Creator standard omet ces extensions lorsqu’il sérialise à nouveau le formulaire. Pour les retrouver dans un export Creator, enregistrez les extensions correspondantes dans Creator avant le chargement. [Propriétés personnalisées](https://surveyjs.io/form-library/documentation/customize-question-types/add-custom-properties-to-a-form) · [Types de questions personnalisés](https://surveyjs.io/form-library/documentation/customize-question-types/create-specialized-question-types)

Avec Creator, la langue associée à `default` se configure via `surveyLocalization.defaultLocale`. L’exemple Creator utilise l’anglais comme référence et `fr` pour les textes français. L’ancien exemple Formesquisse utilise le français comme texte de repli et `en` pour l’anglais. Pour ce dernier, configurez la référence de Creator sur `fr` avant de charger le formulaire. Au réexport, Creator peut omettre `locale` quand elle correspond à sa valeur par défaut. Renseignez alors `locale: "fr"` avant de réimporter dans Formesquisse pour garder l’ouverture en français. Les fichiers exportés par Formesquisse gardent leurs clés de traduction originales. [Langue de référence dans Creator](https://surveyjs.io/survey-creator/documentation/survey-localization-translate-surveys-to-different-languages#localize-survey-contents)

### Tester un aller-retour avec Creator

1. Dans la démo de la branche, importez `portabilite-creator.json` et confirmez le remplacement du brouillon. Dépliez **Compatibilité SurveyJS**. Vérifiez les entrées pour `referenceExterne` et `pages[0].elements[2]`, puis importez le thème violet dans **Thème → Importer le thème**. [Formulaire issu de Creator 3.3.0](exemples/portabilite-creator.json) · [Thème](exemples/portabilite-creator-theme.json)
2. Dans **Traductions**, choisissez **Français (fr)** et la question **Full name**. Remplacez « Nom complet » par « Nom du contact ». En **Aperçu**, vérifiez le champ obligatoire et passez à **Anglais (en)** pour retrouver « Full name ». Le choix **Seul** permet de terminer sur la première page après saisie du nom. **En groupe** ouvre une page qui demande le nom de l’organisation.
3. Téléchargez le schéma via **JSON → Exporter pour Creator** et le thème via **Thème → Exporter le thème**. Par rapport au formulaire source, seul le libellé français a changé. `referenceExterne` et le champ `code-dossier-externe` figurent dans l’export. Les réglages du thème correspondent au fichier d’origine.
4. Chargez les deux fichiers dans Creator et rejouez **Preview** en français et en anglais. Vérifiez le thème violet, le nom obligatoire, le nouveau libellé français et les deux branches. Pour tester le rendu du champ `dossier` et le réexport des extensions, utilisez une instance Creator 3.3.0 configurée comme ci-dessous. [Démo Creator pour les champs natifs](https://surveyjs.io/create-free-survey)
5. Recommencez avec `apercu-avance-atelier.json`. Vérifiez que **Exporter le JSON** conserve `formesquisseTheme` et `formesquisseLocales`. Chargez le schéma et le thème séparés dans Creator avec `defaultLocale` à `fr`. Testez **Seul → Coordonnées** et **En groupe → Votre groupe → Coordonnées**, puis retrouvez « Nom du contact » en français et « Contact name » en anglais. [Ancien formulaire Formesquisse](exemples/apercu-avance-atelier.json)

Dans l’application de test Creator, `schema` et `theme` désignent les deux fichiers téléchargés après lecture du JSON.

```ts
import { ComponentCollection, Serializer, surveyLocalization } from 'survey-core';
import 'survey-core/i18n/french';
import { SurveyCreator } from 'survey-creator-react';

surveyLocalization.defaultLocale = 'en'; // 'fr' pour l’ancien exemple Formesquisse
Serializer.addProperty('survey', { name: 'referenceExterne' });
ComponentCollection.Instance.add({
  name: 'code-dossier-externe',
  questionJSON: { type: 'text' },
});

const creator = new SurveyCreator({ showThemeTab: true, previewAllowSelectLanguage: true });
creator.JSON = schema;
creator.theme = theme;
```

## Fichiers de référence

| Fichier | Ce qu’il couvre |
| --- | --- |
| [Formulaire de contact](exemples/formulaire-simple.json) | Liste `elements` à la racine, texte obligatoire et texte long. |
| [Demande de devis](exemples/demande-de-devis.json) | Deux pages, options stables et condition simple entre pages. |
| [Réglages supplémentaires](exemples/proprietes-supplementaires.json) | Métadonnées, choix mixtes, HTML et expression composée sur un champ texte. |
| [Préférences de contact](exemples/questions-a-la-racine.json) | Liste `questions` à la racine, choix localisés et type externe conservé dans l’export. |
| [Inscription à un atelier](exemples/inscription-atelier.json) | Métadonnées, validateur, matrice, groupe répétable et montant calculé avec une règle composée. |
| [Inscription à un atelier · Livraison avancée](exemples/inscription-atelier-livraison.json) | Formulaire bilingue avec matrice, panneau répétable et métadonnées. Sert à vérifier l’édition d’une règle, l’ajout d’un calcul, la traduction et l’échange du thème depuis l’archive React. |
| [Coordonnées de livraison](exemples/coordonnees-en-panneaux.json) | Panneaux imbriqués, déplacement d’un champ, disposition côte à côte et condition préservée après réimport. |
| [Préparer le prochain atelier](exemples/champs-enrichis.json) | Notation, classement, images intégrées au JSON, groupe de zones de texte et valeurs des réponses après validation. |
| [Évaluer un atelier](exemples/matrices.json) | Grille de satisfaction, cases à cocher par ligne, liste de matériel répétable et récapitulatif des réponses d’essai. |
| [Carnet de contacts](exemples/contacts-repetables.json) | Modèle répétable limité à trois contacts, règle locale et métadonnées conservées après réimport. |
| [Inscription à une session](exemples/validations-avancees.json) | Plage numérique, longueur, format, messages personnalisés, obligation et saisie conditionnelles, validateur importé conservé. |
| [Inscription à une visite](exemples/regles-composees.json) | Règle à trois réponses avec ET/OU, condition de modification importée, expression avec calcul et métadonnée conservées. |
| [Réservation d’une visite](exemples/sources-regles.json) | Sources à sélectionner dans Règles, avec un total calculé, une zone de texte groupée et deux occurrences de contact. |
| [Inscription à un atelier de découverte](exemples/navigation-declencheurs.json) | Trois pages et deux branches à configurer depuis le même choix. Questions prêtes pour des actions sur les réponses. |
| [Estimation de commande](exemples/calculs-texte-dynamique.json) | Deux valeurs numériques pour construire un calcul, l’afficher dans un texte d’aide et vérifier une dépendance circulaire. |
| [Thème de l’atelier](exemples/theme-atelier.json) | Thème indépendant à importer dans **Thème**, avec des couleurs, une police et un espacement personnalisés. |
| [Inscription à l’atelier](exemples/traductions-atelier.json) | Français d’ouverture, profil à traduire, message obligatoire et page conditionnelle pour vérifier le changement de langue et l’aller-retour CSV. |
| [Dossier d’inscription](exemples/fichiers-signature.json) | Taille et nombre de fichiers limités, signature JPEG effaçable et réglages de stockage par l’application hôte. |
| [Configuration de l’intégrateur](exemples/configuration-integrateur.json) | Modèles de champs, stockage du document par l’hôte et aperçu interactif en lecture seule. |

## Vérifier un import et un export

Pour la validation de livraison, rejouez les deux parcours dans l’application React qui installe l’archive npm. [Guide de validation de l’archive](validation-livraison.md)

### Contrôler la conservation du JSON

1. Lancez la démo locale. Utilisez une fenêtre privée pour partir d’un brouillon vide. Cliquez sur **Importer le JSON**, choisissez `inscription-atelier.json`, puis **Remplacer le brouillon**. [Démarrer la démo](../CONTRIBUTING.md#démarrage) · [Fichier à importer](exemples/inscription-atelier.json)
2. Ouvrez **Aperçu**. Sur **Inscription**, saisissez « A » dans **Nom du contact**, choisissez **Individuelle**, puis cliquez sur **Suivant**. Le message « Saisissez au moins deux caractères. » apparaît. Remplacez le nom par « Amina Dossou », puis cliquez de nouveau sur **Suivant**. Sur **Préférences**, la matrice affiche notamment « Démonstration » et « Intéressé ». Avec **Précédent**, rejouez les combinaisons suivantes.

   | Type d’inscription | Nombre de places | Montant | Participants du groupe |
   | --- | --- | --- | --- |
   | Individuelle | 3 | 25 € | Masqués |
   | En groupe | 2 | 50 € | Masqués |
   | En groupe | 3 | 75 € | Un champ « Nom du participant ». **Ajouter un participant** ouvre un second champ, puis le bouton disparaît. |

3. Cliquez sur **Revenir à l’éditeur**. Sur **Inscription**, sélectionnez **Nom du contact** et changez son **Libellé** en « Nom du responsable ». Avec **Annuler**, retrouvez « Nom du contact », puis avec **Rétablir**, vérifiez « Nom du responsable ». Cliquez sur **Exporter le JSON**.
4. Depuis la racine du dépôt, comparez le fichier téléchargé au fichier d’origine avec cette commande. Remplacez `/chemin/vers/formulaire.json` par le chemin du téléchargement.

   ```sh
   node --input-type=module - "/chemin/vers/formulaire.json" <<'JS'
   import assert from 'node:assert/strict';
   import { readFileSync } from 'node:fs';

   const expected = JSON.parse(readFileSync('docs/exemples/inscription-atelier.json', 'utf8'));
   const exported = JSON.parse(readFileSync(process.argv[2], 'utf8'));
   expected.pages[0].elements[0].title = 'Nom du responsable';
   assert.deepEqual(exported, expected);
   console.log('Seul le libellé du contact a changé.');
   JS
   ```

5. Réimportez le fichier téléchargé avec **Importer le JSON → Remplacer le brouillon**. Rouvrez **Aperçu** et rejouez les trois combinaisons. Le nouveau libellé, le message du validateur, les montants et la présence du groupe doivent correspondre aux résultats des étapes précédentes.

Les contrôles de la CI comparent les exemples sous Vitest. Playwright télécharge le JSON avancé, le compare à l’original avec le seul libellé modifié et rejoue l’aperçu avant l’édition et après un réimport dans une session neuve. Le parcours « Demande de devis » vérifie aussi le déplacement au clavier, l’aperçu mobile et la reprise du brouillon. [Commandes de vérification](../CONTRIBUTING.md#vérifications) · [Parcours avec panneaux](parcours.md#organiser-des-champs-dans-des-panneaux)
