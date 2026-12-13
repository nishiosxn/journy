# Tutoriel familial — candidat isolé

Base Render active : 7986141d26680833ffae11b9cd44e8252885d399. Branche work/rc1-family-tutorial.

- Première ouverture de l'espace famille synchronisé : visite proposée aux membres non-senior ; jamais en mode senior, jamais en session locale anonyme ou hors connexion.
- Page Aide et tutoriels : guide complet et guides individuels. Lecteurs : les exercices de création sont masqués. Progression locale par identifiant de famille et de membre ; pas de nouvelle écriture Convex ni de synchronisation entre appareils.
- Les exercices utilisent exclusivement des états React fictifs : pas de dispatch, aucun fichier personnel, aucune sonnerie, aucun appel de plein écran ou installation réel. Les éléments du vrai menu sont mis en évidence comme dans le cadeau de Noël, avec un mécanisme indépendant de mesure et de redimensionnement. Le cadeau n'est pas modifié.
- Tests Chromium/WebKit, déploiement interdit jusqu'à approbation. La validation des permissions réelles et du premier démarrage connecté doit être complétée avec des comptes fictifs si elle n'est pas couverte par la CI locale.

## Recette connectée
CI supplémentaire sur Convex anonyme exclusivement loopback, quatre comptes fictifs (administrateur, proche, lecteur, senior), contrôle de reprise après rechargement, permissions, absence de données partagées créées et captures. Aucune connexion au backend réel. Les résultats restent à vérifier.

## Première recette du 13 décembre
- CI 49102722373 : toutes les régressions Estelle, senior, plein écran, clavier et cadeau sont vertes sur les deux moteurs ; tutoriel WebKit vert. Chromium : comparaison globale localStorage échouée, susceptible d'une écriture de cache météo concurrente ; la cause exacte n'était pas journalisée. Neutraliser uniquement cette requête externe dans le test, conserver la comparaison stricte, journaliser les clés divergentes.
- CI 49102885415 : première ouverture, reprise et scénarios des quatre rôles ont franchi les étapes précédant la vérification finale du carnet. Sur les deux moteurs l'assertion de visibilité du bouton Carnet échoue parce que les onglets ne sont affichés qu'en disposition compacte. Vérifier directement les figures du carnet en disposition desktop, sans affaiblir le contrôle de données.
- Recette étendue à tous les exercices, appui prolongé fictif, installation, vérification des 8 étapes, captures desktop/mobile. Aucun déploiement.
