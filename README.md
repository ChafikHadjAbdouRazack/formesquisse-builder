# Formesquisse Builder

Formesquisse Builder est un éditeur de formulaires open source pour React. La démo Vite permet de créer plusieurs pages, d’y ajouter des questions, de les déplacer et de régler leur affichage selon les réponses. Vous pouvez tester le formulaire sur plusieurs profils d’écran et dans les langues du document.

## Démarrage

Installez Node.js 24 avec npm. Si vous utilisez nvm, `nvm install` sélectionne la version indiquée dans `.nvmrc`. Depuis la racine d’un clone, exécutez les commandes suivantes.

```sh
npm ci
npm run dev
```

Ouvrez l’adresse affichée par Vite. L’éditeur reprend le brouillon de ce navigateur ou s’ouvre sur **Page 1** lors de la première visite. Arrêtez le serveur avec Ctrl+C.

Pour ouvrir un formulaire bilingue avec son thème violet sans remplacer votre brouillon, choisissez **Essayer l’exemple Creator** (`?mode=creator`). Exportez vos changements avant de recharger cette page. [Recette de parité et conditions de livraison](docs/recette-parite.md)

## Tester l’éditeur

1. Dans **Types de questions**, cliquez sur **Texte**. La question apparaît au centre et son panneau **Propriétés** s’ouvre.
2. Saisissez « Nom complet » dans **Libellé** et cochez **Réponse obligatoire**. Le titre et l’astérisque apparaissent sur la question.
3. Ajoutez un **Choix unique**. Saisissez « Statut » dans **Libellé**, puis « Particulier » et « Entreprise » dans les deux options. Les trois libellés se mettent à jour au centre.
4. Sélectionnez à nouveau **Nom complet**. Les propriétés saisies réapparaissent. Essayez d’attribuer `question_2` à son **Nom technique**. L’éditeur signale le doublon et conserve son dernier nom valide.

## Vérifier les réglages du formulaire

1. Lancez la démo de la branche avec `npm ci` puis `npm run dev`. Importez **Inscription à une visite** et confirmez **Remplacer le brouillon**. [Formulaire de test](docs/exemples/reglages-formulaire.json)
2. Dans **Réglages**, choisissez **Recommencer à chaque page** pour la numérotation, cochez **Numéroter les pages** et activez la barre **Au-dessus de l’en-tête**. Cochez **Afficher les libellés des pages**. Nommez les boutons « Commencer la visite », « Retour », « Poursuivre » et « Confirmer la visite ». Placez le logo **À droite** et cochez **Utiliser la première page comme page de départ**. Laissez **Afficher l’écran de fin** coché et saisissez `<p>Merci {contact}, votre visite est confirmée.</p>` dans **Message de fin (HTML)**. Vérifiez **Annuler** puis **Rétablir**.
3. Dans **Concepteur → Coordonnées → Propriétés**, choisissez **Afficher** pour les **Boutons de navigation** et saisissez « Votre contact » dans **Libellé dans la progression**. Cliquez sur **Tester le brouillon** dans l’en-tête de la démo. Vérifiez le logo, la page de départ **Bienvenue**, la progression et les libellés. Cliquez sur **Poursuivre** avec le contact vide pour vérifier l’erreur. Saisissez « Amina Dossou », choisissez **Matin**, puis confirmez. L’écran final affiche « Merci Amina Dossou, votre visite est confirmée. »
4. Revenez par **Ouvrir l’éditeur**. Dans **Réglages → Fin du formulaire**, saisissez `?mode=confirmation-test` dans **Adresse de redirection**, puis cliquez sur **Appliquer la redirection**. Exportez et réimportez le JSON. Vérifiez que **Aperçu** termine sur le message et que **Tester le brouillon** ouvre **Redirection réussie** après validation des mêmes réponses.

