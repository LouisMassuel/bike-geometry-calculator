// Lancer avec : node --test
const test = require('node:test');
const assert = require('node:assert/strict');
const { calculer, diametreExterieur, distancePointDroite, PRESETS } = require('../geometrie.js');

const proche = (reel, attendu, tolerance, nom) =>
  assert.ok(Math.abs(reel - attendu) <= tolerance, `${nom} : ${reel.toFixed(2)} au lieu de ${attendu} ± ${tolerance}`);

test('Bootzipper 650b M : retrouve les cotes publiées', () => {
  const { cotes } = calculer(PRESETS.bootzipper);
  // Valeurs publiées (bikeinsights.com, données On-One)
  proche(cotes.empattement, 1110, 1, 'empattement');
  proche(cotes.hauteurBoitier, 292.3, 0.5, 'hauteur de boîtier');
  proche(cotes.trail, 72.5, 0.2, 'trail');
  proche(cotes.tubeHorizontalEffectif, 598, 1, 'tube horizontal effectif');
  proche(Math.hypot(cotes.frontCenter, PRESETS.bootzipper.dropBoitier), 683, 1, 'front-center');
});

test('trail : formule classique', () => {
  const p = { ...PRESETS.bootzipper, diametreRoue: 700, angleDirection: 70, offsetFourche: 50 };
  const attendu = (350 * Math.cos((70 * Math.PI) / 180) - 50) / Math.sin((70 * Math.PI) / 180);
  proche(calculer(p).cotes.trail, attendu, 1e-9, 'trail');
});

test('les deux axes sont à la même hauteur', () => {
  const { points } = calculer(PRESETS.velo32);
  proche(points.axeAvant.y, points.axeArriere.y, 1e-9, 'hauteur axe avant');
});

test('plus de stack = axe-couronne plus long', () => {
  const base = calculer(PRESETS.velo32).cotes.axeCouronne;
  const haut = calculer({ ...PRESETS.velo32, stack: PRESETS.velo32.stack + 20 }).cotes.axeCouronne;
  assert.ok(haut > base);
});

test('32" : avec des bases assez longues, la courbure minimale dégage la roue', () => {
  const p = { ...PRESETS.velo32, bases: 466 };
  const r = calculer(p);
  assert.ok(r.cotes.jeuArriereTubeSelle < p.jeuPneuMini);
  assert.ok(r.alertes.some((a) => a.includes('tube de selle')));
  const f = Math.ceil(r.cotes.flecheMinimale);
  const corrige = calculer({ ...p, flecheCintrage: f });
  assert.ok(corrige.cotes.jeuArriereTubeSelle >= p.jeuPneuMini);
  assert.ok(!corrige.alertes.some((a) => a.includes('tube de selle')));
  const b = Math.ceil(r.cotes.basesMinimalesTubeDroit);
  assert.ok(calculer({ ...p, bases: b }).cotes.jeuArriereTubeSelle >= p.jeuPneuMini);
});

test('partie droite pour la tige : si le pneu la touche, aucune courbure ne suffit', () => {
  const { FLECHE_MAX } = require('../geometrie.js');
  const p = PRESETS.velo32; // bases 445, partie droite 150
  const r = calculer(p);
  assert.ok(Number.isNaN(r.cotes.flecheMinimale));
  const b = Math.ceil(r.cotes.basesMinimalesAvecCourbe);
  assert.ok(b < r.cotes.basesMinimalesTubeDroit);
  assert.ok(calculer({ ...p, bases: b, flecheCintrage: FLECHE_MAX }).cotes.jeuArriereTubeSelle >= p.jeuPneuMini);
});

test('partie droite : le haut du tube reste sur la ligne de selle et la tige y rentre', () => {
  const p = { ...PRESETS.velo32, flecheCintrage: 40, partieDroiteTubeSelle: 150 };
  const { points, cotes } = calculer(p);
  const sa = (p.angleSelle * Math.PI) / 180;
  const surLigne = (q) => Math.abs(q.x * Math.sin(sa) + q.y * Math.cos(sa)); // écart à la ligne de selle
  proche(surLigne(points.debutPartieDroite), 0, 1e-9, 'début de la partie droite');
  proche(Math.hypot(points.debutPartieDroite.x, points.debutPartieDroite.y), p.longueurTubeSelle - 150, 1e-9, 'longueur droite');
  proche(cotes.tigeMaxi - cotes.tigeMini, 150 - 100, 1e-9, 'plage de tige');
  assert.ok(calculer({ ...p, partieDroiteTubeSelle: 80 }).alertes.some((a) => a.includes('Partie droite')));
});

