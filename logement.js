// Logement par commune ou quartier, sur le modèle des cartes de Paris et de Londres : couche de carte, fiches et comparateur.
// Données : scripts/build_logement.py (logement.json). Années : 2021 (recensement), 2025 (logement social), 2001 (jardins).
let housingData;
const housingReady = getJson('logement.json').then((json) => { housingData = json; return json; });
const HOUSING_YEAR = 2021;

// level : communes, quartiers ou region
const housingOf = (level, code) => (level === 'region' ? housingData?.region : housingData?.[level]?.[String(code)]) || null;

const sumOf = (v) => v.reduce((a, b) => a + b, 0);
const share = (part, whole) => (whole > 0 ? (part / whole) * 100 : null);
const knownRooms = (h) => sumOf(h.pieces.slice(0, 9));
// Communes et Région ont les effectifs ; les quartiers n'ont que des parts (fallback = clé du Monitoring)
const fromCounts = (compute, fallback) => (h) => (h.types ? compute(h) : fallback ? h[fallback] : null);
const HOUSING_INDICATORS = {
  flats: { value: fromCounts((h) => share(h.types[1], sumOf(h.types)), 'appartements'), pct: true, year: 2021 },
  houses: { value: fromCounts((h) => share(h.types[0], sumOf(h.types)), 'maisons'), pct: true, year: 2021 },
  owners: { value: fromCounts((h) => share(h.occupation[0], sumOf(h.occupation)), 'proprietaires'), pct: true, year: 2021 },
  tenants: { value: fromCounts((h) => share(h.occupation[1], sumOf(h.occupation)), 'locataires'), pct: true, year: 2021 },
  empty: { value: fromCounts((h) => share(h.occupation[2], sumOf(h.occupation)), 'vides'), pct: true, year: 2021 },
  social: { value: (h) => h.social, digits: 1, year: 2025 },
  garden: { value: (h) => h.jardin, pct: true, year: 2001 },
  // Moyenne estimée : « 9 pièces et plus » compté pour 9
  rooms: { value: fromCounts((h) => (knownRooms(h) ? h.pieces.slice(0, 9).reduce((s, n, i) => s + n * (i + 1), 0) / knownRooms(h) : null)), digits: 1, year: 2021, communesOnly: true },
  big: { value: fromCounts((h) => share(sumOf(h.pieces.slice(4, 9)), sumOf(h.pieces))), pct: true, year: 2021, communesOnly: true },
  oneRoom: { value: fromCounts((h) => share(h.pieces[0], sumOf(h.pieces))), pct: true, year: 2021, communesOnly: true },
  old: { value: fromCounts((h) => share(h.periodes[0], sumOf(h.periodes))), pct: true, year: 2021, communesOnly: true },
  recent: { value: fromCounts((h) => share(h.periodes[4], sumOf(h.periodes))), pct: true, year: 2021, communesOnly: true },
};
const housingValue = (key, h) => (h ? HOUSING_INDICATORS[key].value(h) ?? null : null);
const housingText = (key, v) => {
  if (v === null || v === undefined || Number.isNaN(v)) return '—';
  const ind = HOUSING_INDICATORS[key];
  return ind.pct ? `${number(v, v < 10 ? 1 : 0)} %` : `${key === 'rooms' ? '≈ ' : ''}${number(v, ind.digits)}`;
};

const housingPercent = (v) => (v === null || v === undefined ? '—' : `${number(v, v < 10 ? 1 : 0)} %`);

