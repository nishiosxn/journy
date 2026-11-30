# Journy — préparation V1.0 locale

Bilan du 30 novembre 2026.

## Version de référence

- V0.9.3 bêta : commit b036e9e83839155b5752a13e232a25e6671a76e6, branche release/v0.9.3-beta.
- URL publique : https://journy-beta.onrender.com/
- Déploiement Render dep-dc6rtibl550s73baeuqg : live, commit exact.
- Version V0.7.1 GitHub Pages et branche release/v0.9.1-beta intactes.
- Aucun backend ni synchronisation distante. Site statique existant, déploiement automatique désactivé. Pas de service payant ajouté.

## Preuves techniques

- [CI du candidat exact](https://github.com/nishiosxn/journy/actions/runs/46481814795) : 107 contrôles réussis (71 scénarios PASS et 36 contrôles responsive), aucune erreur JavaScript dans les suites et zéro vulnérabilité connue recensée par npm audit.
- [Tests publics Render](https://github.com/nishiosxn/journy/actions/runs/46483586739) : 100 contrôles réussis (64 scénarios PASS et 36 responsive). HTTPS, manifest, icônes, service worker, rappels, restauration IndexedDB, hors connexion et interfaces.
- [Rapports publics et captures](https://github.com/nishiosxn/journy/actions/runs/46483586739/artifacts/15408803668).
- [Migration des vrais builds V0.9.1 vers V0.9.3](https://github.com/nishiosxn/journy/actions/runs/46483885450) : deux tests réussis, Chromium et WebKit. Données fictives créées via les interfaces de l'ancienne version, mise à jour du service worker sur une origine de test identique, comparaison des rendez-vous, messages, photos, membres, préférences sélectionnées et vérification de l'historique des rappels. Restauration IndexedDB hors ligne réussie. Aucun accès aux données personnelles des utilisateurs.

## Dernière étape avant V1.0

- [ ] Choisir et noter le modèle de tablette, sa version Android/iPadOS, la résolution et le navigateur.
- [ ] Installer la PWA depuis l'URL Render (Android : menu d'installation du navigateur ; iPad : Safari, Partager, Sur l'écran d'accueil). Vérifier son lancement depuis l'icône, le plein écran et la navigation.
- [ ] Exporter une sauvegarde initiale et utiliser des rendez-vous fictifs pour les essais.
- [ ] Suivre [le protocole de sept jours](BETA_TABLETTE.md). Vérifier notamment lisibilité à la distance réelle, gestes, voix réelle, son, heures silencieuses, maintien de l'écran actif, reprise après veille et coupure réseau, restauration, passage au jour suivant.
- [ ] Documenter les anomalies avec données fictives et version exacte, puis les corriger et relancer les suites.
- [ ] Obtenir un bilan physique satisfaisant avant de figer et publier la V1.0.

## Limites à conserver dans le guide utilisateur

- Les rappels sont destinés à une application active, visible et autorisée à parler. Pas de garantie si écran verrouillé, application suspendue ou tablette éteinte. Ne pas utiliser pour des alertes critiques.
- WebKit automatisé sous Linux ne remplace pas Safari sur un iPad réel. Aucune certification WCAG ou sécurité indépendante ; aucune mesure de performance sur matériel physique.
- Les données sont locales, non synchronisées et non chiffrées par Journy. Exporter régulièrement et garder les sauvegardes privées. Une suppression du stockage navigateur ou un changement d'origine/appareil peut perdre les données sans sauvegarde.
- Gratuité dans les quotas ; pas de moyen de paiement Render selon confirmation du propriétaire. Ne pas activer d'option payante.
- V0.8 (comptes/synchronisation) reste reportée. Le contrôleur historique et les formulaires/paramètres adaptateurs restent une dette technique ; le passage V1.0 local ne signifie pas migration React complète.

La V1.0 n'est ni publiée ni certifiée. La version V0.9.3 est le candidat de référence pour les essais physiques.
