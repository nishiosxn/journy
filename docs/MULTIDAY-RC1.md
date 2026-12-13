# Informations sans horaire et rendez-vous sur plusieurs jours

Tutoriel validé : CI 49103137699 et 49103137708, quatre jobs verts. Candidat suivant non publié. Durée maximale 366 jours, choix jours/heures/minutes normalisé, date/heure de fin, fin incluse pour les informations sans horaire. La durée reste en minutes ; allDay facultatif, sans alarme. Les événements chevauchent les jours du calendrier sans duplication de données.

La validation commune est utilisée par Convex et par le client : il faudra un déploiement coordonné et une stratégie de compatibilité des anciens clients avant d'autoriser ces nouveaux enregistrements en production. Aucun changement backend en production ni migration de données. Les tests existants et les nouveaux tests doivent être verts ; le formulaire senior simplifié conserve ses choix courts.
