# Notes de version

## 0.3.0 · En préparation

- **Conception** — Déposez un champ avant, après ou dans un panneau. La commande **Insérer à…** propose les mêmes destinations au clavier ou au toucher. Modifiez les titres sur les cartes et retrouvez la sélection en revenant de l’aperçu.
- **Propriétés** — Cherchez un libellé ou son nom SurveyJS, puis appuyez sur Entrée. Sur petit écran, **Corriger** ouvre le réglage en erreur, même si un filtre le masquait.
- **Coédition** — Deux auteurs peuvent suivre leurs sélections, déplacer un panneau pendant une correction, comparer les propositions concurrentes et rouvrir une révision enregistrée. La reprise hors ligne et l’annulation locale partagée demandent une intégration de l’hôte.
- **Accessibilité et grands formulaires** — Contraste des champs renforcé et réduction des calculs sur les cartes et les traductions. [Mesures et limites sur 10, 100 et 500 questions](accessibilite-performance.md).

Les documents 0.2.x et le transport historique restent utilisables. Le service de démonstration conserve ses devis en mémoire jusqu’à son redémarrage. [Adapter le transport](api-react.md#fusion-des-modifications-de-structure) · [Rejouer la recette de livraison](validation-livraison.md)

## 0.2.1 · 15 décembre 2026

[Installer la version 0.2.1 depuis npm](https://www.npmjs.com/package/formesquisse-builder/v/0.2.1)

- La duplication d’une page adapte les références de `choicesByUrl.url` aux nouveaux noms et préserve les métadonnées d’extension. Le renommage et la suppression signalent les URL à corriger avant de poursuivre.
- La démo charge les thèmes, les traductions et les modes de sauvegarde et de coédition à la demande. Les langues supplémentaires sont chargées avant l’affichage du formulaire concerné.
- Le guide distingue les tableaux par leur titre et permet de parcourir au clavier les extraits de code qui dépassent la largeur disponible.

Les formulaires déjà enregistrés conservent leurs références. [Vérifier les choix distants](guide.md#contrôler-les-choix-distants) · [Tester l’archive de la branche](validation-livraison.md)

## 0.2.0 · 15 décembre 2026

[Installer la version 0.2.0 depuis npm](https://www.npmjs.com/package/formesquisse-builder/v/0.2.0)

- La palette permet de rechercher un type et de le déposer directement dans une page ou un panneau. L’auteur peut dupliquer et réordonner les pages.
- Les copies de questions conservent les traductions des titres. Le retour clavier depuis l’aperçu est synchronisé avec la fermeture du dialogue.
- Les événements de fichiers peuvent changer de gestionnaire sans réinitialiser les réponses. La prop `publicHeading` personnalise le titre du formulaire public.
- Les types `FormesquisseEditorOperation` et `FormesquisseCollaborationOperation` distinguent les changements locaux des écritures du transport.
- La démo regroupe ses réglages dans **Options de la démo**, où le brouillon local peut être effacé.
- Le concepteur propose sept types supplémentaires, les réglages de page et de grille, des choix distants, des masques, des validations croisées, des calculs et des quiz minutés.
- Le schéma Creator et son thème s’échangent séparément. La démo inclut un exemple bilingue isolé du brouillon. Les extensions inconnues restent dans le JSON et nécessitent leur enregistrement pour le rendu.
- Les intégrateurs peuvent adapter la palette, les propriétés, les onglets, le style, la langue et la sauvegarde. La démo de coédition simule deux sessions sur un transport en mémoire.
- Le composant public accepte `onSubmit` et propose une relance au clavier avec les mêmes réponses, références de pièces et clé d’idempotence. L’aperçu reste local.
- Avec `destinations`, l’auteur choisit un point de collecte dans **Réglages → Destination des réponses**. Le document conserve uniquement son identifiant. Une destination indisponible bloque l’envoi sans repli. [Résultats et conditions de fusion](recette-parite.md)

## 0.1.0 · Éditeur React

Formesquisse Builder permet de créer, tester et échanger des formulaires SurveyJS. L’archive de validation contient le composant React, ses types TypeScript, les styles de l’éditeur et du rendu et la licence MIT.

- Les formulaires multipages peuvent contenir des panneaux imbriqués et répétables, des matrices, des champs enrichis, des pièces jointes et des signatures.
- L’onglet **Règles** regroupe les conditions ET/OU, les déclencheurs et les calculs. Les valeurs calculées peuvent s’afficher dans les libellés et textes d’aide. Les validations avancées permettent de configurer la longueur, les bornes, les formats et les messages.
- L’éditeur propose des thèmes, des traductions échangeables en CSV et un aperçu interactif sur plusieurs profils d’écran. Le formulaire s’échange en JSON et le thème peut aussi s’échanger séparément.
- Une application hôte peut choisir les types, propriétés et onglets disponibles, fournir des modèles de champs ou activer la lecture seule. Elle reçoit le document par `onChange` et pilote l’état de sauvegarde via `saveStatus`. Elle peut également gérer les fichiers du formulaire public par `attachmentHandlers`.

Le paquet utilise React 19 et SurveyJS Form Library 3.3.0. La grille détaille les réglages éditables, ceux conservés dans le JSON et leur prise en charge par le moteur. [Compatibilité et exemples](compatibilite-json.md)

La CI installe l’archive dans une application React indépendante. Les tests y rejouent l’ancien formulaire **Demande de devis** et un formulaire d’inscription bilingue avec calcul, matrice et panneau répétable. [Validation de l’archive](validation-livraison.md)
