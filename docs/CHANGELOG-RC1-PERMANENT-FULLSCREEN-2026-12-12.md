# Journy V1.1 — Plein écran système permanent — 12 décembre 2026

Candidat depuis b02a5b69395af5573fd14ccd107cd42fbfad1415 (production avant mise à jour). Sauvegarde : backup/rc1-before-permanent-fullscreen-20261212.

## Modifications
- Le bouton carré de l'accueil et sa sortie par appui prolongé contrôlent uniquement l'en-tête et les commandes Journy. Ils ne demandent ni ne quittent le plein écran système.
- Configuration tablette : « Plein écran système permanent », préférence locale existante conservée. Activation immédiate depuis le réglage, restauration au premier geste compatible après ouverture ou reprise de l'application, quelle que soit la page, y compris Famille et paramètres.
- Le manifeste conserve display fullscreen, repli standalone, nom, identifiant ./?channel=v11-rc1, start_url et scope. Le système peut appliquer le plein écran au lancement de la PWA installée ; aucune demande Fullscreen API sans activation utilisateur. Une installation sans préférence explicite privilégie le plein écran.
- L'entrée plein écran est sérialisée ; ne pas capturer les champs, le clavier, les dialogues, les contrôles de sortie ou les rappels. La sortie explicite dans les réglages demeure possible et ne recapture pas dans la session courante. Le verrouillage paysage reste optionnel.
- Aucune modification du backend, Convex, données, comptes, licences, DA, sonneries, voix Estelle, clavier ou calendrier.

## Validation et limites
CI 48995379666 : vérification Chromium et WebKit de l'indépendance des modes, du retour de l'en-tête, navigation semaine/ajout/famille/paramètres, sortie explicite, autres fonctionnalités et build sync avec origine fictive. Exiger les deux jobs verts avant publication. Les barres système d'Android/iPadOS restent sous le contrôle du système ; aucune validation physique revendiquée.

## Publication / retour arrière
Utiliser exclusivement le site existant journy-v11-rc1-f2p2 (https://journy-v11-rc1-f2p2.onrender.com). Sauvegarder la configuration Render, mettre à jour uniquement le SHA épinglé, conserver la commande de compilation et les variables existantes. Vérifier le plan avant approbation, puis release.json, manifeste, pack vocal et service worker en HTTP. Ne créer aucun site. Si nécessaire, revenir à b02a5b6 et à la configuration Render précédente sans effacer les données.
