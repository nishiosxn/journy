# Checklist de livraison V1.0

Base publiée : b036e9e (V0.9.3). Candidat isolé work/v1.0-rc, version 1.0.0-rc.1. Ne jamais fusionner cette branche sur main pour une publication de bêta. Préserver les branches de secours et la même origine Render lors d'une future mise à jour.

## Technique
- [x] V0.9.3 validée en préproduction (107 contrôles), en ligne (100), migration réelle V0.9.1 → V0.9.3 (2). Rapports : 46481814795, 46483586739, 46483885450.
- [ ] Candidat exact : compilation, audit npm, suites Chromium et WebKit, PWA, DST, sept jours, panne réelle, formats tablette/mobile, stockage indisponible, récupération durable et rappels simultanés.
- [ ] Relecture des rapports et captures, absence de régression bloquante.
- [ ] Future migration réelle V0.9.3 → candidat final (conserver l'origine et les préfixes). Tester avec données fictives, sauvegarde préalable sur l'appareil réel.
- [ ] Déploiement uniquement sur approbation explicite du plan Render exact et après validation, sans service supplémentaire ni frais. Vérifier URL, version, PWA, stockage et tests publics.

## Physique
- [ ] Installation Android ou iPad depuis l'icône, lecture à distance, mode mural et sortie.
- [ ] Microphone, synthèse vocale, réglage volume, rappels actifs et heures silencieuses.
- [ ] Coupure Wi-Fi, veille, reprise, redémarrage, stockage persistant, sauvegarde.
- [ ] Sept jours de validation accompagnée : aucune perte ni doublon dans les conditions prises en charge ; retour d'usage favorable ; corriger les anomalies importantes avant livraison.

## Limites
Pas de synchronisation distante, données locales non chiffrées, pas de garantie de rappel lorsque l'application est suspendue ou verrouillée. Pas de certification WCAG ni audit de sécurité indépendant. Les tests WebKit sous Linux et les voix simulées ne sont pas des tests matériels. Aucun nouveau service ni publication au cours de cette phase.
