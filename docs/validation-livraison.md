# Valider l’archive de la branche

**PR 74 du plan · 0.3.0 en préparation.** Le propriétaire décide de la fusion après la réussite de la CI sur le dernier commit et la validation des parcours ci-dessous. À chaque changement de commit, reprendre l’archive de la nouvelle exécution. La PR regroupe les résultats, le lien CI, les deux SHA Git et le SHA-256 du fichier.

## Installer la même archive dans les trois applications

Avec Node.js 24, depuis la racine du dépôt, vérifiez que `git rev-parse HEAD` correspond au SHA source de la PR. Dans le résumé de la CI, la **révision testée** désigne la fusion temporaire de GitHub avec la base. Téléchargez **paquet-npm** de cette exécution réussie et extrayez son contenu dans un dossier vide `dist/recette/`. Comparez l’empreinte du fichier avec celle du résumé.

```sh
(cd dist/recette && shasum -a 256 -c SHA256SUMS)
npm ci
npm run check
npm run build
npm run build:pages
npm test
npm run test:package -- dist/recette/formesquisse-builder-0.3.0.tgz
npx playwright install --only-shell chromium firefox webkit
npm run test:e2e
```

Arrêtez-vous au premier échec. Pour fabriquer une archive locale avant la CI, remplacez la commande avec chemin par `npm run test:package`. Le fichier local se trouve dans `dist/npm/`. Conservez son empreinte séparément.

Le [script de vérification](../scripts/verify-package.mjs) installe le fichier dans trois répertoires temporaires hors du dépôt. Il vérifie la version et l’intégrité SHA-512 de chaque installation avant de compiler. Les tests utilisent les trois sites obtenus. Le service de coédition et les collecteurs de test sont fournis par le serveur local du dépôt. Le site Pages fait l’objet d’une compilation séparée.

Pour l’essai manuel après Playwright, démarrez une nouvelle instance du serveur depuis la racine et laissez-la ouverte.

```sh
npm run preview -- --mode coedition --outDir ../../dist/verification --host 127.0.0.1 --port 4175 --strictPort
```

