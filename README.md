# Journy

Assistant quotidien accessible aux seniors et à leurs proches : agenda, rappels, photos, petits mots, anniversaires et espace familial.

**[Ouvrir Journy](https://journy-v11-rc1-f2p2.onrender.com)**

Production de référence au démarrage de la restructuration : V1.2.1, commit `3a83ecd`.

## Développement

- Node.js 22, React, TypeScript, Vite et Convex.
- `npm ci`, puis `npm run dev` pour la démonstration locale.
- `npm run build` pour la compilation locale.
- Les contrôles GitHub Actions utilisent un Convex local jetable et des comptes fictifs.
- Ne jamais connecter les tests à la production.

## Organisation

`work` : développement, tests et corrections. `main` : version officielle après validation. Le raccordement de Render à main est préparé, pas encore activé durant la restructuration.

Consulter [AGENTS.md](AGENTS.md), [le guide de publication](docs/RELEASE_WORKFLOW.md), [les conditions de transition actuelles](docs/V1_2_1_RELEASE.md) et [l'historique](CHANGELOG.md).

Les anciennes branches et preuves sont conservées dans [l'archive Git](https://github.com/nishiosxn/journy/tree/archive/pre-two-branch-20261214). Aucun fichier de sauvegarde privé de Convex ne doit être publié ici.
