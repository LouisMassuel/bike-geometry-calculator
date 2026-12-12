# Calculateur de géométrie vélo

Un petit outil web pour comparer deux géométries de cadre côte à côte : on modifie les cotes (reach, stack, angles, bases, drop, fourche, poste de pilotage) et on voit tout de suite le schéma superposé et les cotes qui en découlent.

Fait en HTML, CSS et JavaScript, sans dépendance ni étape de build.

## Ce qu'il calcule

- empattement, front-center, bases horizontales
- trail, hauteur du boîtier, garde au sol de la pédale
- axe-couronne de fourche nécessaire pour que le vélo soit à plat
- tube horizontal effectif et sa pente
- reach et stack au cintre, drop et distance selle → cintre, recul de selle
- marge entre l'axe de pédale et le pneu avant
- jeu entre le pneu arrière et un tube de selle droit, et cintrage nécessaire du tube
- jeu entre le pneu avant et le tube diagonal, selon l'attache sur la douille

Des alertes s'affichent quand un pneu touche le cadre ou quand la fourche ne peut pas loger la roue.

## Utilisation

Ouvre `index.html` dans un navigateur (un double-clic suffit). Tu peux aussi :

- charger un modèle (On-One Bootzipper 650b M, point de départ 32") dans A ou dans B
- choisir une taille de roue (27.5, 29, 32") pour remplir le diamètre
- copier un lien qui contient les deux géométries
- exporter et importer les géométries en JSON

## Tests

Avec Node 18 ou plus récent :

```sh
node --test
```

## Mise en ligne avec GitHub Pages

Dans le dépôt GitHub : **Settings → Pages → Build and deployment**, source **Deploy from a branch**, branche `main`, dossier `/ (root)`. Le site est ensuite disponible à `https://<ton-compte>.github.io/bike-geometry-calculator/`.

## Structure

```
index.html        page et formulaire
style.css         styles et design tokens (thème clair et sombre)
geometrie.js      moteur de calcul, sans dépendance au navigateur
app.js            interface : formulaire, schéma SVG, partage
tests/            tests du moteur (node --test)
```

## Hypothèses

- Repère centré sur le boîtier, x vers l'avant, y vers le haut, en millimètres.
- Même diamètre de roue à l'avant et à l'arrière, vélo posé à plat.
- Fourche rigide, roue avant droite, tubes droits.
- Tige de selle sans recul.

## Licence

MIT
