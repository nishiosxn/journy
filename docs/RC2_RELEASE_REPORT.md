# Journy V1.0 RC2 — Livraison vérifiée

30 novembre 2026. Candidat exact 26a190f0367fb7e80a3f439ff978e2e656b6bac5.
Site public : https://journy-beta.onrender.com/
Render : dep-dc6sarbl550s73bbl8u0, statut live. Plan approuvé exe-dc6s9thksfps73fep1ug. Même origine et même service statique, auto-deploy désactivé.

- CI avant publication : 117 contrôles (81 scénarios PASS + 36 responsive), aucune vulnérabilité connue recensée par npm audit. https://github.com/nishiosxn/journy/actions/runs/46487564438
- Migration réelle V0.9.3 → RC2 : 2 tests réussis, Chromium et WebKit, conservation des collections, identifiants, préférences testées et registre de rappels, restauration hors ligne. https://github.com/nishiosxn/journy/actions/runs/46488166342
- Vérification publique : 110 contrôles (74 PASS + 36 responsive), aucune erreur JavaScript rapportée. https://github.com/nishiosxn/journy/actions/runs/46488772003
- Captures : https://github.com/nishiosxn/journy/actions/runs/46488772003/artifacts/15412395007
- Aucun nouveau service, compte distant ni Supabase. Aucun changement de main ou des anciennes branches de livraison.

## Avant V1.0 définitive
Suivre INSTALLATION_RC2.md : installation réelle, personnalisation des membres, lisibilité, voix et microphone, rappels application active, veille, réseau, sauvegarde et sept jours d'usage supervisé. Corriger les anomalies importantes avant livraison. Ces tests physiques ne sont pas réalisés.
Les données sont locales et non synchronisées. Aucune garantie de rappel lorsque l'application est suspendue ou l'écran verrouillé. La validation automatisée ne constitue pas une certification indépendante. Gratuité dans les quotas Render, aucun moyen de paiement selon confirmation du propriétaire.