Ouvrez la [démo](http://127.0.0.1:4175/formesquisse-builder/), l’[exemple React](http://127.0.0.1:4175/exemple-react/) et l’[exemple SSR](http://127.0.0.1:4175/exemple-ssr/) avec des données fictives. Dans React, laissez **Limiter l’éditeur** et **Lecture seule** décochés. Redémarrez le serveur pour retrouver les devis de test initiaux.

## Matrice de recette

Reportez dans la PR, pour chaque ligne, le résultat automatique et le résultat manuel avec le navigateur, sa version et le système. Signalez les essais non réalisés et leur motif. En cas d’écart, joignez les étapes, le résultat observé et le résultat attendu, sans données privées.

| Parcours | Vérification sur l’archive | Preuve automatique |
| --- | --- | --- |
| [Devis](#demande-de-devis) et [atelier](#inscription-à-un-atelier) | Nom obligatoire, deux branches, 25 et 50 €, deux participants, thème et `referenceExterne` intacts après réimport | [Livraison](../tests/e2e/livraison.spec.ts) |
| [Quiz](parcours.md#vérifier-un-quiz-minuté), pièces et signature | Fin minutée à 1/2, refus des fichiers hors limite, retrait des pièces et restitution des références | [Quiz](../tests/e2e/creator.spec.ts) et [fichiers](../tests/e2e/livraison.spec.ts) |
| [Envoi](#soumission-api-du-formulaire-public) et [destination](#destination-des-réponses) | Aucun POST de collecte dans l’aperçu. Après 503 et coupure, mêmes données, pièce et clé. Aucun repli si B est indisponible | [Soumission](../tests/e2e/soumission.spec.ts) et [destinations](../tests/e2e/destinations.spec.ts) |
| Coédition | Reprise, lecture seule, écriture refusée, annulation locale et accusé tardif. [Devis C](#devis-c-dans-deux-profils) après arbitrage | [Sessions](../tests/e2e/coedition.spec.ts) et [recette combinée](../tests/e2e/recette.spec.ts) |
| Palette et propriétés | Dépôt à la souris, insertion clavier et tactile, annulation sans ajout. Entrée atteint le contrôle autorisé, Échap retrouve la saisie | [Conception](../tests/e2e/conception.spec.ts) et [recherche](../tests/e2e/recherche-proprietes.spec.ts) |
| Interface | Cartes, titres traduits, erreurs sur écran compact, retour du focus. [Rejouer le protocole d’accessibilité](accessibilite-performance.md) pour le zoom réel et le lecteur d’écran | [Conception](../tests/e2e/conception.spec.ts) et [clavier](../tests/e2e/accessibilite.spec.ts) |
| Interopérabilité | [Atelier bilingue](exemples/apercu-avance-atelier.json) sur React 19.3.1 et SSR 19.0.0 après hydratation. Comparer les deux parcours et les trois exports de [l’exemple Creator](compatibilite-json.md#tester-un-aller-retour-avec-creator) | [Trois moteurs](../tests/e2e/compatibilite.spec.ts), [exports](../tests/e2e/creator.spec.ts) et [API Creator 3.3.0 hors CI](recette-parite.md#échange-avec-creator-330) |

L’artefact **recette** de la CI contient les trois exports de l’atelier Creator (`atelier.json`, `formulaire-surveyjs.json`, `theme.json`), la capture du conflit de titre et le JSON rouvert du devis C. La recette compare les données après lecture du JSON et conserve l’ordre des tableaux.

## Devis C dans deux profils

1. Ouvrez [Aïcha dans la démo](http://127.0.0.1:4175/formesquisse-builder/?mode=coedition&devis=C) et [Benoît dans l’exemple React](http://127.0.0.1:4175/exemple-react/?mode=coedition&devis=C&auteur=benoit) dans deux profils distincts. Les deux doivent afficher le devis C en révision 0.
2. Aïcha dépose **Date** à l’intérieur du panneau **Projet**. Dans les propriétés de la date, saisissez `isRequired`, appuyez sur Entrée puis sur Espace. Benoît voit l’étoile. [Exemple de filtre](captures/pr-74-recherche.png)
3. Benoît sélectionne la date, choisit **Déconnecter** et saisit « Indiquez la date prévue du chantier » dans **Texte d’aide**. Gardez l’onglet ouvert. Aïcha sélectionne le panneau et choisit **Monter**. Reconnectez Benoît. Dans les deux profils, **Projet** précède **Nom complet** et **Adresse e-mail**. Sa seule date est obligatoire et porte l’aide de Benoît.
4. Sur la date, déconnectez Benoît et remplacez son libellé par « Début des travaux ». Aïcha saisit « Date souhaitée ». Reconnectez Benoît et [comparez les trois versions](captures/pr-74-conflit.png). L’enregistrement est bloqué chez Benoît pendant l’arbitrage. Choisissez **Réappliquer ma proposition**.
5. Attendez la même révision dans les deux profils. Aïcha choisit **Enregistrer la révision partagée** puis **Recharger la révision enregistrée**. Actualisez la copie. En lecture seule, vérifiez « Début des travaux », l’aide et l’étoile, puis exportez le JSON. Il contient une seule date sous `projet`, sans participants, identités de session ni opérations en attente. Le test avec une seule saisie par valeur aboutit à la révision 6. La frappe manuelle peut produire davantage de révisions.

## Décision de fusion et suite

- **Avant fusion** — Vérifiez la CI, le SHA-256 et la matrice ci-dessus. Le propriétaire consigne son accord dans la PR après examen des écarts. Une perte de données, un envoi inattendu ou un échec de reprise bloque la validation.
- **Après fusion** — Contrôlez le [déploiement Pages de main](publication.md#site-github-pages), ouvrez le guide et la démo en navigation privée. La coédition y reste sur une seule page et la collecte y est simulée.
- **Sur décision distincte** — Autorisez le tag et la publication npm, puis [installez la version exacte depuis le registre](publication.md#vérification-dans-le-registre) et comparez son empreinte à celle de l’exécution de publication.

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

## Soumission API du formulaire public

Pour tester les erreurs sans interception Playwright, installez la même archive dans une copie de l’exemple avec sa propre API. Dans un autre terminal à la racine du dépôt, exécutez les commandes suivantes avec le chemin absolu du fichier vérifié.

```sh
archive="$PWD/dist/recette/formesquisse-builder-0.3.0.tgz"
application=$(mktemp -d)
cp -R examples/react/src examples/react/{index.html,package.json,tsconfig.json,vite.config.ts} "$application/"
cd "$application"
npm install --strict-peer-deps "$archive"
npm run build
npm exec -- vite preview --mode recette --host 127.0.0.1
```

Ouvrez l’adresse affichée par Vite. Ce mode de prévisualisation fournit une API locale sans stockage. Le premier POST reçoit une erreur 503 après 1,5 seconde, les suivants une réponse 204. Redémarrez le serveur pour recommencer.

1. Importez le [formulaire de contact](exemples/formulaire-simple.json). Cochez **Envoyer les réponses à /api/reponses**. Ouvrez l’onglet Réseau du navigateur et filtrez sur `reponses`. Terminez dans **Aperçu** avec un nom fictif. Vérifiez l’absence de POST.
2. Revenez au concepteur et choisissez **Tester la soumission API**. Terminez sans nom puis renseignez « Amina » et activez plusieurs fois **Terminer**. Attendez un seul POST, après correction, avec `nom` égal à « Amina ». Vérifiez **Envoi en cours**, puis l’alerte après le 503.
3. Passez le navigateur hors ligne. Appuyez sur Entrée pour activer **Réessayer**. Après l’échec, rétablissez le réseau et réessayez au clavier. Vérifiez le corps et l’en-tête `Idempotency-Key` identiques, puis la confirmation après le 204.
4. Revenez au concepteur, décochez l’envoi et ouvrez **Tester le stockage des pièces en mode public**. Terminez sans appel API.
5. Pour rejouer uniquement ce contrôle, arrêtez la prévisualisation sur le port 4175 puis exécutez `npm run test:e2e -- soumission` depuis le dépôt. Le [scénario avec justificatif](../tests/e2e/soumission.spec.ts) intercepte les requêtes et compare la référence `piece-test-1`, le corps et la clé après les deux échecs.

## Destination des réponses

Ouvrez la [démo compilée depuis l’archive](http://127.0.0.1:4175/formesquisse-builder/) dans une fenêtre privée avec des réponses fictives. Les deux routes locales de test acceptent les POST sans enregistrer les données. Sur GitHub Pages, la simulation reste dans le navigateur. Pour observer les requêtes, utilisez la démo locale et filtrez l’onglet Réseau sur `/api/collecte/`.

1. Importez le [formulaire de contact](exemples/formulaire-simple.json). Dans **Réglages → Destination des réponses → Point de collecte**, choisissez **API A**. Attendez la sauvegarde, rechargez et exportez le JSON. Vérifiez `"formesquisseDestinationId": "api-a"`, sans URL ni secret. Réimportez et retrouvez **API A**.
2. Terminez dans **Aperçu** avec « Amina ». Vérifiez l’absence d’envoi. Revenez à l’éditeur, cliquez sur **Tester le brouillon** et terminez. Vérifiez un seul POST vers `/api/collecte/a`. Revenez via **Ouvrir l’éditeur**, choisissez **API B** et répétez. Seule la route `/api/collecte/b` reçoit le deuxième envoi.
3. Dans l’éditeur, ouvrez **Options de la démo → Collecte de test** et cochez **Désactiver API B**. Rechargez. Les réglages signalent l’indisponibilité et l’export conserve `api-b`. Dans **Tester le brouillon**, terminez. Vérifiez l’alerte et l’absence de POST vers les deux API.
4. Réactivez B. Dans **Tester le brouillon**, cochez **Simuler une erreur HTTP 503** et terminez. Décochez la case et cliquez sur **Réessayer**. Comparez la route B, les réponses et la clé `Idempotency-Key` des deux tentatives. Vérifiez la confirmation après le 204.
5. Choisissez **Aucune destination sélectionnée**. Rechargez et vérifiez que la clé est absente de l’export. Terminez dans **Tester le brouillon** sans POST. Le [test de soumission](../tests/e2e/soumission.spec.ts) vérifie aussi le comportement d’un hôte avec gestionnaire sans destination.
