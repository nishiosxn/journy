# Journy V0.4.2 — candidat

Cette version conserve la V0.4.1 sur backup/v0.4.1. Le header et la navigation senior sont maintenant en JSX natif ; le reste utilise encore l’adaptateur de transition. Aucun backend, compte réel ou Supabase. Données fictives et stockage local.

CI GitHub Actions : installation, contrôle TypeScript, build Vite, tests Chromium sur le serveur de production local, vérification de persistance réelle, rapport en artefact. Le déploiement Pages est conditionné au succès de la CI sur main et à l’activation de Pages. La préversion autonome preview/index.html et le rapport historique restent ceux de V0.4.1 ; ils ne constituent pas une preuve de réussite du build V0.4.2.

La migration JSX intégrale et la suppression du @ts-nocheck restent à finaliser. Pas de lockfile jusqu’à une installation npm réussie. Ne pas considérer le candidat comme stable sans CI verte et vérification de l’URL.

## Historique V0.4.1

# Journy V0.4.1 — corrections d’accessibilité et de navigation

Prototype familial fictif, isolé des autres projets. La feuille CSS de V0.3 a été ajustée pour la navigation et la lisibilité. La logique métier et les gabarits de V0.3 sont conservés dans un contrôleur de transition : le rendu est effectué par React (conversion des gabarits en nœuds React, gestionnaires React explicites, sans eval ni injection HTML dans le DOM visible). Les composants de haut niveau sont en TSX, le modèle de données et les interfaces de rendu sont typés. Le contrôleur historique reste sous `@ts-nocheck` ; une migration complète en composants JSX et état React typé reste à faire.

## Prévisualisation autonome

`preview/index.html` contient une compilation hors ligne (TypeScript transpileModule + React 16.0.0 et ReactDOM 16.0.1 préinstallés dans l’environnement de test). Ouvrir ce fichier dans un navigateur. Aucun service externe ou compte réel. Ce runtime ancien sert exclusivement à la démonstration locale, pas à une publication réelle. Les données V0.4 sont isolées de V0.3 (`journy-v04` dans localStorage). Aucun import des données précédentes.

## Cible de développement moderne (non validée ici)

React 18.3.1, TypeScript, Vite. `npm install`, `npm run dev`, `npm run build`. Le registre npm était inaccessible (EAI_AGAIN), donc pas de lockfile généré ni de vérification du build Vite ou du type-check complet. La prévisualisation autonome ne vaut pas validation de la cible React 18. Le dépôt indépendant prévu est nishiosxn/journy. Le build moderne et le déploiement restent à vérifier.

## Tests

`tests/regression.py` et `tests/results.json` documentent les tests Chromium de la prévisualisation autonome : 12 parcours, 36 contrôles de largeur (3 tailles × 3 thèmes × 4 vues), aucune erreur JavaScript remontée. Le navigateur bloque la navigation locale par politique ; les tests chargent le HTML en mémoire, avec localStorage simulé, et simulent l'appel de synthèse vocale. Persistance réelle, microphone, restitution audio, audit WCAG, tests multi-appareils et publication restent à valider.

Pour reconstruire la prévisualisation hors ligne : `node scripts/build-offline.cjs` (TypeScript installé localement, ou variable TYPESCRIPT_PATH pointant vers le module TypeScript). Les bibliothèques React de prévisualisation sont redistribuées sous licence MIT, voir `preview/vendor/LICENSE.txt`.

## Correctifs 0.4.1

- Barre latérale famille alignée en haut, dimensions et position identiques entre calendrier et tableau de bord.
- Taille Grande par défaut (115 %), migration unique de l’ancien réglage standard, choix ultérieurs conservés.
- Contours visibles sur les boutons de navigation senior non sélectionnés.
- Suppression du bandeau de visite et de son réglage ; les rendez-vous familiaux restent dans le calendrier.
- Fenêtres de modification au-dessus de la navigation fixe.
