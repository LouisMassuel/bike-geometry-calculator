/* app.js — interface du calculateur. Dépend de geometrie.js (variable globale Geometrie). */
(function () {
  'use strict';
  const {
    calculer, PRESETS, GROUPE_PROJETS, VERSION_VELOS, PATTES, COURSE_COULISSANTE_DEFAUT, vueDessus, VUE_DESSUS_DEFAUT, MOYEUX, BOITIERS, CYCLISTE_DEFAUT, JANTES, FOURCHES, ajusterPourFourche, DOUILLE_MINI,
    lireLargeurPneu, diametreExterieurMm, longueurChaussureEstimee, morphologie, HAUTEUR_BOITIER_MINI,
  } = window.Geometrie;

  // Champs saisis : [clé, libellé, unité, pas]
  const CHAMPS = [
    ['Cadre'],
    ['reach', 'Reach', 'mm', 1],
    ['stack', 'Stack', 'mm', 1],
    ['angleDirection', 'Angle de direction', '°', 0.5],
    ['angleSelle', 'Angle de selle', '°', 0.5],
    ['longueurDouille', 'Longueur de douille', 'mm', 1],
    ['bases', 'Bases', 'mm', 1],
    ['dropBoitier', 'Drop du boîtier', 'mm', 1],
    ['longueurTubeSelle', 'Tube de selle (c-h)', 'mm', 1],
    ['attacheDiagonal', 'Attache diagonal sous le haut de douille', 'mm', 1],
    ['Roues et fourche'],
    ['jante', 'Jante', '', 'jante'],
    ['largeurPneu', 'Pneu', 'mm ou ″', 'pneu'],
    ['diametreRoue', 'Diamètre extérieur roue', 'mm', 1],
    ['offsetFourche', 'Offset fourche', 'mm', 1],
    ['cuvetteBasse', 'Cuvette basse', 'mm', 1],
    ['jeuPneuMini', 'Jeu pneu minimal', 'mm', 1],
    ['Poste de pilotage'],
    ['hauteurSousPotence', 'Cuvette haute + entretoises + ½ potence', 'mm', 1],
    ['longueurPotence', 'Longueur de potence', 'mm', 5],
    ['anglePotence', 'Angle de potence', '°', 1],
    ['riseCintre', 'Rise du cintre', 'mm', 5],
    ['hauteurSelle', 'Hauteur de selle (BB → selle)', 'mm', 5],
    ['longueurManivelle', 'Manivelles', 'mm', 2.5],
  ];

  // Cotes affichées : [clé, libellé, unité]
  const RESULTATS = [
    ['empattement', 'Empattement', 'mm'],
    ['frontCenter', 'Front-center (horizontal)', 'mm'],
    ['basesHorizontales', 'Bases (horizontal)', 'mm'],
    ['trail', 'Trail', 'mm'],
    ['hauteurBoitier', 'Hauteur du boîtier', 'mm'],
    ['gardePedale', 'Garde au sol pédale', 'mm'],
    ['axeCouronne', 'Axe-couronne nécessaire', 'mm'],
    ['tubeHorizontalEffectif', 'Tube horizontal effectif', 'mm'],
    ['enjambement', 'Hauteur du tube horizontal (mi-longueur)', 'mm'],
    ['margeEnjambement', 'Marge sous l\'entrejambe chaussé', 'mm'],
    ['angleTubeHorizontal', 'Pente du tube horizontal', '°'],
    ['reachCintre', 'Reach au cintre', 'mm'],
    ['stackCintre', 'Stack au cintre', 'mm'],
    ['dropSelleCintre', 'Drop selle → cintre', 'mm'],
    ['distanceSelleCintre', 'Distance selle → cintre', 'mm'],
    ['reculSelle', 'Recul de selle', 'mm'],
    ['margeOrteils', 'Marge orteils ↔ pneu avant (en braquant)', 'mm'],
    ['margeAxePedale', 'Marge axe pédale ↔ pneu avant', 'mm'],
    ['reachMinimalOrteils', 'Reach minimal sans chevauchement des orteils', 'mm'],
    ['jeuArriereTubeSelle', 'Jeu pneu arrière ↔ tube de selle', 'mm'],
    ['flecheMinimale', 'Courbure (flèche) minimale du tube de selle', 'mm'],
    ['basesMinimalesTubeDroit', 'Bases minimales avec tube droit', 'mm'],
    ['basesMinimalesAvecCourbe', 'Bases minimales avec courbure maximale', 'mm'],
    ['rayonCintrage', 'Rayon de cintrage du tube de selle', 'mm'],
    ['tigeMini', 'Tige de selle : longueur minimale', 'mm'],
    ['tigeMaxi', 'Tige de selle : longueur maximale', 'mm'],
    ['jeuAvantDiagonal', 'Jeu pneu avant ↔ tube diagonal', 'mm'],
    ['jeuCouronne', 'Place sous la couronne', 'mm'],
  ];

  const etat = {
    a: structuredClone(PRESETS.bootzipper),
    b: structuredClone(PRESETS.velo32Enve),
    cycliste: { ...CYCLISTE_DEFAUT },
  };

  // Cotes de dégagement : en rouge dans les résultats quand elles passent sous zéro
  const DEGAGEMENTS = ['margeEnjambement', 'margeOrteils', 'margeAxePedale', 'jeuArriereTubeSelle', 'jeuAvantDiagonal', 'jeuCouronne', 'gardePedale'];

  const $ = (s) => document.querySelector(s);
  const fmt = (v, u) => (!Number.isFinite(v) ? (v === Infinity ? '∞' : '—') : u === '°' ? v.toFixed(1) : v.toFixed(0));

  // ---------- Formulaire ----------
  function construireFormulaire() {
    const corps = $('#saisie tbody');
    corps.innerHTML = '';
    for (const champ of CHAMPS) {
      const tr = document.createElement('tr');
      if (champ.length === 1) {
        tr.innerHTML = `<th colspan="3" scope="colgroup" class="groupe">${champ[0]}</th>`;
        corps.appendChild(tr);
        continue;
      }
      const [cle, libelle, unite, pas] = champ;
      const idLib = `lib-${cle}`;
      const cellule = (g) => {
        const lien = `data-geo="${g}" data-cle="${cle}" aria-labelledby="${idLib} titre-${g}"`;
        if (pas === 'jante') {
          return `<td><select ${lien} data-type="jante">${JANTES.map((j) => `<option value="${j.bsd}">${j.nom}</option>`).join('')}</select></td>`;
        }
        if (pas === 'pneu') {
          return `<td><input type="text" ${lien} data-type="pneu" inputmode="decimal" placeholder="2.4 ou 61"
            aria-describedby="aide-pneu-${g}"><span class="aide-pneu" id="aide-pneu-${g}"></span></td>`;
        }
        return `<td><input type="number" step="${pas}" ${lien} inputmode="decimal"></td>`;
      };
      tr.innerHTML = `<th scope="row" id="${idLib}">${libelle} <span class="unite">${unite}</span></th>` +
        ['a', 'b'].map(cellule).join('');
      corps.appendChild(tr);
    }
    // Jante et pneu : on recalcule le diamètre extérieur
    corps.addEventListener('change', (e) => {
      const el = e.target;
      const g = el.dataset.geo;
      if (el.dataset.type === 'jante') {
        etat[g].jante = +el.value;
      } else if (el.dataset.type === 'pneu') {
        const mm = lireLargeurPneu(el.value);
        if (!Number.isFinite(mm)) {
          el.setAttribute('aria-invalid', 'true');
          $(`#aide-pneu-${g}`).textContent = 'Ex. : 2.4 (pouces) ou 61 (mm)';
          return;
        }
        el.removeAttribute('aria-invalid');
        etat[g].largeurPneu = +mm.toFixed(1);
      } else return;
      if (etat[g].jante && etat[g].largeurPneu) {
        etat[g].diametreRoue = Math.round(diametreExterieurMm(etat[g].jante, etat[g].largeurPneu));
      }
      rafraichir(true);
    });
    corps.addEventListener('input', (e) => {
      const el = e.target;
      if (!el.dataset.cle || el.dataset.type) return;
      const v = parseFloat(el.value);
      if (Number.isFinite(v)) {
        etat[el.dataset.geo][el.dataset.cle] = v;
        const avant = etat[el.dataset.geo].avantFourche;
        if (avant && el.dataset.cle in avant && !el.readOnly) avant[el.dataset.cle] = v;
        rafraichir(false);
      }
    });

    for (const g of ['a', 'b']) {
      const sel = $(`#preset-${g}`);
      // Colonne A : vélos de référence ; colonne B : mes projets
      const groupes = {};
      for (const [k, p] of Object.entries(PRESETS)) {
        if ((p.groupe === GROUPE_PROJETS) !== (g === 'b')) continue;
        (groupes[p.groupe] ||= []).push([k, p]);
      }
      const plat = Object.keys(groupes).length === 1;
      sel.innerHTML = (g === 'a' ? '<option value="aucune">Aucune (mon projet seul)</option>' : '') +
        '<option value="">Personnalisé</option>' +
        Object.entries(groupes).map(([groupe, liste]) => {
          const options = liste.map(([k, p]) => `<option value="${k}">${echapper(p.nom)}</option>`).join('');
          return plat ? options : `<optgroup label="${echapper(groupe)}">${options}</optgroup>`;
        }).join('');
      sel.addEventListener('change', () => {
        if (g === 'a') etat.sansReference = sel.value === 'aucune';
        if (sel.value && sel.value !== 'aucune') etat[g] = structuredClone(PRESETS[sel.value]);
        rafraichir(true);
      });

      $(`#nom-${g}`).addEventListener('input', (e) => {
        etat[g].nom = e.target.value;
        rafraichir(false);
      });
    }
  }

  function remplirFormulaire() {
    document.querySelectorAll('#saisie [data-cle]').forEach((el) => {
      const g = el.dataset.geo;
      const v = etat[g][el.dataset.cle];
      if (el.dataset.type === 'jante') {
        el.value = String(v ?? '');
      } else if (el.dataset.type === 'pneu') {
        el.value = v ? String(+v.toFixed(1)) : '';
        el.removeAttribute('aria-invalid');
        $(`#aide-pneu-${g}`).textContent = v ? `= ${(v / 25.4).toFixed(2)}″` : '';
      } else {
        el.value = +v.toFixed(2);
      }
    });
    $('#pointure').value = etat.cycliste.pointure;
    $('#chaussure').value = etat.cycliste.longueurChaussure || '';
    for (const cle of MESURES_CM) $(`#${cle}`).value = etat.cycliste[cle] ? +(etat.cycliste[cle] / 10).toFixed(1) : '';
    majPlaceholdersMesures();
    $('#chaussure').placeholder = `auto ≈ ${Math.round(longueurChaussureEstimee(etat.cycliste.pointure))}`;
    $('#nom-a').value = etat.a.nom;
    $('#nom-b').value = etat.b.nom;
  }

  // ---------- Résultats ----------
  function afficherResultats(ra, rb) {
    const corps = $('#resultats tbody');
    corps.innerHTML = RESULTATS.map(([cle, libelle, u]) => {
      const va = ra.cotes[cle];
      const vb = rb.cotes[cle];
      const d = vb - va;
      const signe = !Number.isFinite(d) || Math.abs(d) < 0.05 ? '' : d > 0 ? '+' : '−';
      const erreur = DEGAGEMENTS.includes(cle) && (va < 0 && !etat.sansReference || vb < 0);
      return `<tr${erreur ? ' class="erreur"' : ''}><th scope="row">${erreur ? '<span aria-hidden="true">⚠ </span><span class="visuellement-cache">Problème : </span>' : ''}${libelle} <span class="unite">${u}</span></th>
        <td>${fmt(va, u)}</td><td>${fmt(vb, u)}</td>
        <td class="delta">${signe}${fmt(Math.abs(d), u)}</td></tr>`;
    }).join('');

    const zone = $('#alertes');
    const avecA = (liste) => (etat.sansReference ? [] : liste);
    const erreurs = [...avecA(ra.alertes).map((t) => [etat.a.nom, t]), ...rb.alertes.map((t) => [etat.b.nom, t])];
    const aVerifier = [...avecA(ra.avertissements).map((t) => [etat.a.nom, t]), ...rb.avertissements.map((t) => [etat.b.nom, t])];
    const items = (liste, etiquette) => liste.map(([n, t]) =>
      `<li><span class="etiquette-alerte">${etiquette}</span> <strong>${echapper(n)} :</strong> ${t}</li>`).join('');
    zone.innerHTML = (erreurs.length ? `<ul class="erreurs">${items(erreurs, 'Problème')}</ul>` : '') +
      (aVerifier.length ? `<ul class="a-verifier">${items(aVerifier, 'À vérifier')}</ul>` : '') +
      (!erreurs.length && !aVerifier.length ? '<p>Aucun problème détecté.</p>' : '');
  }

  const echapper = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

  // ---------- Schéma SVG ----------
  function trace(p, classe) {
    const P = p.points;
    const l = (A, B) => `<line x1="${A.x}" y1="${-A.y}" x2="${B.x}" y2="${-B.y}"/>`;
    const c = (A, r) => `<circle cx="${A.x}" cy="${-A.y}" r="${r}"/>`;
    return `<g class="${classe}">
      <g class="roues">${c(P.axeArriere, P.rayon)}${c(P.axeAvant, P.rayon)}</g>
      <g class="cadre">
        ${l(P.BB, P.axeArriere)}${l(P.axeArriere, P.jonctionTH)}<polyline points="${P.tubeSelle.map((q) => `${q.x},${-q.y}`).join(' ')}"/>
        ${l(P.jonctionTH, P.hautDouille)}${l(P.BB, P.attacheDiagonal)}${l(P.hautDouille, P.basDouille)}
      </g>
      <g class="fourche">${l(P.couronne, P.axeAvant)}</g>
      <g class="pilotage">${l(P.hautTubeSelle, P.selle)}${l(P.hautDouille, P.centrePotence)}${l(P.centrePotence, P.brideCintre)}${l(P.brideCintre, P.cintre)}</g>
      <g class="pied">${l(P.BB, P.axePedale)}<line class="chaussure" x1="${P.talon.x}" y1="${-P.talon.y}" x2="${P.boutChaussure.x}" y2="${-P.boutChaussure.y}"/></g>
      <g class="points">${c(P.debutPartieDroite, 5)}${c(P.BB, 6)}${c(P.selle, 6)}${c(P.cintre, 6)}${c(P.axeArriere, 5)}${c(P.axeAvant, 5)}</g>
    </g>`;
  }

  function afficherSchema(ra, rb) {
    // Tous les vélos sont posés sur le même sol : celui de la référence, ou de B s'il est seul
    const avecRef = !etat.sansReference;
    const sol = avecRef ? ra.points.solY : rb.points.solY;
    const velos = (avecRef ? [[ra, 'geo-a']] : []).concat([[rb, 'geo-b']])
      .map(([r, classe]) => ({ r, classe, dy: sol - r.points.solY }));
    const xs = [], ys = [];
    for (const { r, dy } of velos) {
      const P = r.points;
      xs.push(P.axeArriere.x - P.rayon, P.axeAvant.x + P.rayon);
      ys.push(P.selle.y + dy, P.cintre.y + dy, P.axeAvant.y + P.rayon + dy);
    }
    const minX = Math.min(...xs) - 40, maxX = Math.max(...xs) + 40;
    const maxY = Math.max(...ys) + 40;
    const minY = sol - 30;
    const titre = avecRef ? 'Superposition des deux géométries, posées sur le même sol' : 'Géométrie de mon projet';
    $('#schema').innerHTML = `
      <svg viewBox="${minX} ${-maxY} ${maxX - minX} ${maxY - minY}" role="img" aria-labelledby="schema-titre">
        <title id="schema-titre">${titre}</title>
        <line class="sol" x1="${minX}" y1="${-sol}" x2="${maxX}" y2="${-sol}"/>
        ${velos.map(({ r, classe, dy }) => `<g transform="translate(0 ${-dy})">${trace(r, classe)}</g>`).join('')}
      </svg>`;
  }

  // ---------- Export PNG du schéma ----------
  // Copie le SVG affiché en reportant les styles calculés (couleurs, épaisseurs, pointillés)
  // en attributs, pour qu'il se dessine pareil hors de la page, puis le passe dans un canvas.
  const LARGEUR_PNG = 2400;

  async function exporterPng() {
    const svg = $('#schema svg');
    const box = svg.getBoundingClientRect();
    const k = LARGEUR_PNG / box.width;
    const hauteur = Math.round(box.height * k);
    const marge = Math.round(LARGEUR_PNG * 0.03);

    const clone = svg.cloneNode(true);
    const sources = svg.querySelectorAll('*');
    clone.querySelectorAll('*').forEach((el, i) => {
      const cs = getComputedStyle(sources[i]);
      for (const prop of ['stroke', 'fill', 'stroke-linecap', 'stroke-linejoin']) el.setAttribute(prop, cs.getPropertyValue(prop));
      const sw = parseFloat(cs.strokeWidth);
      if (sw) el.setAttribute('stroke-width', sw * k);
      const da = cs.strokeDasharray;
      if (da && da !== 'none') el.setAttribute('stroke-dasharray', da.split(/[\s,]+/).map((v) => parseFloat(v) * k).join(' '));
      el.setAttribute('vector-effect', 'non-scaling-stroke');
      el.removeAttribute('class');
    });
    clone.setAttribute('xmlns', 'http://www.w3.org/2000/svg');
    clone.setAttribute('width', LARGEUR_PNG);
    clone.setAttribute('height', hauteur);

    const img = new Image();
    img.src = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(new XMLSerializer().serializeToString(clone));
    await img.decode();

    const canvas = document.createElement('canvas');
    canvas.width = LARGEUR_PNG + 2 * marge;
    canvas.height = hauteur + 2 * marge;
    const ctx = canvas.getContext('2d');
    ctx.fillStyle = getComputedStyle(document.body).backgroundColor;
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    ctx.drawImage(img, marge, marge, LARGEUR_PNG, hauteur);

    const nom = etat.sansReference ? etat.b.nom : `${etat.a.nom} vs ${etat.b.nom}`;
    const fichier = 'geometrie-' + nom.normalize('NFD').replace(/[\u0300-\u036f]/g, '')
      .replace(/[^a-zA-Z0-9]+/g, '-').replace(/^-|-$/g, '').toLowerCase() + '.png';
    canvas.toBlob((blob) => {
      const a = document.createElement('a');
      a.href = URL.createObjectURL(blob);
      a.download = fichier;
      a.click();
      setTimeout(() => URL.revokeObjectURL(a.href), 1000);
      annoncer('PNG exporté.');
    }, 'image/png');
  }

  // ---------- Partage, export, import ----------
  function encoder() {
    return btoa(unescape(encodeURIComponent(JSON.stringify({ ...etat, v: VERSION_VELOS }))));
  }

  /**
   * Un lien d'une ancienne version contient d'anciennes cotes des vélos de la liste.
   * Un vélo resté sous le nom d'un vélo de la liste est rechargé dans sa version à jour ;
   * un vélo renommé (donc à toi) est gardé tel quel.
   */
  function mettreAJourVelos(d) {
    const mis = [];
    if (d.v === VERSION_VELOS) return mis;
    for (const g of ['a', 'b']) {
      const preset = Object.values(PRESETS).find((p) => p.nom === d[g].nom);
      if (preset) { etat[g] = structuredClone(preset); mis.push(preset.nom); }
    }
    return mis;
  }

  function lireLien() {
    try {
      const h = location.hash.slice(1);
      if (!h) return;
      const d = JSON.parse(decodeURIComponent(escape(atob(h))));
      if (!d.a || !d.b) return;
      etat.a = { ...PRESETS.bootzipper, ...d.a };
      etat.b = { ...PRESETS.velo32Enve, ...d.b };
      etat.sansReference = !!d.sansReference;
      etat.cycliste = { ...CYCLISTE_DEFAUT, ...d.cycliste };
      const mis = mettreAJourVelos(d);
      if (mis.length) {
        const note = $('#note-maj');
        note.hidden = false;
        note.textContent = `Ton lien datait d'une version précédente : ${mis.join(' et ')} ${mis.length > 1 ? 'ont été mis' : 'a été mis'} à jour avec les dernières cotes. Tes mesures sont conservées.`;
      }
    } catch (e) { /* lien invalide : on garde les valeurs par défaut */ }
  }

  function annoncer(t) {
    const s = $('#statut');
    s.textContent = t;
    setTimeout(() => { s.textContent = ''; }, 3000);
  }

  function brancherActions() {
    $('#btn-partager').addEventListener('click', async () => {
      const url = `${location.origin}${location.pathname}#${encoder()}`;
      try { await navigator.clipboard.writeText(url); annoncer('Lien copié.'); }
      catch (e) { prompt('Copie ce lien :', url); }
    });
    $('#btn-exporter').addEventListener('click', () => {
      const blob = new Blob([JSON.stringify(etat, null, 2)], { type: 'application/json' });
      const a = document.createElement('a');
      a.href = URL.createObjectURL(blob);
      a.download = 'geometries.json';
      a.click();
      URL.revokeObjectURL(a.href);
    });
    $('#btn-png').addEventListener('click', () => exporterPng().catch(() => annoncer('Export PNG impossible.')));
    $('#btn-importer').addEventListener('click', () => $('#fichier').click());
    $('#fichier').addEventListener('change', async (e) => {
      const f = e.target.files[0];
      if (!f) return;
      try {
        const d = JSON.parse(await f.text());
        if (!d.a || !d.b) throw new Error();
        etat.a = { ...PRESETS.bootzipper, ...d.a };
        etat.b = { ...PRESETS.velo32, ...d.b };
        etat.sansReference = !!d.sansReference;
        etat.cycliste = { ...CYCLISTE_DEFAUT, ...d.cycliste };
        rafraichir(true);
        annoncer('Fichier importé.');
      } catch (err) { annoncer('Fichier invalide.'); }
      e.target.value = '';
    });
  }

  // ---------- Fourche (mon projet) ----------
  const CHAMPS_FOURCHE = { douille: 'longueurDouille', stack: 'stack' };

  function brancherFourche() {
    const modele = $('#fourche-modele');
    modele.innerHTML = '<option value="">Sur mesure (axe-couronne calculé)</option>' +
      Object.entries(FOURCHES).map(([k, f]) => `<option value="${k}">${echapper(f.nom)}</option>`).join('');
    modele.addEventListener('change', () => {
      const avait = FOURCHES[etat.b.fourche];
      // On mémorise les cotes d'avant la fourche pour pouvoir les rendre
      if (!avait && modele.value) {
        etat.b.avantFourche = { stack: etat.b.stack, longueurDouille: etat.b.longueurDouille, offsetFourche: etat.b.offsetFourche };
      }
      if (!modele.value && etat.b.avantFourche) {
        Object.assign(etat.b, etat.b.avantFourche);
        delete etat.b.avantFourche;
      }
      etat.b.fourche = modele.value || undefined;
      etat.b.adaptationFourche ||= 'douille';
      rafraichir(true);
    });
    $('#fourche-offset').addEventListener('change', (e) => {
      etat.b.offsetFourche = +e.target.value;
      rafraichir(true);
    });
    document.querySelectorAll('input[name="adaptation"]').forEach((r) => r.addEventListener('change', () => {
      etat.b.adaptationFourche = r.value;
      // La cote gardée reprend sa valeur d'avant la fourche
      const garde = r.value === 'stack' ? 'longueurDouille' : 'stack';
      if (etat.b.avantFourche) etat.b[garde] = etat.b.avantFourche[garde];
      rafraichir(true);
    }));
  }

  /** Applique la fourche choisie à mon projet et met à jour les champs qu'elle impose. */
  function appliquerFourche() {
    if (FOURCHES[etat.b.fourche]) Object.assign(etat.b, ajusterPourFourche(etat.b));
    const f = FOURCHES[etat.b.fourche];
    const imposes = f ? ['offsetFourche', CHAMPS_FOURCHE[etat.b.adaptationFourche || 'douille']] : [];
    for (const cle of ['offsetFourche', 'longueurDouille', 'stack']) {
      const el = document.querySelector(`#saisie input[data-geo="b"][data-cle="${cle}"]`);
      const impose = imposes.includes(cle);
      el.readOnly = impose;
      el.classList.toggle('impose', impose);
      el.title = impose ? `Imposé par la fourche ${f.nom}` : '';
      if (impose && document.activeElement !== el) el.value = +etat.b[cle].toFixed(1);
    }
  }

  function afficherFourche(rb) {
    const f = FOURCHES[etat.b.fourche];
    $('#fourche-modele').value = f ? etat.b.fourche : '';
    $('#bloc-offset').hidden = !f;
    $('#bloc-adaptation').hidden = !f;
    const c = rb.cotes;
    if (!f) {
      $('#fiche-fourche').innerHTML = `<div><dt>Axe-couronne nécessaire</dt><dd>${c.axeCouronne.toFixed(0)} mm</dd></div>` +
        `<div><dt>Offset</dt><dd>${etat.b.offsetFourche} mm</dd></div><div><dt>Trail</dt><dd>${c.trail.toFixed(0)} mm</dd></div>`;
      $('#bilan-fourche').className = 'bilan';
      $('#bilan-fourche').textContent = 'Fourche sur mesure : son axe-couronne est calculé pour que le vélo soit à plat. Choisis un modèle pour monter une fourche existante.';
      return;
    }
    $('#fourche-offset').innerHTML = Object.keys(f.axeCouronne)
      .map((o) => `<option value="${o}">${o} mm (axe-couronne ${f.axeCouronne[o]} mm)</option>`).join('');
    $('#fourche-offset').value = String(etat.b.offsetFourche);
    document.querySelector(`input[name="adaptation"][value="${etat.b.adaptationFourche || 'douille'}"]`).checked = true;
    const marge = c.margeRoueFourche;
    $('#fiche-fourche').innerHTML = [
      ['Fourche', `${echapper(f.nom)} — ${echapper(f.details)}`],
      ['Axe-couronne', `${f.axeCouronne[etat.b.offsetFourche]} mm`],
      ['Pneu maximal', f.pneuMaxNom],
      ['Trail obtenu', `${c.trail.toFixed(0)} mm`],
      ['Longueur de douille', `${etat.b.longueurDouille.toFixed(0)} mm${etat.b.adaptationFourche !== 'stack' ? ' (adaptée)' : ''}`],
      ['Stack', `${etat.b.stack.toFixed(0)} mm${etat.b.adaptationFourche === 'stack' ? ' (adapté)' : ''}`],
      ['Source', echapper(f.source)],
    ].map(([t, d]) => `<div><dt>${t}</dt><dd>${d}</dd></div>`).join('');
    const horsSpec = marge < -0.5;
    const douilleCourte = etat.b.longueurDouille < DOUILLE_MINI;
    const bilan = $('#bilan-fourche');
    if (douilleCourte) {
      bilan.className = 'bilan bilan-ko';
      bilan.innerHTML = `<span aria-hidden="true">✗</span> La douille de ${etat.b.longueurDouille.toFixed(0)} mm est trop courte (≥ ${DOUILLE_MINI} mm conseillé) : adapte plutôt le stack, ou monte-le.` +
        (horsSpec ? ` La roue dépasse aussi de ${Math.round(-2 * marge)} mm la limite annoncée (${f.pneuMaxNom}).` : '');
    } else if (horsSpec) {
      bilan.className = 'bilan bilan-attention';
      bilan.innerHTML = `<span aria-hidden="true">⚠</span> Géométrie adaptée à la fourche. Montage <strong>hors spécification</strong> : la roue (${Math.round(2 * c.rayonRoue)} mm) dépasse de ${Math.round(-2 * marge)} mm le plus gros pneu annoncé (${f.pneuMaxNom}, ≈ ${Math.round(2 * (c.rayonRoue + marge))} mm). Vérifie le passage sous la couronne sur la fourche, avec ton pneu monté et gonflé.`;
    } else {
      bilan.className = 'bilan bilan-ok';
      bilan.innerHTML = `<span aria-hidden="true">✓</span> La fourche se monte : roue dans la limite du fabricant, géométrie adaptée.`;
    }
  }

  // ---------- Cycliste ----------
  const MESURES_CM = ['taille', 'entrejambe', 'buste', 'bras'];
  const LIMITES_CM = { taille: [120, 220], entrejambe: [50, 110], buste: [40, 90], bras: [40, 90] };

  function brancherCycliste() {
    $('#pointure').addEventListener('input', (e) => {
      const v = parseFloat(e.target.value);
      if (v >= 30 && v <= 55) { etat.cycliste.pointure = v; rafraichir(false); majPlaceholderChaussure(); }
    });
    $('#chaussure').addEventListener('input', (e) => {
      const v = parseFloat(e.target.value);
      etat.cycliste.longueurChaussure = v >= 200 && v <= 400 ? v : null;
      rafraichir(false);
    });
    for (const cle of MESURES_CM) {
      $(`#${cle}`).addEventListener('input', (e) => {
        const v = parseFloat(e.target.value);
        const [min, max] = LIMITES_CM[cle];
        etat.cycliste[cle] = v >= min && v <= max ? v * 10 : null;
        majPlaceholdersMesures();
        rafraichir(false);
      });
    }
  }
  const majPlaceholderChaussure = () => {
    $('#chaussure').placeholder = `auto ≈ ${Math.round(longueurChaussureEstimee(etat.cycliste.pointure))}`;
  };
  /** Les mesures vides affichent leur estimation d'après la taille. */
  function majPlaceholdersMesures() {
    const m = morphologie(etat.cycliste);
    for (const cle of ['entrejambe', 'buste', 'bras']) {
      $(`#${cle}`).placeholder = m.estimes.includes(cle) ? `≈ ${(m[cle] / 10).toFixed(0)} (estimé)` : '';
    }
  }

  /** Cycliste utilisé pour les calculs : entrejambe estimé d'après la taille s'il manque. */
  function cyclisteEffectif() {
    const m = morphologie(etat.cycliste);
    return { ...etat.cycliste, entrejambe: m.entrejambe };
  }

  function afficherCycliste(ra, rb) {
    const m = morphologie(etat.cycliste);
    const est = (cle) => (m.estimes.includes(cle) ? ' <span class="note">(estimé)</span>' : '');
    const lignes = [];
    const cellule = (r, f) => `<td>${f(r)}</td>`;
    const ligne = (titre, f) => `<tr><th scope="row">${titre}</th>${cellule(ra, f)}${cellule(rb, f)}</tr>`;
    if (m.hauteurSelleConseillee) {
      const conseil = m.hauteurSelleConseillee;
      lignes.push(ligne(`Hauteur de selle <span class="note">conseillée : ${Math.round(conseil)} mm (0,883 × entrejambe${est('entrejambe') ? ', estimé' : ''})</span>`,
        (r) => { const h = r === ra ? etat.a.hauteurSelle : etat.b.hauteurSelle; const d = h - conseil;
          return `${Math.round(h)} mm <span class="note">${Math.abs(d) < 5 ? '✓' : (d > 0 ? '+' : '−') + Math.round(Math.abs(d))}</span>`; }));
    }
    if (m.hautDuCorps) {
      lignes.push(ligne(`Distance selle → cintre <span class="note">en % de buste + bras (${Math.round(m.hautDuCorps)} mm${m.estimes.some((c) => c !== 'entrejambe') ? ', estimé' : ''})</span>`,
        (r) => `${Math.round(r.cotes.distanceSelleCintre)} mm <span class="note">${Math.round((100 * r.cotes.distanceSelleCintre) / m.hautDuCorps)} %</span>`));
    }
    lignes.push(ligne(`Enjambement <span class="note">marge sous l'entrejambe chaussé${est('entrejambe')}</span>`,
      (r) => (Number.isFinite(r.cotes.margeEnjambement)
        ? `${r.cotes.margeEnjambement < 0 ? '⚠ ' : ''}${Math.round(r.cotes.margeEnjambement)} mm` : '—')));
    lignes.push(ligne('Orteils ↔ pneu avant <span class="note">marge en braquant</span>',
      (r) => `${r.cotes.margeOrteils < 0 ? '⚠ ' : ''}${Math.round(r.cotes.margeOrteils)} mm`));
    $('#bilan-cycliste tbody').innerHTML = lignes.join('');
  }

  // ---------- Pattes arrière (mon projet) ----------
  function brancherPattes() {
    for (const [cle, def] of Object.entries(PATTES)) $(`#aide-${cle}`).textContent = def.details;
    document.querySelectorAll('input[name="pattes"]').forEach((r) => r.addEventListener('change', () => {
      etat.b.pattes = r.value;
      if (r.value === 'coulissante') {
        etat.b.courseCoulissante ??= COURSE_COULISSANTE_DEFAUT;
        etat.b.positionPattes ??= 0;
      }
      rafraichir(true);
    }));
    $('#course-pattes').addEventListener('change', (e) => {
      const v = parseFloat(e.target.value);
      if (v >= 5 && v <= 40) {
        etat.b.courseCoulissante = v;
        etat.b.positionPattes = Math.min(etat.b.positionPattes || 0, v);
        rafraichir(true);
      }
    });
    $('#position-pattes').addEventListener('input', (e) => {
      etat.b.positionPattes = +e.target.value;
      rafraichir(false);
    });
  }

  function afficherPattes(rb) {
    const type = etat.b.pattes || 'fixe-udh';
    document.querySelector(`input[name="pattes"][value="${type}"]`).checked = true;
    const coulissante = type === 'coulissante';
    $('#reglage-coulissant').hidden = !coulissante;
    const bilan = $('#bilan-pattes');
    if (!coulissante) {
      bilan.className = 'bilan';
      bilan.innerHTML = `${PATTES[type].nom} : bases de <strong>${Math.round(etat.b.bases)} mm</strong>, empattement de ${Math.round(rb.cotes.empattement)} mm.`;
      return;
    }
    const course = etat.b.courseCoulissante ?? COURSE_COULISSANTE_DEFAUT;
    const pos = Math.min(etat.b.positionPattes || 0, course);
    $('#course-pattes').value = course;
    const curseur = $('#position-pattes');
    curseur.max = course;
    curseur.value = pos;
    curseur.setAttribute('aria-valuetext', `${pos} millimètres vers l'arrière`);
    $('#position-pattes-valeur').textContent = pos;
    // Les deux extrémités du réglage
    const cyc = cyclisteEffectif();
    const court = calculer({ ...etat.b, positionPattes: 0 }, cyc).cotes;
    const long = calculer({ ...etat.b, positionPattes: course }, cyc).cotes;
    const problemes = [];
    if (court.jeuArriereTubeSelle < etat.b.jeuPneuMini) problemes.push(`en position courte, le pneu passe à ${Math.round(court.jeuArriereTubeSelle)} mm du tube de selle`);
    const dessusCourt = vueDessus({ ...etat.b, positionPattes: 0 });
    if (dessusCourt.problemes.length) problemes.push('en position courte, la vue de dessus signale un problème (voir ci-dessous)');
    bilan.className = `bilan ${problemes.length ? 'bilan-ko' : 'bilan-ok'}`;
    bilan.innerHTML = `<span aria-hidden="true">${problemes.length ? '✗' : '✓'}</span> Bases réglables de <strong>${Math.round(etat.b.bases)} à ${Math.round(etat.b.bases + course)} mm</strong> ` +
      `(empattement ${Math.round(court.empattement)} à ${Math.round(long.empattement)} mm). Position actuelle : ${Math.round(etat.b.bases + pos)} mm.` +
      (problemes.length ? `<br>Attention : ${problemes.join(' ; ')}.` : ' La roue passe sur toute la course.');
  }

  // ---------- Vue de dessus des bases (mon projet) ----------
  function brancherVueDessus() {
    $('#vd-moyeu').innerHTML = Object.entries(MOYEUX).map(([k, n]) => `<option value="${k}">${n}</option>`).join('');
    $('#vd-boitier').innerHTML = Object.entries(BOITIERS).map(([k, n]) => `<option value="${k}">${n}</option>`).join('');
    document.querySelectorAll('[data-vd]').forEach((el) => el.addEventListener('change', () => {
      const cle = el.dataset.vd;
      const v = el.tagName === 'SELECT' && cle === 'formeBases' ? el.value : parseFloat(el.value);
      if (cle !== 'formeBases' && !Number.isFinite(v)) return;
      etat.b[cle] = v;
      // Super Boost : ligne de chaîne plus large par défaut
      if (cle === 'moyeu' && etat.b.ligneChaine === undefined) etat.b.ligneChaine = v === 157 ? 56.5 : 52;
      rafraichir(true);
    }));
  }

  function afficherVueDessus() {
    const v = vueDessus(etat.b);
    const r = v.reglages;
    for (const el of document.querySelectorAll('[data-vd]')) {
      if (document.activeElement !== el) el.value = String(r[el.dataset.vd]);
    }
    $('#bloc-yoke').hidden = r.formeBases !== 'yoke';

    // Dessin : x = depuis le boîtier vers l'arrière (à gauche à l'écran, comme le schéma),
    // y = latéral, côté transmission en bas
    const X = (x) => -x;
    const xMin = -(v.L + 70), xMax = 95, yMax = 95;
    const pneu = [];
    for (let i = 0; i <= 120; i++) {
      const x = v.L - v.R + (2 * v.R * i) / 120;
      if (x > v.L + 70) break;
      pneu.push([x, v.demiPneu(Math.min(x, 2 * v.L - x))]);
    }
    const contourPneu = pneu.map(([x, h]) => `${X(x)},${-h}`).concat(pneu.slice().reverse().map(([x, h]) => `${X(x)},${h}`)).join(' ');
    const base = (signe) => v.profil.map((q) => `${X(q.x)},${signe * q.interieur}`)
      .concat(v.profil.slice().reverse().map((q) => `${X(q.x)},${signe * q.exterieur}`)).join(' ');
    const marques = [];
    if (v.jeuPneu < 5) marques.push(`<circle class="contact" cx="${X(v.xJeuPneu)}" cy="${v.profil.find((q) => q.x >= v.xJeuPneu).interieur}" r="9"/>`);
    if (v.jeuPlateau < 3) marques.push(`<circle class="contact" cx="${X(v.xJeuPlateau)}" cy="${v.ligneChaine - 1.5}" r="9"/>`);
    $('#dessin-dessus').innerHTML = `
      <svg viewBox="${xMin} ${-yMax} ${xMax - xMin} ${2 * yMax}" role="img" aria-labelledby="dessus-titre">
        <title id="dessus-titre">Vue de dessus des bases, du pneu et du plateau de mon projet</title>
        <line class="axe" x1="${xMin}" y1="0" x2="${xMax}" y2="0"/>
        <polygon class="pneu" points="${contourPneu}"/>
        <rect class="boite" x="-21" y="${-v.largeurBoitier / 2}" width="42" height="${v.largeurBoitier}" rx="4"/>
        <polygon class="base" points="${base(-1)}"/>
        <polygon class="base" points="${base(1)}"/>
        <rect class="moyeu" x="${X(v.L) - 6}" y="${-v.yPatte - 6}" width="12" height="6"/>
        <rect class="moyeu" x="${X(v.L) - 6}" y="${v.yPatte}" width="12" height="6"/>
        <line class="plateau" x1="${-v.rayonPlateau}" y1="${v.ligneChaine}" x2="${v.rayonPlateau}" y2="${v.ligneChaine}"/>
        ${marques.join('')}
        <text x="${X(v.L) + 8}" y="${-v.yPatte - 10}" font-size="11">pattes (${r.moyeu})</text>
        <text x="${-v.rayonPlateau}" y="${v.ligneChaine + 16}" font-size="11">plateau ${r.dentsPlateau} dents</text>
        <text x="${X(v.L - v.R / 2)}" y="-4" font-size="11" text-anchor="middle">pneu ${Math.round(v.largeurPneu)} mm</text>
        <text x="-20" y="${-v.largeurBoitier / 2 - 8}" font-size="11">boîtier</text>
      </svg>`;

    const bilan = $('#bilan-dessus');
    const lignes = [
      `Jeu pneu ↔ bases : <strong>${v.jeuPneu.toFixed(0)} mm</strong> de chaque côté (5 mm conseillés) — écartement intérieur nécessaire : ${Math.ceil(v.ecartementNecessaire)} mm.`,
      `Jeu plateau ↔ base : <strong>${v.jeuPlateau.toFixed(0)} mm</strong> (3 mm conseillés).`,
      `Place pour la base côté plateau, entre pneu et plateau : <strong>${Math.max(v.placeBase, 0).toFixed(0)} mm</strong> (base actuelle : ${r.diametreBases} mm).`,
    ];
    bilan.className = `bilan ${v.problemes.length ? 'bilan-ko' : 'bilan-ok'}`;
    bilan.innerHTML = (v.problemes.length
      ? `<span aria-hidden="true">✗</span> ${v.problemes.length > 1 ? 'Problèmes' : 'Problème'} :<ul>${v.problemes.map((t) => `<li>${t}</li>`).join('')}</ul>`
      : '<span aria-hidden="true">✓</span> Le pneu et le plateau passent.<br>') + lignes.join('<br>');
  }

  // ---------- Roues 29 / 32 (mon projet) ----------
  const JANTE_29 = 622;
  const JANTE_32 = 686;

  function brancherRoues() {
    $('#bascule-29').addEventListener('click', () => {
      const vers29 = etat.b.jante !== JANTE_29;
      // Même cadre, même fourche : on ne change que la jante, le pneu garde sa largeur
      etat.b.jante = vers29 ? JANTE_29 : JANTE_32;
      if (etat.b.largeurPneu) etat.b.diametreRoue = Math.round(diametreExterieurMm(etat.b.jante, etat.b.largeurPneu));
      rafraichir(true);
    });
  }

  function afficherRoues(rb) {
    const en29 = etat.b.jante === JANTE_29;
    $('#bascule-29').setAttribute('aria-checked', String(en29));
    const zone = $('#bilan-roues');
    if (!en29) {
      zone.className = 'bilan';
      zone.innerHTML = `Roues de ${etat.b.jante === JANTE_32 ? '32"' : 'taille personnalisée'} : ${Math.round(etat.b.diametreRoue)} mm de diamètre.`;
      return;
    }
    // Comparaison avec le même vélo en 32"
    const en32 = { ...etat.b, jante: JANTE_32, diametreRoue: Math.round(diametreExterieurMm(JANTE_32, etat.b.largeurPneu)) };
    const r32 = calculer(en32, cyclisteEffectif());
    const c = rb.cotes;
    const baisse = r32.cotes.hauteurBoitier - c.hauteurBoitier;
    const problemes = [];
    if (c.hauteurBoitier < HAUTEUR_BOITIER_MINI) {
      const diametreUtile = 2 * (HAUTEUR_BOITIER_MINI + etat.b.dropBoitier);
      const largeur = (diametreUtile - JANTE_29) / 2 / 25.4;
      problemes.push(`<strong>Boîtier trop bas : ${Math.round(c.hauteurBoitier)} mm du sol</strong> (${HAUTEUR_BOITIER_MINI} mm minimum conseillé). ` +
        `Le cadre a été dessiné pour du 32" : en 29", tout le vélo descend de ${Math.round(baisse)} mm et les pédales risquent de taper. ` +
        `Solutions : un pneu d'au moins ${largeur.toFixed(1)}" (29 × ${largeur.toFixed(1)}), des manivelles plus courtes, ou un cadre avec moins de drop (${Math.round(etat.b.dropBoitier - (HAUTEUR_BOITIER_MINI - c.hauteurBoitier))} mm au lieu de ${etat.b.dropBoitier}).`);
    }
    if (c.trail < 70) problemes.push(`Trail faible (${Math.round(c.trail)} mm) : direction nerveuse, peut sembler instable à haute vitesse.`);
    if (c.gardePedale < 100) problemes.push(`Garde au sol des pédales de ${Math.round(c.gardePedale)} mm seulement.`);
    for (const a of rb.alertes) if (!a.startsWith('Boîtier très bas')) problemes.push(a);
    const infos = [
      `trail ${Math.round(r32.cotes.trail)} → ${Math.round(c.trail)} mm`,
      `jeu pneu ↔ tube de selle ${Math.round(r32.cotes.jeuArriereTubeSelle)} → ${Math.round(c.jeuArriereTubeSelle)} mm`,
      `marge orteils ${Math.round(r32.cotes.margeOrteils)} → ${Math.round(c.margeOrteils)} mm`,
      `tube horizontal ${Math.round(r32.cotes.enjambement)} → ${Math.round(c.enjambement)} mm du sol`,
    ];
    zone.className = `bilan ${problemes.length ? 'bilan-ko' : 'bilan-ok'}`;
    zone.innerHTML = (problemes.length
      ? `<span aria-hidden="true">✗</span> En 29", il y a ${problemes.length > 1 ? 'des problèmes' : 'un problème'} :<ul>${problemes.map((t) => `<li>${t}</li>`).join('')}</ul>`
      : '<span aria-hidden="true">✓</span> Le vélo fonctionne en 29".') +
      `<p class="aide">Par rapport au 32" (${Math.round(r32.cotes.rayonRoue * 2)} → ${Math.round(c.rayonRoue * 2)} mm de roue) : ${infos.join(' ; ')}.</p>`;
  }

  // ---------- Dégager la roue arrière (mon projet) ----------
  const REGLAGES = {
    bases: { pas: 5, min: 350, max: 600 },
    angleSelle: { pas: 0.5, min: 65, max: 80 },
    partieDroiteTubeSelle: { pas: 10, min: 50, max: 400 },
    longueurTubeSelle: { pas: 10, min: 300, max: 650 },
    jonctionTubeHorizontal: { pas: 10, min: 250, max: 650 },
  };

  function brancherDegagement() {
    const fleche = $('#fleche');
    fleche.addEventListener('input', () => {
      etat.b.flecheCintrage = +fleche.value;
      rafraichir(true);
    });
    document.querySelectorAll('.stepper').forEach((bloc) => {
      const cle = bloc.dataset.cle;
      const { pas, min, max } = REGLAGES[cle];
      const champ = bloc.querySelector('input');
      const fixer = (v) => {
        if (!Number.isFinite(v)) return;
        etat.b[cle] = Math.min(max, Math.max(min, Math.round(v / pas) * pas));
        rafraichir(true);
      };
      const actuel = () => etat.b[cle] ?? (cle === 'jonctionTubeHorizontal' ? etat.b.longueurTubeSelle : 0);
      bloc.querySelector('.moins').addEventListener('click', () => fixer(actuel() - pas));
      bloc.querySelector('.plus').addEventListener('click', () => fixer(actuel() + pas));
      champ.addEventListener('change', () => fixer(parseFloat(champ.value)));
    });
  }

  function afficherDegagement(rb) {
    const f = etat.b.flecheCintrage || 0;
    $('#fleche').value = f;
    $('#fleche').setAttribute('aria-valuetext', `${f} millimètres`);
    $('#fleche-valeur').textContent = f;
    $('#stepper-bases').value = +etat.b.bases.toFixed(1);
    $('#stepper-angleSelle').value = +etat.b.angleSelle.toFixed(2);
    $('#stepper-partieDroiteTubeSelle').value = Math.round(rb.cotes.partieDroite);
    $('#stepper-longueurTubeSelle').value = +etat.b.longueurTubeSelle.toFixed(1);
    $('#stepper-jonctionTubeHorizontal').value = Math.round(rb.cotes.jonctionTubeHorizontal);
    const c = rb.cotes;
    const ok = c.jeuArriereTubeSelle >= etat.b.jeuPneuMini;
    const pistes = [];
    if (!ok && Number.isFinite(c.flecheMinimale)) pistes.push(`une courbure d'au moins <strong>${Math.ceil(c.flecheMinimale)} mm</strong>`);
    if (!ok && !Number.isFinite(c.flecheMinimale)) {
      pistes.push(`des bases d'au moins <strong>${Math.ceil(c.basesMinimalesAvecCourbe)} mm</strong> avec la courbure (aucune courbure ne suffit : le pneu touche la partie droite)`);
      pistes.push('un tube de selle plus long, pour monter la partie droite au-dessus du pneu');
    }
    if (!ok && Number.isFinite(c.basesMinimalesTubeDroit)) pistes.push(`des bases d'au moins <strong>${Math.ceil(c.basesMinimalesTubeDroit)} mm</strong> avec un tube droit`);
    const tigeOk = c.partieDroite >= Geometrie.INSERTION_MINI_TIGE;
    const enjambementOk = !(c.margeEnjambement < 0);
    $('#bilan-degagement').className = `bilan ${ok && tigeOk && enjambementOk ? 'bilan-ok' : 'bilan-ko'}`;
    $('#bilan-degagement').innerHTML =
      `<span aria-hidden="true">${ok ? '✓' : '✗'}</span> Jeu pneu ↔ tube de selle : <strong>${c.jeuArriereTubeSelle.toFixed(0)} mm</strong> ` +
      `(minimum souhaité ${etat.b.jeuPneuMini} mm)` +
      (ok ? ' — la roue passe.' : ` — il faut ${pistes.join(', ou ')}.`) +
      (etat.b.flecheCintrage > 0
        ? `<br><span aria-hidden="true">${c.rayonCintrage >= Geometrie.RAYON_CINTRAGE_CONSEILLE ? '✓' : '⚠'}</span> Cintrage : rayon de <strong>${Math.round(c.rayonCintrage)} mm</strong>` +
          (c.rayonCintrage >= Geometrie.RAYON_CINTRAGE_CONSEILLE ? ' — courbe douce, facile à cintrer.' : ` — serré, ${ Geometrie.RAYON_CINTRAGE_CONSEILLE } mm conseillés : allonge le tube de selle ou réduis la courbure.`)
        : '') +
      (Number.isFinite(c.margeEnjambement)
        ? `<br><span aria-hidden="true">${c.margeEnjambement >= 25 ? '✓' : c.margeEnjambement >= 0 ? '⚠' : '✗'}</span> Enjambement : tube horizontal à <strong>${Math.round(c.enjambement)} mm</strong>, ` +
          (c.margeEnjambement >= 0 ? `${Math.round(c.margeEnjambement)} mm sous ton entrejambe chaussé.` : `${Math.round(-c.margeEnjambement)} mm au-dessus de ton entrejambe chaussé : baisse la jonction du tube horizontal.`)
        : `<br>Enjambement : tube horizontal à ${Math.round(c.enjambement)} mm du sol (renseigne ton entrejambe ou ta taille dans « Le cycliste », en bas de page, pour le vérifier).`) +
      `<br><span aria-hidden="true">${tigeOk ? '✓' : '✗'}</span> Tige de selle droite : ` +
      (tigeOk
        ? `une tige de <strong>${Math.ceil(c.tigeMini)} à ${Math.floor(c.tigeMaxi)} mm</strong> de long (enfoncée de ${Geometrie.INSERTION_MINI_TIGE} à ${Math.round(c.partieDroite)} mm, selle à ${etat.b.hauteurSelle} mm).`
        : `la partie droite de ${Math.round(c.partieDroite)} mm est trop courte, il en faut au moins ${Geometrie.INSERTION_MINI_TIGE} mm.`);
  }

  // ---------- Commandes texte ----------
  const historique = [];

  function brancherCommandes() {
    const champ = $('#champ-commandes');
    const journal = $('#journal');
    const annuler = $('#btn-annuler');

    $('#exemples').innerHTML = window.Commandes.EXEMPLES
      .map((ex) => `<li><button type="button" class="exemple">${ex}</button></li>`).join('');
    $('#exemples').addEventListener('click', (e) => {
      if (!e.target.classList.contains('exemple')) return;
      champ.value = (champ.value.trim() ? champ.value.trimEnd() + '\n' : '') + e.target.textContent;
      champ.focus();
    });

    const executer = () => {
      const texte = champ.value;
      if (!texte.trim()) return;
      const r = window.Commandes.appliquer(texte, etat);
      if (r.modifie) {
        historique.push(structuredClone({ a: etat.a, b: etat.b, cycliste: etat.cycliste }));
        etat.a = r.etat.a;
        etat.b = r.etat.b;
        etat.cycliste = r.etat.cycliste;
        rafraichir(true);
        annuler.disabled = false;
      }
      journal.innerHTML = r.comptesRendus.map((c) =>
        `<li class="${c.ok ? 'ok' : 'erreur'}"><span aria-hidden="true">${c.ok ? '✓' : '✗'}</span>
          <span class="visuellement-cache">${c.ok ? 'Appliqué :' : 'Non compris :'}</span> ${echapper(c.texte)}</li>`).join('');
      // On garde dans le champ seulement les lignes non comprises, pour les corriger
      champ.value = r.comptesRendus.filter((c) => !c.ok).map((c) => c.ligne).join('\n');
    };

    $('#form-commandes').addEventListener('submit', (e) => { e.preventDefault(); executer(); });
    champ.addEventListener('keydown', (e) => {
      if (e.key === 'Enter' && (e.ctrlKey || e.metaKey)) { e.preventDefault(); executer(); }
    });
    annuler.addEventListener('click', () => {
      const precedent = historique.pop();
      if (!precedent) return;
      etat.a = precedent.a;
      etat.b = precedent.b;
      etat.cycliste = precedent.cycliste;
      rafraichir(true);
      annuler.disabled = historique.length === 0;
      journal.innerHTML = '<li class="ok">Dernière modification annulée.</li>';
    });
  }

  /** Clé du vélo de référence dont les cotes sont identiques, ou '' si personnalisé. */
  function referenceDe(geo) {
    const cles = CHAMPS.filter((c) => c.length > 1).map((c) => c[0]).concat('flecheCintrage', 'partieDroiteTubeSelle', 'jonctionTubeHorizontal',
      'pattes', 'positionPattes', 'courseCoulissante', ...Object.keys(VUE_DESSUS_DEFAUT));
    const trouve = Object.entries(PRESETS).find(([, p]) =>
      cles.every((k) => (p[k] ?? null) === (geo[k] ?? null) || Math.abs(p[k] - geo[k]) < 1e-9));
    return trouve ? trouve[0] : '';
  }

  // ---------- Boucle ----------
  function rafraichir(remplir) {
    if (remplir) remplirFormulaire();
    appliquerFourche();
    const cyc = cyclisteEffectif();
    const ra = calculer(etat.a, cyc);
    const rb = calculer(etat.b, cyc);
    $('#titre-a').textContent = etat.a.nom || 'A';
    $('#titre-b').textContent = etat.b.nom || 'B';
    // La liste affiche le vélo de référence tant que ses cotes n'ont pas été modifiées
    $('#preset-a').value = etat.sansReference ? 'aucune' : referenceDe(etat.a);
    $('#preset-b').value = referenceDe(etat.b);
    document.body.classList.toggle('sans-reference', !!etat.sansReference);
    document.querySelectorAll('.nom-a').forEach((e) => { e.textContent = etat.a.nom || 'A'; });
    document.querySelectorAll('.nom-b').forEach((e) => { e.textContent = etat.b.nom || 'B'; });
    afficherResultats(ra, rb);
    afficherDegagement(rb);
    afficherFourche(rb);
    afficherRoues(rb);
    afficherPattes(rb);
    afficherVueDessus();
    afficherCycliste(ra, rb);
    afficherSchema(ra, rb);
    history.replaceState(null, '', `#${encoder()}`);
  }

  lireLien();
  construireFormulaire();
  brancherActions();
  brancherCommandes();
  brancherDegagement();
  brancherCycliste();
  brancherFourche();
  brancherRoues();
  brancherPattes();
  brancherVueDessus();
  rafraichir(true);
})();
