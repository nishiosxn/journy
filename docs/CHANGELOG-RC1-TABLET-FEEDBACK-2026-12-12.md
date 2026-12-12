# Journy V1.1 — Correctifs tablette et sonneries — 12 décembre 2026

Version précédente en production : 39824bdac1ccf9fda32047a15b7b83bc3153f312.
Sauvegarde : backup/rc1-before-tablet-feedback-20261212.
Candidat fonctionnel validé : 6f6ca8cbeb86463fc295110c2256069ca947cd46.
CI 48994244144 : Chromium et WebKit réussis, y compris compilation avec configuration de synchronisation fictive. Aucun test sur données réelles.

## Modifications
- Trois sonneries plus graves et présentes : carillon grave, téléphone classique, double appel mélodique. Répétition toutes les 1,7 s (anciennement 2,5 s), anciennes sonneries conservées via option locale. Identifiants de sonneries partagés inchangés, volume et acquittement conservés.
- Plein écran immersif : restauration au premier toucher compatible à la réouverture si les préférences sont activées, sans recapture immédiate après sortie volontaire ni pendant la saisie.
- Semaine senior : plage par défaut 08h–20h, extension automatique pour événements hors plage ; indication Aujourd'hui et titres améliorés. Calendrier familial inchangé.
- Formulaire : détection du clavier par visual viewport, champ vertical compact, Entrée/Suivant passe au jour, retour à l'affichage normal.
- Dictée : si reconnaissance locale indisponible, focus du champ et indication du micro clavier ; pas d'activation de reconnaissance distante en mode privé.

## Préservation et limites
Identité PWA, URL, Convex, comptes, données, licence générale et DA inchangés. Aucun changement de schéma, backend, stockage des familles ou dépendances. Tests physiques à faire pour audibilité, clavier réel, restauration plein écran et libellé sur Lenovo/iPad.
Publication uniquement via le Blueprint existant journy-v11-rc1-plan, site journy-v11-rc1-f2p2, branche work/v1.1-easy-family. Sauvegarder la configuration précédente, mettre à jour uniquement la révision épinglée et conserver la commande de compilation avec Pocket. Aucun nouveau site. En cas de retour arrière repointer la branche et le Blueprint vers 39824bd ; ne pas effacer de données locales.
