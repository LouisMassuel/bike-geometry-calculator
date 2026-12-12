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
- jeu entre le pneu arrière et le tube de selle (droit ou cintré), courbure minimale et bases minimales pour dégager la roue
- jeu entre le pneu avant et le tube diagonal, selon l'attache sur la douille

Des alertes s'affichent quand un pneu touche le cadre ou quand la fourche ne peut pas loger la roue.

## Utilisation

Ouvre `index.html` dans un navigateur (un double-clic suffit). Tu peux aussi :

- choisir en haut de page la **référence** (On-One Bootzipper 650b M, Specialized Chisel 29" de XS à XL) et **mon projet** (point de départ 32"). Chaque liste repasse sur « Personnalisé » dès qu'une cote est modifiée.
- choisir une taille de roue (27.5, 29, 32") pour remplir le diamètre
- exporter le schéma en PNG haute résolution (2544 px de large) avec le bouton « Exporter en PNG », par exemple pour le donner à un générateur d'images
- copier un lien qui contient les deux géométries
- exporter et importer les géométries en JSON

## Dégager la roue arrière

Au-dessus du tableau, trois réglages agissent sur « Mon projet » :

- **Courbure du tube de selle** : la flèche, en mm, dont le bas du tube se cintre vers l'avant. Le boîtier et le haut du tube ne bougent pas ; le creux maximal se place en face du pneu (courbe en sin², sans cassure).
- **Longueur des bases**, avec − et + (pas de 5 mm).
- **Angle du tube de selle**, avec − et + (pas de 0,5°).

Le bilan dessous donne le jeu entre le pneu et le tube, et, si la roue touche, la courbure minimale ou les bases minimales avec un tube droit pour obtenir le jeu souhaité.

## Commandes texte

Au lieu de modifier les champs un par un, tu peux écrire ce que tu veux changer dans la zone « Commandes », une commande par ligne, puis appuyer sur **Appliquer** ou <kbd>Ctrl</kbd> + <kbd>Entrée</kbd>.

| Commande | Effet |
|---|---|
| `B angle de direction 66` | met l'angle de direction de B à 66° |
| `B bases -10` | raccourcit les bases de B de 10 mm (un signe + ou − rend la valeur relative) |
| `stack 600` | sans A ni B, modifie les deux géométries |
| `raccourcis la potence de 10` | les verbes augmente, allonge, monte, raccourcis, réduis, baisse… marchent aussi |
| `angle potence = -6` | « = » force une valeur absolue, même négative |
| `B roue 32x2.4` | remplit le diamètre de roue estimé (26, 27.5, 29, 32) |
| `B roue 830` | diamètre de roue en mm |
| `B courbure 35` | courbure (flèche) du tube de selle en mm |
| `copier A dans B`, `échanger`, `charger B 32`, `B nom Mon vélo` | actions sur les géométries |

Les lignes non comprises restent dans le champ pour être corrigées, et **Annuler la dernière modification** revient en arrière. Les cotes se reconnaissent par leur nom ou un raccourci (`ha`, `sa`, `cs`, `drop`, `offset`, `entretoises`, `rise`…) : la liste complète est dans `commandes.js`.

## Ajouter un vélo de référence

Les vélos sont dans l'objet `PRESETS` de `geometrie.js`. Copie une entrée, change les cotes et le `groupe` (le nom du modèle dans la liste ; le groupe « Mes projets » apparaît dans la liste « Mon projet », tous les autres dans « Référence »), et note la source. Un test qui compare les cotes calculées à celles publiées par la marque (front-center, trail, tube horizontal) permet de vérifier la saisie.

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
commandes.js      interprète des commandes texte
app.js            interface : formulaire, commandes, schéma SVG, partage
tests/            tests du moteur (node --test)
```

## Hypothèses

- Repère centré sur le boîtier, x vers l'avant, y vers le haut, en millimètres.
- Même diamètre de roue à l'avant et à l'arrière, vélo posé à plat.
- Fourche rigide, roue avant droite. Tubes droits, sauf le bas du tube de selle s'il est cintré.
- Les dégagements sont mesurés en vue de côté : la largeur du pneu entre les bases n'est pas vérifiée.
- Tige de selle sans recul.

## Licence

MIT