test('la courbure ne déplace ni le boîtier ni le haut du tube de selle', () => {
  const { points } = calculer({ ...PRESETS.velo32, flecheCintrage: 40 });
  const t = points.tubeSelle;
  proche(Math.hypot(t[0].x, t[0].y), 0, 1e-9, 'départ au boîtier');
  proche(t[t.length - 1].x, points.hautTubeSelle.x, 1e-9, 'haut du tube');
});

test('diamètre extérieur estimé, recoupé avec des mesures', () => {
  proche(diametreExterieur(622, 3.0), 775, 3, '29 × 3.0 (Zinn)');
  proche(diametreExterieur(686, 2.25), 800, 3, '32 × 2.25 (Zinn)');
  proche(diametreExterieur(622, 2.35), 738, 4, '29 × 2.35 (Chisel)');
});

test('distance point-droite', () => {
  proche(distancePointDroite({ x: 0, y: 5 }, { x: -1, y: 0 }, { x: 1, y: 0 }), 5, 1e-12, 'distance');
});

test('Specialized Chisel : retrouve les cotes publiées pour chaque taille', () => {
  // Front-center et tube horizontal effectif publiés par Specialized
  const publie = { XS: [647, 555], S: [674, 578], M: [699, 603], L: [730, 632], XL: [760, 661] };
  for (const [taille, [fc, tte]] of Object.entries(publie)) {
    const p = PRESETS[`chisel${taille}`];
    const { cotes } = calculer(p);
    proche(Math.hypot(cotes.frontCenter, p.dropBoitier), fc, 1.5, `front-center ${taille}`);
    proche(cotes.tubeHorizontalEffectif, tte, 1.5, `tube horizontal ${taille}`);
    proche(cotes.trail, 101.6, 0.3, `trail ${taille}`);
  }
});

test('pied : longueur de chaussure estimée et dépassement des orteils', () => {
  const { longueurChaussureEstimee } = require('../geometrie.js');
  proche(longueurChaussureEstimee(43), 296.7, 0.1, 'chaussure en 43');
  const p = PRESETS.velo32;
  const auto = calculer(p, { pointure: 43 }).cotes;
  const mesuree = calculer(p, { pointure: 43, longueurChaussure: 320 }).cotes;
  // La marge orteils = marge à l'axe de pédale − 34 % de la longueur de chaussure
  proche(auto.margeAxePedale - auto.margeOrteils, 0.34 * 296.67, 0.1, 'dépassement auto');
  proche(mesuree.margeAxePedale - mesuree.margeOrteils, 0.34 * 320, 1e-9, 'dépassement mesuré');
});

test('pied trop grand : erreur de chevauchement avec le pneu avant', () => {
  const p = PRESETS.velo32;
  assert.ok(!calculer(p, { pointure: 43 }).alertes.some((a) => a.includes('orteils')));
  const r = calculer(p, { pointure: 43, longueurChaussure: 380 });
  assert.ok(r.cotes.margeOrteils < 0);
  assert.ok(r.alertes.some((a) => a.includes('Chevauchement orteils')));
});

test('largeur de pneu en mm ou en pouces', () => {
  const { lireLargeurPneu } = require('../geometrie.js');
  proche(lireLargeurPneu('2.4'), 60.96, 1e-9, '2.4');
  proche(lireLargeurPneu('2,4"'), 60.96, 1e-9, '2,4"');
  assert.equal(lireLargeurPneu('61 mm'), 61);
  assert.equal(lireLargeurPneu('61'), 61);
  assert.ok(Number.isNaN(lireLargeurPneu('300')));
  assert.ok(Number.isNaN(lireLargeurPneu('large')));
});

