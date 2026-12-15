# Valider l’archive de la branche

Pour une vérification locale, lancez `npm run build` puis `npm run test:package`. Pour vérifier la livraison GitHub, téléchargez **paquet-npm** depuis la CI réussie de la PR et extrayez le fichier `.tgz` dans `dist/npm/`. Conservez la même archive pour tous les parcours de l’application indépendante.

Exécutez ces commandes depuis la racine de la branche testée, avec Node.js 24.

```sh
version=$(node -p "require('./packages/builder/package.json').version")
archive="$PWD/dist/npm/formesquisse-builder-$version.tgz"
application="$(mktemp -d)"
cp -R examples/react/src "$application/"
cp examples/react/index.html examples/react/package.json examples/react/tsconfig.json examples/react/vite.config.ts "$application/"
cd "$application"
npm install "$archive"
npm run build
npm exec -- vite preview
```

Ouvrez l’adresse affichée par Vite dans une fenêtre privée. Laissez **Limiter l’éditeur** et **Lecture seule** décochés.

## Périmètre de la recette

Vérifiez le devis, l’atelier et la soumission dans l’application indépendante. Utilisez la démo du même commit pour la destination des réponses, le [quiz minuté](parcours.md#vérifier-un-quiz-minuté), la [coédition à deux sessions](api-react.md#tester-la-coédition-dans-la-démo) et l’[échange avec Creator](compatibilite-json.md#tester-un-aller-retour-avec-creator).

Consignez la version, le SHA Git, le lien de CI, l’empreinte SHA-256 du fichier, le navigateur et le résultat de chaque parcours. Pour toute anomalie, joignez les étapes et le résultat attendu. Gardez les traces contenant des données privées hors du dépôt.

## Choix distants

Rejouez `npm run test:e2e -- choix-distants` sur l’archive installée. Les deux villes doivent produire des listes distinctes après annulation, rétablissement et réimport. Vérifiez aussi que le dialogue empêche la suppression et le renommage du champ lorsque seule l’URL le référence. [Vérification manuelle](guide.md#contrôler-les-choix-distants)

## Inscription à un atelier

1. Dans l’exemple React, choisissez **Importer le JSON**, puis **Remplacer le brouillon**. [Formulaire avancé](exemples/inscription-atelier-livraison.json)
2. Dans **Règles**, sélectionnez la condition d’affichage de **Participants du groupe**. Remplacez la valeur du deuxième critère `3` par `2`, puis cliquez sur **Appliquer la règle**. **Annuler** doit ramener le seuil à `3`. **Rétablir** doit le remettre à `2`.
3. Ouvrez **Règles → Calculs → Nouveau calcul**. Nommez le calcul `montant`, saisissez `iif({format} = 'groupe', {places} * 25, 25)`, cochez **Inclure dans les réponses**, puis cliquez sur **Appliquer le calcul**. Dans **Concepteur → Inscription → Nombre de places**, renseignez **Texte d’aide** avec `Montant total de {montant} €`. Dans **Traductions**, choisissez **Anglais (en)** et **Inscription › Nombre de places (places)**. Renseignez le texte d’aide anglais avec `Total amount €{montant}`.
4. Dans **Thème**, importez le thème de l’atelier, remplacez **Couleur principale** par `#0f766e`, puis cliquez sur **Appliquer les réglages**. [Thème de départ](exemples/theme-atelier.json)
5. Ouvrez **Aperçu → Mobile**, puis choisissez **Anglais (en)**. Remplissez **Nom du contact**, qui utilise son libellé de repli. Après avoir modifié le nombre de places, quittez le champ pour mettre à jour le montant. Vérifiez le montant, puis cliquez sur **Next**. Sur **Preferences**, le fond du bouton **Complete** prend la nouvelle couleur. Revenez à la page précédente avec **Previous** pour changer de type d’inscription.

   | Choix | Montant affiché | Attendu sur la page **Preferences** |
   | --- | --- | --- |
   | **Individual** | **Total amount €25** | La matrice **Workshop preferences** est visible et le panneau de participants est masqué. |
   | **As a group**, **Number of seats** à `2` | **Total amount €50** | La matrice et un champ **Participant name** apparaissent. Cliquez sur **Add a participant** pour saisir un deuxième nom. |

   Dans le parcours groupe, choisissez **Interested** pour **Demonstration** et ouvrez **Réponses de test**. Vérifiez `montant: 50`, `choix_ateliers.demo: "oui"` et les deux noms sous `participants`.
6. Revenez dans l’éditeur. Téléchargez le thème avec **Exporter le thème**, puis le formulaire avec **Exporter le JSON**. Dans le JSON du formulaire, vérifiez que `referenceExterne` contient toujours `{"catalogue":"ateliers","version":2}` et que les réponses d’essai ont été écartées.
7. Réimportez le formulaire exporté dans une nouvelle session. Vérifiez que la couleur est présente dans **Thème**, puis cliquez sur **Réinitialiser le thème** et importez séparément le fichier `theme.json` téléchargé. Rejouez les deux parcours et retrouvez les mêmes montants, libellés, champs et couleur.

## Demande de devis

1. Importez l’ancien JSON dans la même application indépendante. Dans **Aperçu → Mobile**, choisissez **Particulier** et cliquez sur **Suivant** en laissant **Nom complet** vide. La page **Coordonnées** doit rester affichée et signaler la réponse obligatoire. [Formulaire Demande de devis](exemples/demande-de-devis.json)
2. Renseignez le nom. Avec **Particulier**, **Précisez votre activité** est masqué sur la deuxième page. Revenez en arrière, sélectionnez **Entreprise** et vérifiez que le champ apparaît.
3. Revenez à l’éditeur, sélectionnez **Projet** et changez le **Titre de la page** en « Votre projet ». Attendez **Brouillon enregistré**, puis actualisez. Le nouveau titre est toujours présent.
4. Exportez le formulaire puis réimportez-le. Retrouvez les deux pages, l’obligation de renseigner le nom et les deux branches de la condition.

La validation de la PR repose sur les deux parcours avec l’archive de la CI réussie. Le choix de la date de publication npm intervient après la validation de cette livraison. [Étapes de publication](publication.md#publication)

## Soumission API du formulaire public

Utilisez la copie indépendante de l’exemple React compilée avec l’archive de la PR comme indiqué en début de page. Lancez `npm exec -- vite preview --mode recette` dans cette copie. Ce mode de prévisualisation fournit une API locale sans stockage. Le premier POST reçoit une erreur 503 après 1,5 seconde, les suivants une réponse 204. Redémarrez le serveur pour recommencer.

1. Importez le [formulaire de contact](exemples/formulaire-simple.json). Cochez **Envoyer les réponses à /api/reponses**. Ouvrez l’onglet Réseau du navigateur et filtrez sur `reponses`. Terminez dans **Aperçu** avec un nom fictif. Vérifiez l’absence de POST.
2. Revenez au concepteur et choisissez **Tester la soumission API**. Terminez sans nom puis renseignez « Amina » et activez plusieurs fois **Terminer**. Attendez un seul POST, après correction, avec `nom` égal à « Amina ». Vérifiez **Envoi en cours**, puis l’alerte après le 503.
3. Passez le navigateur hors ligne. Appuyez sur Entrée pour activer **Réessayer**. Après l’échec, rétablissez le réseau et réessayez au clavier. Vérifiez le corps et l’en-tête `Idempotency-Key` identiques, puis la confirmation après le 204.
4. Revenez au concepteur, décochez l’envoi et ouvrez **Tester le stockage des pièces en mode public**. Terminez sans appel API.
5. Depuis le dépôt, après `npm run build` et `npm run test:package`, exécutez `npm run test:e2e -- soumission`. Le [scénario avec justificatif](../tests/e2e/soumission.spec.ts) intercepte les requêtes et compare la référence `piece-test-1`, le corps et la clé après les deux échecs.

## Destination des réponses

Depuis la branche, lancez `npm run dev`. Utilisez une fenêtre privée et des réponses fictives. Les deux routes locales de test acceptent les POST sans enregistrer les données. Sur GitHub Pages, la simulation reste dans le navigateur. Pour observer les requêtes, utilisez la démo locale et filtrez l’onglet Réseau sur `/api/collecte/`.

1. Importez le [formulaire de contact](exemples/formulaire-simple.json). Dans **Réglages → Destination des réponses → Point de collecte**, choisissez **API A**. Attendez la sauvegarde, rechargez et exportez le JSON. Vérifiez `"formesquisseDestinationId": "api-a"`, sans URL ni secret. Réimportez et retrouvez **API A**.
2. Terminez dans **Aperçu** avec « Amina ». Vérifiez l’absence d’envoi. Revenez à l’éditeur, cliquez sur **Tester le brouillon** et terminez. Vérifiez un seul POST vers `/api/collecte/a`. Revenez via **Ouvrir l’éditeur**, choisissez **API B** et répétez. Seule la route `/api/collecte/b` reçoit le deuxième envoi.
3. Dans l’éditeur, ouvrez **Options de la démo → Collecte de test** et cochez **Désactiver API B**. Rechargez. Les réglages signalent l’indisponibilité et l’export conserve `api-b`. Dans **Tester le brouillon**, terminez. Vérifiez l’alerte et l’absence de POST vers les deux API.
4. Réactivez B. Dans **Tester le brouillon**, cochez **Simuler une erreur HTTP 503** et terminez. Décochez la case et cliquez sur **Réessayer**. Comparez la route B, les réponses et la clé `Idempotency-Key` des deux tentatives. Vérifiez la confirmation après le 204.
5. Choisissez **Aucune destination sélectionnée**. Rechargez et vérifiez que la clé est absente de l’export. Terminez dans **Tester le brouillon** sans POST. Le [test de soumission](../tests/e2e/soumission.spec.ts) vérifie aussi le comportement d’un hôte avec gestionnaire sans destination.
