# Changelog — Journy V1.1 RC1

## 2026-12-12 — Voix locale et configuration tablette (candidat, non publié)

- Nouvelle voix française facultative Estelle (Pocket TTS), installable sur chaque appareil, 132,69 Mo mesurés. Synthèse locale, préparation anticipée des rappels et secours par la voix système. Les textes et les audios restent en mémoire, cache limité à 8 MiB / huit annonces, worker arrêté après 15 s d’inactivité et au changement de famille.
- Configuration tablette : demande de plein écran natif, verrouillage paysage selon capacités, regroupement du maintien de l’écran allumé et conservation du mode nuit avec horaires personnalisables. Android/iPadOS restent maîtres des barres système. Aucune validation physique revendiquée.
- Manifeste : fullscreen avec repli standalone, identité installée inchangée (./?channel=v11-rc1), nom Journy V1.1, même scope et URL. Pas de nouvelle application, pas de nouveau site.
- Maintien de l’interface senior, carrousel, photos, rappels, comptes, synchronisation, stockage et mécanisme de mise à jour existants. Aucun changement Convex, aucune migration de base.
- Licences du pack : MIT, Apache 2.0, CC BY 4.0, preset issu de l’enregistrement CC0 ; crédits et notices inclus. Pas de binaire Piper/eSpeak distribué. Licence générale inchangée.
- Tests expérimentaux : CI 48990223103, Chromium et WebKit verts ; validation supplémentaire de la configuration de production, de l’identité PWA et des comptes/sync sur données fictives requise avant publication.

### Sauvegarde et retour arrière

Version live avant mise à jour : 6fc2c3888035d50bdac78381e62003a6cb523e05, branche work/v1.1-easy-family. Sauvegarde Git : backup/rc1-before-voice-tablet-20261212. Service Render existant journy-v11-rc1-f2p2 (srv-dc7lt6ei0phs73dgd5ag), URL https://journy-v11-rc1-f2p2.onrender.com, déploiement automatique désactivé. Commande précédente : `test "$(git rev-parse HEAD)" = 6fc2c3888035d50bdac78381e62003a6cb523e05 && npm ci --no-audit --no-fund && npm run build:rc1`. Dernier déploiement antérieur connu dep-dce9556q1p3s73do6d90. Conserver ce déploiement et sa configuration. Aucun identifiant secret dans le dépôt.

Avant publication : vérifier les CI du candidat exact, conserver l'origine et toutes les variables existantes de synchronisation, vérifier l'attestation de gratuité existante, épingler le SHA candidat et modifier seulement JOURNY_RC_SHA et la commande de compilation. La commande de compilation doit aussi exécuter `bash experiments/pocket-tts-fr/build-integration.sh && node scripts/build-pwa.mjs` après build:rc1. Ne pas utiliser les builds de démonstration sans synchronisation. Ne pas modifier le backend. Vérifier release.json, manifeste et pack, puis le pop-up de mise à jour. Pour rollback, repointer le service/commande et JOURNY_RC_SHA vers le SHA sauvegardé ou redéployer le précédent artefact Render ; laisser les données récentes en place, ne pas effacer le stockage. Le code est sauvegardé, pas une copie nouvelle des données familiales : une exportation familiale éventuelle reste privée sur l’appareil.

Règle de maintenance : une seule URL de production, changements isolés dans Git, sauvegarde de la version live avant chaque mise à jour, changelog daté, CI et retour arrière ; aucun nouvel hébergement sans demande explicite.
