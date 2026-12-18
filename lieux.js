// Écoles, commerces alimentaires, stations-service et bornes : points sur la carte, nombre par commune ou quartier, fiches, fenêtres de quartier.
// Données : scripts/maj_lieux.py (ecoles.json, commerces.json), rafraîchies chaque mois dans le dépôt du site.
const places = {};
const PLACE_SETS = ['ecoles', 'commerces', 'stations'];
const placesReady = Promise.all(PLACE_SETS.map((name) => getJson(`${name}.json`).then((d) => { places[name] = d; })))
  .catch(console.error);

// Colonnes des décomptes : [total, …] dans l'ordre de maj_lieux.py
const PLACE_KINDS = {
  ecoles: ['all', 'mat', 'pri', 'sec', 'sup'],
  commerces: ['all', 'super', 'conv', 'bakery', 'butcher', 'green'],
  stations: ['all', 'fuel', 'charge'],
};
const PLACE_COLORS = { ecoles: ['#7c3aed', '#f59e0b', '#2563eb', '#059669', '#dc2626'], commerces: ['#374151', '#dc2626', '#2563eb', '#d97706', '#9d174d', '#15803d'], stations: ['#374151', '#ea580c', '#16a34a'] };
const placeLabel = (name, kind) => t(`place_${name}_${kind}`);
const placeCounts = (name, level, code) => {
  const d = places[name];
  if (!d) return null;
  return level === 'region' ? d.region : d[level]?.[String(code)] || null;
};
const placeDate = (name) => (places[name] ? new Date(places[name].maj).toLocaleDateString(LOCALES[lang], { day: 'numeric', month: 'long', year: 'numeric' }) : '');
const escapeHtml = (s) => String(s).replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);

// Fiche de commune : nombre par catégorie, avec le total de la Région
function placesHtml(code) {
  return PLACE_SETS.map((name) => {
    const counts = placeCounts(name, 'communes', code);
    if (!counts) return '';
    const region = places[name].region;
    return `<table class="housing"><tr><th></th><th>${t('housingCount')}</th><th class="ref">${t('regionColumn')}</th></tr>`
      + `<tr class="group"><th colspan="3">${t(`${name}Title`)}</th></tr>`
      + PLACE_KINDS[name].map((kind, i) => `<tr><th scope="row">${placeLabel(name, kind)}</th><td>${number(counts[i])}</td><td class="ref">${number(region[i])}</td></tr>`).join('')
      + `</table><p class="note">${t(name === 'ecoles' ? 'ecolesCardSource' : 'commercesSource')} ${placeDate(name)}.</p>`;
  }).join('');
}

// Fenêtre d'un quartier : deux lignes
function placeLines(code) {
  return PLACE_SETS.map((name) => {
    const counts = placeCounts(name, 'quartiers', code);
    if (!counts) return '';
    const detail = PLACE_KINDS[name].slice(1).map((kind, i) => (counts[i + 1] ? `${placeLabel(name, kind).toLowerCase()} : ${number(counts[i + 1])}` : '')).filter(Boolean).join(', ');
    return `${t(`${name}Title`)} : ${number(counts[0])}${detail ? ` (${detail})` : ''}<br>`;
  }).join('');
}

// ---- Points --------------------------------------------------------------------------------------
// ecoles : [lon, lat, nom, niveaux (bits), langue, spécialisé, adresse] ; commerces : [lon, lat, nom, type, adresse]
function placePopup(name, p) {
  if (name === 'stations') {
    const kind = placeLabel(name, PLACE_KINDS.stations[p[3] + 1]);
    const detail = p[5] ? `<br>${t(p[3] ? 'stationsSpaces' : 'stationsFuels')} : ${escapeHtml(p[5])}` : '';
    return `<b>${escapeHtml(p[2] || kind)}</b><br>${kind}${detail}${p[6] === 'customers' ? `<br>${t('stationsCustomers')}` : ''}`
      + `${p[4] ? `<br>${escapeHtml(p[4])}` : ''}<br><small>${t('commercesSource')} ${placeDate(name)}</small>`;
  }
  if (name === 'commerces') {
    return `<b>${escapeHtml(p[2] || placeLabel(name, PLACE_KINDS.commerces[p[3] + 1]))}</b><br>${placeLabel(name, PLACE_KINDS.commerces[p[3] + 1])}`
      + `${p[4] ? `<br>${escapeHtml(p[4])}` : ''}<br><small>${t('commercesSource')} ${placeDate(name)}</small>`;
  }
  const levels = [1, 2, 4, 8].map((bit, i) => (p[3] & bit ? placeLabel(name, PLACE_KINDS.ecoles[i + 1]) : '')).filter(Boolean).join(', ');
  return `<b>${escapeHtml(p[2])}</b><br>${levels || t('placeLevelUnknown')}${p[4] ? `<br>${t(`placeLang_${p[4]}`)}` : ''}${p[5] ? `<br>${t('placeSpecial')}` : ''}`
    + `${p[6] ? `<br>${escapeHtml(p[6])}` : ''}<br><small>${p[3] === 8 ? t('higherSource') : t('ecolesSource')} ${placeDate(name)}</small>`;
}

