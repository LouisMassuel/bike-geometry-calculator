/*
 * geometrie.js — moteur de calcul de géométrie de vélo.
 *
 * Repère 2D, en millimètres :
 *   - origine au centre du boîtier de pédalier (BB)
 *   - x positif vers l'avant du vélo, y positif vers le haut
 * Angles en degrés, mesurés depuis l'horizontale.
 *
 * Hypothèses :
 *   - roues avant et arrière de même diamètre, vélo posé à plat
 *     (les deux axes de roue à la même hauteur, `dropBoitier` au-dessus du BB)
 *   - fourche rigide, roue droite (pas de braquage)
 *   - tige de selle sans recul : la selle est sur la ligne de l'angle de selle
 *
 * Le fichier marche tel quel dans le navigateur (variable globale `Geometrie`)
 * et dans Node (`require('./geometrie.js')`) pour les tests.
 */
(function (racine) {
  'use strict';

  const rad = (deg) => (deg * Math.PI) / 180;
  const deg = (r) => (r * 180) / Math.PI;

  /**
   * @typedef {Object} Parametres
   * @property {string} nom
   * @property {number} diametreRoue        diamètre extérieur roue + pneu (mm)
   * @property {number} [jante]             diamètre de jante ISO / BSD (mm) : 559, 584, 622, 686
   * @property {number} [largeurPneu]       largeur du pneu (mm)
   * @property {number} reach               BB → haut de douille, horizontal (mm)
   * @property {number} stack               BB → haut de douille, vertical (mm)
   * @property {number} angleDirection      angle de douille (°)
   * @property {number} angleSelle          angle de selle effectif (°)
   * @property {number} longueurDouille     longueur du tube de direction (mm)
   * @property {number} cuvetteBasse        hauteur de la cuvette basse du jeu de direction (mm)
   * @property {number} offsetFourche       déport de la fourche (mm)
   * @property {number} bases               longueur des bases, BB → axe arrière (mm)
   * @property {number} dropBoitier         hauteur des axes au-dessus du BB (mm)
   * @property {number} longueurTubeSelle   longueur du tube de selle, centre-haut (mm)
   * @property {number} [flecheCintrage]    courbure du bas du tube de selle vers l'avant (mm, 0 = droit)
   * @property {number} [partieDroiteTubeSelle]  partie droite en haut du tube, pour la tige (mm)
   * @property {number} [jonctionTubeHorizontal]  jonction du tube horizontal, mesurée le long du tube de selle depuis le boîtier (mm)
   * @property {number} attacheDiagonal     attache du tube diagonal sous le haut de la douille (mm)
   * @property {number} hauteurSousPotence  cuvette haute + entretoises + ½ hauteur potence (mm)
   * @property {number} longueurPotence     (mm)
   * @property {number} anglePotence        angle de potence par rapport à la perpendiculaire à la douille (°)
   * @property {number} riseCintre          rehausse du cintre (mm)
   * @property {number} hauteurSelle        BB → dessus de la selle, le long du tube (mm)
   * @property {number} longueurManivelle   (mm)
   * @property {number} jeuPneuMini         jeu souhaité entre pneu et cadre (mm)
   * @property {string} [fourche]           clé d'une fourche du commerce (FOURCHES), vide = sur mesure
   * @property {'douille'|'stack'} [adaptationFourche]  ce qui s'adapte pour monter cette fourche
   */

  /**
   * @typedef {Object} Cycliste
   * @property {number} pointure            pointure européenne
   * @property {number|null} [longueurChaussure]  longueur hors tout de la chaussure (mm), estimée si absente
   * @property {number|null} [entrejambe]  entrejambe pieds nus (mm), pour vérifier l'enjambement
   * @property {number|null} [taille]  taille (mm)
   * @property {number|null} [buste]   buste, de l'entrejambe au creux du sternum (mm)
   * @property {number|null} [bras]    bras, de l'épaule au poing fermé (mm)
   */

  /** Distance d'un point P à la droite passant par A et B. */
  function distancePointDroite(P, A, B) {
    const dx = B.x - A.x;
    const dy = B.y - A.y;
    return Math.abs(dy * P.x - dx * P.y + B.x * A.y - B.y * A.x) / Math.hypot(dx, dy);
  }

  const ajoute = (P, v, k) => ({ x: P.x + v.x * k, y: P.y + v.y * k });

  /*
   * Tube de selle cintré, avec une partie droite en haut pour la tige de selle.
   * Le haut du tube reste droit sur `partieDroite` mm, sur la ligne de l'angle de selle :
   * c'est là qu'on enfonce une tige droite. Seul le bas (du boîtier jusqu'au début de la
   * partie droite) se cintre vers l'avant, avec un creux de `fleche` mm placé en face du
   * pneu. La courbe part du boîtier et rejoint la partie droite sans cassure.
   */
  const PAS_COURBE = 80;
  const INSERTION_MINI_TIGE = 100;   // mm, insertion minimale courante d'une tige de selle
  const HAUTEUR_SELLE_SUR_TIGE = 45; // mm, du chariot au dessus de la selle (estimation)
  const PARTIE_DROITE_DEFAUT = 150;
  const FLECHE_MAX = 80;             // mm, courbure maximale proposée
  // Rayon de cintrage conseillé : ≈ 6 × le diamètre d'un tube de selle (34,9 mm),
  // une courbe douce qu'un cadreur cintre sans difficulté particulière
  const RAYON_CINTRAGE_CONSEILLE = 200;
  const HAUTEUR_BOITIER_MINI = 285;  // mm, en dessous les pédales touchent souvent le sol en VTT
  const EPAISSEUR_CHAUSSURE = 20;    // mm ajoutés à l'entrejambe (mesurée pieds nus)
  const MARGE_ENJAMBEMENT = 25;      // mm de marge conseillée au-dessus du tube horizontal

  function lignesTubeSelle(axeArriere, angleSelleDeg, longueurTube, fleche, partieDroite = PARTIE_DROITE_DEFAUT) {
    const sa = rad(angleSelleDeg);
    const dir = { x: -Math.cos(sa), y: Math.sin(sa) };   // le long du tube, vers le haut
    const versAvant = { x: Math.sin(sa), y: Math.cos(sa) };
    // Longueur cintrée : tout ce qui est sous la partie droite
    const Lc = Math.max(longueurTube - partieDroite, 50);
    // Creux en face du pneu (point du tube le plus proche de l'axe), gardé dans la zone cintrée
    const s0 = axeArriere.x * dir.x + axeArriere.y * dir.y;
    const sp = Math.min(Math.max(s0, 0.25 * Lc), 0.75 * Lc);
    const ecart = (x) => (x <= sp
      ? fleche * Math.sin((Math.PI * x) / (2 * sp)) ** 2
      : fleche * Math.cos((Math.PI * (x - sp)) / (2 * (Lc - sp))) ** 2);
    const pts = [];
    for (let i = 0; i <= PAS_COURBE; i++) {
      const x = (Lc * i) / PAS_COURBE;
      const e = ecart(x);
      pts.push({ x: dir.x * x + versAvant.x * e, y: dir.y * x + versAvant.y * e });
    }
    pts.push({ x: dir.x * longueurTube, y: dir.y * longueurTube });
    return pts;
  }

  /** Plus petit rayon de courbure le long d'une polyligne (cercle par 3 points consécutifs). */
  function rayonCourbureMini(pts) {
    let r = Infinity;
    for (let i = 1; i < pts.length - 1; i++) {
      const a = pts[i - 1], b = pts[i], c = pts[i + 1];
      const aire2 = Math.abs((b.x - a.x) * (c.y - a.y) - (b.y - a.y) * (c.x - a.x));
      if (aire2 < 1e-9) continue;
      const ab = Math.hypot(b.x - a.x, b.y - a.y), bc = Math.hypot(c.x - b.x, c.y - b.y), ca = Math.hypot(a.x - c.x, a.y - c.y);
      r = Math.min(r, (ab * bc * ca) / (2 * aire2));
    }
    return r;
  }

  /** Distance d'un point P au segment [A, B]. */
  function distancePointSegment(P, A, B) {
    const dx = B.x - A.x, dy = B.y - A.y;
    const l2 = dx * dx + dy * dy;
    const t = l2 ? Math.max(0, Math.min(1, ((P.x - A.x) * dx + (P.y - A.y) * dy) / l2)) : 0;
    return Math.hypot(P.x - (A.x + t * dx), P.y - (A.y + t * dy));
  }

  function distancePolyligne(P, pts) {
    let d = Infinity;
    for (let i = 1; i < pts.length; i++) d = Math.min(d, distancePointSegment(P, pts[i - 1], pts[i]));
    return d;
  }

  const axeArriereDe = (bases, drop) => ({ x: -Math.sqrt(Math.max(bases ** 2 - drop ** 2, 0)), y: drop });

  /** Jeu entre le pneu arrière et le tube de selle (négatif = le pneu touche). */
  const partieDroiteDe = (p) => p.partieDroiteTubeSelle ?? PARTIE_DROITE_DEFAUT;

  function jeuPneuTubeSelle(p, fleche = p.flecheCintrage || 0, bases = p.bases) {
    const axe = axeArriereDe(bases, p.dropBoitier);
    return distancePolyligne(axe, lignesTubeSelle(axe, p.angleSelle, p.longueurTubeSelle, fleche, partieDroiteDe(p))) - p.diametreRoue / 2;
  }

  /** Marge orteils ↔ pneu avant (mm) pour un reach donné, tout le reste égal. */
  function margeOrteilsPour(p, cycliste, reach = p.reach) {
    const ha = rad(p.angleDirection);
    const t = (p.stack + p.offsetFourche * Math.cos(ha) - p.dropBoitier) / Math.sin(ha);
    const x = reach + t * Math.cos(ha) + p.offsetFourche * Math.sin(ha);
    return Math.hypot(x, p.dropBoitier) - p.diametreRoue / 2 - p.longueurManivelle
      - DEPASSEMENT_ORTEILS * longueurChaussure(cycliste);
  }

  /** Plus petite valeur x dans [min, max] telle que f(x) ≥ cible (f croissante), ou NaN. */
  function chercher(f, cible, min, max) {
    if (f(min) >= cible) return min;
    if (f(max) < cible) return NaN;
    for (let i = 0; i < 40; i++) {
      const m = (min + max) / 2;
      if (f(m) >= cible) max = m; else min = m;
    }
    return max;
  }

  /**
   * Calcule tous les points et toutes les cotes dérivées d'une géométrie.
   * @param {Parametres} p
   * @param {Cycliste} [cycliste]  pour le chevauchement orteils ↔ pneu avant
   */
  /*
   * Pattes arrière. Fixes (UDH ou autre patte) : les bases ont une seule longueur.
   * Coulissantes : la roue se règle sur `courseCoulissante` mm ; `bases` est la position
   * la plus courte et `positionPattes` (0 → course) la position choisie.
   */
  const PATTES = {
    'fixe-udh': { nom: 'Fixes, patte UDH', details: 'Patte de dérailleur universelle SRAM : compatible avec les transmissions SRAM Transmission (T-Type) montées directement sur le cadre, et avec les dérailleurs classiques.' },
    'fixe-autre': { nom: 'Fixes, autre patte', details: 'Patte de dérailleur propre au cadre (ou monovitesse avec tendeur) : pas de SRAM Transmission.' },
    coulissante: { nom: 'Coulissantes', details: 'La roue se règle d\'avant en arrière : longueur des bases et tension de chaîne ajustables (monovitesse possible). Vérifier la compatibilité avec le dérailleur prévu.' },
  };
  const COURSE_COULISSANTE_DEFAUT = 20;

  /** Bases effectives selon les pattes : avec des pattes coulissantes, position la plus courte + réglage. */
  function basesEffectives(p) {
    if (p.pattes !== 'coulissante') return p.bases;
    const course = p.courseCoulissante ?? COURSE_COULISSANTE_DEFAUT;
    return p.bases + Math.min(Math.max(p.positionPattes || 0, 0), course);
  }

  function calculer(pDonne, cycliste = CYCLISTE_DEFAUT) {
    const p = { ...pDonne, bases: basesEffectives(pDonne) };
    const r = p.diametreRoue / 2;
    const ha = rad(p.angleDirection);
    const sa = rad(p.angleSelle);

    // Vecteurs unitaires de l'axe de direction
    const bas = { x: Math.cos(ha), y: -Math.sin(ha) };   // le long de la douille, vers le bas
    const haut = { x: -bas.x, y: -bas.y };                // vers le haut
    const avant = { x: Math.sin(ha), y: Math.cos(ha) };  // perpendiculaire, vers l'avant

    const BB = { x: 0, y: 0 };
    const hautDouille = { x: p.reach, y: p.stack };
    const basDouille = ajoute(hautDouille, bas, p.longueurDouille);
    const couronne = ajoute(basDouille, bas, p.cuvetteBasse);

    // Axe arrière
    const axeArriere = axeArriereDe(p.bases, p.dropBoitier);

    // Axe avant : sur l'axe de direction + offset, à la même hauteur que l'arrière
    const t = (p.stack + p.offsetFourche * Math.cos(ha) - p.dropBoitier) / Math.sin(ha);
    const piedAxe = ajoute(hautDouille, bas, t);
    const axeAvant = ajoute(piedAxe, avant, p.offsetFourche);

    // Longueur axe-couronne nécessaire pour que le vélo soit à plat
    const longueurSurAxe = t - p.longueurDouille - p.cuvetteBasse;
    const axeCouronne = Math.hypot(longueurSurAxe, p.offsetFourche);

    // Sol et hauteurs
    const solY = p.dropBoitier - r;
    const hauteurBoitier = -solY;

    // Tube de selle et selle (tige sans recul)
    const dirSelle = { x: -Math.cos(sa), y: Math.sin(sa) };
    const hautTubeSelle = ajoute(BB, dirSelle, p.longueurTubeSelle);
    const fleche = p.flecheCintrage || 0;
    const partieDroite = partieDroiteDe(p);
    const tubeSelle = lignesTubeSelle(axeArriere, p.angleSelle, p.longueurTubeSelle, fleche, partieDroite);
    const debutPartieDroite = tubeSelle[tubeSelle.length - 2];
    // Jonction du tube horizontal (et des haubans) sur la partie droite du tube de selle.
    // Par défaut en haut du tube ; plus bas, le tube de selle dépasse au-dessus.
    const debutDroite = p.longueurTubeSelle - partieDroite;
    const jonction = Math.min(Math.max(p.jonctionTubeHorizontal ?? p.longueurTubeSelle, debutDroite), p.longueurTubeSelle);
    const jonctionTH = ajoute(BB, dirSelle, jonction);
    const rayonCintrage = fleche > 0 ? rayonCourbureMini(tubeSelle.slice(0, -1)) : Infinity;
    const selle = ajoute(BB, dirSelle, p.hauteurSelle);

    // Tube diagonal
    const attacheDiagonal = ajoute(hautDouille, bas, p.attacheDiagonal);

    // Poste de pilotage
    const ap = rad(p.anglePotence);
    const centrePotence = ajoute(hautDouille, haut, p.hauteurSousPotence);
    const dirPotence = {
      x: Math.cos(ap) * avant.x + Math.sin(ap) * haut.x,
      y: Math.cos(ap) * avant.y + Math.sin(ap) * haut.y,
    };
    const brideCintre = ajoute(centrePotence, dirPotence, p.longueurPotence);
    const cintre = { x: brideCintre.x, y: brideCintre.y + p.riseCintre };

    // Dégagements (roue droite)
    const jeuArriereTubeSelle = distancePolyligne(axeArriere, tubeSelle) - r;
    // Ce qu'il faudrait pour obtenir le jeu minimal souhaité
    const flecheMinimale = chercher((f) => jeuPneuTubeSelle(p, f), p.jeuPneuMini, 0, FLECHE_MAX);
    // Bases minimales si on s'autorise à cintrer (jusqu'à FLECHE_MAX), partie droite respectée
    const basesMinimalesAvecCourbe = chercher((b) => jeuPneuTubeSelle(p, FLECHE_MAX, b), p.jeuPneuMini, p.dropBoitier + 1, 800);
    const basesMinimalesTubeDroit = chercher((b) => jeuPneuTubeSelle(p, 0, b), p.jeuPneuMini, p.dropBoitier + 1, 800);
    const jeuAvantDiagonal = distancePointDroite(axeAvant, BB, attacheDiagonal) - r;
    const jeuCouronne = axeCouronne - r; // place sous la couronne, mesurée en approximation
    const distanceBBAxeAvant = Math.hypot(axeAvant.x, axeAvant.y);
    // Pied : manivelle pointée vers l'axe avant (le pire cas quand on braque),
    // le bout de la chaussure dépasse de l'axe de pédale
    const chaussure = longueurChaussure(cycliste);
    const depassementOrteils = DEPASSEMENT_ORTEILS * chaussure;
    const versAvant = { x: axeAvant.x / distanceBBAxeAvant, y: axeAvant.y / distanceBBAxeAvant };
    const axePedale = ajoute(BB, versAvant, p.longueurManivelle);
    const boutChaussure = ajoute(axePedale, versAvant, depassementOrteils);
    const talon = ajoute(axePedale, versAvant, depassementOrteils - chaussure);

    const cotes = {
      rayonRoue: r,
      trail: (r * Math.cos(ha) - p.offsetFourche) / Math.sin(ha),
      empattement: axeAvant.x - axeArriere.x,
      frontCenter: axeAvant.x,
      basesHorizontales: -axeArriere.x,
      hauteurBoitier,
      gardePedale: hauteurBoitier - p.longueurManivelle,
      axeCouronne,
      tubeHorizontalEffectif: p.reach + p.stack / Math.tan(sa),
      angleTubeHorizontal: deg(Math.atan2(hautDouille.y - jonctionTH.y, hautDouille.x - jonctionTH.x)),
      // Hauteur au-dessus du sol du dessus du tube horizontal, à mi-longueur
      enjambement: (jonctionTH.y + hautDouille.y) / 2 - solY + 18,
      jonctionTubeHorizontal: jonction,
      depassementTubeSelle: p.longueurTubeSelle - jonction,
      rayonCintrage,
      reculSelle: -selle.x,
      hauteurSelleSol: selle.y - solY,
      reachCintre: cintre.x,
      stackCintre: cintre.y,
      dropSelleCintre: selle.y - cintre.y,
      distanceSelleCintre: Math.hypot(cintre.x - selle.x, cintre.y - selle.y),
      margeAxePedale: distanceBBAxeAvant - r - p.longueurManivelle,
      margeOrteils: distanceBBAxeAvant - r - p.longueurManivelle - depassementOrteils,
      longueurChaussure: chaussure,
      jeuArriereTubeSelle,
      flecheMinimale,
      // Tige de selle droite : partie sortie du tube + insertion entre le minimum et la partie droite
      tigeSortie: p.hauteurSelle - HAUTEUR_SELLE_SUR_TIGE - p.longueurTubeSelle,
      tigeMini: p.hauteurSelle - HAUTEUR_SELLE_SUR_TIGE - p.longueurTubeSelle + INSERTION_MINI_TIGE,
      tigeMaxi: p.hauteurSelle - HAUTEUR_SELLE_SUR_TIGE - p.longueurTubeSelle + partieDroite,
      partieDroite,
      reachMinimalOrteils: chercher((x) => margeOrteilsPour(p, cycliste, x), 0, 200, 700),
      basesMinimalesTubeDroit,
      basesMinimalesAvecCourbe,
      jeuAvantDiagonal,
      jeuCouronne,
    };

    const points = {
      BB, hautDouille, basDouille, couronne, axeArriere, axeAvant,
      hautTubeSelle, tubeSelle, debutPartieDroite, jonctionTH, selle, attacheDiagonal, axePedale, boutChaussure, talon, centrePotence, brideCintre, cintre,
      solY, rayon: r,
    };

    const alertes = [];
    const avertissements = [];
    const fourche = FOURCHES[p.fourche];
    if (fourche) {
      const rayonMax = diametreExterieurMm(fourche.jante, fourche.pneuMax) / 2;
      cotes.margeRoueFourche = rayonMax - r;
      if (r > rayonMax + 0.5) {
        avertissements.push(`Montage hors spécification ${fourche.nom} : la roue (${Math.round(2 * r)} mm) dépasse de ${Math.round(2 * (r - rayonMax))} mm le plus gros pneu annoncé par le fabricant (${fourche.pneuMaxNom}, ≈ ${Math.round(2 * rayonMax)} mm). À vérifier sur la fourche : il faut au moins ${p.jeuPneuMini} mm entre le pneu et la couronne.`);
      }
      if (p.longueurDouille < DOUILLE_MINI) {
        alertes.push(`Douille de ${Math.round(p.longueurDouille)} mm : trop courte pour un pivot conique (≥ ${DOUILLE_MINI} mm conseillé). Monte le stack, ou laisse la fourche adapter le stack plutôt que la douille.`);
      }
    } else if (jeuCouronne < p.jeuPneuMini) {
      alertes.push(`Axe-couronne calculé (${axeCouronne.toFixed(0)} mm) trop court pour la roue : il manque ${(p.jeuPneuMini - jeuCouronne).toFixed(0)} mm sous la couronne. Monte le stack ou raccourcis la douille.`);
    }
    if (jeuArriereTubeSelle < p.jeuPneuMini) {
      const pistes = [];
      if (Number.isFinite(flecheMinimale)) pistes.push(`courbure (flèche) d'au moins ${Math.ceil(flecheMinimale)} mm`);
      else if (Number.isFinite(basesMinimalesAvecCourbe)) pistes.push(`bases d'au moins ${Math.ceil(basesMinimalesAvecCourbe)} mm avec la courbure (la partie droite de ${Math.round(partieDroite)} mm pour la tige touche le pneu)`);
      if (Number.isFinite(basesMinimalesTubeDroit)) pistes.push(`bases d'au moins ${Math.ceil(basesMinimalesTubeDroit)} mm avec un tube droit`);
      alertes.push(`Pneu arrière trop près du tube de selle (${jeuArriereTubeSelle.toFixed(0)} mm de jeu)${pistes.length ? ' : ' + pistes.join(', ou ') : ''}.`);
    }
    if (jeuAvantDiagonal < p.jeuPneuMini) {
      alertes.push(`Pneu avant trop près du tube diagonal (${jeuAvantDiagonal.toFixed(0)} mm) : remonte l'attache sur la douille.`);
    }
    if (cycliste.entrejambe > 0) {
      cotes.margeEnjambement = cycliste.entrejambe + EPAISSEUR_CHAUSSURE - cotes.enjambement;
      if (cotes.margeEnjambement < 0) {
        alertes.push(`Tube horizontal trop haut : ${Math.round(cotes.enjambement)} mm à mi-longueur, au-dessus de ton entrejambe chaussé (${cycliste.entrejambe + EPAISSEUR_CHAUSSURE} mm). Baisse la jonction du tube horizontal sur le tube de selle.`);
      } else if (cotes.margeEnjambement < MARGE_ENJAMBEMENT) {
        avertissements.push(`Enjambement juste : ${Math.round(cotes.margeEnjambement)} mm de marge sous l'entrejambe chaussé (${MARGE_ENJAMBEMENT} mm conseillés).`);
      }
    } else {
      cotes.margeEnjambement = NaN;
    }
    if (rayonCintrage < RAYON_CINTRAGE_CONSEILLE) {
      avertissements.push(`Cintrage serré : rayon de ${Math.round(rayonCintrage)} mm (${RAYON_CINTRAGE_CONSEILLE} mm conseillés pour une courbe douce). Allonge le tube de selle ou la partie cintrée, ou réduis la courbure.`);
    }
    if (partieDroite < INSERTION_MINI_TIGE) {
      alertes.push(`Partie droite du tube de selle trop courte (${Math.round(partieDroite)} mm) : une tige droite doit s'enfoncer d'au moins ${INSERTION_MINI_TIGE} mm.`);
    }
    if (cotes.margeOrteils < 0) {
      const source = cycliste.longueurChaussure ? `chaussure de ${Math.round(chaussure)} mm` : `pointure ${cycliste.pointure}, chaussure estimée à ${Math.round(chaussure)} mm`;
      alertes.push(`Chevauchement orteils ↔ pneu avant de ${Math.ceil(-cotes.margeOrteils)} mm (${source}) : en braquant, le pied touche la roue. Allonge le front-center (reach, angle de direction plus couché, offset) ou raccourcis les manivelles.`);
    }
    if (hauteurBoitier < HAUTEUR_BOITIER_MINI) {
      alertes.push(`Boîtier très bas : ${Math.round(hauteurBoitier)} mm du sol (${HAUTEUR_BOITIER_MINI} mm minimum conseillé en VTT), les pédales risquent de taper. Il faut un pneu plus haut, des manivelles plus courtes ou moins de drop.`);
    }
    if (cotes.gardePedale < 0) {
      alertes.push('La pédale touche le sol.');
    }

    return { cotes, points, alertes, avertissements };
  }

  /*
   * Pied. La cale est sous l'avant-pied : le bout de la chaussure dépasse
   * d'environ 34 % de sa longueur devant l'axe de pédale (≈ 100 mm en 43).
   * Longueur de chaussure estimée : pointure × 2/3 cm (point de Paris) + 10 mm.
   */
  const DEPASSEMENT_ORTEILS = 0.34;
  const CYCLISTE_DEFAUT = { pointure: 43, longueurChaussure: null, entrejambe: null, taille: null, buste: null, bras: null };

  /*
   * Morphologie. Les mesures absentes sont estimées d'après la taille (proportions
   * moyennes, à remplacer par de vraies mesures) :
   *   entrejambe ≈ 45 % de la taille, buste ≈ 35 %, bras ≈ 33 %.
   * Hauteur de selle conseillée (méthode LeMond) : 0,883 × entrejambe, du boîtier au dessus de la selle.
   */
  const PROPORTIONS = { entrejambe: 0.45, buste: 0.35, bras: 0.33 };
  const RATIO_LEMOND = 0.883;

  /** Mesures du cycliste en mm, complétées par des estimations ; `estimes` liste celles estimées. */
  function morphologie(c) {
    const m = { estimes: [] };
    for (const cle of ['entrejambe', 'buste', 'bras']) {
      if (c[cle] > 0) m[cle] = c[cle];
      else if (c.taille > 0) { m[cle] = c.taille * PROPORTIONS[cle]; m.estimes.push(cle); }
      else m[cle] = null;
    }
    m.hauteurSelleConseillee = m.entrejambe ? RATIO_LEMOND * m.entrejambe : null;
    m.hautDuCorps = m.buste && m.bras ? m.buste + m.bras : null;
    return m;
  }

  function longueurChaussureEstimee(pointure) {
    return (pointure * 20) / 3 + 10;
  }

  function longueurChaussure(c) {
    return c.longueurChaussure > 0 ? c.longueurChaussure : longueurChaussureEstimee(c.pointure);
  }

  /** Jantes VTT : diamètre ISO (BSD) en mm. */
  const JANTES = [
    { nom: '26"', bsd: 559 },
    { nom: '27.5" / 650b', bsd: 584 },
    { nom: '29" / 700c', bsd: 622 },
    { nom: '32"', bsd: 686 },
  ];

  /**
   * Lit une largeur de pneu en mm (« 60 », « 60 mm ») ou en pouces VTT
   * (« 2.4 », « 2,4" », « 2.4 in »). Sous 10, c'est des pouces. Renvoie des mm, ou NaN.
   */
  function lireLargeurPneu(texte) {
    const t = String(texte).toLowerCase().replace(',', '.').replace(/\s+/g, '');
    const m = t.match(/^(\d+(?:\.\d+)?)(mm|"|″|in|pouces?)?$/);
    if (!m) return NaN;
    const n = parseFloat(m[1]);
    const enPouces = m[2] === '"' || m[2] === '″' || m[2] === 'in' || (m[2] || '').startsWith('pouce') || (!m[2] && n < 10);
    const mm = enPouces ? n * 25.4 : n;
    return mm >= 20 && mm <= 130 ? mm : NaN;
  }

  /** Diamètre extérieur estimé à partir du BSD et de la largeur du pneu, en mm. */
  function diametreExterieurMm(bsd, largeurMm) {
    return diametreExterieur(bsd, largeurMm / 25.4);
  }

  /*
   * Estimation du diamètre extérieur : hauteur de flanc ≈ largeur du pneu.
   * Recoupé avec des mesures : 29 × 3.0 ≈ 775 mm et 32 × 2.25 ≈ 800 mm (Zinn Cycles,
   * via singletracks.com), 29 × 2.35 ≈ 738 mm (trail publié du Specialized Chisel),
   * 27.5 × 2.1 ≈ 691 mm (Bootzipper, bikeinsights.com).
   */
  const RATIO_FLANC = 1.0;

  /** Estimation du diamètre extérieur à partir du BSD (mm) et de la largeur du pneu (pouces). */
  function diametreExterieur(bsd, largeurPouces) {
    return bsd + 2 * largeurPouces * 25.4 * RATIO_FLANC;
  }

  const ROUES = [
    { nom: '27.5 × 2.1', bsd: 584, largeur: 2.1 },
    { nom: '27.5 × 2.4', bsd: 584, largeur: 2.4 },
    { nom: '29 × 2.4', bsd: 622, largeur: 2.4 },
    { nom: '32 × 2.4', bsd: 686, largeur: 2.4 },
  ];

/*
   * Fourches du commerce. L'axe-couronne et l'offset sont imposés par la fourche :
   * pour la monter, on adapte soit la longueur de douille (stack et reach gardés),
   * soit le stack (douille gardée).
   */
  const DOUILLE_MINI = 90; // mm, en dessous c'est très court pour un pivot conique 1,5"
  const FOURCHES = {
    'enve-mountain-boost': {
      nom: 'ENVE Mountain Fork Boost',
      details: 'Carbone rigide, 15 × 110 mm, pivot conique, corrigée 120 mm',
      axeCouronne: { 44: 490, 52: 492 },
      jante: 622, pneuMax: 76.2, pneuMaxNom: '29 × 3.0"',
      source: 'enve.com, otsocycles.com, worldwidecyclery.com',
    },
    'enve-mountain': {
      nom: 'ENVE Mountain Fork (non Boost)',
      details: 'Carbone rigide, 15 × 100 mm, pivot conique, ancienne version',
      axeCouronne: { 44: 470, 52: 472 },
      jante: 622, pneuMax: 76.2, pneuMaxNom: '29 × 3.0"',
      source: 'theproscloset.com, bikerumor.com',
    },
  };

  /** Offset disponible le plus proche de celui demandé. */
  function offsetFourcheDisponible(fourche, offset) {
    return Object.keys(fourche.axeCouronne).map(Number)
      .reduce((a, b) => (Math.abs(b - offset) < Math.abs(a - offset) ? b : a));
  }

  /**
   * Renvoie les paramètres adaptés pour monter la fourche `p.fourche` :
   * offset imposé, puis douille ou stack recalculés pour que le vélo reste à plat.
   * Sans fourche du commerce, renvoie `p` tel quel.
   */
  function ajusterPourFourche(p) {
    const fourche = FOURCHES[p.fourche];
    if (!fourche) return p;
    const ha = rad(p.angleDirection);
    const offset = offsetFourcheDisponible(fourche, p.offsetFourche);
    const a2c = fourche.axeCouronne[offset];
    const surAxe = Math.sqrt(a2c ** 2 - offset ** 2);
    if (p.adaptationFourche === 'stack') {
      const t = p.longueurDouille + p.cuvetteBasse + surAxe;
      const stack = t * Math.sin(ha) - offset * Math.cos(ha) + p.dropBoitier;
      return { ...p, offsetFourche: offset, stack: +stack.toFixed(1) };
    }
    const t = (p.stack + offset * Math.cos(ha) - p.dropBoitier) / Math.sin(ha);
    return { ...p, offsetFourche: offset, longueurDouille: +(t - p.cuvetteBasse - surAxe).toFixed(1) };
  }

    // À changer à chaque mise à jour des vélos de la liste : les anciens liens
  // rechargent alors la dernière version des vélos qu'ils contiennent (s'ils n'ont pas été renommés).
  const VERSION_VELOS = '2026-12-14';

  const GROUPE_PROJETS = 'Mes projets';

  /*
   * Vélos de référence. Chaque entrée a un `groupe` (le modèle) pour la liste déroulante.
   * Pour en ajouter un : copier une entrée, changer les cotes, et indiquer la source.
   */
  /** @type {Object<string, Parametres & {groupe: string, source?: string}>} */
  const PRESETS = {
    bootzipper: {
      groupe: 'On-One Bootzipper 650b',
      source: 'bikeinsights.com (données On-One, 2020)',
      nom: 'On-One Bootzipper 650b M',
      diametreRoue: 690.7, jante: 584, largeurPneu: 53.3,
      reach: 440, stack: 570,
      angleDirection: 70, angleSelle: 74.5,
      longueurDouille: 150, cuvetteBasse: 0,
      offsetFourche: 50,
      bases: 432, dropBoitier: 53,
      longueurTubeSelle: 431, flecheCintrage: 0, partieDroiteTubeSelle: PARTIE_DROITE_DEFAUT,
      attacheDiagonal: 60,
      hauteurSousPotence: 40, longueurPotence: 50, anglePotence: 0, riseCintre: 20,
      hauteurSelle: 730, longueurManivelle: 170, jeuPneuMini: 10,
    },
    velo32: {
      groupe: GROUPE_PROJETS,
      nom: '32" titane — départ',
      diametreRoue: Math.round(diametreExterieur(686, 2.4)), jante: 686, largeurPneu: 61,
      reach: 440, stack: 600,
      angleDirection: 70, angleSelle: 74.5,
      longueurDouille: 100, cuvetteBasse: 0,
      offsetFourche: 65,
      bases: 445, dropBoitier: 100,
      longueurTubeSelle: 431, flecheCintrage: 0, partieDroiteTubeSelle: PARTIE_DROITE_DEFAUT,
      attacheDiagonal: 75,
      hauteurSousPotence: 30, longueurPotence: 40, anglePotence: 0, riseCintre: 20,
      hauteurSelle: 730, longueurManivelle: 170, jeuPneuMini: 10,
    },
  };

  // Mon 32" avec la fourche ENVE Mountain Boost : offset 52, cintre plat,
  // douille au minimum conseillé (90 mm) pour garder le stack le plus bas possible
  PRESETS.velo32Enve = ajusterPourFourche({
    ...PRESETS.velo32,
    nom: '32" titane — fourche ENVE',
    riseCintre: 0, longueurDouille: DOUILLE_MINI,
    // Reach raccourci au plus court sans chevauchement des orteils (pointure 43), en gardant ~5 mm de marge
    reach: 426,
    // Choix 4 « vélo court et vif » : tube de selle allongé pour monter la partie droite
    // (150 mm pour la tige) au-dessus du pneu, bas du tube cintré, bases les plus courtes possibles
    // Courbe douce : tube de selle prolongé à 540 mm (dépasse de 60 mm au-dessus du tube horizontal,
    // qui reste à sa hauteur : jonction à 480 mm). Partie droite de 170 mm pour une tige de 300 mm,
    // courbure de 15 mm sur 370 mm de long (rayon ≈ 350 mm).
    bases: 455, longueurTubeSelle: 540, partieDroiteTubeSelle: 170, flecheCintrage: 15, jonctionTubeHorizontal: 480,
    fourche: 'enve-mountain-boost', adaptationFourche: 'stack', offsetFourche: 52,
    avantFourche: { stack: PRESETS.velo32.stack, longueurDouille: PRESETS.velo32.longueurDouille, offsetFourche: PRESETS.velo32.offsetFourche },
  });

  // Specialized Chisel (hardtail alu, 29", depuis 2021) — specialized.com / bikeinsights.com
  // Diamètre 738 mm : pneu 29 × 2,35, retrouve le trail publié de 101,6 mm.
  const CHISEL = {
    XS: { stack: 591, reach: 385, longueurDouille: 95, dropBoitier: 68, longueurTubeSelle: 367, longueurManivelle: 170 },
    S: { stack: 605, reach: 405, longueurDouille: 95, dropBoitier: 63, longueurTubeSelle: 400, longueurManivelle: 170 },
    M: { stack: 605, reach: 430, longueurDouille: 95, dropBoitier: 63, longueurTubeSelle: 430, longueurManivelle: 170 },
    L: { stack: 619, reach: 455, longueurDouille: 110, dropBoitier: 63, longueurTubeSelle: 470, longueurManivelle: 175 },
    XL: { stack: 633, reach: 480, longueurDouille: 125, dropBoitier: 63, longueurTubeSelle: 520, longueurManivelle: 175 },
  };
  for (const [taille, cotes] of Object.entries(CHISEL)) {
    PRESETS[`chisel${taille}`] = {
      groupe: 'Specialized Chisel 29"',
      source: 'specialized.com, bikeinsights.com',
      nom: `Specialized Chisel ${taille} (29")`,
      diametreRoue: 738, jante: 622, largeurPneu: 59.7,
      angleDirection: 68, angleSelle: 74,
      cuvetteBasse: 0, flecheCintrage: 0, partieDroiteTubeSelle: PARTIE_DROITE_DEFAUT,
      offsetFourche: 44,
      bases: 432,
      attacheDiagonal: 60,
      hauteurSousPotence: 40, longueurPotence: 60, anglePotence: 7, riseCintre: 10,
      hauteurSelle: 730, jeuPneuMini: 10,
      ...cotes,
    };
  }

  /*
   * Vue de dessus des bases (côté transmission). Repère : x = distance horizontale depuis
   * l'axe du boîtier vers l'arrière, y = écart latéral depuis le plan médian (positif côté plateau).
   * - Pneu : section ronde de diamètre = largeur du pneu. Sa demi-largeur, à la hauteur des
   *   bases, dépend de la distance au moyeu (pleine largeur près du moyeu, nulle au bord du pneu).
   * - Bases : du boîtier (soudées aux bords de la boîte) jusqu'aux pattes (face intérieure
   *   = demi-largeur du moyeu). Droites, ou cintrées en « yoke » : elles s'écartent juste derrière
   *   le plateau jusqu'à l'écartement intérieur choisi.
   * - Plateau : sur la ligne de chaîne, 3 mm d'épaisseur. À hauteur des bases, sur l'arrière du
   *   plateau, la chaîne n'est pas enroulée : c'est la face intérieure du plateau qui compte.
   */
  const MOYEUX = { 142: '142 × 12', 148: '148 × 12 Boost', 157: '157 × 12 Super Boost' };
  const BOITIERS = { 68: '68 mm (BSA route)', 73: '73 mm (BSA VTT)', 83: '83 mm (BSA DH)', 92: '92 mm (BB92)' };
  const VUE_DESSUS_DEFAUT = {
    moyeu: 148, largeurBoitier: 73, dentsPlateau: 32, ligneChaine: 52,
    diametreBases: 22, formeBases: 'droites', ecartementYoke: 71,
  };
  const JEU_LATERAL_MINI = 5; // mm de chaque côté du pneu (boue)
  const JEU_PLATEAU_MINI = 3; // mm entre le plateau et la base côté transmission
  const RAYON_BOITE = 21;     // mm, rayon extérieur de la boîte de pédalier (vue de dessus)

  function vueDessus(pDonne) {
    const p = { ...VUE_DESSUS_DEFAUT, ...pDonne, bases: basesEffectives(pDonne) };
    const L = Math.sqrt(Math.max(p.bases ** 2 - p.dropBoitier ** 2, 0)); // bases horizontales
    const R = p.diametreRoue / 2;
    const largeurPneu = p.largeurPneu || 60;
    const rho = largeurPneu / 2;
    const demiPneu = (x) => {
      const d = L - x;
      if (d >= R) return 0;
      if (d <= R - rho) return rho;
      return Math.sqrt(Math.max(rho ** 2 - (d - (R - rho)) ** 2, 0));
    };
    const rayonPlateau = 12.7 / (2 * Math.sin(Math.PI / p.dentsPlateau)) + 3;
    const xDebut = RAYON_BOITE;
    const yBoite = p.largeurBoitier / 2 - p.diametreBases; // bord intérieur des bases sur la boîte
    const yPatte = p.moyeu / 2;
    // Yoke : pièce derrière la boîte qui écarte les bases tout de suite (sur 15 mm),
    // puis les bases rejoignent les pattes en ligne droite
    const yYoke = Math.max(p.ecartementYoke / 2, yBoite);
    const xYokeFin = xDebut + 15;
    const lin = (x, x0, y0, x1, y1) => y0 + ((x - x0) / (x1 - x0)) * (y1 - y0);
    // L'écartement reste constant tant qu'on longe le plateau, puis rejoint les pattes
    const xPlat = Math.max(rayonPlateau + 10, xYokeFin);
    const interieur = (x) => {
      const droite = lin(x, xDebut, yBoite, L, yPatte);
      if (p.formeBases !== 'yoke') return droite;
      if (x <= xYokeFin) return lin(x, xDebut, yBoite, xYokeFin, yYoke);
      if (x <= xPlat) return yYoke;
      return Math.max(lin(x, xPlat, yYoke, L, yPatte), droite);
    };
    const plateauInterieur = p.ligneChaine - 1.5;
    // Échantillonnage le long des bases
    let jeuPneu = Infinity, xJeuPneu = 0, jeuPlateau = Infinity, xJeuPlateau = 0, ecartementNecessaire = 0;
    const profil = [];
    for (let i = 0; i <= 200; i++) {
      const x = xDebut + ((L - xDebut) * i) / 200;
      const yi = interieur(x), yo = yi + p.diametreBases, hp = demiPneu(x);
      profil.push({ x, interieur: yi, exterieur: yo, pneu: hp });
      if (hp > 0 && yi - hp < jeuPneu) { jeuPneu = yi - hp; xJeuPneu = x; }
      if (x <= rayonPlateau && plateauInterieur - yo < jeuPlateau) { jeuPlateau = plateauInterieur - yo; xJeuPlateau = x; }
      ecartementNecessaire = Math.max(ecartementNecessaire, 2 * (hp + JEU_LATERAL_MINI));
    }
    // Place disponible pour la base côté transmission, entre le pneu et le plateau
    const placeBase = Math.min(...profil.filter((q) => q.x <= rayonPlateau)
      .map((q) => plateauInterieur - JEU_PLATEAU_MINI - (q.pneu + JEU_LATERAL_MINI)));

    const problemes = [];
    if (jeuPneu < JEU_LATERAL_MINI) {
      problemes.push(`Le pneu (${Math.round(largeurPneu)} mm) passe à ${jeuPneu.toFixed(0)} mm des bases, à ${Math.round(xJeuPneu)} mm du boîtier (${JEU_LATERAL_MINI} mm conseillés de chaque côté). Il faut un écartement intérieur d'au moins ${Math.ceil(ecartementNecessaire)} mm à cet endroit${p.formeBases === 'yoke' ? '' : ' : passe en bases cintrées (yoke), ou allonge les bases'}.`);
    }
    if (jeuPlateau < JEU_PLATEAU_MINI) {
      problemes.push(`Le plateau passe à ${jeuPlateau.toFixed(0)} mm de la base côté transmission (${JEU_PLATEAU_MINI} mm conseillés) : base plus fine ou moins écartée près du boîtier, plateau plus petit ou ligne de chaîne plus large.`);
    }
    if (placeBase < p.diametreBases) {
      problemes.push(`Entre le pneu et le plateau, il ne reste que ${Math.max(placeBase, 0).toFixed(0)} mm pour la base côté transmission, qui en fait ${p.diametreBases} : il faut une base aplatie ou en tôle à cet endroit${p.moyeu < 157 ? ', un moyeu 157 Super Boost (ligne de chaîne 56,5 mm, plus de place)' : ''}, ou des bases plus longues.`);
    }
    return {
      L, R, largeurPneu, rayonPlateau, profil, yPatte, yBoite, largeurBoitier: p.largeurBoitier,
      ligneChaine: p.ligneChaine, diametreBases: p.diametreBases, demiPneu,
      jeuPneu, xJeuPneu, jeuPlateau, xJeuPlateau, ecartementNecessaire, placeBase, problemes,
      reglages: { moyeu: p.moyeu, largeurBoitier: p.largeurBoitier, dentsPlateau: p.dentsPlateau, ligneChaine: p.ligneChaine, diametreBases: p.diametreBases, formeBases: p.formeBases, ecartementYoke: p.ecartementYoke },
    };
  }

  const api = {
    PATTES, COURSE_COULISSANTE_DEFAUT, basesEffectives, vueDessus, VUE_DESSUS_DEFAUT, MOYEUX, BOITIERS,
    VERSION_VELOS, FOURCHES, ajusterPourFourche, DOUILLE_MINI, INSERTION_MINI_TIGE, HAUTEUR_SELLE_SUR_TIGE, FLECHE_MAX,
    RAYON_CINTRAGE_CONSEILLE, rayonCourbureMini, HAUTEUR_BOITIER_MINI, morphologie, RATIO_LEMOND,
    GROUPE_PROJETS, CYCLISTE_DEFAUT, JANTES, calculer, jeuPneuTubeSelle,
    margeOrteilsPour, lireLargeurPneu, diametreExterieurMm, longueurChaussureEstimee, diametreExterieur, distancePointDroite, ROUES, PRESETS };

  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else racine.Geometrie = api;
})(typeof window !== 'undefined' ? window : globalThis);
