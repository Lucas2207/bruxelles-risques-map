const DATA = 'data/processed/';
const mapElement = document.getElementById('map');
const map = L.map('map', { zoomSnap: 0.25, zoomControl: false, maxZoom: 19 }).setView([50.84, 4.36], 12);
L.control.zoom({ position: 'bottomright' }).addTo(map);
L.control.scale({ imperial: false, position: 'bottomright' }).addTo(map);
map.on('zoomend', () => mapElement.classList.toggle('zoomed', map.getZoom() >= 13));

// Mobile : une fiche ouverte sur la carte (popup) s'affiche dans une section sous la carte, qui rétrécit au lieu d'être couverte
const mobileInfo = document.getElementById('mobile-info');
const mobileInfoBody = mobileInfo.querySelector('.mobile-info-body');
const isMobile = () => window.matchMedia('(max-width: 700px)').matches;
new ResizeObserver(() => map.invalidateSize({ pan: false })).observe(mapElement);
map.on('popupopen', (e) => {
  if (!isMobile()) return;
  mobileInfoBody.replaceChildren(e.popup._contentNode);
  mobileInfoBody.scrollTop = 0;
  mobileInfo.hidden = false;
  const at = e.popup.getLatLng();
  setTimeout(() => { map.invalidateSize({ pan: false }); map.panInside(at, { padding: [40, 40] }); }, 60);
});
map.on('popupclose', (e) => {
  if (!mobileInfoBody.contains(e.popup._contentNode)) return;
  mobileInfoBody.replaceChildren();
  mobileInfo.hidden = true;
});
mobileInfo.querySelector('.mobile-info-close').addEventListener('click', () => map.closePopup());

// Les limites restent sous les couches de risques
map.createPane('mask').style.zIndex = 350;
map.createPane('boundaries').style.zIndex = 390;
const highlightPane = map.createPane('highlight');
highlightPane.style.zIndex = 397;
highlightPane.style.pointerEvents = 'none';

const getJson = (file) => fetch(DATA + file).then((r) => {
  if (!r.ok) throw new Error(`${file} : ${r.status}`);
  return r.json();
});

const COMMUNE_STYLE = { color: '#34495e', weight: 1.4, fillColor: '#4a78c2', fillOpacity: 0.04 };
const HOVER_STYLE = { weight: 3, fillOpacity: 0.18 };
const checkbox = (id) => document.getElementById(id);
// Remplaçable par une couche thématique (voir population.js et criminalite.js)
let styleFor = () => COMMUNE_STYLE;
const communes = [];
let communesLayer;
let regionBounds;
let regionOutline;
const regionReady = getJson('region.geojson');
const contactsReady = getJson('zones_police_contacts.json');
let contacts;
contactsReady.then((data) => { contacts = data; }).catch(console.error);

// Commune sélectionnée (code INS) : voir commune.js
let selectedCommune = null;
const selectionListeners = [];
document.getElementById('commune-select').addEventListener('change', (e) => selectCommune(e.target.value || null));
const onSelection = (listener) => selectionListeners.push(listener);

// Marges laissées aux encarts quand on cadre la carte
function framing() {
  if (window.innerWidth <= 700) return { padding: [15, 15] };
  return { paddingTopLeft: [330, 20], paddingBottomRight: [selectedCommune ? 360 : 20, 20] };
}

function selectCommune(code) {
  selectedCommune = code;
  map.closePopup();
  document.getElementById('commune-select').value = code || '';
  selectionListeners.forEach((listener) => listener());
  const commune = communes.find((c) => c.properties.NISCODE === code);
  if (commune) map.fitBounds(commune.layer.getBounds(), framing());
  else if (regionBounds) map.fitBounds(regionBounds, framing());
}

// Point dans un polygone GeoJSON (règle pair-impair)
function inGeometry([x, y], geometry) {
  const polygons = geometry.type === 'MultiPolygon' ? geometry.coordinates : [geometry.coordinates];
  return polygons.some((rings) => {
    let inside = false;
    rings.forEach((ring) => {
      for (let i = 0, j = ring.length - 1; i < ring.length; j = i, i += 1) {
        const [xi, yi] = ring[i];
        const [xj, yj] = ring[j];
        if ((yi > y) !== (yj > y) && x < ((xj - xi) * (y - yi)) / (yj - yi) + xi) inside = !inside;
      }
    });
    return inside;
  });
}

// Commune d'un quartier, d'après son point d'étiquette
const quarterCommunes = new Map();
function communeOfQuarter(p) {
  if (!quarterCommunes.has(p.code) && communes.length) {
    const found = communes.find((c) => inGeometry([p.label_lon, p.label_lat], c.layer.feature.geometry));
    quarterCommunes.set(p.code, found ? found.properties.NISCODE : null);
  }
  return quarterCommunes.get(p.code);
}

