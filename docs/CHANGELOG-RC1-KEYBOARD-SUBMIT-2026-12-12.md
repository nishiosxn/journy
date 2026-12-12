# Journy V1.1 — Correction clavier virtuel — 12 décembre 2026

Base de production : 4733fd70335c634f061a140a806568932d1e370a.
Sauvegarde : backup/rc1-before-keyboard-submit-20261212.

## Correction
- Première étape d'ajout de rendez-vous : formulaire HTML natif et bouton Continuer de type submit. Le micro, les choix rapides et Retour ne soumettent pas le formulaire.
- Le champ nom du rendez-vous demande au clavier une action IME de validation (enterKeyHint=go) au lieu d'une navigation de focus (next).
- Le formulaire traite la soumission native même sans événement keydown ni input, récupère la valeur réelle du champ, ferme le clavier et avance uniquement vers le choix du jour. Une saisie vide conserve la validation existante. Les soumissions répétées sur le même formulaire ou les vues inertes sont ignorées.
- Aucun changement des autres étapes, de la DA, du stockage, de Convex, des comptes, du plein écran, des sonneries ni de la voix.

## Validation
CI 48996995723, commit fonctionnel 7f451ae2040ee6fd12ea5a4e8d05e3814c747d6b : tests Chromium et WebKit de soumission native sans keydown, touche Entrée, bouton Continuer, valeur IME, validation vide, choix rapides et Retour, plus les suites de non-régression. Attendre les résultats verts avant publication. Le véritable clavier Lenovo/iPad n'est pas accessible depuis la CI ; son comportement physique reste à confirmer.

## Publication
Même service Render journy-v11-rc1-f2p2, URL https://journy-v11-rc1-f2p2.onrender.com ; conserver la configuration et le pack vocal. Sauvegarder le plan Render avant changement du SHA épinglé, vérifier le plan et obtenir son approbation. Aucun nouvel hébergement ni frais. Retour arrière vers 4733fd7 sans effacer les données.
