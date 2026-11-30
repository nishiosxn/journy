# Préparation V1.0 locale

V0.9.3 : espace famille en JSX, pagination et interface paysage/portrait. Données locales et préfixes inchangés. Publication uniquement sur le site bêta Render après CI complète. V0.7.1 Pages préservée. Aucun backend. La V1.0 exige encore les tests physiques du protocole BETA_TABLETTE.md, dont lecture à distance, microphone, volume, veille, autonomie et restauration. Pas de certification WCAG, ni de garantie d’alerte écran verrouillé. Vérifier également l’absence de frais Render (aucun moyen de paiement confirmé par le propriétaire).

## Validation visuelle et publication

Les vues famille sont paginées, les formulaires et historiques sont réunis sur grand écran et séparés par onglets sur téléphone. L'accueil senior reste identique à la direction artistique validée. Les rapports contiennent les captures Chromium et WebKit. Les tests de V0.9.3 incluent les six vues famille sur cinq tailles et la création guidée jusqu'à 568 × 320. Les paramètres restent défilables. La publication sur l'origine Render existante préserve le stockage local ; ne pas créer une nouvelle origine pour éviter de séparer les données. Le site existant possède un buildCommand qui verrouille le SHA V0.9.1 ; il faut actualiser ce paramètre avant toute publication.
