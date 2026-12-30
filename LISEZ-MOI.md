# Site d'Orhaus (solutionsorhaus.com)

- `src/index.html` : la page d'accueil, français et anglais dans le même fichier. C'est le seul fichier à modifier pour le texte.
- `public/` : ce qui est copié tel quel (démo, icônes, images de partage).
- `build.mjs` : titres et descriptions pour Google, puis création des pages `/` (français) et `/en/` (anglais), du plan du site et de `robots.txt`. Si un prix par employé change dans la page, changer aussi `PLANS` dans ce fichier ; la construction s'arrête s'ils ne concordent pas.
- `dist/` : le résultat, créé par Netlify à chaque mise en ligne. Ne pas le modifier.

Essayer sur son ordinateur : `node build.mjs`, puis ouvrir `dist/` avec un serveur local.
