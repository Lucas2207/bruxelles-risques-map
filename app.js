const DATA = 'data/processed/';
const mapElement = document.getElementById('map');
const map = L.map('map', { zoomSnap: 0.25 }).setView([50.84, 4.36], 12);

// Fonds de carte
const esri = (service) => `https://server.arcgisonline.com/ArcGIS/rest/services/${service}/MapServer/tile/{z}/{y}/{x}`;
const baseLayers = {
  'Plan': L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', {
    maxZoom: 19, attribution: '&copy; contributeurs OpenStreetMap',
  }),
  'Plan clair': L.tileLayer(esri('Canvas/World_Light_Gray_Base'), { maxZoom: 16, attribution: 'Tiles &copy; Esri' }),
  'Satellite': L.tileLayer(esri('World_Imagery'), { maxZoom: 19, attribution: 'Tiles &copy; Esri, Maxar, Earthstar Geographics' }),
  'Topographique': L.tileLayer(esri('World_Topo_Map'), { maxZoom: 19, attribution: 'Tiles &copy; Esri' }),
};
baseLayers['Plan'].addTo(map);
L.control.layers(baseLayers, null, { collapsed: false }).addTo(map);
L.control.scale({ imperial: false }).addTo(map);
// Sur l'image satellite, les limites passent en blanc pour rester visibles
map.on('baselayerchange', (e) => {
  const satellite = e.name === 'Satellite';
  mapElement.classList.toggle('satellite', satellite);
  COMMUNE_STYLE.color = satellite ? '#fff' : '#34495e';
  refreshCommunes();
  if (regionOutline) regionOutline.setStyle({ color: satellite ? '#ffd54a' : '#1f2a37' });
});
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
// Remplaçables par une couche thématique (voir criminalite.js)
let styleFor = () => COMMUNE_STYLE;
const communePopup = (p) => `<b>${p.NAMEFRE}</b><br>${p.NAMEDUT}<br>Code INS : ${p.NISCODE}<br>`
  + `Superficie : ${(p.AREA / 1e6).toLocaleString('fr-BE', { maximumFractionDigits: 2 })} km²<br>`
  + `Zone de police : ${p.POLICEZONE}`;
let popupFor = communePopup;
const labels = L.layerGroup();
const communes = [];
let communesLayer;
let regionBounds;
let regionOutline;

function refreshCommunes() {
  if (communesLayer) communesLayer.setStyle((feature) => styleFor(feature));
}

function showRegion() {
  if (regionBounds) map.fitBounds(regionBounds, { padding: [15, 15] });
}

function labelText(p) {
  return checkbox('show-dutch').checked && p.NAMEDUT !== p.NAMEFRE ? p.NAMEDUT : p.NAMEFRE;
}

function refreshNames() {
  communes.forEach((c) => {
    c.marker.setContent(labelText(c.properties).replace(/-/g, '-<wbr>'));
    c.button.textContent = labelText(c.properties);
  });
}

// Contour de la région + voile sur l'extérieur
getJson('region.geojson').then((region) => {
  regionOutline = L.geoJSON(region, { pane: 'boundaries', interactive: false, style: { color: '#1f2a37', weight: 3, fill: false } }).addTo(map);
  regionBounds = regionOutline.getBounds();
  const geometry = region.features[0].geometry;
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
      layer.bindPopup(() => popupFor(p));
      layer.on('mouseover', () => layer.setStyle({ ...styleFor(feature), weight: HOVER_STYLE.weight }));
      layer.on('mouseout', () => layer.setStyle(styleFor(feature)));
      const marker = L.tooltip({ permanent: true, direction: 'center', className: 'commune-label' })
        .setLatLng([p.label_lat, p.label_lon]).setContent(p.NAMEFRE);
      labels.addLayer(marker);
      const button = document.createElement('button');
      button.type = 'button';
      button.addEventListener('click', () => {
        map.fitBounds(layer.getBounds());
        layer.openPopup([p.label_lat, p.label_lon]);
      });
      communes.push({ properties: p, layer, marker, button });
    },
  }).addTo(map);

  communes.sort((a, b) => a.properties.NAMEFRE.localeCompare(b.properties.NAMEFRE, 'fr'));
  const list = document.getElementById('communes-list');
  communes.forEach((c) => {
    const item = document.createElement('li');
    item.appendChild(c.button);
    list.appendChild(item);
  });
  labels.addTo(map);
  refreshNames();
}).catch((error) => {
  console.error(error);
  document.getElementById('communes-list').textContent =
    'Limites introuvables : lancez le serveur depuis la racine du projet.';
});

const policeLayer = L.geoJSON(null, {
  pane: 'boundaries', interactive: false,
  style: { color: '#c0392b', weight: 3, dashArray: '8 6', fill: false },
});
getJson('zones_police.geojson').then((data) => policeLayer.addData(data)).catch(console.error);

const toggle = (layer, on) => { if (layer) (on ? layer.addTo(map) : map.removeLayer(layer)); };
checkbox('show-communes').addEventListener('change', (e) => toggle(communesLayer, e.target.checked));
checkbox('show-names').addEventListener('change', (e) => toggle(labels, e.target.checked));
checkbox('show-police').addEventListener('change', (e) => toggle(policeLayer, e.target.checked));
checkbox('show-dutch').addEventListener('change', refreshNames);
document.getElementById('reset').addEventListener('click', () => { map.closePopup(); showRegion(); });

const normalize = (s) => s.normalize('NFD').replace(/\p{Diacritic}/gu, '').toLowerCase();
document.getElementById('search').addEventListener('input', (e) => {
  const query = normalize(e.target.value);
  communes.forEach((c) => {
    c.button.parentElement.hidden = !normalize(`${c.properties.NAMEFRE} ${c.properties.NAMEDUT}`).includes(query);
  });
});

// Couches de risques décrites dans manifest.json
// { id, label, group, file, available, style, source, updated, official }
getJson('manifest.json').then((manifest) => {
  const controls = document.getElementById('layer-controls');
  const layers = {};
  let currentGroup = null;
  manifest.layers.forEach((def) => {
    if (def.group !== currentGroup) {
      currentGroup = def.group;
      controls.insertAdjacentHTML('beforeend', `<h2>${def.group}</h2>`);
    }
    controls.insertAdjacentHTML('beforeend',
      `<label class="${def.available ? '' : 'pending'}"><input type="checkbox" id="chk-${def.id}" ${def.available ? '' : 'disabled'}> `
      + `${def.label}${def.available ? '' : ' (à venir)'}${def.official ? '' : ' <small>(non officiel)</small>'}</label>`);
    checkbox(`chk-${def.id}`).addEventListener('change', (e) => {
      if (!layers[def.id]) {
        layers[def.id] = L.geoJSON(null, {
          style: def.style || { color: '#c0392b', weight: 1, fillOpacity: 0.4 },
          onEachFeature: (feature, layer) => {
            const rows = Object.entries(feature.properties || {}).map(([k, v]) => `<b>${k}</b> : ${v}`).join('<br>');
            layer.bindPopup(`${rows}<hr><small>Source : ${def.source} – MAJ ${def.updated}</small>`);
          },
        });
        getJson(def.file).then((data) => layers[def.id].addData(data)).catch(console.error);
      }
      toggle(layers[def.id], e.target.checked);
    });
  });
}).catch(console.error);
