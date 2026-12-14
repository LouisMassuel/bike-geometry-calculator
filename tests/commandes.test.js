// Lancer avec : node --test
const test = require('node:test');
const assert = require('node:assert/strict');
const { appliquer } = require('../commandes.js');
const { PRESETS } = require('../geometrie.js');

const depart = () => ({ a: { ...PRESETS.bootzipper }, b: { ...PRESETS.velo32 } });

test('valeur absolue sur B uniquement', () => {
  const { etat, modifie } = appliquer('B angle de direction 66', depart());
  assert.ok(modifie);
  assert.equal(etat.b.angleDirection, 66);
  assert.equal(etat.a.angleDirection, 70);
});

test('valeur relative avec signe', () => {
  const e = depart();
  const { etat } = appliquer('b bases -10', e);
  assert.equal(etat.b.bases, e.b.bases - 10);
});

test('sans cible : A et B', () => {
  const { etat } = appliquer('stack 600', depart());
  assert.equal(etat.a.stack, 600);
  assert.equal(etat.b.stack, 600);
});

test('verbe en français, accents et virgule', () => {
  const e = depart();
  const { etat } = appliquer('B: raccourcis la potence de 10 mm\nB angle de sélle 75,5°', e);
  assert.equal(etat.b.longueurPotence, e.b.longueurPotence - 10);
  assert.equal(etat.b.angleSelle, 75.5);
});

test('« = » force la valeur absolue négative', () => {
  const { etat } = appliquer('angle potence = -6', depart());
  assert.equal(etat.a.anglePotence, -6);
});

test('taille de roue', () => {
  const { etat } = appliquer('A roue 29 x 2,4', depart());
  assert.ok(Math.abs(etat.a.diametreRoue - 744) < 2);
});

test('copier, échanger, renommer', () => {
  let { etat } = appliquer('copier A dans B', depart());
  assert.equal(etat.b.nom, PRESETS.bootzipper.nom);
  ({ etat } = appliquer('B nom Mon Vélo; échanger', depart()));
  assert.equal(etat.a.nom, 'Mon Vélo');
});

test('commande inconnue : rien ne change et message clair', () => {
  const e = depart();
  const r = appliquer('B couleur rouge', e);
  assert.equal(r.modifie, false);
  assert.equal(r.comptesRendus[0].ok, false);
  assert.deepEqual({ a: r.etat.a, b: r.etat.b }, { a: e.a, b: e.b });
});

test("l'état reçu n'est jamais modifié", () => {
  const e = depart();
  appliquer('stack 650', e);
  assert.equal(e.a.stack, 570);
});

test('charger un vélo de référence par son nom', () => {
  const { etat } = appliquer('charger B chisel L', depart());
  assert.equal(etat.b.nom, PRESETS.chiselL.nom);
});

test('courbure du tube de selle', () => {
  const { etat } = appliquer('B courbure 35', depart());
  assert.equal(etat.b.flecheCintrage, 35);
});

test('pointure, chaussure, pneu et jante', () => {
  let { etat } = appliquer('pointure 45\nchaussure 310', depart());
  assert.equal(etat.cycliste.pointure, 45);
  assert.equal(etat.cycliste.longueurChaussure, 310);
  ({ etat } = appliquer('B pneu 2.6\nA jante 29', depart()));
  assert.ok(Math.abs(etat.b.largeurPneu - 66) < 0.1);
  assert.ok(etat.b.diametreRoue > PRESETS.velo32.diametreRoue);
  assert.equal(etat.a.jante, 622);
  ({ etat } = appliquer('chaussure auto', { ...depart(), cycliste: { pointure: 43, longueurChaussure: 300 } }));
  assert.equal(etat.cycliste.longueurChaussure, null);
});

test('mesures du corps en cm', () => {
  const { etat } = appliquer('taille 183\nbuste 64\nbras 60,5', depart());
  assert.equal(etat.cycliste.taille, 1830);
  assert.equal(etat.cycliste.buste, 640);
  assert.equal(etat.cycliste.bras, 605);
});
