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

