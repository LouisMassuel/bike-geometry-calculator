# Calculateur de géométrie vélo

Un petit outil web pour comparer deux géométries de cadre côte à côte : on modifie les cotes (reach, stack, angles, bases, drop, fourche, poste de pilotage) et on voit tout de suite le schéma superposé et les cotes qui en découlent.

Fait en HTML, CSS et JavaScript, sans dépendance ni étape de build.

## Ce qu'il calcule

- empattement, front-center, bases horizontales
- trail, hauteur du boîtier, garde au sol de la pédale
- axe-couronne de fourche nécessaire pour que le vélo soit à plat
- tube horizontal effectif et sa pente
- reach et stack au cintre, drop et distance selle → cintre, recul de selle
- marge entre les orteils et le pneu avant en braquant (toe overlap), d'après la pointure ou la longueur de chaussure, et marge à l'axe de pédale
- jeu entre le pneu arrière et le tube de selle (droit ou cintré), courbure minimale et bases minimales pour dégager la roue
- jeu entre le pneu avant et le tube diagonal, selon l'attache sur la douille

Des alertes s'affichent quand un pneu touche le cadre, quand le pied touche la roue avant en braquant, ou quand la fourche ne peut pas loger la roue. Les cotes en défaut passent en rouge dans les résultats.

## Utilisation

Ouvre `index.html` dans un navigateur (un double-clic suffit). Tu peux aussi :

