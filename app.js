const DATA = 'data/processed/';
const mapElement = document.getElementById('map');
const map = L.map('map', { zoomSnap: 0.25 }).setView([50.84, 4.36], 12);

L.control.scale({ imperial: false }).addTo(map);
map.on('zoomend', () => mapElement.classList.toggle('zoomed', map.getZoom() >= 13));

// Les limites restent sous les couches de risques
map.createPane('mask').style.zIndex = 350;
map.createPane('boundaries').style.zIndex = 390;

const getJson = (file) => fetch(DATA + file).then((r) => {
  if (!r.ok) throw new Error(`${file} : ${r.status}`);
  return r.json();
});

const COMMUNE_STYLE = { color: '#34495e', weight: 1.4, fillColor: '#4a78c2', fillOpacity: 0.04 };
const HOVER_STYLE = { weight: 3, fillOpacity: 0.18 };
const checkbox = (id) => document.getElementById(id);
// Remplaçables par une couche thématique (voir population.js et criminalite.js)
let styleFor = () => COMMUNE_STYLE;
const compareButton = (id) => `<button type="button" class="action" data-compare-id="${id}">${t('addCompare')}</button>`;
const communePopup = (p) => `<b>${communeName(p)}</b><br>${t('insCode')} : ${p.NISCODE}<br>`
  + `${t('area')} : ${number(p.AREA / 1e6, 2)} km²<br>${t('policeZone')} : ${p.POLICEZONE}`;
let popupFor = communePopup;
const communes = [];
let communesLayer;
let regionBounds;
let regionOutline;
let regionGeometry;
const regionReady = getJson('region.geojson');

function refreshCommunes() {
  if (communesLayer) communesLayer.setStyle((feature) => styleFor(feature));
}

function showRegion() {
  if (regionBounds) map.fitBounds(regionBounds, { padding: [15, 15] });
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
regionReady.then((region) => {
  regionOutline = L.geoJSON(region, { pane: 'boundaries', interactive: false, style: { color: '#1f2a37', weight: 3, fill: false } }).addTo(map);
  regionBounds = regionOutline.getBounds();
  const geometry = region.features[0].geometry;
  regionGeometry = geometry;
  const polygons = geometry.type === 'MultiPolygon' ? geometry.coordinates : [geometry.coordinates];
  const holes = polygons.map((p) => p[0].map(([lon, lat]) => [lat, lon]));
  const world = [[-85, -180], [85, -180], [85, 180], [-85, 180]];
  L.polygon([world, ...holes], { pane: 'mask', stroke: false, fillColor: '#6b7280', fillOpacity: 0.28, interactive: false }).addTo(map);
  showRegion();
}).catch(console.error);

getJson('communes.geojson').then((data) => {
  communesLayer = L.geoJSON(data, {
    pane: 'boundaries',
    style: COMMUNE_STYLE,
    onEachFeature: (feature, layer) => {
      const p = feature.properties;
      layer.bindPopup(() => popupFor(p) + compareButton(`c:${p.NISCODE}`));
      layer.on('mouseover', () => layer.setStyle({ ...styleFor(feature), weight: HOVER_STYLE.weight }));
      layer.on('mouseout', () => layer.setStyle(styleFor(feature)));
      const button = document.createElement('button');
      button.type = 'button';
      button.addEventListener('click', () => {
        map.fitBounds(layer.getBounds());
        layer.openPopup([p.label_lat, p.label_lon]);
      });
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
document.getElementById('reset').addEventListener('click', () => { map.closePopup(); showRegion(); });

const normalize = (s) => s.normalize('NFD').replace(/\p{Diacritic}/gu, '').toLowerCase();
document.getElementById('search').addEventListener('input', (e) => {
  const query = normalize(e.target.value);
  communes.forEach((c) => {
    c.button.parentElement.hidden = !normalize(`${c.properties.NAMEFRE} ${c.properties.NAMEDUT} ${c.properties.NAMEFRE === 'Bruxelles' ? 'Brussels' : ''}`).includes(query);
  });
});

// Couches de risques décrites dans manifest.json
// { id, group, file, available, style, source, updated, official } ; libellés dans i18n.js (layer_<id>, <group>)
getJson('manifest.json').then((manifest) => {
  const controls = document.getElementById('layer-controls');
  const layers = {};
  let currentGroup = null;
  manifest.layers.forEach((def) => {
    if (def.group !== currentGroup) {
      currentGroup = def.group;
      controls.insertAdjacentHTML('beforeend', `<h2 data-i18n="${def.group}"></h2>`);
    }
    controls.insertAdjacentHTML('beforeend',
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
