# Accessibilité et grands formulaires — PR 73 du plan

## Reproduire la comparaison

Depuis la racine de la branche de la PR, avec Node 24, garder le même ordinateur, le même navigateur et le port 4187 libre. Fermer les autres tâches lourdes. Le script utilise la démo compilée et un profil vierge à chaque passage. Le répertoire temporaire garde la référence séparée de la branche.

```sh
npm ci
npx playwright install --only-shell chromium
base=$(mktemp -d)
git archive c645b4f96c6b747bd2f5a064e9961b3b87b69940 | tar -x -C "$base"
cp scripts/measure-editor.mjs "$base/scripts/"
(cd "$base" && npm ci && npm run build && node scripts/measure-editor.mjs)
npm run build
node scripts/measure-editor.mjs
```

Le script crée une page de questions texte dans la démo de coédition locale. Il mesure avec `performance.now()` jusqu’à deux rappels successifs de `requestAnimationFrame`. Ces durées incluent les commandes Playwright et l’attente du rendu.

1. Ouvrir la démo jusqu’à la présence de la dernière carte visible dans le document. Additionner les tailles décodées des JS et CSS chargés à ce stade.
2. Déconnecter Benoît. Avec Aïcha, remplacer le premier libellé par « Devis 2026 » touche par touche, sans délai ajouté. Vérifier le texte complet.
3. Filtrer sur `isRequired` jusqu’à l’apparition de la case. Effacer et contrôler le retour du focus.
4. Activer « Descendre » au clavier et retrouver le libellé en deuxième position.
5. Reconnecter Benoît et attendre la même mise à jour chez lui. Le transport reste en mémoire, sans délai réseau. Enregistrer et comparer tout le JSON partagé avec le document initial après les deux seuls changements attendus, libellé et ordre.

## Résultats locaux du 16 décembre 2026

Médianes de trois passages, en ms, avant → après. macOS arm64, Node 24.23.0, Chromium 159.0.8154.6 sans interface, 1440 × 1000, animations réduites. La référence est la fusion de #74 sur main.

| Questions | Ouverture | Saisie des 10 caractères | Filtrage | Déplacement | Application distante |
| ---: | ---: | ---: | ---: | ---: | ---: |
| 10 | 955 → 955 | 76 → 76 | 27 → 26 | 36 → 37 | 39 → 39 |
| 100 | 955 → 971 | 214 → 215 | 39 → 38 | 45 → 57 | 70 → 72 |
| 500 | 988 → 972 | 862 → 831 | 50 → 51 | 131 → 130 | 218 → 226 |

Poids initial des JS et CSS identique pour chaque taille, hors compression réseau, **3 635 020 → 3 635 152 octets** (+132). Toutes les comparaisons du texte et du JSON ont réussi. La saisie à 500 questions reste coûteuse. Les variations incluent un déplacement plus lent à 100 questions et une reconnexion plus lente à 500. Trois passages ne permettent pas de conclure à une accélération générale.

Les cartes simples inchangées peuvent désormais éviter un rendu React. Les panneaux transmettent toujours la sélection aux descendants. Le calcul des traductions est différé jusqu’à la consultation de l’onglet ou de l’aperçu.

## Contrôles avant fusion

Après compilation, exécuter `npm run test:package` puis `npm run test:e2e -- accessibilite.spec.ts coedition.spec.ts`. Chromium vérifie notamment les noms accessibles, les régions de statut et d’alerte, la navigation au clavier, le contraste du champ de recherche, le focus et l’absence de défilement horizontal à 720 × 500 avec réduction des animations. Sur fond blanc, le contraste du contour du champ passe de 1,66 à 4,34. La largeur réduite simule l’espace disponible à 200 %. Ces contrôles ne vérifient ni la restitution vocale ni le zoom réel.

### Recette manuelle à consigner par le responsable de la fusion

Lancer `npm run preview -- --host 127.0.0.1 --port 4187 --strictPort` après les mesures. Utiliser un profil vierge. Indiquer dans la PR le commit, le système, le navigateur, le lecteur d’écran et leurs versions. Rejouer au clavier seul puis avec VoiceOver ou NVDA. Ces essais restent à effectuer.

- [ ] Sur [la démo](http://127.0.0.1:4187/), atteindre « Insérer à… Date » avec Tab, valider avec Entrée, vérifier le focus sur la destination, puis insérer. Écouter la position et retrouver la carte sélectionnée.
- [ ] Régler le zoom du navigateur à 200 % et activer la réduction des animations du système. Ouvrir les propriétés, rechercher `isRequired`, écouter le nombre de résultats, puis appuyer sur Entrée. Vérifier que « Réponse obligatoire » est annoncée et visible. Échap efface le filtre puis un second Échap referme le panneau compact. Contrôler le retour du focus, les contours et l’absence de défilement horizontal global.
- [ ] Dans [la coédition locale](http://127.0.0.1:4187/?mode=coedition), déconnecter Aïcha et remplacer « Nom complet » par « Nom local ». Avec Benoît, saisir « Identité » sur la même question. Reconnecter Aïcha. Écouter l’alerte, parcourir les trois versions, réappliquer la proposition et vérifier le focus sur « Proposition publiée. » puis le résultat chez Benoît.
- [ ] Reproduire les mesures, examiner les écarts et confirmer que la saisie et le JSON sont intacts pour les trois tailles. Attendre la réussite de la CI sur le dernier commit. Signaler toute perte de données, commande inaccessible ou régression reproductible avant de fusionner.
