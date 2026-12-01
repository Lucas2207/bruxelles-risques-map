// Noms des lieux, avec les règles de la carte des téichopolitiques : une langue, ville en capitale,
// puis communes, puis quartiers ; en cas de chevauchement le plus important l'emporte, les autres
// apparaissent en zoomant. Espaces naturels : police à empattements.
const labelLayer = L.layerGroup().addTo(map);
let quartersData;
const quartersReady = getJson('quartiers.geojson').then((data) => { quartersData = data; return data; });

(() => {
  // Forêt, bois et parcs parmi les quartiers (codes 900 et plus)
  const isNatural = (p) => p.code >= 900;
  const SIZE = { capital: [7, 15], place: [5.4, 13], quarter: [5, 12], natural: [5, 12] };

  function candidates() {
    const zoom = map.getZoom();
    const list = [];
    if (zoom < 10.75) {
      if (regionBounds) list.push({ name: t('city'), at: regionBounds.getCenter(), kind: 'capital' });
      return list;
    }
    [...communes].sort((a, b) => b.properties.AREA - a.properties.AREA).forEach(({ properties: p }) => {
      list.push({ name: communeName(p), at: L.latLng(p.label_lat, p.label_lon), kind: 'place' });
    });
    if (zoom >= 13.5 && quartersData) {
      [...quartersData.features].sort((a, b) => b.properties.population - a.properties.population).forEach(({ properties: p }) => {
        list.push({ name: quarterName(p), at: L.latLng(p.label_lat, p.label_lon), kind: isNatural(p) ? 'natural' : 'quarter' });
      });
    }
    return list;
  }

  function render() {
    labelLayer.clearLayers();
    if (!checkbox('show-names').checked) return;
    const bounds = map.getBounds();
    const placed = [];
    const hits = (b) => placed.some((a) => b.x < a.x + a.w && b.x + b.w > a.x && b.y < a.y + a.h && b.y + b.h > a.y);
    candidates().forEach(({ name, at, kind }) => {
      if (!bounds.contains(at)) return;
      const point = map.latLngToContainerPoint(at);
      const [charWidth, h] = SIZE[kind];
      const w = name.length * charWidth + 6;
      const offset = [0, 13, -13].find((dy) => !hits({ x: point.x - w / 2, y: point.y + dy - h / 2, w, h }));
      if (offset === undefined) return;
      placed.push({ x: point.x - w / 2, y: point.y + offset - h / 2, w, h });
      const position = offset ? map.containerPointToLatLng(point.add([0, offset])) : at;
      L.marker(position, {
        interactive: false, keyboard: false,
        icon: L.divIcon({ className: `map-label ${kind}`, iconSize: null, html: `<span class="label-inner">${name}</span>` }),
      }).addTo(labelLayer);
    });
  }

  map.on('moveend zoomend', render);
  checkbox('show-names').addEventListener('change', render);
  onLanguage(render);
  // Les communes sont chargées par app.js : premier affichage dès qu'elles sont là
  const wait = setInterval(() => { if (communes.length) { clearInterval(wait); render(); } }, 100);
  quartersReady.then(render).catch(console.error);
})();
