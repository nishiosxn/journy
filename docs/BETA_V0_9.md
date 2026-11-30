# V0.9 bêta locale — plan de validation

Base V0.7.1 : 99bf352, déploiement et tests publics réussis (run 46462099793). Branche backup/v0.7.1 conservée. Le candidat V0.9 est testé sur serveur de build local par CI, pas publié automatiquement depuis sa branche. Aucune connexion distante.

Tests accélérés Chromium et WebKit : sept jours consécutifs, un rendez-vous par jour, deux délais par rendez-vous, un rappel volontairement expiré, rechargements, coupure réseau, vue famille, conservation de l'ensemble des événements. Transition mars et octobre 2027 Europe/Paris. Une heure inexistante est refusée à la création et indiquée sur l'accueil pour les anciennes données. En cas d'heure répétée, la première occurrence est choisie (comportement Date), aucun doublon. Les délais sont exprimés en minutes réelles. Un rappel raté après cinq minutes n'est pas rejoué. Les tests utilisent une voix simulée et horloge virtuelle, pas un appareil réel pendant sept jours. Contrôles de dimensions, lisibilité de l'horloge, commandes principales et débordement à trois formats ; aucun audit utilisateur réel avant la phase physique.

Les rapports ne contiennent que des données fictives. Critères et protocole : BETA_TABLETTE.md. Synchronisation et V0.8 reportées. L'utilisateur n'a pas demandé de publier la bêta à ce stade ; garder main et Pages sur V0.7.1 tant que la bêta n'est pas validée et qu'une décision de publication n'est pas prise.

## Limite observée lors des tests

Le premier test Chromium a réussi les sept jours, les 13 rappels attendus, la conservation des données et les transitions d'heure. WebKit Linux/Playwright 1.51.0 a retourné une erreur interne au rechargement avec le réseau désactivé (run 46463227801). Le scénario distingue explicitement cette erreur : seule cette combinaison autorise la reconnexion avant de reprendre le parcours, et une ligne LIMITATION est enregistrée. Le rechargement hors ligne sur WebKit n'est alors pas validé. Ce cas doit être reproduit sur un iPad physique ; ne pas conclure que Safari prend en charge ce scénario. Toute autre erreur continue à faire échouer le test.
