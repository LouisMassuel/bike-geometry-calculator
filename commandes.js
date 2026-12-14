/*
 * commandes.js — interprète des commandes texte pour modifier les géométries.
 *
 * Exemples :
 *   B angle de direction 66      → valeur absolue, sur B
 *   B bases -10                  → relatif (signe + ou −)
 *   angle potence = -6           → absolu même avec un signe, sur A et B
 *   raccourcis les bases de 10   → relatif, sur A et B
 *   B roue 32x2.4                → diamètre estimé d'après la taille
 *   copier A dans B · échanger · charger B 32 · B nom Mon vélo
 *
 * Fonction pure : `appliquer(texte, etat)` renvoie un nouvel état et un compte rendu,
 * sans toucher à l'état reçu. Marche dans le navigateur (variable globale
 * `Commandes`) et dans Node (`require`).
 */
(function (racine) {
  'use strict';

  const Geo = typeof module !== 'undefined' && module.exports
    ? require('./geometrie.js')
    : racine.Geometrie;

  // clé → [libellé, unité, alias…] (alias écrits sans accents, en minuscules)
  const CHAMPS = {
    reach: ['reach', 'mm', 'reach'],
    stack: ['stack', 'mm', 'stack'],
    angleDirection: ['angle de direction', '°', 'angle de direction', 'angle direction', 'angle de douille', 'angle douille', 'direction', 'ha'],
    angleSelle: ['angle de selle', '°', 'angle de selle', 'angle selle', 'sa'],
    longueurDouille: ['longueur de douille', 'mm', 'longueur de douille', 'longueur douille', 'douille', 'tube de direction'],
    bases: ['bases', 'mm', 'bases', 'base', 'chainstay', 'cs'],
    dropBoitier: ['drop du boîtier', 'mm', 'drop du boitier', 'drop boitier', 'bb drop', 'drop'],
    jonctionTubeHorizontal: ['hauteur du tube horizontal', 'mm', 'hauteur du tube horizontal', 'jonction du tube horizontal', 'jonction', 'tube horizontal'],
    partieDroiteTubeSelle: ['partie droite du tube de selle', 'mm', 'partie droite du tube de selle', 'partie droite', 'insertion tige', 'insertion'],
    flecheCintrage: ['courbure du tube de selle', 'mm', 'courbure du tube de selle', 'courbure tube de selle', 'cintrage du tube de selle', 'courbure', 'cintrage', 'fleche'],
    longueurTubeSelle: ['tube de selle', 'mm', 'longueur du tube de selle', 'longueur tube de selle', 'tube de selle', 'tube selle'],
    attacheDiagonal: ['attache du diagonal', 'mm', 'attache du tube diagonal', 'attache du diagonal', 'attache diagonal', 'attache', 'diagonal'],
    diametreRoue: ['diamètre de roue', 'mm', 'diametre de roue', 'diametre roue', 'diametre'],
    offsetFourche: ['offset fourche', 'mm', 'offset de fourche', 'offset fourche', 'offset', 'deport', 'rake'],
    cuvetteBasse: ['cuvette basse', 'mm', 'cuvette basse'],
    jeuPneuMini: ['jeu pneu minimal', 'mm', 'jeu pneu minimal', 'jeu pneu mini', 'jeu pneu', 'jeu'],
    hauteurSousPotence: ['hauteur sous potence', 'mm', 'hauteur sous potence', 'entretoises', 'entretoise', 'spacers'],
    longueurPotence: ['longueur de potence', 'mm', 'longueur de potence', 'longueur potence', 'potence'],
    anglePotence: ['angle de potence', '°', 'angle de potence', 'angle potence'],
    riseCintre: ['rise du cintre', 'mm', 'rise du cintre', 'rise cintre', 'rise'],
    hauteurSelle: ['hauteur de selle', 'mm', 'hauteur de selle', 'hauteur selle'],
    longueurManivelle: ['manivelles', 'mm', 'longueur de manivelle', 'manivelles', 'manivelle', 'cranks'],
  };

  // Liste plate des alias, du plus long au plus court, pour prendre le plus précis
  const ALIAS = Object.entries(CHAMPS)
    .flatMap(([cle, [, , ...alias]]) => alias.map((a) => [a, cle]))
    .sort((x, y) => y[0].length - x[0].length);

  const VERBES_PLUS = ['augmente', 'augmenter', 'allonge', 'allonger', 'rallonge', 'rallonger', 'monte', 'monter', 'ajoute', 'ajouter', 'ouvre', 'ouvrir'];
  const VERBES_MOINS = ['reduis', 'reduit', 'reduire', 'raccourcis', 'raccourcir', 'diminue', 'diminuer', 'baisse', 'baisser', 'enleve', 'enlever', 'retire', 'retirer', 'descends', 'descend', 'descendre', 'ferme', 'fermer'];
  const VERBES_NEUTRES = ['passe', 'passer', 'mets', 'met', 'mettre', 'change', 'changer', 'regle', 'regler', 'fixe', 'fixer'];
  const MOTS_VIDES = ['le', 'la', 'les', 'l', 'de', 'du', 'des', 'a', 'au', 'aux', 'en', 'sur', 'pour', 'mm', 'deg', 'degre', 'degres'];

  const TAILLES_ROUE = { '26': 559, '27.5': 584, '650b': 584, '29': 622, '700c': 622, '32': 686 };

  function normaliser(s) {
    return s
      .normalize('NFD').replace(/[̀-ͯ]/g, '')
      .toLowerCase()
      .replace(/[’']/g, ' ')
      .replace(/(\d),(\d)/g, '$1.$2')
      .replace(/[−–]/g, '-')
      .replace(/°/g, ' ')
      .replace(/\s+/g, ' ')
      .trim();
  }

  const fmt = (v) => String(+v.toFixed(2));
  const cible = (t) => (t === 'a' || t === 'b' ? [t] : ['a', 'b']);

  /** Sépare une cible en tête de ligne : « B … », « b: … », « les deux … ». */
  function lireCible(t) {
    let m = t.match(/^(a|b)\s*:?\s+(.*)$/);
    if (m) return { cibles: [m[1]], reste: m[2] };
    m = t.match(/^(?:les deux|a et b|ab)\s*:?\s+(.*)$/);
    if (m) return { cibles: ['a', 'b'], reste: m[1] };
    return { cibles: ['a', 'b'], reste: t };
  }

  /**
   * Interprète une ligne et modifie `etat` (déjà copié par l'appelant).
   * Renvoie un compte rendu { ok, texte }.
   */
  function executerLigne(brute, etat) {
    const t = normaliser(brute);
    if (!t) return null;

    // Renommer : on garde la casse d'origine
    let m = brute.trim().match(/^(?:([ab])\s*:?\s+)?nom\s+(.+)$/i);
    if (m) {
      for (const g of cible(m[1] && m[1].toLowerCase())) etat[g].nom = m[2].trim();
      return { ok: true, texte: `${(m[1] || 'A et B').toUpperCase()} · nom → ${m[2].trim()}` };
    }

    if (/^(echange|echanger|inverse|inverser)( a et b)?$/.test(t)) {
      [etat.a, etat.b] = [etat.b, etat.a];
      return { ok: true, texte: 'A et B échangés' };
    }

    m = t.match(/^copie[rz]? (a|b) (?:dans|vers|sur|en) (a|b)$/);
    if (m) {
      if (m[1] === m[2]) return { ok: false, texte: 'Copie impossible : même géométrie.' };
      etat[m[2]] = { ...etat[m[1]] };
      return { ok: true, texte: `${m[1].toUpperCase()} copié dans ${m[2].toUpperCase()}` };
    }

    m = t.match(/^charge[rz]? (a|b) (.+)$/);
    if (m) {
      const q = m[2];
      const trouve = Object.entries(Geo.PRESETS).find(([k, p]) => k.includes(q) || normaliser(p.nom).includes(q));
      if (!trouve) return { ok: false, texte: `Modèle inconnu « ${m[2]} ». Modèles : ${Object.values(Geo.PRESETS).map((p) => p.nom).join(', ')}.` };
      etat[m[1]] = { ...trouve[1] };
      return { ok: true, texte: `${m[1].toUpperCase()} · modèle ${trouve[1].nom} chargé` };
    }

    // Cycliste : « pointure 44 », « chaussure 305 », « chaussure auto »
    m = t.match(/^pointure\s+(\d+(?:\.\d+)?)$/);
    if (m) {
      const v = parseFloat(m[1]);
      if (v < 30 || v > 55) return { ok: false, texte: 'Pointure hors limites (30 à 55).' };
      const avant = etat.cycliste.pointure;
      etat.cycliste.pointure = v;
      return { ok: true, texte: `Pointure : ${fmt(avant)} → ${fmt(v)}` };
    }
    // Mesures du corps en cm (ou en mm si suivi de « mm ») : « taille 183 », « buste 64 », « bras 60 »
    m = t.match(/^(taille|buste|bras)\s+(\d+(?:\.\d+)?)\s*(mm|cm)?$/);
    if (m) {
      const v = m[3] === 'mm' ? parseFloat(m[2]) : parseFloat(m[2]) * 10;
      const limites = { taille: [1200, 2200], buste: [400, 900], bras: [400, 900] }[m[1]];
      if (v < limites[0] || v > limites[1]) return { ok: false, texte: `${m[1]} hors limites.` };
      etat.cycliste[m[1]] = v;
      return { ok: true, texte: `${m[1][0].toUpperCase() + m[1].slice(1)} → ${v / 10} cm` };
    }
    m = t.match(/^entrejambe\s+(\d+(?:\.\d+)?)\s*(mm|cm)?$/);
    if (m) {
      let v = parseFloat(m[1]);
      if (m[2] === 'cm' || v < 150) v *= 10;
      if (v < 500 || v > 1100) return { ok: false, texte: 'Entrejambe hors limites (50 à 110 cm).' };
      etat.cycliste.entrejambe = v;
      return { ok: true, texte: `Entrejambe → ${v} mm` };
    }
    m = t.match(/^(?:longueur (?:de )?)?chaussures?\s+(auto|\d+(?:\.\d+)?)\s*(?:mm)?$/);
    if (m) {
      const v = m[1] === 'auto' ? null : parseFloat(m[1]);
      if (v !== null && (v < 200 || v > 400)) return { ok: false, texte: 'Longueur de chaussure hors limites (200 à 400 mm).' };
      etat.cycliste.longueurChaussure = v;
      return { ok: true, texte: `Longueur de chaussure → ${v === null ? 'estimée d\'après la pointure' : v + ' mm'}` };
    }

    const { cibles, reste } = lireCible(t);
    const nomCible = cibles.length === 2 ? 'A et B' : cibles[0].toUpperCase();

    // Taille de roue : « roue 32x2.4 », « roue 29 x 2,4 », « roue 824 »
    m = reste.match(/^(?:roues?|pneus?)\s+(?:de\s+|en\s+)?([\d.]+b?c?)\s*(?:x|×|\*)\s*([\d.]+)$/);
    if (m) {
      const bsd = TAILLES_ROUE[m[1]];
      if (!bsd) return { ok: false, texte: `Taille de roue inconnue « ${m[1]} » (connues : 26, 27.5, 29, 32).` };
      const d = Math.round(Geo.diametreExterieur(bsd, parseFloat(m[2])));
      for (const g of cibles) Object.assign(etat[g], { diametreRoue: d, jante: bsd, largeurPneu: +(parseFloat(m[2]) * 25.4).toFixed(1) });
      return { ok: true, texte: `${nomCible} · roue ${m[1]} × ${m[2]} → ${d} mm` };
    }
    m = reste.match(/^(?:roues?|pneus?)\s+(?:de\s+|en\s+)?(\d{3,4}(?:\.\d+)?)$/);
    if (m) {
      for (const g of cibles) etat[g].diametreRoue = parseFloat(m[1]);
      return { ok: true, texte: `${nomCible} · diamètre de roue → ${m[1]} mm` };
    }

    // Jante : « B jante 29 »
    m = reste.match(/^jantes?\s+(?:de\s+|en\s+)?([\d.]+b?c?)$/);
    if (m) {
      const bsd = TAILLES_ROUE[m[1]];
      if (!bsd) return { ok: false, texte: `Jante inconnue « ${m[1]} » (connues : 26, 27.5, 29, 32).` };
      const morceaux = [];
      for (const g of cibles) {
        etat[g].jante = bsd;
        if (etat[g].largeurPneu) etat[g].diametreRoue = Math.round(Geo.diametreExterieurMm(bsd, etat[g].largeurPneu));
        morceaux.push(`${g.toUpperCase()} ${etat[g].diametreRoue} mm`);
      }
      return { ok: true, texte: `Jante ${m[1]}" → diamètre ${morceaux.join(', ')}` };
    }
    // Largeur de pneu : « B pneu 2.6 », « pneu 65 mm »
    m = reste.match(/^(?:largeur (?:de |du )?)?pneus?\s+(?:de\s+|en\s+)?(\d+(?:\.\d+)?\s*(?:mm|"|in|pouces?)?)$/);
    if (m && !/^\d{3,4}(\.\d+)?$/.test(m[1].trim())) {
      const mm = Geo.lireLargeurPneu(m[1]);
      if (!Number.isFinite(mm)) return { ok: false, texte: `Largeur de pneu invalide « ${m[1]} » (ex. : 2.4 ou 61 mm).` };
      const morceaux = [];
      for (const g of cibles) {
        etat[g].largeurPneu = +mm.toFixed(1);
        if (etat[g].jante) etat[g].diametreRoue = Math.round(Geo.diametreExterieurMm(etat[g].jante, mm));
        morceaux.push(`${g.toUpperCase()} ${etat[g].diametreRoue} mm`);
      }
      return { ok: true, texte: `Pneu ${+mm.toFixed(1)} mm (${(mm / 25.4).toFixed(2)}″) → diamètre ${morceaux.join(', ')}` };
    }

    // Cas général : [verbe] [mots vides] champ [mots vides] [=] [signe] nombre
    let mots = reste.split(' ');
    let sensVerbe = 0;
    if (VERBES_PLUS.includes(mots[0])) { sensVerbe = 1; mots.shift(); }
    else if (VERBES_MOINS.includes(mots[0])) { sensVerbe = -1; mots.shift(); }
    else if (VERBES_NEUTRES.includes(mots[0])) mots.shift();
    while (mots.length && MOTS_VIDES.includes(mots[0])) mots.shift();

    const phrase = mots.join(' ');
    const alias = ALIAS.find(([a]) => phrase === a || phrase.startsWith(a + ' ') || phrase.startsWith(a + '='));
    if (!alias) return { ok: false, texte: `Je ne trouve pas quelle cote modifier dans « ${brute.trim()} ».` };
    const cle = alias[1];

    let suite = phrase.slice(alias[0].length).trim().split(' ');
    while (suite.length && MOTS_VIDES.includes(suite[0])) suite.shift();
    const valeurTexte = suite.join('').replace(/(mm|deg|degres?)$/, '');

    m = valeurTexte.match(/^(=)?([+-])?(\d+(?:\.\d+)?)$/);
    if (!m) return { ok: false, texte: `Il manque une valeur numérique dans « ${brute.trim()} ».` };
    const absolu = !!m[1];
    const signe = m[2];
    const n = parseFloat(m[3]);

    const [libelle, unite] = CHAMPS[cle];
    const morceaux = [];
    for (const g of cibles) {
      const avant = etat[g][cle];
      let apres;
      if (sensVerbe) apres = avant + sensVerbe * n;
      else if (signe && !absolu) apres = avant + (signe === '-' ? -n : n);
      else apres = signe === '-' ? -n : n;
      etat[g][cle] = apres;
      morceaux.push(`${g.toUpperCase()} ${fmt(avant)} → ${fmt(apres)}`);
    }
    return { ok: true, texte: `${libelle} (${unite}) : ${morceaux.join(', ')}` };
  }

  /**
   * Applique un texte de une ou plusieurs commandes (une par ligne ou séparées par « ; »).
   * Les lignes valides sont appliquées même si d'autres échouent.
   * @returns {{ etat: Object, comptesRendus: {ok:boolean, texte:string}[], modifie: boolean }}
   */
  function appliquer(texte, etat) {
    const copie = { a: { ...etat.a }, b: { ...etat.b }, cycliste: { ...(etat.cycliste || Geo.CYCLISTE_DEFAUT) } };
    const comptesRendus = [];
    for (const ligne of texte.split(/\n|;/)) {
      const r = executerLigne(ligne, copie);
      if (r) comptesRendus.push({ ...r, ligne: ligne.trim() });
    }
    return { etat: copie, comptesRendus, modifie: comptesRendus.some((r) => r.ok) };
  }

  const EXEMPLES = [
    'B angle de direction 66',
    'B bases -10',
    'raccourcis la potence de 10',
    'B roue 32x2.4',
    'angle potence = -6',
    'copier A dans B',
    'B pneu 2.6',
    'pointure 44',
  ];

  const api = { appliquer, normaliser, CHAMPS, EXEMPLES };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else racine.Commandes = api;
})(typeof window !== 'undefined' ? window : globalThis);
