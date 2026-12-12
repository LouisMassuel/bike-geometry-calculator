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

test('32" : signale le cintrage du tube de selle', () => {
  const r = calculer(PRESETS.velo32);
  assert.ok(r.cotes.cintrageTubeSelle > 0);
  assert.ok(r.alertes.some((a) => a.includes('cintrage')));
});

test('diamètre extérieur estimé', () => {
  proche(diametreExterieur(622, 2.4), 760, 5, '29 × 2.4');
});

test('distance point-droite', () => {
  proche(distancePointDroite({ x: 0, y: 5 }, { x: -1, y: 0 }, { x: 1, y: 0 }), 5, 1e-12, 'distance');
});