// Fiche de commune : nombre, part et part de la Région
function housingHtml(h) {
  const ref = housingData?.region;
  if (!h) return `<p class="note">${t('housingNone')}</p>`;
  const block = (title, labels, values, refValues) => `<tr class="group"><th colspan="4">${title}</th></tr>`
    + labels.map((label, i) => `<tr><th scope="row">${label}</th><td>${number(values[i])}</td><td>${housingPercent(share(values[i], sumOf(values)))}</td>`
      + `<td class="ref">${housingPercent(share(refValues[i], sumOf(refValues)))}</td></tr>`).join('');
  const rooms = (v) => [...v.slice(0, 5), sumOf(v.slice(5, 9)), v[9]];
  const line = (key, label) => `${label} : <b>${housingText(key, housingValue(key, h))}</b> · ${t('regionAvg')} : ${housingText(key, housingValue(key, ref))}<br>`;
  return `<table class="housing"><tr><th></th><th>${t('housingCount')}</th><th>%</th><th class="ref">${t('regionAvg')}</th></tr>`
    + `<tr><th scope="row"><b>${t('housingTotal')}</b></th><td><b>${number(sumOf(h.types))}</b></td><td></td><td class="ref"></td></tr>`
    + block(`${t('housingType')} (2021)`, [t('housingHouse'), t('housingFlat'), t('housingOther')], h.types, ref.types)
    + block(`${t('housingTenure')} (2021)`, [t('housingOwner'), t('housingTenant'), t('housingEmpty')], h.occupation, ref.occupation)
    + `<tr class="group"><th colspan="4">${t('housingSocial')} (2021)</th></tr>`
    + `<tr><th scope="row">${t('housingSocialRented')}</th><td>${number(h.loues_social)}</td><td>${housingPercent(share(h.loues_social, sumOf(h.types)))}</td>`
    + `<td class="ref">${housingPercent(share(ref.loues_social, sumOf(ref.types)))}</td></tr>`
    + block(`${t('housingRooms')} (2021)`, ['1', '2', '3', '4', '5', t('housingSixPlus'), t('housingUnknown')], rooms(h.pieces), rooms(ref.pieces))
    + block(`${t('housingPeriod')} (2021)`, [t('housingBefore1945'), '1946–1960', '1961–1980', '1981–2000', t('housingSince2001'), t('housingUnknown')], h.periodes, ref.periodes)
    + '</table><p>'
    + line('rooms', `${t('hind_rooms')}`)
    + line('social', `${t('housingSocialRate')} (2025)`)
    + line('garden', `${t('housingGarden')} (2001)`)
    + `${t('housingSocialBedrooms')} (2025) : ${[1, 2, 3, 4].map((i) => `${t(`housingBed${i}`)} ${housingPercent(h[`social_${i}`])}`).join(' · ')}</p>`
    + `<p class="note">${t('housingGardenNote')}</p><p class="note">${t('housingNote')}</p>`;
}

// Bloc repliable pour la fenêtre d'un quartier : parts seulement ; « — » = non publié (trop peu de logements)
function housingDetails(code) {
  const q = housingOf('quartiers', code);
  if (!q) return '';
  const ref = housingData.region;
  const group = (title, rows) => `<tr class="group"><th colspan="3">${title}</th></tr>`
    + rows.map(([label, key]) => `<tr><th scope="row">${label}</th><td>${housingText(key, housingValue(key, q))}</td><td class="ref">${housingText(key, housingValue(key, ref))}</td></tr>`).join('');
  return `<details class="housing-box"><summary>${t('housing')}</summary><table class="housing"><tr><th></th><th></th><th class="ref">${t('regionAvg')}</th></tr>`
    + group(`${t('housingType')} (2021)`, [[t('housingHouse'), 'houses'], [t('housingFlat'), 'flats']])
    + group(`${t('housingTenure')} (2021)`, [[t('housingOwner'), 'owners'], [t('housingTenant'), 'tenants'], [t('housingEmpty'), 'empty']])
    + group(`${t('housingSocial')} (2025)`, [[t('housingSocialRate'), 'social']])
    + group(`${t('housingGarden')} (2001)`, [[t('housingGarden'), 'garden']])
    + `</table><p class="note">${t('housingNote')}</p></details>`;
}