PLACE_SETS.forEach((name) => {
  // Ravitaillement : une case par catégorie (comme à Londres) ; écoles et commerces : une case et un filtre
  const boxes = name === 'stations' ? [checkbox('supply-fuel'), checkbox('supply-ev')] : [checkbox(`show-${name}`)];
  const options = document.getElementById(`${name}-options`);
  const select = document.getElementById(`${name}-kind`);
  const legend = document.getElementById(`${name}-legend`);
  const note = document.getElementById(`${name}-date`);
  map.createPane(name).style.zIndex = 420;
  const renderer = L.svg({ pane: name });
  const group = L.layerGroup().addTo(map);
  // Rang (1…n) de la catégorie d'un point, pour le filtre et la couleur (école : son niveau le plus élevé)
  const ranks = (p) => (name !== 'ecoles' ? [p[3] + 1] : [1, 2, 4, 8].map((bit, i) => (p[3] & bit ? i + 1 : 0)).filter(Boolean));

  function fill() {
    const current = select?.value || '0';
    if (select) select.innerHTML = PLACE_KINDS[name].map((kind, i) => `<option value="${i}"${String(i) === current ? ' selected' : ''}>${placeLabel(name, kind)}</option>`).join('');
    legend.innerHTML = PLACE_KINDS[name].slice(1).map((kind, i) => `<span><i class="dot" style="background:${PLACE_COLORS[name][i + 1]}"></i> ${placeLabel(name, kind)}</span>`).join(' ');
    note.textContent = places[name] ? `${t(`${name}Note`)} ${t('placeUpdated')} ${placeDate(name)}.` : '';
  }

  function render() {
    const on = boxes.some((b) => b.checked);
    options.hidden = !on;
    group.clearLayers();
    if (!on || !places[name]) return;
    const chosen = select ? Number(select.value) : 0;
    places[name].points.forEach((p) => {
      const own = ranks(p);
      if (chosen && !own.includes(chosen)) return;
      if (name === 'stations' && !boxes[p[3]].checked) return;
      const rank = chosen || own[own.length - 1] || 0;
      L.circleMarker([p[1], p[0]], { pane: name, renderer, radius: 4.5, color: '#fff', weight: 1, fillColor: PLACE_COLORS[name][rank], fillOpacity: 0.95, bubblingMouseEvents: false })
        .bindPopup(() => placePopup(name, p)).addTo(group);
    });
  }

  boxes.forEach((b) => b.addEventListener('change', render));
  select?.addEventListener('change', render);
  onLanguage(() => { fill(); render(); });
  placesReady.then(() => { fill(); boxes.forEach((b) => { b.disabled = false; }); render(); });
});

// ---- Nombre par commune ou quartier (même couche colorée que le logement) ---------------------------
PLACE_SETS.forEach((name) => {
  const column = (key) => Number(key.split('_')[1]);
  const indicators = Object.fromEntries(PLACE_KINDS[name].map((kind, i) => [`${name}_${i}`, { get year() { return places[name]?.maj.slice(0, 4); } }]));
  choroplethLayer({
    id: `${name}q`, indicators, initial: `${name}_0`, text: (key, v) => (v === null ? '—' : number(v)),
    value: (level, code, key) => placeCounts(name, level, code)?.[column(key)] ?? null,
  });
});
