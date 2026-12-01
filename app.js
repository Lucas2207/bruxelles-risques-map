const DATA = 'data/processed/';
const mapElement = document.getElementById('map');
const map = L.map('map', { zoomSnap: 0.25, zoomControl: false, maxZoom: 19 }).setView([50.84, 4.36], 12);
L.control.zoom({ position: 'bottomright' }).addTo(map);
L.control.scale({ imperial: false, position: 'bottomright' }).addTo(map);
map.on('zoomend', () => mapElement.classList.toggle('zoomed', map.getZoom() >= 13));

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
const onSelection = (listener) => selectionListeners.push(listener);

// Marges laissées aux encarts quand on cadre la carte
function framing() {
  if (window.innerWidth <= 700) return { padding: [15, 15] };
  return { paddingTopLeft: [330, 20], paddingBottomRight: [selectedCommune ? 360 : 20, 20] };
}

function selectCommune(code) {
  selectedCommune = code;
  map.closePopup();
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

function policeHtml(zoneCode) {
  const zone = contacts?.zones[zoneCode];
  if (!zone) return `${t('policeZone')} ${zoneCode}`;
  const tel = (n) => `<a href="tel:${n.replace(/\s/g, '').replace(/^0/, '+32')}">${n}</a>`;
  return `${t('policeZone')} ${zoneCode} – ${zone.nom[lang]}<br>${t('phone')} : ${tel(zone.telephone)}<br>`
    + `${t('emergency')} : <a href="tel:${contacts.urgence}">${contacts.urgence}</a>`;
}

const compareButton = (id) => `<button type="button" class="action" data-compare-id="${id}">${t('addCompare')}</button>`;

function refreshCommunes() {
  if (communesLayer) communesLayer.setStyle((feature) => styleFor(feature));
}

function refreshNames() {
  communes.sort((a, b) => communeName(a.properties).localeCompare(communeName(b.properties), lang));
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
    onEachFeature: (feature, layer) => {
      const p = feature.properties;
      layer.on('click', () => selectCommune(p.NISCODE));
      layer.on('mouseover', () => layer.setStyle({ ...styleFor(feature), weight: HOVER_STYLE.weight }));
      layer.on('mouseout', () => layer.setStyle(styleFor(feature)));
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

const policeLayer = L.geoJSON(null, {
  pane: 'boundaries', interactive: false,
  style: { color: '#c0392b', weight: 3, dashArray: '8 6', fill: false },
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

// Couches de risques décrites dans manifest.json
// { id, group, file, available, style, source, updated, official } ; libellés dans i18n.js (layer_<id>, <group>)
const riskLayers = [];
getJson('manifest.json').then((manifest) => {
  const controls = document.getElementById('layer-controls');
  const layers = {};
  const groups = {};
  manifest.layers.forEach((def) => {
    riskLayers.push(def);
    if (!groups[def.group]) {
      controls.insertAdjacentHTML('beforeend', `<details><summary data-i18n="${def.group}"></summary></details>`);
      groups[def.group] = controls.lastElementChild;
    }
    groups[def.group].insertAdjacentHTML('beforeend',
      `<label class="${def.available ? '' : 'pending'}"><input type="checkbox" id="chk-${def.id}" ${def.available ? '' : 'disabled'}> `
      + `<span data-i18n="layer_${def.id}"></span>${def.available ? '' : ' (<span data-i18n="soon"></span>)'}</label>`);
    checkbox(`chk-${def.id}`).addEventListener('change', (e) => {
      if (!layers[def.id]) {
        layers[def.id] = L.geoJSON(null, {
          style: def.style || { color: '#c0392b', weight: 1, fillOpacity: 0.4 },
          onEachFeature: (feature, layer) => {
            const rows = Object.entries(feature.properties || {}).map(([k, v]) => `<b>${k}</b> : ${v}`).join('<br>');
            layer.bindPopup(`${rows}<hr><small>${def.source} – ${def.updated}</small>`);
          },
        });
        getJson(def.file).then((data) => layers[def.id].addData(data)).catch(console.error);
      }
      toggle(layers[def.id], e.target.checked);
    });
  });
  translatePage();
}).catch(console.error);

onLanguage(() => { map.closePopup(); refreshNames(); });
