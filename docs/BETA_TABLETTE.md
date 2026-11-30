# Protocole bêta familiale Journy V0.9

**Périmètre** : validation locale avec des données fictives. La version publique V0.7.1 reste inchangée pendant la bêta de développement. Aucun compte distant, aucune synchronisation. Ne pas utiliser pour des alertes critiques. Durée conseillée sur matériel réel : 7 jours après mise à disposition du candidat validé. Ne jamais effacer les données pour résoudre une anomalie sans sauvegarde.

## Avant installation
- [ ] Noter modèle, version système, navigateur, taille et résolution écran ; choisir un emplacement stable, accessible et alimenté.
- [ ] Installer selon [le guide tablette](INSTALLATION_TABLETTE.md). Utiliser un profil de test séparé, jamais de données personnelles dans les rapports ou captures.
- [ ] Régler fuseau Europe/Paris, heure automatique, taille Grande ou Très grande, volume confortable, Wi-Fi. Tester le mode mural et sa sortie.
- [ ] Exporter une sauvegarde initiale fictive.

## Scénarios à réaliser
| Jour | Action | Critère attendu |
|---|---|---|
| J1 | Ouvrir à distance habituelle, demander au senior de lire heure/date et prochain RDV | Sans aide ni confusion ; noter distance et durée |
| J2 | Ajouter/modifier un RDV puis lire la journée | Le titre, la date et l'heure sont compréhensibles ; pas de doublon |
| J3 | Tester rappels 60/15 min et reconnaissance vocale | Rappel visible et audible si autorisé, confirmation simple |
| J4 | Couper le Wi-Fi 30 min, modifier un RDV fictif, recharger, reconnecter | Données locales intactes, indication hors connexion |
| J5 | Laisser la tablette active plusieurs heures ; tester mise en veille, reprise, redémarrage | Reprise correcte ; noter chaque rappel manqué, aucun rappel garanti en veille |
| J6 | Ajouter petit mot et souvenir, exporter puis restaurer sur profil de test | Données retrouvées, fichier gardé privé |
| J7 | Vérifier changement de jour/semaine, mode mural, paramètres et sortie | Date exacte, lecture simple, retour sans aide |

Tester aussi les heures silencieuses et le refus d'une heure inexistante sur un profil de test uniquement. À l'automne, l'heure répétée correspond à la première occurrence ; préférer une heure non ambiguë. Ne pas changer l'heure de la tablette familiale en service. Les tests logiciels simulent les transitions, sans accélérer le temps sur l'appareil réel.

## Critères de passage V1.0 locale
- Aucun rendez-vous perdu ou incorrect, aucun doublon de rappel dans les conditions prises en charge.
- Lecture des informations essentielles sans aide, pas de confusion entre hier/aujourd'hui/demain ; principaux gestes effectués sans clavier.
- Aucune perte de données après coupure réseau ou redémarrage normal. Sauvegarde/restauration confirmée.
- Rappels audio/visuels vérifiés application active et visible, limites du système expliquées. Si échec majeur, suspendre usage réel et corriger.
- Noter les problèmes dans un journal sans données personnelles : date/heure, version, appareil, état réseau, étapes, résultat attendu/obtenu, gravité bloquant/majeur/mineur.

## Feuille de bilan
Appareil : ___ ; OS : ___ ; navigateur : ___ ; distance habituelle : ___ ; jours effectués : ___/7 ; rappels attendus/observés : ___/___ ; incidents : ___ ; décision : poursuivre / corriger / suspendre.
