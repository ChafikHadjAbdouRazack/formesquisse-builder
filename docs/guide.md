# Concevoir une demande de devis

Ce guide vous accompagne de la première question au fichier JSON réutilisable. Pour partir d’un formulaire déjà configuré, téléchargez la [demande de devis](exemples/demande-de-devis.json) et choisissez **Importer le JSON**.

## Préparer le formulaire

Dans la démo, les modifications sont enregistrées dans le navigateur. Exportez le brouillon actuel avant de le remplacer. Utilisez des données fictives, en particulier pour les fichiers, signatures et sources distantes. Pour repartir de zéro, choisissez **Options de la démo → Effacer le brouillon local** et confirmez.

1. Cliquez sur **Modifier le titre** et saisissez « Demande de devis ».
2. Sélectionnez **Page 1** et saisissez « Coordonnées » dans **Titre de la page**.
3. Dans **Types de questions**, choisissez **Texte**. Dans **Propriétés**, indiquez « Nom complet » comme libellé et cochez **Réponse obligatoire**.
4. Ajoutez un **Choix unique** appelé « Statut ». Donnez aux options les libellés « Particulier » et « Entreprise ». Cochez **Réponse obligatoire**.

Sur la carte sélectionnée, choisissez **Modifier le libellé** ou utilisez **Renommer la page** dans l’en-tête. **Entrée** ou un clic ailleurs valide la saisie. **Échap** l’abandonne. Pour un titre traduit, la carte et les propriétés modifient uniquement le texte affiché (français, puis texte par défaut, puis première traduction disponible). **Obligatoire** bascule l’obligation si aucune règle ne la contrôle. Ouvrez **Actions de la carte** pour déplacer, dupliquer ou supprimer la question.

Dans **Propriétés**, utilisez **Rechercher une propriété** pour filtrer les réglages de la page, du panneau ou de la question sélectionnée. Essayez `obligatoire` ou `isRequired` sur un champ **Texte**. La recherche ignore la casse et les accents. Elle porte sur les libellés, les aides, les groupes et les noms techniques des réglages disponibles, y compris ceux de l’intégrateur. Les valeurs saisies et les réponses restent hors de la recherche.

Les sections correspondantes s’ouvrent automatiquement. Par exemple, cherchez `longueur` pour afficher **Longueur et format** dans **Validations avancées**. Appuyez sur **Entrée** pour atteindre le premier contrôle disponible. En lecture seule, vous pouvez consulter les résultats. **Effacer** ou **Échap** rétablit les sections et rend le focus à la recherche. Les saisies provisoires et les erreurs sont conservées. Sur mobile, un second **Échap** ferme le panneau. Changer de sélection efface le filtre.

À côté du titre, **Aperçu** ouvre le formulaire. À la fermeture, le focus revient sur la carte sélectionnée dans le concepteur. L’état de sauvegarde apparaît sous le titre si votre application le fournit.

Utilisez **Palette** et **Propriétés** pour réduire ou rouvrir les panneaux. Sur grand écran, vous pouvez garder les deux ouverts. Sur petit écran, ouvrir l’un referme l’autre. Échap ferme le panneau et rend le focus au bouton qui l’a ouvert. Pour insérer au toucher ou au clavier, choisissez **Insérer à…** sous le type ou le modèle, puis la page, le conteneur et la position. La racine de la page place le champ hors des panneaux. Choisissez **Insérer** pour rejoindre le nouveau champ, ou **Échap** pour revenir à la palette. Cette commande fonctionne aussi avec le sélecteur de page.

Sur petit écran, la barre du concepteur indique la page, les panneaux imbriqués et le champ sélectionné. **Formulaire** ramène à la carte sélectionnée ou au début de la page. **Fermer** rétablit la position de lecture et le focus à l’ouverture du panneau. Quand une recherche de propriété est active, le premier Échap efface le filtre.

Si un champ de propriété est invalide, activez **Corriger 1** pour ouvrir les propriétés, effacer le filtre, déplier la section et placer le curseur dans le champ. Les corrections sont numérotées dans l’ordre des champs de la sélection. Corrigez la valeur avant de changer de sélection.

Pour faire glisser un type ou un modèle, partez de son icône au toucher. Faites défiler la palette depuis le texte. À la souris, vous pouvez saisir toute la carte. Son nom suit le pointeur. La ligne indique la position du nouvel élément dans le formulaire et dans le JSON.

- Visez le haut ou le bas d’une carte pour insérer avant ou après. Pour des cartes en colonnes, visez le côté de début ou de fin de la carte dans le sens de lecture.
- Visez l’en-tête d’un panneau pour insérer à côté de celui-ci. Visez sa zone intérieure pour ajouter au panneau ou au modèle répétable. Une carte imbriquée permet de préciser la position.
- Déposez sous la dernière carte, sur une page vide ou sur le bouton d’une autre page pour ajouter en fin de page. Pour viser une position précise sur une autre page, survolez son bouton puis rejoignez la carte voulue. Approchez le bord de l’écran pour faire défiler.
- **Échap**, un geste interrompu ou un relâchement hors cible annulent le dépôt. Après un dépôt, **Annuler** retire cet ajout.

### Essayer une modification à deux

Dans **Tester la coédition**, Aïcha et Benoît partagent la même page. Sur le site de démonstration, passez de l’un à l’autre avec les boutons à leur nom. Enregistrez avant d’actualiser la page.

