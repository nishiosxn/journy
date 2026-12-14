# Circuit de développement et publication

## État de transition
- Production Render : 3a83ecd2089e543a944343ca372f8366a4ee8876 ; backend Convex V1.2.1 compatible.
- Archive vérifiée : 1d612a7abe6ecf5b2767763c1b05ec986fefdfde (119 branches originales, 92 commits distincts). Les refs historiques restent en place avant bascule.
- CI sur work et main ; déploiement automatique NON activé pendant les phases 1–4.
- Ne pas supprimer les branches actuellement utilisées par Render, le Blueprint ou l'environnement GitHub de publication Convex.

## Cible
1. Développer sur work. CI sur le commit exact, tests fictifs et build production simulé.
2. Après autorisation, sauvegarder la version en ligne par tag immuable. Vérifier les sauvegardes privées Convex selon le risque.
3. Déployer une migration backend additive et rétrocompatible si nécessaire ; vérifier le backend avant toute mise à jour du frontend. Pas de délai artificiel pour les changements compatibles.
4. Promouvoir le commit testé vers main, sans force. Render doit construire main uniquement après succès des contrôles et, pour les changements backend, après succès de la migration. Ne pas activer un auto-déploiement qui pourrait passer devant Convex.
5. Contrôler release.json, les ressources PWA et l'état de synchronisation. En cas d'échec, conserver le backend compatible et revenir à un frontend connu, sans restauration destructrice de données.

## Nettoyage des références
L'archive conserve les commits de tête comme parents Git, pas seulement leurs SHA dans un fichier. Pour récupérer une branche : `git fetch origin archive/pre-two-branch-20261214`, puis `git branch <nom> <sha>` en utilisant BRANCHES.json. Avant suppression groupée, créer et vérifier un tag permanent (ou un bundle privé) de l'archive, vérifier que les refs n'ont pas bougé et exclure celles utilisées par la production. Les tags des releases et la sauvegarde de la base sont deux protections distinctes.

## Publication finale à configurer
Le workflow deploy.yml constitue une recette de publication sans effet distant. Il ne contient pas de clé Convex ni de hook Render. Le transfert des permissions GitHub et la liaison du Blueprint à main doivent être validés en phase 6. Le mécanisme de transition V1.2.1 reste désactivé et intact.

## Namespace Git
Git interdit la coexistence de `work` et de `work/*`. Pendant la transition, utiliser `consolidation/work` ; ne libérer `work/*` qu'après transfert des références Render/Convex actives et vérification de l'archive. La CI accepte la branche de transition.
