# Tutoriel familial — candidat isolé

Base Render active : 7986141d26680833ffae11b9cd44e8252885d399. Branche work/rc1-family-tutorial.

- Première ouverture de l'espace famille synchronisé : visite proposée aux membres non-senior ; jamais en mode senior, jamais en session locale anonyme ou hors connexion.
- Page Aide et tutoriels : guide complet et guides individuels. Lecteurs : les exercices de création sont masqués. Progression locale par identifiant de famille et de membre ; pas de nouvelle écriture Convex ni de synchronisation entre appareils.
- Les exercices utilisent exclusivement des états React fictifs : pas de dispatch, aucun fichier personnel, aucune sonnerie, aucun appel de plein écran ou installation réel. Les éléments du vrai menu sont mis en évidence comme dans le cadeau de Noël, avec un mécanisme indépendant de mesure et de redimensionnement. Le cadeau n'est pas modifié.
- Tests Chromium/WebKit, déploiement interdit jusqu'à approbation. La validation des permissions réelles et du premier démarrage connecté doit être complétée avec des comptes fictifs si elle n'est pas couverte par la CI locale.

## Recette connectée
CI supplémentaire sur Convex anonyme exclusivement loopback, quatre comptes fictifs (administrateur, proche, lecteur, senior), contrôle de reprise après rechargement, permissions, absence de données partagées créées et captures. Aucune connexion au backend réel. Les résultats restent à vérifier.