test('fourche du commerce : axe-couronne et offset imposés, vélo à plat', () => {
  const { ajusterPourFourche, FOURCHES } = require('../geometrie.js');
  for (const adaptation of ['douille', 'stack']) {
    for (const offset of [44, 52]) {
      const p = ajusterPourFourche({ ...PRESETS.chiselL, fourche: 'enve-mountain-boost', adaptationFourche: adaptation, offsetFourche: offset });
      const { cotes, points } = calculer(p);
      proche(cotes.axeCouronne, FOURCHES['enve-mountain-boost'].axeCouronne[offset], 0.2, `A2C ${adaptation} ${offset}`);
      proche(points.axeAvant.y, points.axeArriere.y, 1e-9, 'à plat');
    }
  }
  // Adapter la douille garde le stack, adapter le stack garde la douille
  const d = ajusterPourFourche({ ...PRESETS.chiselL, fourche: 'enve-mountain-boost', adaptationFourche: 'douille' });
  assert.equal(d.stack, PRESETS.chiselL.stack);
  const st = ajusterPourFourche({ ...PRESETS.chiselL, fourche: 'enve-mountain-boost', adaptationFourche: 'stack' });
  assert.equal(st.longueurDouille, PRESETS.chiselL.longueurDouille);
  // Offset non disponible : on prend le plus proche
  assert.equal(ajusterPourFourche({ ...PRESETS.chiselL, fourche: 'enve-mountain-boost', offsetFourche: 50 }).offsetFourche, 52);
});

test('fourche ENVE : un 32" est hors spécification (à vérifier, pas bloquant), un 29 × 2.35 non', () => {
  const avec = (p) => calculer({ ...p, fourche: 'enve-mountain-boost' });
  const r32 = avec(PRESETS.velo32);
  assert.ok(r32.avertissements.some((a) => a.includes('hors spécification')));
  assert.ok(!r32.alertes.some((a) => a.includes('hors spécification')));
  assert.equal(avec(PRESETS.chiselL).avertissements.length, 0);
});

test('projet 32" ENVE : préréglage cohérent avec la fourche', () => {
  const { ajusterPourFourche } = require('../geometrie.js');
  const p = PRESETS.velo32Enve;
  assert.deepEqual(ajusterPourFourche(p), p);
  const r = calculer(p);
  proche(r.cotes.axeCouronne, 492, 0.2, 'A2C ENVE offset 52');
  const { DOUILLE_MINI } = require('../geometrie.js');
  assert.equal(p.longueurDouille, DOUILLE_MINI);
  assert.equal(p.riseCintre, 0);
  assert.equal(r.alertes.filter((a) => a.includes('Douille')).length, 0);
});

test('reach minimal sans chevauchement des orteils', () => {
  const p = PRESETS.velo32Enve;
  const { cotes } = calculer(p);
  // Au reach minimal, la marge orteils est nulle ; le projet garde ~5 mm et les mêmes angles
  proche(calculer({ ...p, reach: cotes.reachMinimalOrteils }).cotes.margeOrteils, 0, 0.01, 'marge au reach minimal');
  assert.ok(cotes.margeOrteils >= 4 && cotes.margeOrteils <= 7);
  assert.equal(p.angleDirection, PRESETS.velo32.angleDirection);
  assert.equal(p.angleSelle, PRESETS.velo32.angleSelle);
});

test('projet 32" ENVE : roue dégagée, tige droite, courbe douce, tube horizontal à la même hauteur', () => {
  const { RAYON_CINTRAGE_CONSEILLE } = require('../geometrie.js');
  const p = PRESETS.velo32Enve;
  const r = calculer(p);
  assert.ok(r.cotes.jeuArriereTubeSelle >= p.jeuPneuMini);
  assert.equal(r.cotes.partieDroite, 170);
  assert.ok(r.cotes.tigeMini <= 300 && r.cotes.tigeMaxi >= 300, 'une tige de 300 mm rentre');
  assert.ok(r.cotes.rayonCintrage >= RAYON_CINTRAGE_CONSEILLE, 'courbe douce');
  assert.equal(r.cotes.jonctionTubeHorizontal, 480);
  assert.equal(r.alertes.length, 0);
});

test('rayon de cintrage : un cercle connu', () => {
  const { rayonCourbureMini } = require('../geometrie.js');
  const pts = Array.from({ length: 50 }, (_, i) => ({ x: 300 * Math.cos(i / 50), y: 300 * Math.sin(i / 50) }));
  proche(rayonCourbureMini(pts), 300, 1e-6, 'rayon');
});