// Quartiers qui recouvrent une commune, même partiellement (les quartiers de l'IBSA ne suivent pas les limites communales) :
// échantillonnage d'une grille d'environ 60 m dans la commune
const quarterOverlaps = new Map();
function quartersOverlapping(niscode) {
  if (!quarterOverlaps.has(niscode)) {
    const commune = communes.find((c) => c.properties.NISCODE === niscode);
    const codes = new Set();
    if (commune && quartersData) {
      const b = commune.layer.getBounds();
      for (let lat = b.getSouth(); lat <= b.getNorth(); lat += 0.0005) {
        for (let lon = b.getWest(); lon <= b.getEast(); lon += 0.0008) {
          if (!inGeometry([lon, lat], commune.layer.feature.geometry)) continue;
          const q = quartersData.features.find((f) => inGeometry([lon, lat], f.geometry));
          if (q) codes.add(q.properties.code);
        }
      }
      quartersData.features.forEach((f) => { if (communeOfQuarter(f.properties) === niscode) codes.add(f.properties.code); });
      quarterOverlaps.set(niscode, codes);
    }
    return codes;
  }
  return quarterOverlaps.get(niscode);
}

function policeHtml(zoneCode) {
  const zone = contacts?.zones[zoneCode];
  if (!zone) return `${t('policeZone')} ${zoneCode}`;
  const tel = (n) => `<a href="tel:${n.replace(/\s/g, '').replace(/^0/, '+32')}">${n}</a>`;
  return `${t('policeZone')} ${zoneCode} – ${zone.nom[lang]}<br>${t('phone')} : ${tel(zone.telephone)}<br>`
    + `${t('emergency')} : <a href="tel:${contacts.urgence}">${contacts.urgence}</a> (${t('emergencyPolice')}) · <a href="tel:112">112</a> (${t('emergencyMedical')})`;
}

// Fenêtre d'un quartier : population, densité et superficie 2025 (Monitoring des Quartiers)
function quarterPopup(p) {
  const commune = communes.find((c) => c.properties.NISCODE === communeOfQuarter(p));
  const value = (v) => (v === null || v === undefined ? t('notShown') : number(Math.round(v)));
  const figures = p.code >= 900 ? `${t('naturalArea')}<br>`
    : `${t('inhabitants')} (2025) : ${value(p.population)}<br>${t('density')} : ${value(p.densite)}<br>`;
  return `<b>${quarterName(p)}</b><br>${commune ? `${communeName(commune.properties)}<br>` : ''}${figures}`
    + `${t('area')} : ${number(p.superficie, 2)} km²<br>`
    + `${stopsOf('quartiers', p.code) ? `${stopsLine(stopsOf('quartiers', p.code))}<br>` : ''}`
    + `${commune ? `${policeHtml(commune.properties.POLICEZONE)}<br>` : ''}<small>${t('srcQuarters')}</small><br>`
    + (typeof placeLines === 'function' ? placeLines(p.code) : '')
    + (typeof housingDetails === 'function' ? housingDetails(p.code) : '')
    + (typeof priceDetails === 'function' ? priceDetails(p.code) : '')
    + `<div class="row">${compareButton(`q:${p.code}`)}`
    + `${commune ? `<button type="button" class="action" data-commune="${commune.properties.NISCODE}">${t('zoomCommune')}</button>` : ''}</div>`;
}
document.addEventListener('click', (e) => {
  const button = e.target.closest('[data-commune]');
  if (button) selectCommune(button.dataset.commune);
});

const compareButton = (id) => `<button type="button" class="action" data-compare-id="${id}">${t('addCompare')}</button>`;

function refreshCommunes() {
  if (communesLayer) communesLayer.setStyle((feature) => styleFor(feature));
}

function refreshNames() {
  communes.sort((a, b) => communeName(a.properties).localeCompare(communeName(b.properties), lang));
  // Menu déroulant des communes (la recherche par nom reste disponible dessous)
  const select = document.getElementById('commune-select');
  select.innerHTML = `<option value="">${t('chooseCommune')}</option>`
    + communes.map((c) => `<option value="${c.properties.NISCODE}">${communeName(c.properties)}</option>`).join('');
  select.value = selectedCommune || '';
  const list = document.getElementById('communes-list');
  communes.forEach((c) => {
    c.button.textContent = communeName(c.properties);
    list.appendChild(c.button.parentElement);
  });
}