SurveyJS utilise la première page comme écran de départ à partir de deux pages. Le formulaire de test fournit son texte d’accueil dans un bloc HTML modifiable dans l’onglet **JSON**. Le concepteur enregistre chaque réglage dans le JSON natif. Pour un champ déjà traduit, il modifie la valeur de la langue d’ouverture et conserve les autres traductions. Les coordonnées de logo fournies dans l’en-tête avancé d’un thème priment sur la position du formulaire. Une adresse de redirection peut être relative ou utiliser HTTP(S). L’aperçu de l’éditeur isole la redirection et le rendu autonome `schema` l’exécute après validation. [Pages de départ et de fin SurveyJS](https://surveyjs.io/form-library/documentation/design-survey/create-a-multi-page-survey)

## Vérifier les paramètres de saisie

1. Importez [Réserver des places](docs/exemples/parametres-saisies.json). Dans **Référence du dossier → Propriétés → Paramètres de saisie**, choisissez le masque **Motif**, puis saisissez `RS-999` dans **Motif** et `RS-012` dans **Valeur initiale**. Cochez **Enregistrer la réponse avec le masque**. Essayez de taper une lettre à la place d’un chiffre dans l’aperçu.
2. Sélectionnez **Nombre de places**. Dans **Validations avancées → Plage numérique**, insérez **Capacité de la salle** dans **Maximum calculé** et cliquez sur **Appliquer · Maximum calculé**. Dans l’aperçu, vérifiez que cinq places sont refusées avec une capacité de quatre. Passez la capacité à dix, videz le champ **Nombre de places** et quittez-le avec Tab. Ressaisissez cinq places et vérifiez la réponse enregistrée.
3. Sélectionnez **Date d’arrivée**. Insérez **Ouverture des réservations** dans **Minimum calculé**, puis appliquez l’expression. Vérifiez dans l’aperçu qu’une date avant le 10 janvier est refusée. Exportez le JSON, réimportez-le et rejouez les mêmes essais.

## Vérifier les sept types natifs

1. Dans la démo, importez [Réservation de salle](docs/exemples/parite-creator-types.json), puis ajoutez depuis **Types de questions** une fiche de chaque type du tableau. La dernière fiche peut être ajoutée sur la page **Inventaire du matériel**.
2. Sélectionnez chaque fiche et changez ses **Propriétés**. Dans **Aperçu**, vérifiez les résultats ci-dessous. Ouvrez **Réponses de test** pour lire les valeurs techniques.

| Type | Réglage à modifier | Résultat à vérifier |
| --- | --- | --- |
| **Oui / Non** | Choisissez **Boutons radio** et personnalisez **Libellé pour Oui**. | Le libellé s’affiche et les réponses valent `true` ou `false`. |
| **Liste multisélection** | Modifiez une valeur d’option et limitez la sélection à un choix. | La réponse contient un tableau avec la valeur de l’option retenue. |
| **Curseur** | Saisissez 2, 8 et 2 comme minimum, maximum et pas, puis appliquez les bornes. | Le clavier déplace la valeur de 2 à 4. Le mode **Intervalle** renvoie une paire de valeurs. |
| **Expression** | Appliquez `{duree} * 25` et choisissez **Devise**, code `EUR`. | Une durée de 4 h produit 100 € et une valeur numérique de 100. |
| **Bloc HTML** | Saisissez `<p><strong>Consigne</strong></p>` dans **Contenu HTML**. | La consigne s’affiche en gras. Le filtre HTML existant s’applique avant affichage. |
| **Image statique** | Reprenez l’adresse de l’image **Repère de réservation**, changez le texte alternatif et la largeur. | L’image s’affiche aux dimensions réglées avec le texte alternatif fourni. |
| **Filtre d’enregistrements** | Choisissez **Matériel disponible (stock)** et appliquez `materiel` dans **Champs de recherche**. | Recherchez **Microphone** sur la page **Inventaire du matériel**. La matrice affiche une seule ligne et conserve les données d’origine. |

3. Exportez le JSON, réimportez-le, puis rejouez la recette. Vérifiez que le bloc HTML, l’image et le filtre ne créent pas de réponse. Activez **Revenir à l’éditeur** au clavier et vérifiez que le focus revient à la fiche sélectionnée dans le concepteur.

## Vérifier les réglages fins des champs enrichis

1. Dans la démo, importez [Préparer le prochain atelier](docs/exemples/champs-enrichis.json). Sélectionnez **Utilité du dernier atelier**. Dans **Propriétés → Échelle de notation**, choisissez le format **Boutons**, ouvrez **Modifier les valeurs personnalisées** et gardez trois notes. Saisissez les valeurs numériques `10`, `20` et `40` et les libellés **Faible**, **Utile** et **Très utile**. Essayez de saisir deux fois `20` et vérifiez que **Appliquer les valeurs** devient indisponible. Corrigez et appliquez.
2. Dans **Couleurs de carnet souhaitées → Affichage des images**, fixez la largeur à `140` px, la hauteur à `90` px et gardez la sélection multiple. Dans **Mise en page**, choisissez deux colonnes.
3. Dans **Priorités pour le prochain atelier → Mode de classement**, activez le classement partiel. Choisissez **L’une sous l’autre** et limitez le classement à une option. Dans **Coordonnées → Zones de texte**, ajoutez une validation **Longueur du texte** à **Ville**, avec un minimum de `3` et un message personnalisé.
4. Dans **Aperçu**, choisissez **Utile**, les deux carnets et classez **Faire des exercices**. Vérifiez que le classement refuse une seconde option. Saisissez `AB` pour **Ville** et un courriel valide, puis tentez de terminer. Vérifiez le message, corrigez la ville en `Cotonou`, puis ouvrez **Réponses de test**. Vérifiez `note: 20`, `carnets: ["ardoise", "foret"]`, `priorites: ["pratique"]` et `contact.ville: "Cotonou"`.
5. Exportez et réimportez le JSON. Vérifiez que les propriétés sont encore réglées et rejouez les essais, y compris la validation de la zone et la limite du classement. Ouvrez l’éditeur de notation au clavier, annulez la saisie et vérifiez que le focus revient à **Modifier les valeurs personnalisées**.

## Vérifier les options de choix avancées

1. Importez [Équiper une salle](docs/exemples/options-de-choix.json) dans la démo. Sélectionnez **Équipements souhaités**. Dans **Options → Réglages de l’option 1**, remplacez la valeur de **Microphone** par `micro-sans-fil`, puis appliquez `{places} >= 2` dans **Afficher l’option 1 si**. Dans **Tri et filtres**, choisissez le tri croissant. Dans **Options spéciales**, activez **Aucune de ces réponses**.
2. Dans **Équipement prioritaire → Source des options**, sélectionnez **Équipements souhaités** et **Choix sélectionnés**. En **Aperçu**, passez de une à deux places, cochez puis décochez **Microphone** et observez la liste des priorités. Cochez-le de nouveau et sélectionnez-le comme priorité. Dans **Réponses de test**, vérifiez que la valeur est `micro-sans-fil`.
3. Lancez l’API de recette ci-dessous. Dans **Salle → Source des options**, sélectionnez **API distante**. Renseignez l’URL `http://127.0.0.1:4176/api/salles-test`, le chemin `salles`, le champ de valeur `id` et le champ de libellé `nom`. Cochez **Accepter une liste vide**.
4. En **Aperçu**, sélectionnez **Salle bleue** et vérifiez que la réponse vaut `s1`. Rouvrez l’aperçu après avoir ajouté `?reponse=vide` à l’URL, puis recommencez avec `?reponse=echec`. Vérifiez que le premier cas laisse une liste vide et que le second affiche une erreur. Rétablissez l’URL de succès, exportez, réimportez et rejouez les deux parcours.

```sh
node --input-type=module <<'EOF'
import { createServer } from 'node:http';

createServer((request, response) => {
  const { pathname, searchParams } = new URL(request.url, 'http://127.0.0.1:4176');
  const mode = searchParams.get('reponse');
  const status = pathname !== '/api/salles-test' ? 404 : mode === 'echec' ? 503 : 200;
  response.writeHead(status, {
    'Access-Control-Allow-Origin': '*',
    'Content-Type': 'application/json',
  });
  response.end(JSON.stringify(status === 200
    ? { salles: mode === 'vide' ? [] : [{ id: 's1', nom: 'Salle bleue' }] }
    : { erreur: 'Service indisponible' }));
}).listen(4176, '127.0.0.1');
EOF
```

L’aperçu et le formulaire publié chargent les choix via SurveyJS. Utilisez une URL accessible depuis le navigateur et autorisez l’origine de l’application sur l’API si elle est distincte. La source par question reprend les choix et le tri de cette question. Les expressions propres à une option statique utilisent les références du formulaire. [Sources REST SurveyJS](https://surveyjs.io/form-library/documentation/api-reference/choicesrestful) · [Reprise des choix SurveyJS](https://surveyjs.io/form-library/examples/carry-forward-responses/documentation)

## Vérifier les types de questions

Ajoutez les types suivants depuis la palette. Pour chaque question, modifiez ses **Propriétés**, puis ouvrez **Tester cette question** sous sa carte. Le rendu SurveyJS applique les réglages de la question sélectionnée.

| Type | Réglage et résultat à vérifier |
| --- | --- |
| Texte long | Choisissez six lignes et une limite de 20 caractères. La zone est multiligne et limite la saisie à 20 caractères. |
| Nombre | Fixez un minimum de 0 et un maximum de 10. La saisie de 11 déclenche une erreur. |
| Date | Fixez le 1ᵉʳ et le 31 décembre comme bornes. Une date hors de cet intervalle déclenche une erreur. |
| Choix multiple | Renommez deux options, puis cochez-les toutes les deux. Les deux réponses restent sélectionnées. |
| Liste déroulante | Ajoutez une option et sélectionnez-la dans la liste avec son nouveau libellé. |

Le **Choix unique**, le **Choix multiple** et la **Liste déroulante** permettent d’ajouter, de renommer et de supprimer des options. Le libellé est affiché aux répondants. La valeur technique, par exemple `option_1`, est enregistrée avec la réponse et reste identique quand vous renommez l’option. Après une suppression, les nouvelles options reçoivent de nouvelles valeurs.

## Vérifier les champs enrichis

Dans la palette, ajoutez un champ de chaque type. Ouvrez ses **Propriétés**, modifiez les réglages, puis essayez le champ dans **Aperçu**.

| Type | Réglages à essayer |
| --- | --- |
| Notation | Choisissez **Étoiles** dans **Format de notation**, fixez la **Note maximale** à 7 et donnez un libellé aux deux extrémités. |
| Classement | Renommez les options et ajoutez-en une troisième. En aperçu, changez leur ordre. Avec **Autoriser un classement partiel**, essayez aussi de classer une partie des options. |
| Sélection d’images | Renseignez un **Libellé de l’image** et une **Adresse de l’image** pour chaque option. Vous pouvez reprendre les deux adresses de l’exemple ci-dessous. Cochez **Autoriser plusieurs images** et vérifiez que chaque choix est identifiable au clavier par son libellé. |
| Groupe de zones de texte | Choisissez deux colonnes. Nommez les deux zones « Ville » et « Courriel », sélectionnez le type de saisie **Courriel** pour la seconde et rendez-la obligatoire. |

Après une modification, vérifiez **Annuler** puis **Rétablir**. Exportez le formulaire, puis réimportez-le dans une session neuve pour retrouver les mêmes réglages et le même rendu.

Le formulaire de référence [Préparer le prochain atelier](docs/exemples/champs-enrichis.json) affiche les valeurs des réponses d’essai après **Terminer**. Importez-le, sélectionnez la note 6, placez **Échanger en groupe** en tête, choisissez les deux couleurs de carnet, puis renseignez « Cotonou » et « atelier@example.test ». La page de fin affiche `6`, `echange,pratique,questions`, `ardoise,foret` et les deux coordonnées. Renommez ensuite l’option **Bleu ardoise**, exportez, réimportez et refaites le parcours avec le nouveau libellé. Les valeurs doivent être identiques.

Les images utilisent le libellé d’option comme texte alternatif et comme nom accessible du choix. L’adresse peut référencer un fichier servi par l’application hôte ou une image intégrée au JSON, comme dans l’exemple. Les zones de texte gardent leur nom technique lors des changements de libellé. [Grille de compatibilité](docs/compatibilite-json.md#grille-de-compatibilité)

## Vérifier les matrices

Dans **Types de questions**, ajoutez les trois matrices, puis configurez-les dans **Propriétés**.

| Variante | Réglages à essayer |
| --- | --- |
| Matrice à choix unique | Renommez les lignes « Accueil » et « Contenu ». Utilisez les colonnes « Satisfait » et « À améliorer ». Dans **Aperçu**, choisissez les deux valeurs à la suite sur une ligne. Seul le dernier choix doit rester coché. |
| Matrice à choix multiple | Utilisez deux lignes fixes. Choisissez **Cases à cocher** dans une colonne, ajoutez des options et sélectionnez-les ensemble en aperçu. Choisissez **Texte sur une ligne** dans l’autre colonne. Les colonnes de choix utilisent les **Options communes** lorsqu’elles n’ont aucune option propre. |
| Matrice à lignes dynamiques | Nommez les colonnes « Article » et « Quantité ». Réglez la saisie de « Quantité » sur **Nombre**. Fixez à 1 le nombre minimal et initial de lignes, puis à 2 le maximum. En aperçu, ajoutez une deuxième ligne et retirez-la. |

Pour comparer les réponses, importez [Évaluer un atelier](docs/exemples/matrices.json). Dans **Aperçu**, marquez l’accueil **Satisfait** et le contenu **À améliorer**, puis cochez **Sur place** et **En ligne** sur **Démonstration**. Saisissez « Micro » et `2`, ajoutez une ligne avec « Projecteur », puis retirez cette ligne. Le bouton d’ajout disparaît à deux lignes et le bouton de retrait disparaît à une ligne.

Cliquez sur **Terminer**. Le récapitulatif affiche `satisfait`, `ameliorer`, `sur_place,en_ligne`, « Micro », la quantité `2` et une seule ligne de matériel. Revenez au concepteur et renommez « Accueil » en « Qualité de l’accueil ». Vérifiez **Annuler** puis **Rétablir**, exportez et réimportez le JSON dans une session neuve. Rejouez le parcours avec le nouveau libellé. Les réponses d’essai doivent être identiques.

Les réponses s’appuient sur les valeurs techniques des lignes et des options ainsi que sur les noms techniques des colonnes. Modifier un libellé conserve ces valeurs et ces noms. [Grille de compatibilité](docs/compatibilite-json.md#grille-de-compatibilité)

## Déplacer une question entre deux pages

1. Après avoir ajouté **Nom complet** puis **Statut** sur **Page 1**, cliquez sur **Modifier la page** et saisissez « Coordonnées » dans **Titre de la page**. Ajoutez une page et nommez-la « Projet ».
2. Revenez sur **Coordonnées**. Faites glisser **Nom complet** par sa poignée sur le bouton de la page **Projet**. La page **Projet** s’ouvre et la question reste sélectionnée.
3. Au clavier, choisissez **Coordonnées** dans **Page de destination**, puis activez **Déplacer**. La question revient en fin de liste. Activez **Monter** pour la replacer devant **Statut**.

## Organiser des champs dans des panneaux

1. Dans la palette, choisissez **Panneau** et renseignez son **Titre du panneau**. Gardez-le sélectionné et choisissez à nouveau **Panneau** pour en créer un à l’intérieur. Les questions ajoutées depuis la palette rejoignent le panneau sélectionné ou celui de la question active. **Modifier la page** vous ramène à la racine de la page.
2. Pour tester un déplacement, importez [Coordonnées de livraison](docs/exemples/coordonnees-en-panneaux.json). Sélectionnez **Code postal**. Dans **Déplacer vers**, choisissez **Coordonnées › Contact › Adresse**, puis activez **Déplacer**. Le champ est sélectionné à la suite de **Ville** et sa position est annoncée. **Monter** et **Descendre** changent son ordre dans le panneau. À la souris, faites glisser la poignée du champ vers l’intérieur du panneau ou la carte d’un champ.
3. Pour **Code postal**, choisissez **Disposition → Même ligne que le précédent**. Dans **Aperçu → Bureau**, **Ville** apparaît à gauche de **Code postal**. Les champs peuvent revenir à la ligne lorsque la largeur disponible diminue. De retour dans l’éditeur, **Annuler** retire le réglage de disposition en une action, puis annule le déplacement en une deuxième action. **Rétablir** restaure les deux modifications.
4. Exportez le JSON, puis réimportez le fichier dans une nouvelle session. Retrouvez l’ordre **Ville**, **Code postal** dans **Adresse**, et la même disposition en aperçu. Saisissez « Cotonou » et « 01 BP 1234 » dans les deux champs pour faire apparaître **Indications d’accès**.

La disposition est enregistrée dans `startWithNewLine` sur la question ou le panneau. Les noms techniques, les conditions et les réglages importés restent dans le document lors d’un déplacement. [Panneaux SurveyJS](https://surveyjs.io/form-library/examples/set-properties-on-multiple-questions-using-panel/documentation) · [Disposition sur une ligne](https://surveyjs.io/form-library/examples/arrange-multiple-questions-in-single-line/documentation)

## Vérifier la mise en page des panneaux

1. Importez [Préparer une livraison](docs/exemples/mise-en-page-panneaux.json). Dans **Contact**, choisissez **Nom du contact**, puis **Propriétés → Mise en page**. Saisissez `60%` dans **Largeur**, `180px` dans **Largeur minimale** et `80%` dans **Largeur maximale**. Appuyez sur Entrée ou quittez le champ pour appliquer chaque largeur. Réglez **Référence du dossier** sur `40%` et `160px` de largeur minimale, puis choisissez **Même ligne que le précédent** dans **Disposition**.
2. Sur **Référence du dossier**, atteignez **Monter** au clavier et activez-le avec Entrée. Vérifiez que le focus reste sur **Monter**, que le champ est toujours sélectionné et que sa position est annoncée. Choisissez **Même ligne que le précédent** sur **Nom du contact** pour placer le nom à droite de la référence. Dans **Aperçu**, les champs restent côte à côte en mode **Bureau** et s’empilent en mode **Mobile**.
3. Dans **Réglages → Mise en page du formulaire**, choisissez **Grille de colonnes**. Sélectionnez le panneau imbriqué **Adresse**, choisissez **À gauche de la saisie** pour les titres et saisissez `65` et `35` dans les largeurs des colonnes. Cliquez sur **Appliquer les largeurs de colonnes**. Sélectionnez **Indications d’accès** et saisissez `2` dans **Colonnes occupées**. Sur **Créneaux possibles**, choisissez deux **Colonnes des options**.
4. Exportez et réimportez le formulaire. En **Aperçu**, vérifiez de nouveau les profils **Bureau** et **Mobile**, ainsi que les deux colonnes d’**Adresse**. Saisissez une référence puis quittez le champ avec Tab. Vérifiez que **Indications d’accès** apparaît et que **Réponses de test** affiche la clé `dossier`. Le JSON exporté conserve le panneau `adresse` dans `contact`, les noms techniques et les métadonnées `referenceExterne`.

Les propriétés sont natives SurveyJS. Le mode grille déduit le nombre de colonnes des lignes et de la portée des éléments. Il peut prendre la priorité sur les largeurs individuelles au sein d’un même panneau. L’éditeur propose des réglages pour les grilles jusqu’à 24 colonnes. Le concepteur représente l’ordre et les regroupements, et **Aperçu** affiche les dimensions appliquées au formulaire répondant. [Grille et alignement SurveyJS](https://surveyjs.io/form-library/documentation/api-reference/panelmodelbase)

## Vérifier les panneaux répétables

1. Sur une page vide, choisissez **Types de questions → Panneau répétable**. Saisissez « Contact » dans **Titre du panneau**. Dans **Occurrences du panneau**, réglez le minimum et le nombre initial à `1`, puis le maximum à `3`. Cliquez sur **Appliquer les occurrences**.
2. Gardez **Contact** sélectionné et ajoutez un champ **Texte** intitulé « Nom ». Le champ apparaît dans **Modèle de Contact**. Une question ajoutée depuis le modèle rejoint la même occurrence.
3. Ouvrez **Aperçu**. Vérifiez qu’il y a une entrée au départ et que vous pouvez en ajouter deux. Le bouton d’ajout disparaît à trois entrées. Retirez deux entrées et vérifiez que le bouton de retrait disparaît à une entrée.
4. Importez [Carnet de contacts](docs/exemples/contacts-repetables.json). Renommez le **Libellé** « Nom » en « Nom complet ». Vérifiez **Annuler**, puis **Rétablir**. En aperçu, choisissez **Téléphone** au premier contact et **Courriel** au deuxième. Le champ **Numéro de téléphone** apparaît uniquement pour le premier. Exportez puis réimportez le JSON. Rejouez le parcours et vérifiez que le nom technique `nom`, les expressions et les propriétés supplémentaires sont conservés.

Un champ du modèle se réorganise au sein de son panneau répétable. Dans **Règles → Conditions**, les sources compatibles peuvent venir de l’occurrence courante, parente, précédente ou suivante. Le nombre calculé d’occurrences se règle dans l’onglet **JSON**. [Panneaux répétables SurveyJS](https://surveyjs.io/form-library/documentation/api-reference/dynamic-panel-model) · [Grille de compatibilité](docs/compatibilite-json.md#grille-de-compatibilité)

## Vérifier les validations avancées

1. Importez le formulaire **Inscription à une session** et choisissez **Remplacer le brouillon**. Sélectionnez **Nombre de places** et ouvrez **Propriétés → Validations avancées**. Sous **Plage numérique**, retrouvez le minimum `1` et le maximum `5`. Remplacez le **Message au-dessus du maximum** par « Choisissez cinq places au maximum. ». Vérifiez **Annuler**, puis **Rétablir**. [Fichier JSON](docs/exemples/validations-avancees.json)
2. Dans **Aperçu**, choisissez **Individuelle**, saisissez `6` places et cliquez sur **Terminer**. Le nouveau message apparaît. Corrigez la valeur à `5`. Le nom de l’organisation peut rester vide et **Besoins du groupe** est en lecture seule. **Terminer** affiche la fin du formulaire.
3. Cliquez sur **Réinitialiser les réponses**, choisissez **En groupe**, puis cliquez sur **Terminer**. Le message « Indiquez le nom de votre organisation. » apparaît et **Besoins du groupe** devient modifiable. Saisissez « AB » pour vérifier la longueur, puis « TEST » pour vérifier le validateur importé. Saisissez « Atelier du Bénin », puis `12` dans **Code de réservation** pour vérifier le format. Corrigez avec `AB123` et terminez le formulaire.
4. De retour dans l’éditeur, sélectionnez **Nom de l’organisation**. Dans **Validations avancées → Longueur et format**, modifiez la **Longueur du texte** et cliquez sur **Appliquer la validation**. Retrouvez la **Condition de validation** importée dans la même liste. Exportez puis réimportez le fichier et rejouez le parcours de groupe.

Dans **Validations avancées**, **Condition d’obligation** rend une réponse obligatoire lorsque la règle est vraie. **Condition de modification** autorise la saisie lorsque la règle est vraie. **Ajouter une validation** propose les réglages adaptés au champ. Une **Condition de validation** affiche le message choisi si son expression vaut faux. Activez **Réponse obligatoire** pour qu’un répondant doive effectuer une sélection avant l’application du validateur **Nombre de réponses**. [Validations SurveyJS](https://surveyjs.io/form-library/documentation/data-validation) · [Conditions SurveyJS](https://surveyjs.io/form-library/documentation/design-survey/conditional-logic)

### Vérifier les validations croisées, les cellules et les sous-champs

1. Importez **Réservation de matériel**. Sélectionnez **Équipements**. Dans **Propriétés → Validations avancées → Validateurs de réponse**, ajoutez **Nombre de réponses**, réglez le maximum à `1` et indiquez « Choisissez un seul équipement. ». [Fichier JSON](docs/exemples/validation-des-reservations.json)
2. Sur **Nombre de participants**, ajoutez une **Condition de validation** et saisissez `{participants} <= {capacite}` avec le message « Le nombre de participants dépasse la capacité. ». Utilisez **Insérer une référence** pour ajouter `capacite`.
3. Sur **Référence et contact**, ouvrez **Zones de texte → Validations de la zone 1**. Ajoutez une **Condition de validation** avec `{reference.code} = 'RES-123'` et le message « Saisissez le code RES-123. ».
4. Sur **Stocks à réserver**, ouvrez **Colonne 1 → Expressions et validations des cellules**. Dans **Valeur numérique**, passez le maximum de `4` à `3`. Vérifiez que le message traduit et le validateur externe restent présents à l’export. Réimportez ce JSON.
5. En **Aperçu**, sélectionnez deux équipements, indiquez `12` participants, `ABC` comme code et `4` unités. Cliquez sur **Terminer** et vérifiez les quatre messages. Gardez un équipement et saisissez `10`, `RES-123` et `3`. Cliquez sur **Terminer** et vérifiez que le formulaire est terminé.

## Vérifier les règles composées

1. Importez **Inscription à une visite** et choisissez **Remplacer le brouillon**. Dans **Règles**, choisissez la cible **Nom de l’organisation** et l’effet **Afficher**. [Fichier JSON](docs/exemples/regles-composees.json)
2. Gardez **ET · Tous les critères** et réglez le premier critère sur **Nombre de participants ≥ 3**. Cliquez sur **Ajouter un groupe**. Dans ce groupe, sélectionnez **OU · Au moins un critère**, puis réglez ses deux critères sur **Profil = Groupe** et **Avez-vous une invitation ? = Oui**. Cliquez sur **Appliquer la règle**. Utilisez **Annuler** puis **Rétablir** pour vérifier que l’action entre dans l’historique.
3. En **Aperçu**, essayez **Individuel**, **3** participants et **Non**. Le champ **Nom de l’organisation** est masqué. Choisissez **Groupe** pour l’afficher. Passez à **2** participants pour le masquer même avec une invitation. Revenez à **3** participants avec **Individuel** et **Oui** pour vérifier le second chemin d’affichage.
4. Dans le **Concepteur**, renommez le nom technique de **Profil** en `profil_visite`. Vérifiez que le dialogue cite **Nom de l’organisation**. Après confirmation, l’onglet **Règles** affiche la nouvelle référence. Exportez, réimportez et rejouez les deux chemins. La règle de **Nom de l’accompagnateur**, qui utilise un calcul, reste modifiable dans **JSON**.

L’onglet **Règles** gère l’affichage, l’autorisation de saisie et l’obligation sur les questions compatibles, les panneaux et les pages SurveyJS. L’obligation d’une page ou d’un panneau statique demande au moins une réponse dans cette section. Dans un panneau répétable, une règle peut combiner les réponses du formulaire avec celles de l’occurrence courante. Les expressions qui utilisent d’autres opérations restent accessibles dans **JSON**. La liste signale les erreurs de syntaxe, les références introuvables dans le document et les dépendances circulaires entre les règles. [Grille de compatibilité](docs/compatibilite-json.md#grille-de-compatibilité) · [Conditions SurveyJS](https://surveyjs.io/form-library/documentation/design-survey/conditional-logic)

## Vérifier les sources et les filtres des règles

1. Importez **Réservation d’une visite**. Dans **Règles → Conditions**, choisissez **Adresse de facturation** et l’effet **Afficher**. Choisissez la source **prix_total**, le type **Nombre**, l’opérateur **est supérieur ou égal à** et la valeur **60**. Cliquez sur **Appliquer la règle**. [Fichier JSON](docs/exemples/sources-regles.json)
2. Créez une règle **Afficher** pour **Numéro de téléphone** avec **Canal de contact** dans l’occurrence en cours et **Téléphone** comme valeur. Créez aussi une règle **Afficher** pour **Lieu de retrait** lorsque **Coordonnées de la réservation › Ville** est égale à **Cotonou**.
3. Dans **Aperçu**, passez de **3** à **4** participants. L’adresse de facturation apparaît à **4**. Passez de **Porto-Novo** à **Cotonou** pour faire apparaître le lieu de retrait. Choisissez **Téléphone** au premier contact et **Courriel** au second. Inversez les réponses. Le numéro apparaît uniquement dans l’occurrence qui a choisi **Téléphone**.
4. Dans le **Concepteur**, renommez **Canal de contact** avec le nom technique `mode_contact` et confirmez la mise à jour. Dans **Règles**, recherchez `mode_contact`, filtrez par **Numéro de téléphone** et par **Afficher**. Vérifiez la référence `{panel.mode_contact}`. Exportez, réimportez et rejouez l’aperçu.
5. Dans **Règles → Calculs**, vérifiez que **Retirer le calcul** est désactivé pour `prix_total` tant qu’une règle l’utilise. Dans le **Concepteur**, ouvrez **Coordonnées de la réservation** et cliquez sur **Supprimer la zone 1**. Le dialogue cite **Lieu de retrait**. Après confirmation, vérifiez que cette règle a disparu et que la zone **Référence interne** est toujours présente.

La comparaison visuelle accepte aussi les lignes de matrices, les cellules compatibles et l’index d’une occurrence (`panelIndex`, à partir de zéro). Une comparaison sur une valeur calculée peut utiliser un nombre, du texte ou un booléen. Les expressions hors de ce périmètre restent accessibles dans **JSON**.

## Vérifier les matrices et panneaux dynamiques avancés

1. Lancez `npm ci` puis `npm run dev`. Importez **Préparation d’un atelier**. [Formulaire de départ](docs/exemples/matrices-panneaux-avances.json)
2. Sélectionnez **Matériel à préparer**. Dans **Lignes → Visibilité de la ligne 2**, appliquez `{places} >= 2`. Dans **Colonne 1 → Expressions et validations des cellules**, appliquez `{places} >= 2 and {rowName} = 'prioritaire'` à **Afficher la cellule si**. Appliquez `{rowName} = 'prioritaire'` à **Exiger une réponse dans la cellule si** et `{places}` à **Minimum calculé de la cellule**. Ajoutez une **Condition de validation** avec `{row.quantite} <= 5` et le message « Prévoyez au plus cinq kits. ».
3. Dans **Colonne 2 → Expressions et validations des cellules**, prenez **Formats disponibles** comme source et **Choix sélectionnés** comme mode. Dans **Badges → Expressions de la matrice**, appliquez `{places}` à **Nombre de lignes calculé**. Dans **Participants → Expressions des occurrences**, appliquez `{places}` à **Nombre d’occurrences calculé** et `{panel.masquer} <> true` à **Afficher une occurrence si**.
4. En **Aperçu**, avec **1** place, vérifiez que la cellule de quantité et la ligne **Kit standard** sont masquées et que le formulaire affiche un badge et un participant. Passez à **2**. Vérifiez que **Kit standard** et la cellule du **Kit prioritaire** apparaissent, avec deux badges et deux participants. La quantité **1** est sous le minimum, **6** déclenche le message personnalisé et **2** est acceptée. Cochez uniquement **Papier** et vérifiez que la liste de formats de la matrice propose seulement **Papier**.
5. Passez à **5** places. Vérifiez que la matrice **Badges** et le panneau **Participants** s’arrêtent à trois occurrences. Activez **Masquer ce participant** dans la première occurrence et vérifiez que seules les deux autres restent visibles. Exportez le JSON, réimportez-le et rejouez l’aperçu.

## Vérifier la navigation et les déclencheurs

1. Importez **Inscription à un atelier de découverte**. Ouvrez **Règles → Déclencheurs → Nouveau déclencheur**. Choisissez **Sauter vers une question**, sélectionnez **Adresse électronique** comme destination et ajoutez le critère **Souhaitez-vous participer ? = Oui, je participe**. Cliquez sur **Appliquer le déclencheur**. [Fichier JSON](docs/exemples/navigation-declencheurs.json)
2. Ajoutez un déclencheur **Terminer le formulaire** pour **Souhaitez-vous participer ? = Non, je ne participe pas**. Utilisez **Annuler** puis **Rétablir** pour vérifier que l’ajout entre dans l’historique.
3. Dans **Aperçu**, choisissez **Oui, je participe**. Le formulaire passe directement aux coordonnées, sur **Adresse électronique**. Cliquez sur **Réinitialiser les réponses** et choisissez **Non, je ne participe pas**. Cliquez sur **Terminer**. La confirmation s’affiche depuis la première page.
4. Exportez et réimportez le JSON, puis rejouez les deux parcours. Dans le **Concepteur**, ouvrez **Coordonnées** et supprimez **Adresse électronique**. Le dialogue cite le déclencheur du saut. Après confirmation, **Règles → Déclencheurs** affiche **Destination introuvable « courriel ».** Choisissez une autre destination pour réparer le saut ou annulez la suppression pour retrouver la destination d’origine.

Dans le même formulaire, l’action **Attribuer une valeur** peut renseigner **Statut de l’inscription** avec le texte `Confirmée`. L’action **Copier une réponse** peut renseigner **Adresse de contact** à partir d’**Adresse électronique**. Pour vérifier **Exécuter une expression**, saisissez `{places} * 2`, choisissez **Places réservées** pour le résultat et ajoutez le critère **Nombre de places > 0**. Le format **JSON** d’une valeur fixe accepte notamment les nombres, les booléens, les listes et les objets.

Les déclencheurs sont enregistrés dans `triggers` et exécutés par SurveyJS. Le moteur applique le saut quand la condition devient vraie et la fin anticipée lorsque le répondant valide la page. L’éditeur met à jour les destinations et les sources directes lors d’un renommage. Le mode **Expression SurveyJS** permet d’éditer les conditions avancées, y compris celles qui proviennent d’un import. [Déclencheurs SurveyJS](https://surveyjs.io/form-library/documentation/design-survey/conditional-logic#conditional-survey-logic-triggers) · [Grille de compatibilité](docs/compatibilite-json.md#grille-de-compatibilité)

## Vérifier les déclencheurs et expressions imbriqués

1. Importez **Tarif d’un atelier** et ouvrez **Règles → Déclencheurs → Nouveau déclencheur**. Choisissez **Exécuter une expression**, puis **Remise appliquée** comme réponse pour le résultat (`participants[0].reduction`). Dans **Expression à exécuter**, insérez **Places invitées** et ajoutez ` * 5`. Sélectionnez **Expression SurveyJS** dans **Mode de condition**, insérez **Places réservées**, complétez avec ` >= 3` et appliquez le déclencheur. [Formulaire de départ](docs/exemples/declencheurs-expressions.json)
2. Dans **Règles → Calculs → Nouveau calcul**, créez `total` avec `({places} + {participants[0].invites}) * 10`. Insérez les deux réponses via le sélecteur. Dans le **Concepteur**, sélectionnez le bloc HTML et insérez `{total}` à la suite du texte « Estimation de l’atelier ».
3. En **Aperçu**, saisissez **2** places invitées et **1** place réservée. Le montant est de **30** et la remise est vide. Passez à **3** places réservées. Le montant devient **50** et la remise vaut **10**. Exportez puis réimportez le JSON et rejouez le parcours.
4. Dans le **Concepteur**, supprimez **Remise appliquée** et confirmez. **Règles → Déclencheurs** affiche **Destination introuvable « participants[0].reduction ».** Annulez la suppression ou choisissez une autre destination.

## Vérifier un quiz minuté

1. Importez **Vérifier une réservation** dans la démo de la branche. Le quiz comporte une page de consignes et deux pages de questions. Dans **Réglages → Logo et page de départ**, vérifiez que la première page sert de page de départ. [Fichier JSON](docs/exemples/parite-creator-quiz.json)
2. Dans le **Concepteur**, sélectionnez chaque question et réglez **Propriétés → Évaluation → Bonne réponse** sur **10** pour **Capacité** et **À la fin du créneau** pour **Créneau**. Pour vérifier l’édition, choisissez temporairement une autre option, puis rétablissez la bonne réponse.
3. Dans **Réglages → Minuterie du quiz**, activez la minuterie, réglez **Durée totale (secondes)** sur **45** et **Durée par défaut par page (secondes)** sur **20**. Dans le **Concepteur**, sélectionnez la page **Créneau** et définissez **Propriétés → Navigation de la page → Durée de cette page (secondes)** sur **8**.
4. Dans **Réglages → Fin du formulaire**, gardez l’écran de fin affiché. Dans **Message de fin (HTML)**, saisissez `<h2>Résultat du quiz</h2><p>Score {correctAnswers}/{questionCount}</p>`. Le groupe **Résultat du quiz** du sélecteur de références propose les deux valeurs.
5. Ouvrez **Aperçu**. Vérifiez que le temps commence à s’écouler après **Démarrer le quiz**. Répondez correctement aux deux questions et cliquez sur **Terminer** pour obtenir **2/2**. Réinitialisez l’aperçu, répondez **10** puis **Le lendemain**. Laissez expirer les **8** secondes sur **Créneau** et vérifiez le résultat **1/2**.
6. Exportez puis réimportez le JSON. Retrouvez les deux bonnes réponses, la durée totale, la durée par défaut, la durée spécifique et le message final. Rejouez les deux parcours. Dans **Tester le brouillon**, vérifiez également le rendu répondant.

Une durée totale vide ou à zéro laisse le formulaire sans limite globale. Une durée de page vide ou à zéro reprend la durée par défaut du formulaire. À l’échéance, SurveyJS tente de passer à la page suivante ou de terminer le quiz. Les validations applicables à la navigation peuvent bloquer cette tentative. Le score utilise les réponses techniques conservées dans `correctAnswer`. Pour les formats structurés ou les options distantes, saisissez cette valeur dans **Bonne réponse (JSON)**. [Compatibilité JSON](docs/compatibilite-json.md#grille-de-compatibilité)

## Vérifier les calculs et le texte dynamique

1. Importez **Estimation de commande**. Dans **Règles → Calculs → Nouveau calcul**, nommez la valeur `total` et saisissez `{quantite} * {prix}` dans **Expression SurveyJS**. Vous pouvez choisir les réponses dans **Insérer une référence**. Cliquez sur **Appliquer le calcul**, puis utilisez **Annuler** et **Rétablir** pour vérifier l’historique. [Fichier JSON de départ](docs/exemples/calculs-texte-dynamique.json)
2. Dans le **Concepteur**, sélectionnez **Prix unitaire**. Saisissez « Total estimé » suivi d’une espace dans **Texte d’aide**, choisissez `{total}` dans **Insérer une référence**, puis ajoutez « € » précédé d’une espace.
3. Ouvrez **Aperçu**. Saisissez **2** et **15**. L’aide affiche **Total estimé 30 €**. Passez la quantité à **3** et vérifiez **Total estimé 45 €**. Exportez et réimportez le JSON, puis rejouez le calcul.
4. Dans **Règles → Calculs**, ajoutez `total_ttc` avec l’expression `{total} * 1.2`. Modifiez ensuite l’expression de `total` en `{total_ttc}`. Le message **Dépendance circulaire** indique la boucle et **Appliquer le calcul** est désactivé.

Les valeurs sont enregistrées dans `calculatedValues`. Cochez **Inclure dans les réponses** pour enregistrer une valeur calculée avec les réponses SurveyJS. Le concepteur propose les références dans le titre du formulaire, ainsi que dans les titres et descriptions éditables des pages, des panneaux et des questions. Les calculs et les textes qui utilisent une valeur sont indiqués avant son renommage ou sa suppression. Les variables et fonctions apportées par l’application hôte sont signalées lorsqu’elles sont absentes de la démo. [Calculs et textes dynamiques SurveyJS](https://surveyjs.io/form-library/documentation/design-survey/conditional-logic#calculated-values) · [Grille de compatibilité](docs/compatibilite-json.md#grille-de-compatibilité)

## Vérifier une condition d’affichage

1. Sur **Page 1**, ajoutez un **Choix unique** et donnez-lui le libellé « Statut ». Renommez les options « Particulier » et « Entreprise ».
2. Ajoutez une page « Projet » et une question **Texte** nommée « Précisez votre activité ». Dans **Propriétés → Condition d’affichage**, choisissez **Statut** comme **Question source**, **est égal à** comme **Opérateur** et **Entreprise** comme **Valeur**. Cliquez sur **Appliquer la condition**.
3. Sous la carte de la question, ouvrez **Tester la condition**. Choisissez **Particulier** et vérifiez que « Précisez votre activité » est masquée. Choisissez **Entreprise** pour l’afficher, puis revenez à **Particulier** pour la masquer de nouveau.
4. Revenez sur **Page 1** et sélectionnez **Statut**. Saisissez `statut` dans **Nom technique** et cliquez sur **Vérifier le renommage**. Le dialogue liste « Précisez votre activité ». Confirmez et rejouez le test de la condition.
5. Sur **Statut**, cliquez sur **Supprimer la question**. Vérifiez que le dialogue cite « Précisez votre activité ». Annulez pour conserver la règle. En confirmant, vous retirez la règle de « Précisez votre activité », qui reste dans le formulaire.

La règle est enregistrée dans la propriété SurveyJS `visibleIf`. Le choix utilise la valeur technique de l’option, de sorte que le changement de son libellé conserve la règle. Les questions qui créeraient un cycle sont indisponibles comme sources. Le test sous la carte affiche la question sélectionnée et les questions dont elle dépend.

## Tester le brouillon en aperçu mobile

1. Créez le formulaire à deux pages des étapes 1 et 2 de [Vérifier une condition d’affichage](#vérifier-une-condition-daffichage). Ajoutez « Nom complet » sur la première page, cochez **Réponse obligatoire**, puis ajoutez « Décrivez votre projet » sur la deuxième page.
2. Sélectionnez « Précisez votre activité » sur la deuxième page, puis cliquez sur **Aperçu → Mobile**. Le formulaire s’ouvre à sa première page. Cliquez sur **Suivant** avec le nom vide et vérifiez que SurveyJS bloque la navigation.
3. Saisissez un nom. Avec « Particulier », la question sur l’activité reste masquée. Revenez sur la première page et choisissez « Entreprise » pour la faire apparaître sur la deuxième.
4. Cliquez sur **Réinitialiser les réponses**. L’aperçu reste en largeur mobile et revient à la première page avec les champs vides.
5. Cliquez sur **Revenir à l’éditeur**. La deuxième page est toujours active et « Précisez votre activité » retrouve le focus. Un nouvel aperçu ouvre un formulaire vierge de réponses.

Sur petit écran, ouvrez **Palette** pour ajouter des questions et **Propriétés** pour modifier la page ou la question sélectionnée. Depuis un panneau, utilisez **Fermer** ou **Échap** pour rendre le focus au bouton d’ouverture. **Ajouter une page** ouvre directement les propriétés de la nouvelle page.

## Rejouer le parcours « Demande de devis »

1. Ouvrez la démo dans une session avec un brouillon vide. Activez **Modifier le titre**, saisissez « Demande de devis » et cliquez sur **Appliquer**. Dans **Titre de la page**, saisissez « Coordonnées ».
2. Ajoutez **Texte** avec le libellé « Nom complet » et cochez **Réponse obligatoire**. Ajoutez **Choix unique** avec le libellé « Statut » et les options « Particulier » et « Entreprise ». Ajoutez aussi **Texte long** avec le libellé « Décrivez votre projet ».
3. Ajoutez une page « Projet », revenez sur « Coordonnées » et sélectionnez « Décrivez votre projet ». Au clavier, choisissez « Projet » dans **Page de destination**, puis activez **Déplacer**. Activez **Annuler**, puis **Rétablir**, et vérifiez à chaque étape la page active et la sélection.
4. Sur « Projet », ajoutez **Texte** avec le libellé « Précisez votre activité ». Choisissez **Statut · Coordonnées**, **est égal à** et **Entreprise** dans **Condition d’affichage**, puis cliquez sur **Appliquer la condition**.
5. Ouvrez **Aperçu → Mobile**. **Suivant** doit bloquer la navigation tant que « Nom complet » est vide. Après avoir renseigné le nom, testez « Particulier » puis « Entreprise ». La question sur l’activité doit apparaître pour « Entreprise ». Réinitialisez les réponses et revenez à l’éditeur pour retrouver la question sélectionnée.
6. Choisissez **Exporter le JSON**. Dans une nouvelle session de navigateur, utilisez **Importer le JSON** puis **Remplacer le brouillon**. Vérifiez le titre, les deux pages et l’ordre des questions. Rejouez la validation et les deux branches de la condition.

## Importer et exporter un formulaire JSON

1. Cliquez sur **Importer le JSON** et choisissez [le formulaire avec réglages supplémentaires](docs/exemples/proprietes-supplementaires.json). Le dialogue indique deux pages, quatre questions ou blocs, dont un en lecture seule. Cliquez sur **Annuler** pour revenir au brouillon, ou choisissez **Remplacer le brouillon** pour ouvrir le formulaire importé.
2. Sélectionnez **Nom complet** sur **Coordonnées** et modifiez son **Libellé**. Dans **Projet**, le bloc `instructions_projet` est en lecture seule et « Précisez votre activité » conserve son expression SurveyJS complexe.
3. Cliquez sur **Exporter le JSON**. Vérifiez que `formulaire.json` contient le nouveau libellé et conserve `referenceExterne`, `parametresExternes`, le `placeholder`, les `validators`, le bloc `html` et l’expression `visibleIf`. Les valeurs techniques des options et leurs propriétés sont également conservées.
4. Importez un fichier dont la structure est invalide, par exemple [le `package.json` du dépôt](package.json). Un message explique l’erreur et le formulaire modifié reste disponible.
5. Importez [Demande de devis](docs/exemples/demande-de-devis.json), ouvrez **Aperçu** et vérifiez les deux branches de « Statut ». Exportez et réimportez le formulaire, puis vérifiez la condition à nouveau. [Le formulaire de contact](docs/exemples/formulaire-simple.json) illustre le format SurveyJS à page unique.

L’import accepte les formulaires avec `pages` ou avec une liste `elements` à la racine, ainsi que l’alias SurveyJS `questions`. Les éléments dont le type ou les réglages ne sont pas éditables restent visibles dans l’éditeur. Une expression en lecture seule qui référence une question peut bloquer le renommage, la suppression ou le retrait d’une option de cette question. L’export contient la définition du formulaire. L’aperçu filtre le HTML avant affichage et désactive l’envoi des réponses, les redirections et le cookie de fin de formulaire. [Documentation du rendu HTML SurveyJS](https://surveyjs.io/form-library/examples/add-html-form-field/documentation)

## Modifier le brouillon dans l’onglet JSON

1. Ouvrez la démo dans une fenêtre privée et passez à l’onglet **JSON**. Remplacez le texte par `{`. Le diagnostic indique une erreur de syntaxe. Saisissez ensuite `{"pages":[]}` pour obtenir une erreur de structure. Revenez au **Concepteur** et vérifiez que **Page 1** est disponible.
2. Rouvrez **JSON**, collez l’exemple « Demande de rappel » et cliquez sur **Appliquer le JSON**. Retrouvez les deux questions dans le **Concepteur**. En **Aperçu**, choisissez **Par téléphone** pour afficher **Numéro de téléphone**, puis **Par courriel** pour le masquer. [Exemple à coller](docs/exemples/demande-de-rappel.json) · [Conditions d’affichage SurveyJS](https://surveyjs.io/form-library/documentation/design-survey/conditional-logic)
3. Fermez l’aperçu et cliquez une fois sur **Annuler** dans l’historique. Le brouillon de départ revient. Cliquez sur **Rétablir**, exportez le JSON et réimportez le fichier dans une nouvelle session. Rejouez les deux choix en aperçu et vérifiez que le fichier exporté contient `referenceExterne` avec la valeur `RAPPEL-001`.

L’onglet conserve le texte saisi pendant la navigation entre **Concepteur** et **JSON**. L’aperçu, l’export et la sauvegarde utilisent le brouillon appliqué. Si le brouillon change pendant la saisie, **Recharger depuis le brouillon** remplace le texte de l’onglet par la version courante. Une application du JSON forme une seule étape d’historique.

## Vérifier le brouillon et l’historique

1. Ajoutez une question **Texte**, puis saisissez « Nom complet » dans **Libellé**. Activez **Annuler** une fois pour retrouver le libellé initial. Activez **Rétablir** pour retrouver « Nom complet ».
2. Ajoutez une page **Projet**. Revenez sur la première page, sélectionnez « Nom complet » et utilisez **Page de destination → Projet**, puis **Déplacer**. Au clavier, activez **Annuler** pour retrouver la question sélectionnée sur sa page de départ, puis **Rétablir** pour la retrouver sur **Projet**.
3. Attendez le message **Brouillon enregistré** et actualisez la démo à la même adresse. Ouvrez **Projet** et vérifiez la présence de « Nom complet ». L’historique repart de la définition enregistrée à chaque chargement.

Chaque saisie dans un même champ forme une étape d’historique jusqu’à la sortie du champ. Une modification après une annulation efface les étapes à rétablir. Un import confirmé peut aussi être annulé. La démo garde la définition du formulaire dans le stockage local de ce navigateur. Si l’enregistrement échoue, le brouillon reste ouvert et le bouton **Réessayer** relance la sauvegarde.

## Vérifier les thèmes

1. Importez **Formulaire de contact** avec **Importer le JSON → Remplacer le brouillon**. Dans **Thème**, sélectionnez **Contrasté sombre**. Ouvrez **Aperçu** et vérifiez le fond sombre. [Formulaire de contact](docs/exemples/formulaire-simple.json)
2. Cliquez sur **Revenir à l’éditeur**. Saisissez `#7c3aed` dans **Couleur principale**, `#202038` dans **Couleur de fond** et `#f6f4ff` dans **Couleur du texte**. Choisissez **Georgia** et l’espacement **Aéré**, puis cliquez sur **Appliquer les réglages**. En **Aperçu**, **Terminer** devient violet et les libellés passent en Georgia. Vérifiez aussi le mode **Mobile**, puis utilisez **Annuler** et **Rétablir** pour retrouver les deux rendus.
3. Téléchargez `theme.json` avec **Exporter le thème**, cliquez sur **Réinitialiser le thème**, puis rechargez le fichier avec **Importer le thème**. Rouvrez l’aperçu et retrouvez le fond sombre, le bouton violet, la police et les espacements. La barre de la démo, les onglets et les commandes de l’aperçu gardent leurs styles.
4. Essayez **Importer le thème** avec le JSON du formulaire. Le panneau signale que le fichier doit contenir un thème. Exportez ensuite le formulaire avec **Exporter le JSON** et réimportez-le dans une session neuve pour retrouver le formulaire et son thème. [Exemple de thème autonome](docs/exemples/theme-atelier.json)

### Vérifier un en-tête avancé sur ordinateur et mobile

1. Importez le **Formulaire de contact**, puis chargez le thème d’exemple dans **Thème → Importer le thème**. Dans **Mise en page de l’en-tête avancé**, réglez **Hauteur sur mobile (px)** à `152`. Choisissez `#daeff5` pour **Fond de l’en-tête avancé** et `#efe9fa` pour **Fond des champs de saisie**. Cliquez sur **Appliquer les réglages**. [Formulaire de contact](docs/exemples/formulaire-simple.json) · [Thème avec en-tête avancé](docs/exemples/theme-entete-avance.json)
2. Ouvrez **Aperçu** et comparez **Bureau** et **Mobile**. Vérifiez l’en-tête bleu, le titre en Georgia, le fond vert pâle des cartes et les champs lilas. Sur ordinateur, le titre est centré dans un en-tête de 224 px. Sur mobile, SurveyJS aligne le titre à gauche et l’en-tête mesure 152 px.
3. Téléchargez `theme.json` avec **Exporter le thème**, réinitialisez le thème, puis importez le fichier téléchargé. Vérifiez que les réglages et les deux rendus reviennent. L’export JSON du formulaire conserve également le thème sous `formesquisseTheme`.
4. Chargez le schéma exporté via **JSON → Exporter pour Creator** et le fichier `theme.json` dans un rendu SurveyJS de la même version que le projet. Dans une application SurveyJS, construisez le modèle avec `new Model(schema)`, puis appelez `model.applyTheme(theme)`, où `schema` et `theme` sont les deux objets JSON téléchargés. Comparez à 1440 px et 390 px. [Échange avec SurveyJS Creator](docs/compatibilite-json.md#échange-avec-surveyjs-creator)

### Format du thème

**Exporter le thème** télécharge un objet SurveyJS `ITheme` autonome nommé `theme.json`. **Importer le thème** charge cet objet et crée une étape dans l’historique du brouillon. Le fichier doit être un objet JSON avec au moins un réglage `ITheme` reconnu. `cssVariables` associe des noms de propriétés CSS personnalisées à des chaînes. Les propriétés supplémentaires sont conservées à l’export. Le rendu utilise les réglages d’apparence reconnus par la Form Library. [Format SurveyJS `ITheme`](https://surveyjs.io/form-library/documentation/api-reference/itheme) · [Variables SurveyJS](https://surveyjs.io/documentation/design-tokens-css-customization)

**Exporter le JSON** inclut le thème appliqué dans la propriété de racine `formesquisseTheme`. Cette propriété accompagne le document reçu par `onChange` et enregistré dans le navigateur par la démo. **Réinitialiser le thème** retire cette propriété et rétablit l’apparence standard de SurveyJS. Choisir un préréglage remplace les réglages du thème courant. **Annuler** permet de les récupérer.

Le titre, la description et le logo appartiennent au schéma du formulaire. Le thème règle leur présentation. L’option **Image fixe** dépend du mode de défilement de SurveyJS. Pour observer cet effet dans un rendu autonome, réglez `fitToContainer` sur `false` dans le schéma.

Pour ouvrir le formulaire dans SurveyJS Creator, téléchargez son schéma avec **JSON → Exporter pour Creator** et le fichier de thème avec **Thème → Exporter le thème**. [Guide d’échange avec Creator](docs/compatibilite-json.md#échange-avec-surveyjs-creator)

## Vérifier les traductions

1. Importez **Inscription à l’atelier** avec **Importer le JSON → Remplacer le brouillon**. Dans **Traductions**, vérifiez que **Langue d’ouverture** indique **Français (fr)**. Choisissez **Anglais (en)** dans **Ajouter une langue**, puis cliquez sur **Ajouter la langue**. [Formulaire à importer](docs/exemples/traductions-atelier.json)
2. Dans **Contenu à traduire**, sélectionnez « Quel est votre profil ? (profil) ». En anglais, saisissez `What is your profile?` dans **Libellé de la question** et `Organization` dans **Option · organisation**. Laissez **Texte d’aide** vide. En **Aperçu**, passez du français à l’anglais avec **Langue de l’aperçu**. Le libellé et le choix traduits changent. L’aide reste « Choisissez votre profil pour continuer. » dans les deux langues. Sélectionnez **Organization** et rebasculez en français pour retrouver ce choix coché.
3. Dans **Traductions**, cliquez sur **Exporter le CSV**. Dans `traductions.csv`, remplacez `What is your profile?` par `Which profile fits you?`, puis cliquez sur **Importer le CSV**. Vérifiez le nouveau libellé en anglais. **Annuler** restaure la traduction précédente en une action et **Rétablir** réapplique l’import.
4. Exportez le JSON, puis réimportez-le dans une session neuve. Vérifiez les deux langues et le texte de repli. Le choix **Organisation** ouvre toujours la page « Votre organisation ».

### Vérifier les traductions avancées

1. Importez **Inscription aux visites**, puis ouvrez **Traductions** et choisissez **Anglais (en)**. Dans **Page → Formulaire**, traduisez **Message de fin (HTML)** en `<p>Thank you for registering.</p>`. [Formulaire à importer](docs/exemples/traductions-avancees.json)
2. Choisissez **Page 1 · Votre visite** et **État de traduction → Traductions manquantes**. Dans la question **Quel créneau choisissez-vous ?**, saisissez `Morning` pour **Option · matin**. Passez à **Tous les états** et traduisez le **Contenu HTML** de `consigne` en `<p>Arrive ten minutes before the visit.</p>`. Laissez **Option · apres_midi** vide en anglais.
3. Exportez le CSV, remplacez `Morning` par `Morning visit`, puis choisissez le fichier avec **Vérifier le CSV**. Le contrôle doit réussir et le brouillon doit encore afficher `Morning`. Importez le fichier et vérifiez `Morning visit`. **Annuler** et **Rétablir** permettent de comparer les deux états en une action. Pour tester le rejet, dupliquez une ligne et vérifiez que l’import signale son numéro sans modifier le brouillon.
4. Exportez et réimportez le JSON. Dans **Aperçu**, choisissez **Anglais (en)**. Vérifiez la consigne anglaise, les deux créneaux `Morning visit` et `L’après-midi`, puis choisissez le second. Sur la page suivante, le champ affiche `Nom complet` en repli. Terminez le formulaire et vérifiez `Thank you for registering.`.

Le filtre **Traductions manquantes** inclut les champs qui ont un texte source, par exemple un texte par défaut, un libellé d’option implicite ou une traduction dans une autre langue. Les emplacements facultatifs encore vides restent accessibles dans **Tous les états**. Les filtres concernent l’affichage. L’export CSV contient le formulaire entier.

### Formats JSON et CSV

La **Langue d’ouverture** correspond à `locale` dans le JSON SurveyJS. Les textes traduits utilisent des objets tels que `{"default":"Nom complet","en":"Full name"}`. Le texte `default` sert de repli pour les langues dont la traduction est vide. Les langues ajoutées par l’éditeur sont mémorisées dans `formesquisseLocales`, y compris avant la première traduction. Cette propriété et les textes localisés suivent le brouillon transmis à `onChange` et exporté en JSON. **Retirer cette langue** retire ses traductions des champs exposés dans l’onglet et peut être annulé. [Localisation SurveyJS](https://surveyjs.io/form-library/documentation/survey-localization)

Le CSV est encodé en UTF-8. L’éditeur exporte avec des virgules et accepte aussi les points-virgules à l’import. Conservez la colonne `champ`, qui identifie chaque texte à partir des noms techniques et valeurs d’option du formulaire. Les pages sans nom unique, les validateurs et les messages de fin conditionnels sont repérés par leur position. Modifiez `default` ou une colonne de langue comme `fr` ou `en`. Une cellule vidée retire la traduction de cette langue. Les champs et langues dont la ligne ou la colonne est omise gardent leur valeur. Les guillemets et retours à la ligne sont pris en charge. Le fichier complet est vérifié avant son application au brouillon.

## Vérifier l’aperçu avancé

1. Importez **Inscription à l’atelier**, ouvrez **Aperçu**, puis choisissez **Mobile** et **Portrait**. Sur **Inscription**, sélectionnez **En groupe**. La page **Votre groupe** devient accessible dans **Page de l’aperçu**. [Formulaire à importer](docs/exemples/apercu-avance-atelier.json)
2. Ouvrez cette page depuis le sélecteur et saisissez `Atelier Bénin`. Choisissez **Anglais (en)** dans **Langue de l’aperçu**, puis **Tablette** et **Paysage**. Vérifiez le libellé **Organization name**, l’aide en français et la valeur saisie. Ouvrez **Réponses de test** pour lire `profil` et `organisation` en JSON. Le bouton **Next** mène à **Contact details** et le sélecteur suit la navigation.
3. Cliquez sur **Réinitialiser les réponses**. L’aperçu revient sur **Registration** avec les réglages d’écran et de langue choisis. Le panneau indique **Aucune réponse de test**. Sélectionnez **Individual** et vérifiez que le formulaire passe directement à **Contact details** et que **Your group** est absente du sélecteur.
4. Saisissez le nom du contact et terminez le formulaire. Consultez les réponses après **Test completed**, puis réinitialisez à nouveau. Fermez l’aperçu, exportez le JSON et réimportez-le. L’aperçu s’ouvre en français sur **Inscription** avec un nouvel essai.

Le sélecteur propose les pages visibles pour les réponses saisies. Pour tester les validations et les embranchements, utilisez la navigation du formulaire. Les dimensions du cadre s’adaptent à l’espace disponible. Les réponses suivent le résultat SurveyJS et restent dans l’aperçu. La réinitialisation recharge le formulaire avec ses éventuelles valeurs par défaut. [Modèle de formulaire SurveyJS](https://surveyjs.io/form-library/documentation/api-reference/survey-data-model)

### Vérifier les éléments masqués et les réglages du concepteur

1. Importez [Inscription à l’atelier](docs/exemples/apercu-avance-atelier.json). Dans le **Concepteur**, sélectionnez **Comment participez-vous ?**. Ouvrez **Aperçu**, choisissez **Mobile** et réglez **Zoom** sur **125 %**.
2. Cliquez sur **Inspecter les éléments masqués**. Sous **Votre groupe**, ouvrez **Nom de l’organisation**. Vérifiez le nom technique `organisation`, la condition de la page et l’absence du champ dans le formulaire répondant. Sélectionnez **En groupe**. Le panneau indique qu’il ne reste aucun élément masqué. Cliquez sur **Revenir au mode répondant**, ouvrez **Votre groupe** et saisissez `Atelier Bénin`.
3. Revenez à **Inscription** et sélectionnez **Seul**. Le formulaire passe à **Coordonnées** et l’inspection affiche de nouveau **Votre groupe**. Fermez l’aperçu avec Échap et vérifiez que le focus revient sur **Comment participez-vous ?**.
4. Dans **Aperçu et réglages du concepteur**, choisissez **Page précédente et suivante** pour l’aperçu et **Sélecteur de page** pour le concepteur. Choisissez **Masqué** pour **Panneau Types de questions** et **Repliable** pour **Panneau Propriétés**. Ouvrez puis fermez **Propriétés** au clavier, vérifiez le retour du focus au bouton et rejouez l’aperçu en utilisant ses flèches. Exportez le JSON et comparez-le au fichier importé.

L’inspection affiche les pages, panneaux et questions masqués d’après l’état de l’essai, y compris les champs des occurrences de panneaux dynamiques. Les libellés suivent la langue de l’aperçu. Les contrôles de navigation de l’aperçu permettent d’atteindre directement une page visible. Pour vérifier les validations et déclencheurs dans l’ordre répondant, utilisez les boutons du questionnaire. Pour vérifier une redirection ou un envoi réel, ouvrez le rendu public dans votre environnement de test.

## Vérifier les fichiers et la signature

1. Importez **Dossier d’inscription** depuis **Importer le JSON**, puis cliquez sur **Remplacer le brouillon**. Dans **Concepteur → Propriétés**, sélectionnez **Justificatifs**. Le panneau **Téléversement** indique une taille maximale de 1 024 octets et permet jusqu’à deux fichiers. Dans **Signature du demandeur → Pavé de signature**, retrouvez le format JPEG, les dimensions 420 × 150 px et l’effacement activé. [Formulaire à importer](docs/exemples/fichiers-signature.json)
2. Préparez `justificatif.txt` avec une ligne de texte et `trop-lourd.txt` dépassant 1 024 octets. Ouvrez **Aperçu**. Sélectionnez d’abord `trop-lourd.txt` et vérifiez le message de taille. Ajoutez ensuite `justificatif.txt` et retrouvez-le dans le champ et dans **Réponses de test**.
3. Tracez une signature, puis cliquez sur **Réponses de test** pour quitter le pavé et lire la réponse `signature`. Le bouton **Vider** retire la signature. **Terminer** signale alors que la signature est obligatoire. Essayez aussi le profil **Mobile**. Réinitialisez les réponses, puis revenez à l’éditeur.
4. Changez la taille maximale à 2 048 octets. Vérifiez avec **Annuler** puis **Rétablir** que la limite passe de 1 024 à 2 048. Exportez le JSON et réimportez-le dans une session neuve. Vérifiez la limite, le format JPEG, le mode de stockage et la propriété `referenceExterne`. Rejouez l’aperçu avec de nouvelles réponses. [Contrat de stockage](#fichiers-et-signatures-dans-lapplication-hôte)

La palette propose **Fichier** et **Signature**. Pour un fichier, une taille de `0` désactive la limite par fichier. En sélection multiple, un nombre maximal de `0` désactive la limite de nombre. Revenir à un fichier unique retire le plafond de la sélection multiple. Le filtre du sélecteur utilise les extensions et types MIME séparés par des virgules. Le pavé de signature peut s’adapter à la largeur disponible tout en conservant les dimensions configurées pour l’image. [Téléversement SurveyJS](https://surveyjs.io/form-library/examples/file-upload/documentation) · [Pavé de signature SurveyJS](https://surveyjs.io/form-library/documentation/api-reference/signature-pad-model)

### Vérifier les réglages avancés et le stockage public

1. Dans **Exemple React**, importez **Dossier d’inscription**. Dans **Justificatifs → Téléversement**, choisissez **Fichiers ou appareil photo**, puis **Caméra arrière** et la catégorie **Documents**. Activez **Demander confirmation avant la suppression**. Dans **Messages et boutons de téléversement**, renseignez **Confirmation pour un fichier** avec `Confirmer le retrait de {0} ?` et **Confirmation pour tous les fichiers** avec `Retirer toutes les pièces ?`. Le moteur remplace `{0}` par le nom du fichier.
2. Dans **Signature du demandeur → Pavé de signature**, choisissez les couleurs et des largeurs de trait de 1,5 et 3,5 px. Vous pouvez définir une image de fond par URL ou URL de données. Si une image est renseignée, le pavé l’affiche à la place de la couleur de fond. Exportez puis réimportez le formulaire et retrouvez ces réglages.
3. Cliquez sur **Tester le stockage des pièces en mode public**. Ajoutez deux petits fichiers texte. Annulez le retrait d’un fichier, puis confirmez-le. Vérifiez que le deuxième fichier reste accessible. Avec un appareil doté d’une caméra et sur une origine HTTPS ou locale, vérifiez aussi la prise de photo après avoir autorisé la caméra.
4. Tracez une signature et faites **Terminer**. Dans les réponses affichées, vérifiez que `justificatifs[0].content` et `signature` contiennent des références `piece-test-…` et que le fichier retiré a disparu. L’exemple utilise un stockage en mémoire, réinitialisé au retour dans le concepteur. [Formulaire à importer](docs/exemples/fichiers-signature.json) · [Contrat de stockage](#fichiers-et-signatures-dans-lapplication-hôte)

## Tester l’exemple SurveyJS

Depuis l’éditeur, cliquez sur **Tester le formulaire SurveyJS** pour ouvrir l’exemple sur **Vos coordonnées**.

1. Laissez **Nom complet** vide et cliquez sur **Suivant**. Vous restez sur **Vos coordonnées** et le message « La réponse à cette question est obligatoire. » s’affiche.
2. Saisissez `Amina Dossou` et cliquez sur **Suivant** pour ouvrir **Préférence de contact**.
3. Choisissez **Non** à la question **Souhaitez-vous être rappelé ?**. Le champ **Numéro de téléphone** est masqué. Choisissez **Oui** et vérifiez que le champ apparaît.
4. Cliquez sur **Terminer** en laissant le numéro vide. Le formulaire signale que **Numéro de téléphone** est obligatoire. Saisissez `+229 01 23 45 67 89` et cliquez à nouveau sur **Terminer**. La confirmation « Merci d'avoir répondu au questionnaire ! » s’affiche.
5. Rechargez la démo et revenez à la deuxième page. Choisissez **Oui**, puis **Non**. Le champ disparaît et **Terminer** mène à la confirmation.

## Vérifications

```sh
npm run check
npm run build
npm test
npm run test:package
npx playwright install --only-shell chromium firefox webkit
npm run test:e2e
```

La compilation génère le JavaScript et les déclarations TypeScript dans `packages/builder/dist/`, puis produit la démo dans `apps/demo/dist/`. Vitest vérifie l’historique, les expressions avec le moteur SurveyJS et la conservation du JSON. `npm run test:package` crée l’archive dans `dist/npm/`, l’installe dans deux applications isolées hors du dépôt et compile les exemples React et SSR. Playwright utilise Chromium pour tester l’aller-retour JSON, le clavier, l’aperçu mobile et l’intégration du paquet.

Le job **Installation, types et compilation** exécute ces contrôles à chaque PR vers `main`. Une exécution réussie fournit les artefacts `paquet-npm`, `sites-compiles` et `site-github-pages`. `sites-compiles` contient la démo et l’exemple React compilés, avec leurs fichiers `licenses.md`. Pour tester la démo locale seule, lancez `npm run preview` et ouvrez l’adresse affichée.

Les parcours **Inscription à un atelier** et **Demande de devis** vérifient le paquet installé dans l’application React indépendante. [Valider l’archive de la CI](docs/validation-livraison.md) · [Notes de version](docs/notes-de-version.md)

## Structure

- `packages/builder` exporte le composant React `FormesquisseBuilder`.
- `apps/demo` fournit le schéma de démonstration dans `src/contact-survey.json` et importe le composant via le workspace npm.
- `examples/react` montre l’intégration dans un projet autonome et la sauvegarde pilotée par l’application hôte.

## Intégration React

Après `npm run build` et `npm run test:package`, essayez l’archive dans un projet React indépendant. Exécutez ces commandes depuis la racine du dépôt avec Node.js 24.

```sh
archive="$PWD/dist/npm/formesquisse-builder-0.1.0.tgz"
exemple="$(mktemp -d)"
cp -R examples/react/. "$exemple/"
cd "$exemple"
npm install "$archive"
npm run build
npm run dev
```

Ouvrez l’adresse affichée par Vite. Ajoutez une question, vérifiez **Brouillon enregistré**, puis rechargez la page pour retrouver la question. Vous pouvez aussi télécharger l’archive `paquet-npm` depuis GitHub Actions et installer son `.tgz` dans une application React existante. Pour tester les changements de la branche, utilisez son archive de CI. La version 0.1.0 du registre correspond à la première livraison.

### Compatibilité React et navigateurs

Le paquet ESM déclare `react` et `react-dom` en `^19.0.0`. Installez les deux à la même version. Les deux configurations ci-dessous utilisent le même fichier `.tgz` avec Node.js 24. Chaque ligne correspond à une application testée.

| React et React DOM | Compilation | Rendu | Parcours Playwright |
| --- | --- | --- | --- |
| 19.3.1 | [TypeScript et Vite 8](examples/react) | Montage dans le navigateur | Chromium, Firefox, WebKit |
| 19.0.0 | [esbuild 0.27.0](examples/ssr) | HTML produit dans Node, hydratation puis montage côté client | Chromium, Firefox, WebKit |

La suite complète tourne sous Chromium. Les six parcours ciblés vérifient l’ajout et le renommage d’une question, la saisie dans l’aperçu, l’export et le remplacement du brouillon par réimport. Les moteurs sont ceux de la version de Playwright verrouillée par le dépôt. Ces essais ne couvrent ni les appareils mobiles réels ni toutes les versions intermédiaires de React.

**Rendu côté serveur.** Dans [l’application SSR](examples/ssr/app.mjs), le serveur et le premier rendu client affichent le même texte d’attente. [Le serveur](examples/ssr/build.mjs) utilise `renderToString` à la compilation. [Le client](examples/ssr/client.mjs) importe les feuilles de style et appelle `hydrateRoot`. Seul l’effet exécuté après le montage lance `import('formesquisse-builder')`. Conservez cette séparation dans votre application et accédez au stockage du navigateur uniquement côté client. Le rendu serveur de l’éditeur lui-même reste hors du périmètre testé.

Pour rejouer la matrice après `npm ci` et l’installation des navigateurs indiquée plus haut, lancez ces commandes depuis la racine.

```sh
npm run build
npm run test:package
npm run test:e2e -- compatibilite.spec.ts
npm run preview -- --outDir ../../dist/verification --host 127.0.0.1 --port 4175
```

Ouvrez [l’exemple Vite](http://127.0.0.1:4175/exemple-react/) et [l’exemple SSR](http://127.0.0.1:4175/exemple-ssr/). Sur ce dernier, désactivez JavaScript et rechargez la page pour retrouver « Chargement de l’éditeur… ». Réactivez JavaScript et rechargez. Vérifiez que la palette apparaît sans erreur d’hydratation dans la console.

### API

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

### Contrat de collaboration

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

**Conflits.** La session compare la base commune, le brouillon et la dernière version acceptée. Les propriétés indépendantes se combinent. Si les deux auteurs ont changé la même propriété différemment, la valeur déjà acceptée prévaut. `takeConflicts()` renvoie puis vide les chemins écartés, par exemple `["pages", "0", "elements", "0", "title"]`. Deux modifications concurrentes d’une liste se combinent uniquement si ses membres gardent les mêmes noms uniques, types et positions. Sinon la liste distante entière prévaut, notamment en cas de déplacement, de renommage ou de liste anonyme. La session vérifie la structure du résultat avant envoi.

**Reprise.** En cas de coupure, gardez la session en mémoire et rappelez `sync()`. Un accusé perdu entraîne le renvoi de la même opération avec le même identifiant. Les saisies ultérieures restent locales jusqu’au prochain envoi. Après cinq refus de révision pendant un appel, relancez la synchronisation après un délai. Vérifiez `hasPendingChanges` et consultez les conflits même après une erreur. Recharger la page perd les changements locaux non transmis.

**Sauvegarde.** La révision de session indique la dernière version partagée connue. La synchronisation ne déclenche ni `saveDocument` ni `saveTheme`. L’hôte décide quand enregistrer durablement le document et comment protéger cette écriture des versions périmées. Seule la confirmation de cette sauvegarde justifie l’état « enregistré ».

Pour rejouer la [recette à deux clients](packages/builder/test/collaboration.test.mjs) avec le formulaire **Demande de devis**, exécutez `npm run build --workspace formesquisse-builder` puis `npx vitest run packages/builder/test/collaboration.test.mjs --reporter=verbose`.

#### Tester la coédition dans la démo

Lancez `npm run dev` et ouvrez **Tester la coédition** (`?mode=coedition`). Les cartes Aïcha et Benoît permettent de passer au clavier ou à la souris entre deux instances React montées dans la même page. Chaque carte indique la connexion, la révision connue et la sélection par nom technique. Le [transport en mémoire](apps/demo/src/collaboration-demo.tsx) est propre à cette page. Deux onglets distincts ne communiquent pas.

1. Sélectionnez Benoît, puis « Adresse e-mail ». Déconnectez Benoît et saisissez « Courriel professionnel » dans **Libellé**. Sa sélection devient invisible pour Aïcha.
2. Avec Aïcha, changez « Nom complet » en « Nom et prénom ». Reconnectez Benoît. Les deux libellés doivent apparaître. Si les deux auteurs ont modifié le même libellé, la version déjà partagée reste visible et le chemin écarté s’affiche chez l’auteur qui se reconnecte.
3. Avec Benoît, sélectionnez « Courriel professionnel » et utilisez **Monter**. Chez Aïcha, vérifiez l’ordre et activez **Lecture seule**. Elle peut sélectionner et recevoir les changements. Elle ne peut ni modifier, ni annuler, ni sauvegarder. Le changement de mode attend la synchronisation des modifications locales.
4. Chez Benoît, **Annuler** puis **Rétablir** partagent chaque nouvel état. Le remplacement du brouillon par une version distante réinitialise la sélection sur la première page et efface les deux piles d’historique. Aïcha ne peut donc pas annuler le déplacement de Benoît.
5. Avec Benoît, cliquez sur **Enregistrer la révision partagée**. Rechargez la page et vérifiez les libellés et l’ordre. Seul le JSON partagé est enregistré dans `localStorage`, sous une clé distincte du brouillon ordinaire. La révision repart à zéro. Les changements hors ligne ou non enregistrés sont perdus au rechargement.

La lecture seule simule un rôle dans la démo. L’application hôte reste responsable des autorisations et de la persistance entre utilisateurs.


### Sauvegarde manuelle et automatique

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

Dans la [démo de sauvegarde](apps/demo/src/save-demo.tsx), lancez `npm run dev` et ajoutez `?mode=sauvegarde` à l’adresse affichée. Le stockage local de test est indépendant du brouillon habituel. Les cases d’échec et de retard s’appliquent au prochain envoi uniquement.

### Rendu du formulaire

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

#### Soumission des réponses à une API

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

L’API peut mémoriser la clé d’idempotence pour le répondant et le formulaire concernés et restituer le résultat d’un envoi déjà traité. Cela évite un doublon si la réponse réseau se perd après enregistrement. L’instantané et la clé restent en mémoire jusqu’au démontage ou au remplacement du formulaire. Gardez le schéma, le thème et les gestionnaires de fichiers stables pendant l’envoi. L’application doit gérer elle-même les délais d’attente réseau.

Avec `onSubmit`, le gestionnaire remplace l’envoi natif `surveyPostId`. Sans gestionnaire, SurveyJS conserve son fonctionnement habituel. L’aperçu interne ignore `onSubmit`. [Recette sur le paquet installé](docs/validation-livraison.md#soumission-api-du-formulaire-public)

#### Destination des réponses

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

Utilisez des identifiants opaques. Résolvez-les vers des chemins autorisés par l’application et vérifiez côté serveur les droits et la destination pour ce formulaire. Conservez les URL privées et les secrets côté serveur. [Recette avec deux API de test](docs/validation-livraison.md#destination-des-réponses)

### Configuration de l’intégrateur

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

#### Préréglages d’interface

Dans la démo, ouvrez **Préréglages d’interface**. Choisissez **Auteur** pour partir de tous les outils ou **Relecteur** pour garder le concepteur en lecture seule avec le libellé et la description. Modifiez le nom et les options puis exportez la sélection. Dans une autre instance, importez le fichier, vérifiez les réglages et cliquez sur **Appliquer le préréglage**. Vous pouvez rétablir les réglages actifs avant application. La démo garde le profil en mémoire jusqu’au rechargement.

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

Le [fichier Relecteur](docs/exemples/prereglage-relecteur.json) illustre les champs requis de la version 1. `parseFormesquissePreset(texte)` vérifie le nom, la version, la langue (fr ou en), le sens, les onglets natifs (au moins un), les types natifs, les propriétés, la lecture seule, la palette compacte, les panneaux et la navigation. Les clés inconnues et les doublons dans les listes sont refusés. Le formulaire, les réponses et le thème restent séparés.

Passez la configuration de l’hôte en second argument de `configurationFromPreset`. Ses listes autorisées limitent les choix du profil et sa lecture seule reste prioritaire. Les extensions, catégories de palette, composants, dictionnaires et actions personnalisées restent fournis par l’hôte. Celui-ci doit contrôler ses actions et les droits d’écriture. Réservez la gestion des profils aux personnes habilitées. En lecture seule, l’aperçu et l’export du formulaire restent accessibles.

#### Palette et types personnalisés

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

Pour ajouter un type spécialisé, enregistrez-le dans `ComponentCollection.Instance` avec `questionJSON`. Pour un type composite, fournissez `elementsJSON` avec les champs internes et leurs noms stables. Utilisez le nom enregistré comme `definition.type` dans `fieldTemplates`. Si `paletteTypes` est renseigné, ajoutez-y également ce nom. Le JSON du formulaire exporté contient le type et les réglages de la question. Enregistrez les mêmes composants dans chaque application qui ouvre l’export, y compris en mode public. [Exemple React](examples/react/src/custom-palette.ts) · [Formulaire de référence](docs/exemples/palette-personnalisee.json) · [Types spécialisés SurveyJS](https://surveyjs.io/form-library/documentation/customize-question-types/create-specialized-question-types) · [Types composites SurveyJS](https://surveyjs.io/form-library/documentation/customize-question-types/create-composite-question-types)

Pour tester avec l’archive dans l’application React indépendante, exécutez `npm ci`, `npm run build` et `npm run test:package`. Lancez ensuite `npm run preview -- --outDir ../../dist/verification --host 127.0.0.1 --port 4175` et ouvrez `http://127.0.0.1:4175/exemple-react/`. Cochez **Utiliser la palette personnalisée**, ouvrez **Contact → Modèles de contact** et ajoutez **Coordonnées complètes**.

#### Propriétés personnalisées

`configuration.propertyGroups` affiche les groupes et leurs propriétés dans l’ordre des tableaux. Ciblez les réglages du formulaire avec `target: 'survey'`, les propriétés d’une page avec `target: 'page'` ou un type d’élément exact avec `target: { type: 'formesquisse-coordonnees' }`. Pour chaque propriété, indiquez le nom de la clé JSON, le libellé, une aide facultative (`description`) et le composant React `editor`. Les groupes sont propres à l’instance hôte. La première occurrence d’un nom pour une cible prévaut. Si vous utilisez `designerProperties`, ajoutez-y `customProperties` pour afficher ces groupes.

Le composant reçoit `value`, `onChange`, `readOnly`, `id`, `labelledBy` et, si une aide est fournie, `describedBy`. Reliez ces identifiants au contrôle pour donner accès au libellé et à l’aide. La valeur lue est de type `unknown` pour laisser le composant traiter les données importées. Appelez `onChange` avec une valeur JSON, ou avec `undefined` pour retirer la propriété. La valeur rejoint le brouillon, `onChange` de l’éditeur, l’historique et les exports. Les noms de structure et les propriétés natives gardent leurs contrôles existants.

Enregistrez également la propriété avec `Serializer.addProperty` dans chaque application qui doit l’exploiter sur un modèle SurveyJS. Une clé supplémentaire peut aussi servir uniquement de métadonnée dans le document. Dans l’exemple React indépendant, activez **Utiliser la palette personnalisée**, ajoutez **Coordonnées complètes**, puis sélectionnez un **Canal de suivi**. Le groupe **Intégration** de l’onglet **Réglages** édite la référence du formulaire. [Exemple de configuration et de contrôles](examples/react/src/custom-properties.tsx)

#### Onglets, actions et événements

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

Dans [l’exemple React](examples/react/src/extensions.tsx), cochez **Activer les extensions**. Essayez **Oui / Non** sur la première page, puis sur une deuxième page. Utilisez **Marquer la sélection**, tentez de déplacer la question vers la première page et consultez le [Journal](docs/captures/pr-50-extensions.png).

#### Langue et apparence de l’éditeur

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

Pour essayer dans la démo, lancez `npm ci` puis `npm run dev` et importez [Inscription à l’atelier](docs/exemples/traductions-atelier.json).

1. Dépliez **Langue et apparence de l’éditeur** et sélectionnez **English**. Vérifiez **Designer**, **Question types** et **Preview**. Cochez **Libellé d’aperçu personnalisé** pour retrouver **Test this form**.
2. Passez **Sens de lecture de l’éditeur** à **De droite à gauche**. Sur ordinateur, vérifiez la position des deux panneaux. Depuis **Designer**, la flèche gauche doit activer **Settings**, puis la flèche droite revenir à **Designer**. À largeur mobile, ouvrez **Toolbox** au clavier et fermez-le avec **Close toolbox**. Le focus revient au bouton d’ouverture.
3. Choisissez une couleur principale dans **Theme**, puis activez **Style violet** dans les réglages de la démo. Ouvrez **Test this form**. Les commandes d’aperçu suivent l’éditeur, le questionnaire reste en français, sa couleur reste celle du thème SurveyJS et l’en-tête de la démo conserve son style.

#### Aperçu et réglages du concepteur

```tsx
const configuration: FormesquisseEditorConfiguration = {
  preview: { inspectHiddenElements: true, zoom: true, pageNavigation: 'stepper' },
  designer: { pageNavigation: 'select', palette: 'hidden', properties: 'collapsible' },
};
```

- `preview.inspectHiddenElements` et `preview.zoom` sont actifs par défaut. Le zoom de 50 à 150 % s’applique au cadre de l’appareil et reste disponible pendant l’essai.
- `preview.pageNavigation` propose `select` par défaut, `stepper` pour des flèches ou `form` pour utiliser seulement la navigation du questionnaire.
- `designer.pageNavigation` propose `buttons` par défaut, avec des cibles de glisser-déposer entre pages, ou `select` pour un sélecteur. Les commandes de déplacement des champs restent accessibles dans les propriétés.
- `designer.palette` et `designer.properties` acceptent `auto` pour la disposition responsive par défaut, `collapsible` pour permettre l’ouverture à toute largeur et `hidden` pour retirer le panneau de cette instance. La configuration reste dans l’application hôte.

#### Remplacer la zone de saisie JSON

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

Formesquisse valide le texte et met à jour le brouillon via **Appliquer le JSON**. Cette action crée une seule entrée d’historique. Le composant hôte reçoit ses mises à jour par `value`, tandis que `FormesquisseBuilder.onChange` reçoit le document appliqué. L’exemple installe CodeMirror dans l’application hôte et permet de comparer les deux zones de saisie avec **Utiliser CodeMirror pour le JSON**. [Adaptateur CodeMirror](examples/react/src/code-mirror-json-editor.tsx)

#### Vérifier l’exemple React

```sh
npm ci
npm run build
npm run test:package
npm run preview -- --outDir ../../dist/verification --host 127.0.0.1 --port 4175 --strictPort
```

1. Dans l’application React compilée, ouvrez **JSON**, puis cochez **Limiter l’éditeur**. L’éditeur revient au **Concepteur**. La palette propose **Texte**, **Liste déroulante**, **Moyen de contact** et **Accord de rappel**. [Ouvrir l’exemple local](http://127.0.0.1:4175/exemple-react/)
2. Ajoutez **Moyen de contact**. Vérifiez que le champ est obligatoire et propose **Courriel** et **Téléphone**. Le **Nom technique** et le **Texte d’aide** sont masqués dans les propriétés. Ajoutez le modèle une deuxième fois pour vérifier que les deux questions peuvent être modifiées séparément.
3. Ajoutez **Accord de rappel**. Dans **Aperçu**, choisissez **Oui, rappelez-moi**, puis ouvrez **Réponses de test**. La réponse porte la valeur booléenne `true`. Revenez au concepteur, exportez le JSON, réimportez-le et vérifiez les libellés en aperçu. [Formulaire de référence](docs/exemples/configuration-integrateur.json)
4. Cochez **Lecture seule**. Contrôlez que l’ajout, la modification, la suppression, l’annulation et l’import sont désactivés. Ouvrez **Aperçu** et **Exporter le JSON**, puis décochez **Lecture seule** pour retrouver les commandes d’édition.

### Fichiers et signatures dans l’application hôte

**Contenu dans les réponses** correspond à `storeDataAsText: true`, la valeur par défaut de SurveyJS. Un champ fichier produit un tableau d’objets `{ name, type, content }` avec le contenu encodé dans `content`. Une signature produit une URL `data:` dans le format choisi. **Application hôte** correspond à `storeDataAsText: false`. Le champ fichier conserve le même tableau, avec les identifiants ou liens fournis par l’hôte dans `content`. La signature contient uniquement l’identifiant ou le lien. Pour une signature stockée par l’hôte, SurveyJS déclenche le dépôt lorsque le répondant quitte le pavé. [API fichier](https://surveyjs.io/form-library/documentation/api-reference/file-model) · [API signature](https://surveyjs.io/form-library/documentation/api-reference/signature-pad-model)

En mode `schema`, passez `attachmentHandlers` au composant avec les gestionnaires SurveyJS ci-dessous. Conservez les mêmes fonctions pendant la saisie, par exemple en les déclarant hors du composant, car un changement de gestionnaire redémarre le modèle. **Attendre la fin du téléversement** (`waitForUpload`) bloque la progression pendant l’envoi. Le passage au stockage hôte l’active si le réglage était absent du JSON. Le stockage et la durée de vie des pièces sont gérés par l’application. Validez côté serveur le type réel, la taille et l’accès aux fichiers. Le filtre du sélecteur sert à orienter le choix dans le navigateur. [Événements SurveyJS](https://surveyjs.io/form-library/documentation/api-reference/survey-data-model#onUploadFiles)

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

### Compatibilité

- Le paquet ESM déclare `react` et `react-dom` en `peerDependencies` avec la plage `^19.0.0`. Le projet d’exemple est compilé avec Node.js 24, TypeScript et Vite. Le [parcours de compatibilité](#compatibilité-react-et-navigateurs) couvre également Firefox, WebKit et le montage côté client après rendu serveur.
- L’éditeur prend en charge le texte court, le texte long, le nombre, la date, le choix unique, le choix multiple, la liste déroulante, la notation, le classement, la sélection d’images, le groupe de zones de texte, les matrices, les fichiers et la signature. Les autres types et certains réglages importés sont conservés en lecture seule. L’onglet **Règles** crée des conditions d’affichage, d’obligation et de modification à partir de comparaisons simples ou de groupes ET/OU. Le document d’échange reste le JSON SurveyJS.
- La grille de compatibilité détaille les réglages éditables, la conservation du JSON et le rendu en aperçu. Elle fournit les fichiers d’exemple et les parcours de validation. [Compatibilité JSON](docs/compatibilite-json.md)
- La démo conserve le brouillon dans le navigateur. Dans votre application, reliez `onChange` à votre propre stockage. Les modifications en attente peuvent rester dans l’état React pendant que l’application affiche `saving` ou propose `onRetry`.

## Site GitHub Pages

Le site regroupe le guide d’installation React, l’API, la grille de compatibilité JSON et la démo. Pour essayer le site avec le même préfixe qu’en production, exécutez les commandes suivantes depuis la racine du dépôt.

```sh
npm ci
npm run build
npm run build:pages
python3 -m http.server 4176 --bind 127.0.0.1 --directory dist/pages
```

Ouvrez `http://127.0.0.1:4176/formesquisse-builder/`. Vous pouvez aussi télécharger l’artefact **site-github-pages** de la CI, l’extraire et servir le dossier qui contient `formesquisse-builder/` avec la même commande. Depuis le guide, ouvrez **API**, **Compatibilité JSON**, puis **Ouvrir la démo**. Actualisez la démo. Ajoutez un champ **Texte**, ouvrez **Aperçu**, exportez le JSON et réimportez-le pour retrouver le champ.

Après fusion, choisissez **Settings → Pages → Build and deployment → Source → GitHub Actions**. Pour le premier déploiement, allez dans **Actions → CI → Run workflow**, sélectionnez `main` et cochez **Déployer le guide et la démo sur GitHub Pages depuis main**. Une fois la source configurée, la CI déploie automatiquement les modifications intégrées à `main`. Ouvrez l’URL fournie par le job de déploiement dans une fenêtre privée et rejouez le parcours de la démo. Une offre GitHub compatible avec Pages est nécessaire pour publier depuis un dépôt privé. [Documentation GitHub Pages](https://docs.github.com/en/pages/getting-started-with-github-pages/using-custom-workflows-with-github-pages)

## Publication

Le manifeste npm identifie le paquet React `formesquisse-builder@0.1.0` sous licence MIT. Pour valider une PR, installez l’archive **paquet-npm** de sa CI dans une application React propre et rejouez les parcours de référence. [Validation de l’archive](docs/validation-livraison.md)

Après fusion et accord de publication, créez le tag correspondant à la version du manifeste sur le commit de `main` validé par la CI. La version 0.1.0 est déjà publiée. Avant une nouvelle livraison, préparez une version inédite dans le manifeste et le verrou npm. Depuis le commit validé, vérifiez que la version est disponible et que le commit correspond à la tête distante avant de créer le tag.

```sh
git fetch origin main &&
version=$(node -p "require('./packages/builder/package.json').version") &&
test "$(git rev-parse HEAD)" = "$(git rev-parse origin/main)" &&
git tag -a "v$version" HEAD -m "formesquisse-builder $version" &&
git push origin "refs/tags/v$version" &&
gh workflow run publication-npm.yml --ref "v$version" -f publier=false
```

Le workflow **Publication npm** vérifie le tag, compile le projet, crée l’archive, l’installe dans l’exemple React propre et exécute les tests Chromium et les parcours de compatibilité Firefox et WebKit. Le résumé contient le tag, le commit, le nom, la version et le SHA-256 de l’archive. Avec `publier=false`, récupérez le `.tgz` dans l’artefact de l’exécution réussie, nommé **paquet-npm-1** au premier essai. [Déclenchement manuel d’un workflow](https://cli.github.com/manual/gh_workflow_run)

### Versions suivantes

Dans **npmjs.com → formesquisse-builder → Settings → Trusted publishing**, ajoutez **GitHub Actions**. Renseignez `ChafikHadjAbdouRazack` comme propriétaire, `formesquisse-builder` comme dépôt et `publication-npm.yml` comme fichier de workflow. Laissez le champ d’environnement vide et activez **Allow npm publish**. Utilisez cette configuration pour la prochaine publication dans les deux jours suivant sa création. [Publication de confiance npm](https://docs.npmjs.com/trusted-publishers/)

Pour chaque version stable validée, lancez le même workflow sur son tag avec `-f publier=true`. GitHub Actions transmet l’archive testée au job de publication, qui s’authentifie auprès de npm par OIDC.

### Vérification dans le registre

Relevez la version du tag approuvé sur [npm](https://www.npmjs.com/package/formesquisse-builder). Depuis la racine du dépôt sur ce tag, installez cette version exacte dans une copie propre de l’exemple React.

```sh
version=$(node -p "require('./packages/builder/package.json').version")
application=$(mktemp -d)
cp -R examples/react/src examples/react/{index.html,package.json,tsconfig.json,vite.config.ts} "$application/"
cd "$application"
npm view "formesquisse-builder@$version" version --registry=https://registry.npmjs.org/
npm install --save-exact "formesquisse-builder@$version" --registry=https://registry.npmjs.org/
npm run build
npm exec -- vite preview
```

Ouvrez l’application compilée et rejouez les parcours **Demande de devis** et **Inscription à un atelier**. Vérifiez les styles, les conditions et le formulaire après export et réimport. Reportez l’URL npm et les résultats dans la PR de livraison. [Parcours de référence](docs/validation-livraison.md)

Le projet est distribué sous [licence MIT](LICENSE).