- choisir en haut de page la **référence** (On-One Bootzipper 650b M, Specialized Chisel 29" de XS à XL) et **mon projet** (point de départ 32"). Chaque liste repasse sur « Personnalisé » dès qu'une cote est modifiée.
- choisir une taille de roue (27.5, 29, 32") pour remplir le diamètre
- exporter le schéma en PNG haute résolution (2544 px de large) avec le bouton « Exporter en PNG », par exemple pour le donner à un générateur d'images
- copier un lien qui contient les deux géométries
- exporter et importer les géométries en JSON

## Roues 29 / 32

Au-dessus du schéma, un interrupteur passe les roues de « Mon projet » de 32" à 29" (et inversement) en gardant la largeur du pneu. Le cadre et la fourche ne changent pas : le vélo reste posé à plat sur ses deux roues et descend simplement de la différence de rayon. L'encart signale les problèmes en 29" — en particulier un boîtier trop bas (moins de 285 mm du sol), avec les solutions possibles — et compare les cotes clés au 32".

## Cycliste et pneus

- Section **Le cycliste** en bas de page, commune aux deux vélos : **taille**, **entrejambe**, **buste** (de l'entrejambe au creux du sternum), **bras** (de l'épaule au poing fermé), en cm, **pointure** (EU) et **longueur de chaussure** (mm, facultative). Une mesure vide est estimée d'après la taille (entrejambe ≈ 45 %, buste ≈ 35 %, bras ≈ 33 %). Le tableau dessous compare les deux vélos : hauteur de selle par rapport à la hauteur conseillée (0,883 × entrejambe, méthode LeMond), distance selle → cintre en % de buste + bras, marge d'enjambement et marge orteils ↔ pneu.
- Longueur de chaussure : Sans longueur, elle est estimée : pointure × 2/3 cm + 10 mm (≈ 297 mm en 43). Le bout de la chaussure est placé à 34 % de sa longueur devant l'axe de pédale (cale sous l'avant-pied), manivelle pointée vers l'axe avant : c'est la position qui touche quand on braque.
- **Jante** (26, 27.5, 29, 32") et **pneu** dans le tableau, par vélo. Le pneu se saisit en pouces VTT (`2.4`, `2,4"`) ou en mm (`61`, `61 mm`) : sous 10, ce sont des pouces. Le diamètre extérieur est recalculé (hauteur de flanc ≈ largeur du pneu, recoupé avec des mesures : 29 × 3.0 ≈ 775 mm, 32 × 2.25 ≈ 800 mm), et reste modifiable pour y mettre une mesure.

## Tube de selle et roue arrière

Au-dessus du tableau, trois réglages agissent sur « Mon projet » :

- **Courbure du tube de selle** : la flèche, en mm, dont le bas du tube se cintre vers l'avant. Le boîtier ne bouge pas ; le creux maximal se place en face du pneu (courbe sans cassure).
- **Partie droite pour la tige** : longueur droite gardée en haut du tube, sur la ligne de l'angle de selle, pour y enfoncer une tige de selle droite (au moins 100 mm). Seul le bas du tube se cintre. Le bilan donne la plage de longueur de tige utilisable.
- **Longueur du tube de selle**, avec − et + : un tube plus long monte la partie droite au-dessus du pneu et laisse plus de longueur à la courbe, donc un cintrage plus doux.
- **Hauteur du tube horizontal** : jonction du tube horizontal (et des haubans) sur la partie droite du tube de selle. Plus bas que le haut du tube, le tube de selle dépasse au-dessus, comme sur beaucoup de cadres modernes.

Le bilan affiche aussi le **rayon de cintrage** (200 mm conseillés, ≈ 6 × le diamètre du tube, pour une courbe douce facile à cintrer) et, si l'**entrejambe** est renseigné en haut de page, la hauteur du tube horizontal à mi-longueur comparée à l'entrejambe chaussé (+ 20 mm, 25 mm de marge conseillés).
- **Longueur des bases**, avec − et + (pas de 5 mm).
- **Angle du tube de selle**, avec − et + (pas de 0,5°).

Le bilan dessous donne le jeu entre le pneu et le tube et, si la roue touche, la courbure minimale, ou — si le pneu touche la partie droite et qu'aucune courbure ne suffit — les bases minimales avec courbure ou avec un tube droit.

## Pattes arrière

Section « Pattes arrière » (mon projet) : **fixes avec patte UDH** (patte universelle SRAM, compatible SRAM Transmission), **fixes avec une autre patte**, ou **coulissantes**. Avec des pattes coulissantes, on règle la course (20 mm par défaut) et la position de la roue : les bases du tableau sont la position la plus courte, et tous les calculs suivent la position choisie. Le bilan donne la plage de bases et d'empattement, et vérifie que la roue passe en position courte.

## Vue de dessus des bases

Section « Vue de dessus des bases » (mon projet) : un dessin des bases vues d'en haut, avec le pneu, la boîte de pédalier, le plateau et les pattes. Réglages : moyeu (142, 148 Boost, 157 Super Boost), boîte de pédalier, nombre de dents du plateau, ligne de chaîne, bases droites ou écartées par un yoke (écartement intérieur), largeur de la base côté plateau. Le bilan vérifie le jeu entre le pneu et les bases (5 mm conseillés de chaque côté), le jeu entre le plateau et la base (3 mm) et la place disponible pour la base entre le pneu et le plateau.

Le pneu est modélisé avec une section ronde de la largeur du pneu, à la hauteur de l'axe ; le plateau fait 3 mm d'épaisseur sur la ligne de chaîne. C'est une vérification de principe, à confirmer avec le cadreur.

## La fourche

En bas de page, la section « La fourche » agit sur « Mon projet » :

- **Sur mesure** (par défaut) : l'axe-couronne est calculé pour que le vélo soit à plat.
- **Fourche du commerce** : l'axe-couronne et l'offset viennent de la fiche du fabricant. Pour la monter, on choisit ce qui s'adapte : la **longueur de douille** (stack et reach gardés) ou le **stack** (douille gardée). Les champs imposés passent en lecture seule dans le tableau ; revenir à « Sur mesure » rend les valeurs d'avant.
- Le bilan vérifie que la douille reste assez longue (≥ 90 mm pour un pivot conique) — c'est bloquant — et signale « à vérifier » une roue plus grande que le plus gros pneu annoncé par le fabricant : le montage reste possible, mais hors spécification.
- Le préréglage « 32" titane — fourche ENVE » monte l'ENVE Mountain Fork Boost en offset 52, douille de 100 mm gardée et stack adapté.

Fourches disponibles : ENVE Mountain Fork Boost (axe-couronne 490 mm en offset 44, 492 mm en 52, pneu max 29 × 3.0") et ENVE Mountain Fork non Boost (470 / 472 mm). Pour en ajouter une, complète l'objet `FOURCHES` de `geometrie.js`.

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
| `B pneu 2.6`, `pneu 65 mm`, `A jante 29` | pneu en pouces ou en mm, jante ; le diamètre suit |
| `taille 183`, `entrejambe 83`, `buste 64`, `bras 60`, `pointure 44`, `chaussure 305`, `chaussure auto` | cycliste (cm, sauf chaussure en mm) |
| `B jonction 440` | hauteur du tube horizontal sur le tube de selle |
| `copier A dans B`, `échanger`, `charger B 32`, `B nom Mon vélo` | actions sur les géométries |

Les lignes non comprises restent dans le champ pour être corrigées, et **Annuler la dernière modification** revient en arrière. Les cotes se reconnaissent par leur nom ou un raccourci (`ha`, `sa`, `cs`, `drop`, `offset`, `entretoises`, `rise`…) : la liste complète est dans `commandes.js`.

## Liens et mises à jour

L'état de la page est enregistré dans son adresse (après `#`), pour qu'un lien redonne exactement la même configuration. Quand les vélos de la liste sont mis à jour, `VERSION_VELOS` change dans `geometrie.js` : un ancien lien recharge alors la dernière version des vélos de la liste qu'il contient (un vélo renommé est gardé tel quel) et conserve les mesures du cycliste.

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
- Pied : estimation, à affiner avec la vraie longueur de chaussure et la position des cales.

## Licence

MIT
