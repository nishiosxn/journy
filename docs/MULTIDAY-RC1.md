# Informations sans horaire et rendez-vous sur plusieurs jours

Tutoriel validé : CI 49103137699 et 49103137708, quatre jobs verts. Candidat suivant non publié. Durée maximale 366 jours, choix jours/heures/minutes normalisé, date/heure de fin, fin incluse pour les informations sans horaire. La durée reste en minutes ; allDay facultatif, sans alarme. Les événements chevauchent les jours du calendrier sans duplication de données.

La validation commune est utilisée par Convex et par le client : il faudra un déploiement coordonné et une stratégie de compatibilité des anciens clients avant d'autoriser ces nouveaux enregistrements en production. Aucun changement backend en production ni migration de données. Les tests existants et les nouveaux tests doivent être verts ; le formulaire senior simplifié conserve ses choix courts.

Correction CI : import explicite .ts nécessaire aux tests Node natifs. Extension de la recette connectée : un enregistrement fictif de quatre jours partagé entre deux comptes via le backend local, puis rechargement. Les anciens clients rejettent les nouveaux champs et les durées longues : ne pas déployer cette fonctionnalité sans plan de compatibilité et autorisation. Le tutoriel seul reste publiable séparément depuis 30a656b après autorisation.

## Plan de mise à jour en deux phases — aucune exécution autorisée
1. Préflight : sauvegarde exportée et contrôlée, SHA de production et SHA rollback confirmés, CI vertes, contrôle de la validation des anciens enregistrements.
2. Préparer un frontend de transition compatible en lecture des nouveaux événements, mais avec création des événements étendus désactivée sur le cloud. Les tests isolés/local restent actifs. Le préflight de production actuel refuse toute variable VITE supplémentaire, donc le drapeau VITE_JOURNY_EXTENDED_CALENDAR ne peut pas être activé par le pipeline de publication actuel.
3. Après autorisation, publier le frontend de transition sur l'adresse habituelle ; vérifier la mise à jour PWA et le rechargement effectif de chaque appareil familial, notamment la tablette senior. Ne pas écrire de données au nouveau format pendant cette phase.
4. Mettre à jour uniquement la validation backend Convex (pas de changement de tables ni réinitialisation), avec contrôle des comptes et des données existantes. Autorisation distincte requise ; vérifier l'origine exacte et la gratuité. Tester le client de transition sur les données existantes.
5. Activer les écritures seulement après validation d'une stratégie empêchant les anciennes versions encore ouvertes/hors ligne de lire des enregistrements incompatibles. Le simple rechargement volontaire des appareils connus ne prouve pas l'absence de clients obsolètes. Il reste à établir ce mécanisme ou à choisir un format rétrocompatible. Ne pas ouvrir les écritures tant que ce point est non résolu.
6. Rollback : après création d'un enregistrement étendu, ne jamais remettre un frontend ou validateur ancien qui le rejette. Revenir au frontend compatible en lecture, écritures étendues désactivées. Ne supprimer ni convertir automatiquement aucun événement.
 
Correctifs de compilation : directive ts-nocheck historique replacée avant le premier import du contrôleur ; import .ts et validation typée de la durée dans les sauvegardes. Aucun changement de production.

### Barrière de sécurité supplémentaire
Le serveur candidat refuse lui-même les écritures au nouveau format tant que JOURNY_EXTENDED_CALENDAR n'est pas activé (exception pour le backend anonyme de test). Les clients anciens peuvent toujours créer des rendez-vous ordinaires ; la lecture compatible et la mise à jour des appareils doivent précéder toute activation. Les événements étendus existants restent consultables mais non modifiables depuis un frontend de transition. Cette barrière ne constitue pas un contrôle de version des clients : l'activation réelle reste bloquée jusqu'à une solution de compatibilité vérifiée. Aucune variable Convex réelle n'a été changée.
