# Journy V1.1 RC1 — candidat isolé, non publié

[Configuration Convex Free et conditions de mise en service](docs/V1_1_RC1.md) · [Architecture et validations](docs/V1_1_CONVEX.md)

La RC3.4 publique reste intacte. Aucune synchronisation distante n'est activée par défaut. Ne pas déployer cette branche sans validation explicite.

# Journy V0.9.1 — Bêta isolée

[Correctifs et validation](docs/BETA_V0_9_1.md)

# Journy V0.9 bêta locale

[Plan de validation](docs/BETA_V0_9.md) · [Protocole tablette physique](docs/BETA_TABLETTE.md)

# Journy V0.7.1 — consolidation

[Audit](docs/AUDIT_V0_7_1.md) · [Guide tablette](docs/INSTALLATION_TABLETTE.md) · [Architecture de synchronisation non activée](docs/SYNCHRONISATION.md)

# Journy V0.7 — Qualité et autonomie locale

Démo : https://nishiosxn.github.io/journy/. Sauvegarde V0.6 : backup/v0.6 (69ead72).

Météo Open-Meteo : sélection manuelle de ville, aucun accès GPS, requêtes uniquement après sélection, cache local 30 min, dernière mesure signalée en cas d'échec. API gratuite pour usage non commercial (https://open-meteo.com/), attribution CC BY 4.0. Vérifier conditions avant usage commercial. Tests avec réponses API simulées ; disponibilité externe non garantie.

Sauvegarde JSON versionnée, non chiffrée, validation et confirmation avant remplacement, aucun transfert serveur. Ne contient pas historique des rappels ni cache météo ; contient réglages, rendez-vous, photos, messages, membres simulés. Restauration désactive le mode mural pour éviter de cacher les réglages. Mode mural réversible, persistant, pas de sécurité ou de verrouillage OS. Audit CSS ciblé sur typographie, contraste de focus, zones tactiles et espacement ; conformité WCAG complète et test réel senior non certifiés. Petits mots en JSX natif ; autres écrans historiques encore adaptés. CI : suites précédentes et tests de qualité, puis publication et test en ligne. Aucun backend.

# Journy V0.6 — Rappels et voix

Démo : https://nishiosxn.github.io/journy/. Sauvegarde : backup/v0.5. Rappels automatiques locaux, par défaut 60 et 15 min, réglables de 5 à 120 min, mode senior visible hors assistant de création et modales. Fenêtre de rattrapage 5 min avant le début du rendez-vous, pas de rappel tardif. Déduplication persistante par identifiant, date, heure et délai via transaction IndexedDB ; secours localStorage sans garantie inter-onglets. Heures silencieuses 22h–7h (visuel conservé, voix automatique coupée). Lecture à la demande et volume de synthèse réglable. Analyse locale de phrases simples (aujourd’hui/demain/après-demain, heure numérique ou mots courants), confirmation obligatoire, pas d’API IA payante. Le navigateur peut utiliser un service distant pour la reconnaissance vocale ; aucune garantie de dictée hors connexion. Aucun rappel garanti écran verrouillé, onglet masqué ou application fermée ; le système peut bloquer la synthèse sans interaction préalable. Ne pas utiliser pour des alertes critiques. Dialogue de rappel et réglages en JSX natif ; autres écrans historiques encore adaptés. Tests publics V0.5 : un échec migration de taille, fixture de régression corrigée pour attendre l’initialisation avant injection. Aucun backend.

## Historique V0.5

# Journy V0.5 — PWA

Démo : https://nishiosxn.github.io/journy/ · sauvegarde V0.4.2 : backup/v0.4.2.

Installation Android via menu navigateur / Installer ; iPad via Safari, Partager, Sur l’écran d’accueil. Manifest standalone, icône SVG et PNG générées au build, écran de démarrage web. Le splash natif et la disponibilité de l'installation dépendent du système. Service worker précache le build complet ; première ouverture en ligne requise. Mise à jour proposée explicitement avant rechargement, sauvegarde attendue. Ne pas confondre cache hors connexion et sauvegarde externe.

IndexedDB conserve une copie durable des données et récupère les anciennes données localStorage sans changer la clé. Stockage localStorage de secours et compatibilité avec la version précédente. Pas de compte réel ni synchronisation distante. Les rappels programmés ne font pas partie de cette version. Maintien de l’écran en mode senior si Screen Wake Lock est disponible ; désactivable, libéré hors de la vue senior, retenté à la visibilité ou interaction. Le système peut le révoquer. Pas de garantie si la tablette se verrouille.

Migration JSX : navigation famille native et conteneur natif, autres écrans encore adaptés. CI : npm ci, tsc, Vite, régressions Chromium, tests PWA (manifest, icônes, service worker, mode hors connexion, IndexedDB et préférence écran), publication Pages puis répétition sur URL publique. Aucun backend ni service payant.

## Historique V0.4.2

# Journy V0.4.2 — démonstration publique

**Démo :** https://nishiosxn.github.io/journy/

Application familiale de démonstration, données fictives, stockage local uniquement. Aucun backend, compte réel ou Supabase.

## Développement

Node 22, React 18.3.1, TypeScript 5.6.3, Vite 6.4.1. Le fichier package-lock.json est généré par npm sur GitHub Actions et commité pour rendre les installations reproductibles.

- `npm ci`
- `npm run dev`
- `npm run build`

La feuille de styles et les fonctionnalités V0.4.1 sont préservées. En-tête et navigation senior JSX natifs ; les autres gabarits restent adaptés en nœuds React par le contrôleur historique sous @ts-nocheck. La migration JSX intégrale et le contrôle de type du contrôleur restent une dette technique, non une condition de publication de cette démo.

## CI / publication

GitHub Actions valide TypeScript (hors contrôleur historique), Vite et Chromium avant publication Pages sur main. Le workflow comprend désormais une vérification complémentaire de la version publique. Aucun déploiement depuis une pull request. La branche backup/v0.4.1 conserve ed55d54. La préversion autonome preview/index.html est historique (V0.4.1).

## Validation vérifiée

- Déploiement d43ba06 : https://github.com/nishiosxn/journy/actions/runs/46441725512
- Test sur URL publique : https://github.com/nishiosxn/journy/actions/runs/46442356589
- 13 parcours réussis, 36 contrôles responsives, 0 erreur JavaScript, persistance réelle après rechargement.
- Synthèse vocale simulée dans les tests ; microphone, audio réel et WCAG complet à vérifier sur tablette.
- Pas de synchronisation distante, météo et permissions simulées. Les rappels programmés et la PWA restent à développer.