Avec le service local de la 0.3.0, ouvrez le [devis C dans deux profils](validation-livraison.md#devis-c-dans-deux-profils). Aïcha dépose une **Date** à l’intérieur de **Projet** et coche **Réponse obligatoire**. Benoît se déconnecte pour modifier le texte d’aide pendant qu’Aïcha remonte le panneau. À la reconnexion, retrouvez la date, son étoile et l’aide au nouvel emplacement.

Si les deux auteurs changent le même libellé, comparez **Base**, **Ma proposition** et **Version partagée**. Téléchargez une copie avant de choisir la version à conserver. Après l’arbitrage, enregistrez la révision partagée et rouvrez-la en lecture seule.

[Voir la recherche sur mobile](captures/pr-74-recherche.png) · [Comparer les trois libellés du devis C](captures/pr-74-conflit.png)

## Afficher une question selon la réponse

1. Cliquez sur **Ajouter une page**, nommez-la « Projet » et ajoutez une question **Texte** appelée « Précisez votre activité ».
2. Dans **Propriétés → Condition d’affichage**, choisissez la source **Statut**, l’opérateur **est égal à** et la valeur **Entreprise**. Cliquez sur **Appliquer la condition**.
3. Ajoutez un **Texte long** appelé « Décrivez votre projet ». Ce champ reste visible pour les deux profils.

Le nom technique identifie la réponse dans le JSON. Modifier le libellé ne change pas cet identifiant. Consultez les dépendances signalées avant de renommer ou supprimer un champ.

Quand une adresse de redirection ou un message de fin utilise `{code}`, le renommage de la question met aussi à jour ses références et les conditions de fin. Un alias explicite (`valueName`) reste la clé de réponse. **Compatibilité SurveyJS** signale les références manquantes ou ambiguës. Avant de supprimer la question, retirez ses références dans **Réglages → Fin du formulaire** et, pour les règles conditionnelles, dans **JSON**. [Tester les deux destinations](parcours.md#vérifier-les-références-des-redirections)

## Réorganiser le questionnaire

Sélectionnez une question puis utilisez **Monter**, **Descendre** ou **Page de destination → Déplacer**. Vous pouvez aussi la déplacer par sa poignée. Pour réordonner les pages, cliquez sur le nom de la page puis, dans **Propriétés**, choisissez **Avancer la page** ou **Reculer la page**.

**Dupliquer la page** insère une copie immédiatement après la source. La copie utilise de nouveaux noms techniques pour ses champs globaux. Les noms locaux des modèles répétables sont conservés. Vérifiez les expressions spécifiques à votre application et les déclencheurs globaux dans **Règles**. **Annuler** retire la copie en une action.

## Contrôler les choix distants

Lorsqu’une liste utilise l’URL `/salles?ville={ville}`, le champ `ville` détermine les options proposées. Dans l’onglet **JSON**, vérifiez la propriété `choicesByUrl.url`. Après duplication, si le champ de la copie s’appelle `question_3`, son URL doit contenir `{question_3}`. Gardez `{ville}` uniquement si la liste doit réellement dépendre de la première page.

En 0.2.0, faites cette vérification après chaque copie, renommage ou suppression. Enregistrez une sauvegarde avant toute correction. Dans **Aperçu**, saisissez Cotonou puis Parakou sur les deux pages et vérifiez que chaque liste affiche les bonnes salles.

Le correctif 0.2.1 adapte les références lors des nouvelles copies. Si un champ est utilisé par une URL, l’éditeur signale la liste concernée. Modifiez **URL de l’API** avant de retirer le champ. Pour le renommer, modifiez son nom et la référence ensemble dans **JSON**. Revoyez les formulaires antérieurs manuellement, car une ancienne référence peut toujours désigner un champ valide.

## Tester les deux parcours

Ouvrez **Aperçu** et choisissez **Mobile**. Laissez le nom vide et essayez de passer à la page suivante. Renseignez ensuite un nom fictif et testez les deux profils.

| Statut | Champs attendus sur la page Projet |
| --- | --- |
| Particulier | Décrivez votre projet |
| Entreprise | Précisez votre activité et Décrivez votre projet |

Consultez **Réponses de test**, puis utilisez **Réinitialiser les réponses**. Le mode aperçu ne soumet rien à la destination de collecte. Les images et les choix chargés par URL peuvent cependant contacter leur fournisseur.

## Enregistrer et échanger

- **Exporter le JSON** conserve le document complet, ses traductions, son thème et son éventuel identifiant de destination. Les réponses d’essai restent séparées.
- **JSON → Exporter pour Creator** fournit un schéma sans les métadonnées Formesquisse. Ajoutez le fichier issu de **Thème → Exporter le thème** pour retrouver la présentation. [Compatibilité avec Creator](compatibilite-json.md#échange-avec-surveyjs-creator)
- **Traductions → Exporter le CSV** permet de confier les libellés à une personne chargée de la traduction. Conservez la colonne `champ` et vérifiez le fichier avant de le réimporter.

Pour ouvrir le formulaire à vos répondants, intégrez le document dans votre application avec le [composant React](api-react.md#rendu-du-formulaire). Sur la démo GitHub Pages, les destinations API A et API B sont simulées dans le navigateur.
