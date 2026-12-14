# Circuit de développement et publication

## État de transition
- Production vérifiée au 14/12/2026 : 317f5c75ddf0dec4e980b7c9270730898bbb61fe ; backend Convex V4 compatible.
- Archive vérifiée : 1d612a7abe6ecf5b2767763c1b05ec986fefdfde (119 branches originales, 92 commits distincts). Les refs historiques restent en place avant bascule.
- CI sur work et main ; circuit automatique validé par le run 49311420945. Render autoDeploy reste OFF pour respecter l’ordre backend/frontend.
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

## Migration rétrocompatible (candidat, non publiée)
- Mode facultatif `birthdayCompatibilityV1`, activable seulement sur une famille non engagée dans l'ancien protocole de transition. Aucune conversion/destruction de documents. Le drapeau global JOURNY_BIRTHDAY_V3 reste une condition d'autorisation.
- V2 et V3 historiques reçoivent les anniversaires projetés dans son ancien format strict, y compris les réponses de conflit. Les modifications V2/V3 à révision courante conservent le nom et le téléphone ; la suppression V2/V3 d'un anniversaire enrichi est refusée pour éviter une perte invisible. Le nouveau protocole V4 conserve la forme complète et est seul autorisé à modifier les coordonnées en mode compatibilité. Au premier accès V4, un rescan remplace également les anniversaires de même révision ; les brouillons historiques d'anniversaire restent dans les conflits chiffrés et leur reprise préserve les coordonnées serveur. Les autres brouillons ne sont pas supprimés. Les écritures périmées restent soumises à la révision serveur. Le calendrier V1/V2 historique garde ses protections.
- Changement de rôle immédiat seulement après confirmation explicite de la mise à jour et synchronisation de TOUS les appareils du membre concerné. Les versions de droits clôturent les anciennes écritures ; les clients antérieurs à V1.2.1 administrative pouvaient purger leurs caches lors d'un changement de rôle. Ne pas traiter une attestation comme une preuve technique de chaque appareil. Si un appareil est inconnu, ne pas modifier ce rôle.
- Pas de délai de 24 h 05 pour ce nouveau mode après tests et autorisation. Les anciens permis de lecture hors ligne restent limités à 24 h (révocation à distance impossible hors réseau).
- Le rollback après écriture enrichie doit rester compatible avec la projection V2. Pas de rollback destructif ni retour à un backend ignorant le mode de compatibilité.

## Render main cutover draft
`render.yaml` reprend le service statique existant et ses variables, cible main et calcule le SHA de compilation depuis le checkout réel. AutoDeploy reste OFF pendant la bascule. Ne pas appliquer en tant que nouveau Blueprint : utiliser l'existant exs-dc7kskuq1p3s738btntg. Vérifier le plan exact, zéro nouveau service, URL identique. Pour l'automatisation finale : protéger main, réserver les écritures à un candidat CI vert, déployer Convex en premier lorsque convex/shared changent, puis déclencher Render sur le SHA exact (ou checksPass uniquement avec un contrôle backend bloquant et l'absence de course). Transférer l'environnement de secrets existant sans révéler ses valeurs. Aucun hook ni clé supplémentaire dans ce candidat. L'ancien service de préversion et les PR ouvertes restent hors bascule.

- Le protocole V4 transmet l'intention de modification champ par champ : une omission du téléphone ou du nom dans un cache ancien, même à la révision courante, n'efface rien. Une suppression volontaire de coordonnées est possible seulement par intention V4 explicite et avec autorisation. La réponse canonique du serveur est reprise même à révision identique.

## Circuit de publication préparé après raccordement main
Render sert main, autoDeploy reste OFF. Le workflow `deploy.yml` attend la CI verte de main ou un lancement manuel explicite du SHA exact. Il reste inactif si la variable de dépôt JOURNY_RELEASE_READY n'est pas enabled. La CI n'a jamais de secret de production. L'environnement GitHub existant journy-v11-preflight doit autoriser main et uniquement les branches de publication encore nécessaires pendant la transition ; transférer la restriction à main avant retrait de la branche historique. Conserver JOURNY_CONVEX_DEPLOY_KEY et ajouter JOURNY_RENDER_DEPLOY_HOOK depuis le service Render existant (ne jamais coller le secret dans le chat ou le code). Vérifier que les quotas et l'offre restent gratuits ; configurer la protection de main contre les pushes non validés et interdiction de force push. Après autorisation, activer JOURNY_RELEASE_READY. Une promotion vers main publie alors automatiquement les changements frontend-only. Si convex/shared ou les dépendances changent, l'attestation de sauvegarde JOURNY_BACKUP_SHA doit correspondre au SHA candidat, ou déclencher deploy.yml manuellement avec backup_verified. Un tag de l'ancienne version publique est créé et vérifié, le backend est déployé d'abord, puis le hook cible le SHA exact du frontend et la version publique est contrôlée. Pas de changement d'environnement Convex ni d'activation de famille dans ce workflow. Si une étape échoue, arrêter et inspecter l'état réel ; ne jamais restaurer la base automatiquement. La variable d'activation et le hook ne sont pas configurés par ce commit.

## Sauvegarde anticipée (préparée sur work)
Le workflow publie désormais le tag `backup/live-<SHA>` après vérification HTTP de la release, pendant que main pointe encore sur elle. Ceci évite le refus GitHub rencontré lors de la création d'un tag vers un ancien commit contenant des workflows différents. Avant une nouvelle promotion, vérifier le tag du SHA réellement en ligne et que la publication précédente est terminée. En cas d'échec du tag après mise en ligne, réparer uniquement le tag, sans redéployer. Les tags ne contiennent pas de sauvegarde Convex. Aucun secret supplémentaire.
