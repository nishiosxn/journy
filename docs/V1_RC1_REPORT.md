# Bilan V1.0 RC1 — 30 novembre 2026

Candidat figé : a64feceea5fc972aa1ada4caa6f6286371ef7e76, release/v1.0-rc1. V0.9.3 publique b036e9e et main V0.7.1 inchangés.

- [CI complète](https://github.com/nishiosxn/journy/actions/runs/46485540427) : 113 contrôles réussis (77 scénarios PASS + 36 responsive), aucun échec ni erreur JavaScript recensée dans les suites, audit npm zéro vulnérabilité connue.
- [Migration réelle V0.9.3 vers V1.0 RC1](https://github.com/nishiosxn/journy/actions/runs/46485744427) : Chromium et WebKit réussis. Données fictives créées dans la V0.9.3, mise à jour du service worker, comparaison des collections, préférences sélectionnées et historique des rappels, restauration IndexedDB hors ligne.
- Optimisations : protection au démarrage si stockage non lisible, une seule écriture initiale attendue, date préfiltrée dans le moteur de rappels, vérifications automatiques PWA espacées et non concurrentes, personnalisation du prénom.
- Test de charge fonctionnel : 3001 rendez-vous et deux fenêtres, deux rappels sans doublon avec IndexedDB disponible. Aucun benchmark sur matériel réel ; fallback localStorage non atomique entre fenêtres.

## Checklist finale
- [x] Préservation des versions et de l'origine publique.
- [x] Tests techniques du candidat, migration réelle simulée, guide et protocole.
- [ ] Publication éventuelle du RC1 sur le site bêta existant après autorisation du plan Render exact ; aucun autre service ni frais.
- [ ] Tests publics du RC1 après publication.
- [ ] Installation physique, voix réelle, lisibilité, veille, coupures réseau, sauvegarde et sept jours d'usage supervisé (voir docs/INSTALLATION_V1.md sur release/v1.0-rc1).
- [ ] Corriger les défauts bloquants éventuels, revalider et figer V1.0.

Aucune publication RC1 ni V1.0. Aucun Supabase ou backend. Les essais physiques n'ont pas eu lieu. Les données restent locales, non chiffrées, et ne doivent pas servir de système d'alerte critique. Aucun audit WCAG ou sécurité indépendant.