// ---- Couche de carte -------------------------------------------------------------------------
// Une couche colorée par section (logement, PEB) : { id, indicators, value(level, code, key), text(key, v), colors(key), tooFew }
function choroplethLayer(cfg) {
  // Violet de plus en plus foncé et opaque : les valeurs basses laissent voir les rues, les fortes ressortent
  const COLORS = ['rgba(188,189,220,0.08)', 'rgba(158,154,200,0.18)', 'rgba(128,125,186,0.28)', 'rgba(106,81,163,0.37)',
    'rgba(84,39,143,0.45)', 'rgba(74,20,134,0.52)', 'rgba(63,0,125,0.60)'];
  const NO_DATA = 'rgba(156,163,175,0.30)';
  const toggleBox = checkbox(`show-${cfg.id}`);
  const options = document.getElementById(`${cfg.id}-options`);
  const levelSelect = document.getElementById(`${cfg.id}-level`); // absent : par commune seulement
  const indicatorSelect = document.getElementById(`${cfg.id}-indicator`);
  const level = () => levelSelect?.value || 'communes';
  const OTHERS = ['show-pop', 'show-crime', 'show-air', 'show-noise', 'show-housing', 'show-peb', 'show-price', 'show-ecolesq', 'show-commercesq', 'show-stationsq'].filter((id) => id !== `show-${cfg.id}`);
  // Comme à Londres : un calque à part, fondu avec le fond de carte (style.css) pour garder rues et noms lisibles
  const palette = () => cfg.colors?.(indicatorSelect.value) || COLORS;
  if (!map.getPane('housing')) map.createPane('housing').style.zIndex = 394;
  let zones = null;
  let outlines = null;

  // Pièces et époque de construction : publiées ici par commune seulement
  const fillIndicators = () => {
    const keys = Object.keys(cfg.indicators).filter((k) => level() === 'communes' || !cfg.indicators[k].communesOnly);
    const current = keys.includes(indicatorSelect.value) ? indicatorSelect.value : cfg.initial;
    indicatorSelect.innerHTML = keys.map((key) => `<option value="${key}">${t(`hind_${key}`)}</option>`).join('');
    indicatorSelect.value = current;
  };

  const quantiles = (values, classes) => {
    const all = values.filter((v) => v !== null).sort((a, b) => a - b);
    return [...new Set(Array.from({ length: classes - 1 }, (_, i) => all[Math.floor(((i + 1) / classes) * (all.length - 1))]))];
  };
  const colorFor = (v, limits) => (v === null ? NO_DATA : palette()[Math.round((limits.filter((l) => v > l).length / limits.length) * (palette().length - 1))]);
  const legend = (key, limits, where) => {
    const text = (v) => cfg.text(key, v).replace('≈ ', '');
    const entries = [...limits, null].map((high, i) => [colorFor(i === 0 ? -Infinity : limits[i - 1] + 1e-9, limits),
      i === 0 ? `≤ ${text(high)}` : high === null ? `> ${text(limits[i - 1])}` : `${text(limits[i - 1])} – ${text(high)}`]);
    if (cfg.tooFew) entries.push([NO_DATA, t(cfg.tooFew)]);
    mapLegend.setTheme(`${t(`hind_${key}`)}<br>${where}, ${cfg.indicators[key].year}`, entries);
  };

  function remove() {
    if (zones) map.removeLayer(zones);
    if (outlines) map.removeLayer(outlines);
    zones = null;
    outlines = null;
  }

  async function render() {
    options.hidden = !toggleBox.checked;
    remove();
    if (!OTHERS.some((id) => checkbox(id).checked)) mapLegend.setTheme();
    if (!toggleBox.checked) return;
    const key = indicatorSelect.value;
    const chosen = level();
    await Promise.all([housingReady, cfg.ready, quartersReady, typeof placesReady === 'undefined' ? null : placesReady]);
    if (!toggleBox.checked || level() !== chosen || indicatorSelect.value !== key || !communesLayer) return;
    const byCommune = chosen === 'communes';
    const codeOf = (p) => (byCommune ? p.NISCODE : p.code);
    const valueOf = (p) => cfg.value(chosen, codeOf(p), key);
    const shown = byCommune ? communes.map((c) => c.layer.feature)
      : quartersData.features.filter((f) => !selectedCommune || communeOfQuarter(f.properties) === selectedCommune);
    const limits = quantiles(shown.map((f) => valueOf(f.properties)), byCommune ? 5 : palette().length);
    remove();
    zones = L.geoJSON({ type: 'FeatureCollection', features: shown }, {
      pane: 'housing',
      style: (f) => ({ color: 'rgba(55,65,81,0.55)', weight: byCommune ? 1.2 : 0.8, fillOpacity: 1, fillColor: colorFor(valueOf(f.properties), limits) }),
      onEachFeature: (f, layer) => {
        const p = f.properties;
        layer.bindTooltip(() => `<b>${byCommune ? communeName(p) : quarterName(p)}</b><br>${t(`hind_${key}`)} : ${cfg.text(key, valueOf(p))}`, { sticky: true });
        if (byCommune) layer.on('click', () => selectCommune(p.NISCODE));
        else layer.bindPopup(() => quarterPopup(p), { maxWidth: 360 });
      },
    }).addTo(map);
    if (!byCommune) {
      outlines = L.geoJSON(communesLayer.toGeoJSON(), { pane: 'housing', interactive: false, style: { color: '#111827', weight: 1.6, fill: false } }).addTo(map);
    }
    legend(key, limits, t(byCommune ? 'perCommune' : 'perQuarter'));
  }

  toggleBox.addEventListener('change', () => {
    // Une seule couche de couleur à la fois
    if (toggleBox.checked) OTHERS.forEach((id) => { const box = checkbox(id); if (box.checked) { box.checked = false; box.dispatchEvent(new Event('change', { bubbles: true })); } });
    render().catch(console.error);
  });
  OTHERS.forEach((id) => checkbox(id).addEventListener('change', (e) => {
    if (!e.target.checked || !toggleBox.checked) return;
    toggleBox.checked = false;
    options.hidden = true;
    remove();
  }));
  levelSelect?.addEventListener('change', () => { fillIndicators(); render().catch(console.error); });
  indicatorSelect.addEventListener('change', () => render().catch(console.error));
  onLanguage(() => { fillIndicators(); if (toggleBox.checked) render().catch(console.error); });
  onSelection(() => { if (toggleBox.checked && level() !== 'communes') render().catch(console.error); });
  fillIndicators();
  Promise.all([housingReady, cfg.ready, typeof placesReady === 'undefined' ? null : placesReady]).then(() => { fillIndicators(); toggleBox.disabled = false; }).catch(console.error);
}
choroplethLayer({
  id: 'housing', indicators: HOUSING_INDICATORS, initial: 'social', tooFew: 'housingTooFew', text: housingText,
  value: (level, code, key) => housingValue(key, housingOf(level, code)),
});