// Contour de la région + voile sur l'extérieur
const WORLD = [[-85, -180], [85, -180], [85, 180], [-85, 180]];
const outerRings = (geometry) => (geometry.type === 'MultiPolygon' ? geometry.coordinates : [geometry.coordinates])
  .map((p) => p[0].map(([lon, lat]) => [lat, lon]));

regionReady.then((region) => {
  regionOutline = L.geoJSON(region, { pane: 'boundaries', interactive: false, style: { color: '#1f2a37', weight: 3, fill: false } }).addTo(map);
  regionBounds = regionOutline.getBounds();
  L.polygon([WORLD, ...outerRings(region.features[0].geometry)],
    { pane: 'mask', stroke: false, fillColor: '#6b7280', fillOpacity: 0.28, interactive: false }).addTo(map);
  map.fitBounds(regionBounds, framing());
}).catch(console.error);

getJson('communes.geojson').then((data) => {
  communesLayer = L.geoJSON(data, {
    pane: 'boundaries',
    style: COMMUNE_STYLE,
    // Le clic sur le territoire donne les infos du quartier (voir population.js) ; la commune se choisit par son nom
    interactive: false,
    onEachFeature: (feature, layer) => {
      const p = feature.properties;
      const button = document.createElement('button');
      button.type = 'button';
      button.addEventListener('click', () => selectCommune(p.NISCODE));
      const item = document.createElement('li');
      item.appendChild(button);
      communes.push({ properties: p, layer, button });
    },
  }).addTo(map);
  refreshNames();
}).catch((error) => {
  console.error(error);
  document.getElementById('communes-list').textContent = t('loadError');
});

// Une couleur par zone de police (palette distinguable, y compris pour le daltonisme)
const POLICE_COLORS = { 5339: '#e69f00', 5340: '#56b4e9', 5341: '#009e73', 5342: '#cc79a7', 5343: '#0072b2', 5344: '#d55e00' };
const policeColor = (code) => POLICE_COLORS[code] || '#c0392b';
const policeLayer = L.geoJSON(null, {
  pane: 'boundaries', interactive: false,
  style: (feature) => ({ color: policeColor(feature.properties.POLICEZONE), weight: 3, fillColor: policeColor(feature.properties.POLICEZONE), fillOpacity: 0.3 }),
});
getJson('zones_police.geojson').then((data) => policeLayer.addData(data)).catch(console.error);

const toggle = (layer, on) => { if (layer) (on ? layer.addTo(map) : map.removeLayer(layer)); };
checkbox('show-communes').addEventListener('change', (e) => toggle(communesLayer, e.target.checked));
checkbox('show-police').addEventListener('change', (e) => toggle(policeLayer, e.target.checked));
document.getElementById('reset').addEventListener('click', () => selectCommune(null));

const normalize = (s) => s.normalize('NFD').replace(/\p{Diacritic}/gu, '').toLowerCase();
document.getElementById('search').addEventListener('input', (e) => {
  const query = normalize(e.target.value);
  communes.forEach((c) => {
    const names = `${c.properties.NAMEFRE} ${c.properties.NAMEDUT} ${c.properties.NAMEFRE === 'Bruxelles' ? 'Brussels' : ''}`;
    c.button.parentElement.hidden = !normalize(names).includes(query);
  });
});

// Couches de risques : voir risques.js (remplit riskLayers)
const riskLayers = [];

onLanguage(() => { map.closePopup(); refreshNames(); });

// Moyennes régionales (total de la Région ÷ population ou superficie), pour situer une zone par rapport à Bruxelles
let regionCache;
function regionFigures() {
  if (regionCache) return regionCache;
  if (!population || !crimeData || !communes.length) return null;
  const popYear = population.annees[population.annees.length - 1];
  const people = communes.reduce((sum, c) => sum + getPopulation(c.properties.NISCODE, popYear), 0);
  const area = communes.reduce((sum, c) => sum + c.properties.AREA / 1e6, 0);
  const i = crimeData.annees.length - 1;
  const crimeYear = crimeData.annees[i];
  const rate = {};
  if (population.annees.includes(crimeYear)) {
    const residents = communes.reduce((sum, c) => sum + getPopulation(c.properties.NISCODE, crimeYear), 0);
    Object.keys(crimeData.indicateurs).forEach((key) => {
      rate[key] = (communes.reduce((sum, c) => sum + crimeData.communes[c.properties.NISCODE][key][i], 0) / residents) * 1000;
    });
  }
  regionCache = { density: people / area, rate, crimeYear, crimeIndex: i };
  return regionCache;
}
// « ▲ +28 % · Région : 6 005 » : écart à la moyenne régionale
function vsRegion(value, reference, digits = 0) {
  if (!reference) return '';
  const gap = Math.round((value / reference - 1) * 100);
  const arrow = gap > 0 ? '▲' : gap < 0 ? '▼' : '=';
  const side = gap > 0 ? 'up' : gap < 0 ? 'down' : 'eq';
  return `<span class="vs"><span class="arrow ${side}">${arrow}</span> ${gap > 0 ? '+' : ''}${number(gap)} % · ${t('regionAvg')} : ${number(reference, digits)}</span>`;
}