test('enjambement : alerte si le tube horizontal dépasse l\'entrejambe chaussé', () => {
  const p = PRESETS.velo32Enve;
  const haut = calculer(p, { pointure: 43, entrejambe: 800 });
  assert.ok(haut.alertes.some((a) => a.includes('Tube horizontal trop haut')));
  const ok = calculer(p, { pointure: 43, entrejambe: 900 });
  assert.ok(ok.cotes.margeEnjambement >= 25);
  // Baisser la jonction baisse le tube horizontal
  const bas = calculer({ ...p, jonctionTubeHorizontal: 400 }, { pointure: 43, entrejambe: 830 });
  assert.ok(bas.cotes.enjambement < haut.cotes.enjambement);
  // Sans entrejambe : pas de vérification
  assert.ok(Number.isNaN(calculer(p).cotes.margeEnjambement));
});

test('morphologie : estimations d\'après la taille et hauteur de selle LeMond', () => {
  const { morphologie } = require('../geometrie.js');
  const m = morphologie({ taille: 1830, entrejambe: 830 });
  assert.equal(m.entrejambe, 830);
  assert.deepEqual(m.estimes, ['buste', 'bras']);
  proche(m.hauteurSelleConseillee, 0.883 * 830, 1e-9, 'LeMond');
  assert.equal(morphologie({}).entrejambe, null);
});

test('29 pouces sur le cadre 32" : même cadre, vélo plus bas, boîtier trop bas signalé', () => {
  const { diametreExterieurMm, ajusterPourFourche } = require('../geometrie.js');
  const p = PRESETS.velo32Enve;
  const p29 = { ...p, jante: 622, diametreRoue: Math.round(diametreExterieurMm(622, p.largeurPneu)) };
  // Le cadre ne change pas (la fourche du commerce n'adapte rien qui dépende de la roue)
  assert.equal(ajusterPourFourche(p29).stack, p.stack);
  const r32 = calculer(p), r29 = calculer(p29);
  proche(r32.cotes.hauteurBoitier - r29.cotes.hauteurBoitier, (p.diametreRoue - p29.diametreRoue) / 2, 1e-9, 'baisse');
  proche(r29.points.axeAvant.y, r29.points.axeArriere.y, 1e-9, 'posé à plat');
  assert.ok(r29.alertes.some((a) => a.startsWith('Boîtier très bas')));
  assert.ok(!r32.alertes.some((a) => a.startsWith('Boîtier très bas')));
});

test('pattes coulissantes : la position allonge les bases dans la limite de la course', () => {
  const { basesEffectives } = require('../geometrie.js');
  const p = { ...PRESETS.velo32Enve, pattes: 'coulissante', courseCoulissante: 20 };
  assert.equal(basesEffectives({ ...p, positionPattes: 0 }), p.bases);
  assert.equal(basesEffectives({ ...p, positionPattes: 12 }), p.bases + 12);
  assert.equal(basesEffectives({ ...p, positionPattes: 50 }), p.bases + 20);
  assert.equal(basesEffectives({ ...p, pattes: 'fixe-udh', positionPattes: 12 }), p.bases);
  const e0 = calculer({ ...p, positionPattes: 0 }).cotes.empattement;
  const e12 = calculer({ ...p, positionPattes: 12 }).cotes.empattement;
  // Bases inclinées (drop) : l'empattement s'allonge d'un peu plus que les bases
  assert.ok(e12 - e0 > 12 && e12 - e0 < 12.6, `écart ${e12 - e0}`);
});

test('vue de dessus : pneu de 32" trop large pour des bases droites, passe avec un yoke et une base fine', () => {
  const { vueDessus } = require('../geometrie.js');
  const p = PRESETS.velo32Enve;
  const droites = vueDessus(p);
  assert.ok(droites.jeuPneu < 5);
  assert.ok(droites.problemes.length > 0);
  const yoke = vueDessus({ ...p, formeBases: 'yoke', ecartementYoke: 71, diametreBases: 12 });
  assert.ok(yoke.jeuPneu >= 4.9);
  assert.ok(yoke.jeuPlateau >= 2.9);
  assert.equal(yoke.problemes.length, 0);
  // Super Boost : plus de place pour la base côté plateau
  assert.ok(vueDessus({ ...p, moyeu: 157, ligneChaine: 56.5 }).placeBase > droites.placeBase + 4);
  // Pneu plus large : moins de jeu
  assert.ok(vueDessus({ ...p, largeurPneu: 70 }).jeuPneu < droites.jeuPneu);
});