// Outil officiel de Vivaqua (qualité de l'eau du robinet par rue) et codes postaux des communes
const VIVAQUA = { fr: 'https://www.vivaqua.be/fr/durete-de-leau/', nl: 'https://www.vivaqua.be/nl/kwaliteit-van-het-water-in-uw-straat/', en: 'https://www.vivaqua.be/en/water-quality-on-your-street/' };
// Note PFAS de l'eau du robinet, avec ses trois sources (aucun chiffre repris)
const PFAS_LINKS = {
  faq: { fr: 'https://www.vivaqua.be/fr/faqs-slug/les-resultats-pfas-dans-leau-de-distribution-sont-ils-disponibles/', nl: 'https://www.vivaqua.be/en/faqs-slug/are-pfas-results-available-for-tap-water/', en: 'https://www.vivaqua.be/en/faqs-slug/are-pfas-results-available-for-tap-water/' },
  bxl: 'https://environnement.brussels/blog-citoyen/dossiers/les-10-questions-les-plus-frequentes-sur-les-pfas',
  press: 'https://www.rtbf.be/article/pfas-les-concentrations-de-tfa-dans-l-eau-des-bruxellois-depassent-la-future-norme-europeenne-11453049',
};
const pfasHtml = () => `<p class="sub">${t('pfasTitle')}</p><p class="note">${t('pfasText')}</p>`
  + `<p class="note"><a href="${PFAS_LINKS.faq[lang] || PFAS_LINKS.faq.fr}" target="_blank" rel="noopener">${t('pfasFaq')}</a> · `
  + `<a href="${PFAS_LINKS.bxl}" target="_blank" rel="noopener">${t('pfasBxl')}</a> · `
  + `<a href="${PFAS_LINKS.press}" target="_blank" rel="noopener">${t('pfasPress')}</a></p>`;
const POSTCODES = { 21001: '1070', 21002: '1160', 21003: '1082', 21004: '1000, 1020, 1120, 1130', 21005: '1040', 21006: '1140', 21007: '1190', 21008: '1083', 21009: '1050',
  21010: '1090', 21011: '1081', 21012: '1080', 21013: '1060', 21014: '1210', 21015: '1030', 21016: '1180', 21017: '1170', 21018: '1200', 21019: '1150' };

// Arrêts de transport par commune et par quartier (scripts/analyse_arrets.py)
let stopStats = null;
const stopsReady = getJson('transport/arrets_stats.json').then((d) => { stopStats = d; }).catch(console.error);
const STOP_MODES = [['metro', 'stopsMetro'], ['tram', 'stopsTram'], ['bus', 'stopsBus'], ['train', 'stopsTrain']];
const toStops = (v) => (v ? { total: v[0], metro: v[1], tram: v[2], bus: v[3], train: v[4], lignes: v[5] } : null);
const stopsOf = (kind, code) => toStops(stopStats?.[kind]?.[code]);
// Fiche de commune : arrêts par mode, densité au km² comparée à la Région
function stopsHtml(s, km2) {
  if (!s) return '';
  const ref = toStops(stopStats.region);
  const area = communes.reduce((sum, c) => sum + c.properties.AREA / 1e6, 0);
  const row = (label, v) => `<dt>${label}</dt><dd>${number(v)}</dd>`;
  return `<dl class="facts">${row(t('stopsAll'), s.total)}${STOP_MODES.map(([k, label]) => row(t(label), s[k])).join('')}${row(t('stopsLines'), s.lignes)}`
    + `<dt>${t('stopsPerKm2')}</dt><dd>${number(s.total / km2, 1)}<br>${vsRegion(s.total / km2, ref.total / area, 1)}</dd></dl>`
    + `<p class="note">${t('stopsMethod')}</p>`;
}
// Une ligne pour la fenêtre d'un quartier
function stopsLine(s) {
  const detail = STOP_MODES.filter(([k]) => s[k]).map(([k, label]) => `${t(label).toLowerCase()} : ${number(s[k])}`).join(', ');
  return `${t('stopsAll')} : ${number(s.total)}${detail ? ` (${detail})` : ''}`;
}
