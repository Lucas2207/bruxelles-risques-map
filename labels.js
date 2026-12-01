// Noms des lieux, avec les règles de la carte des téichopolitiques : une langue, ville en capitale,
// puis communes, puis quartiers ; en cas de chevauchement le plus important l'emporte, les autres
// apparaissent en zoomant. Espaces naturels : police à empattements.
const labelLayer = L.layerGroup().addTo(map);
let quartersData;
const quartersReady = getJson('quartiers.geojson').then((data) => { quartersData = data; return data; });

(() => {
  // Forêt, bois et parcs parmi les quartiers (codes 900 et plus)
  const isNatural = (p) => p.code >= 900;
  // [largeur moyenne d'un caractère, hauteur] en pixels, pour éviter les chevauchements (voir style.css)
  const SIZE = { capital: [11.5, 25], place: [9.4, 21], quarter: [6.6, 15], natural: [6.6, 15], airport: [7.6, 17], station: [6.4, 15] };
  // Quartiers à partir de l'échelle « 500 m » : 100 pixels représentent alors moins d'un kilomètre
  const quarterScale = () => {
    const y = map.getSize().y / 2;
    return map.distance(map.containerPointToLatLng([0, y]), map.containerPointToLatLng([100, y])) < 1000;
  };
  // Le nom de la commune de Bruxelles se place au centre-ville (quartier de la Grand-Place), pas au milieu
  // du territoire communal qui s'étire vers le nord
  const labelPoint = (p) => {
    const centre = p.NAMEFRE === 'Bruxelles' && quartersData?.features.find((f) => f.properties.code === 1);
    const at = centre ? centre.properties : p;
    return L.latLng(at.label_lat, at.label_lon);
  };

  function candidates() {
    const zoom = map.getZoom();
    const list = [];
    // Aéroports et grandes gares nommés de loin ; les autres gares à partir de l'échelle « 1 km »
    const major = /^(Bruxelles-(Midi|Central|Nord|Luxembourg|Schuman)|Brussels Airport)/;
    const hubNames = [];
    if (checkbox('show-hubs')?.checked && typeof hubs !== 'undefined') {
      const push = (f, kind) => {
        const [lon, lat] = f.geometry.coordinates;
        hubNames.push({ name: (f.properties.short || f.properties.names)[lang], at: L.latLng(lat, lon), kind, below: 22 });
      };
      hubs.airports.forEach((f) => push(f, 'airport'));
      hubs.stations.filter((f) => (zoom >= 13.5 ? true : major.test(f.properties.names.fr) && zoom >= 11.5)
        && !f.properties.names.fr.startsWith('Brussels Airport')).forEach((f) => push(f, 'station'));
    }
    if (zoom < 10.75) {
      if (regionBounds) list.push({ name: t('city'), at: regionBounds.getCenter(), kind: 'capital' });
      return list.concat(hubNames);
    }
    const capital = (p) => (p.NAMEFRE === 'Bruxelles' ? 1 : 0);
    [...communes].sort((a, b) => capital(b.properties) - capital(a.properties) || b.properties.AREA - a.properties.AREA).forEach(({ properties: p }) => {
      list.push({ name: communeName(p), at: labelPoint(p), kind: capital(p) ? 'capital' : 'place', code: p.NISCODE });
    });
    if (quarterScale() && quartersData) {
      [...quartersData.features].filter((f) => !selectedCommune || communeOfQuarter(f.properties) === selectedCommune).sort((a, b) => b.properties.population - a.properties.population).forEach(({ properties: p }) => {
        list.push({ name: quarterName(p), at: L.latLng(p.label_lat, p.label_lon), kind: isNatural(p) ? 'natural' : 'quarter' });
      });
    }
    // Communes d'abord, puis gares et aéroports, puis quartiers
    const firstQuarter = list.findIndex((item) => item.kind === 'quarter' || item.kind === 'natural');
    list.splice(firstQuarter < 0 ? list.length : firstQuarter, 0, ...hubNames);
    return list;
  }

  function render() {
    labelLayer.clearLayers();
    if (!checkbox('show-names').checked) return;
    const bounds = map.getBounds();
    const placed = [];
    const hits = (b) => placed.some((a) => b.x < a.x + a.w && b.x + b.w > a.x && b.y < a.y + a.h && b.y + b.h > a.y);
    candidates().forEach(({ name, at, kind, code, below = 0 }) => {
      if (!bounds.contains(at)) return;
      const point = map.latLngToContainerPoint(at).add([0, below]);
      const [charWidth, h] = SIZE[kind];
      const w = name.length * charWidth + 6;
      const offsets = code ? [[0, 0], [0, h], [0, -h], [w / 3, 0], [-w / 3, 0], [0, 2 * h], [0, -2 * h]] : [[0, 0], [0, h], [0, -h]];
      const box = ([dx, dy]) => ({ x: point.x + dx - w / 2, y: point.y + dy - h / 2, w, h });
      const offset = offsets.find((o) => !hits(box(o)));
      if (!offset) return;
      placed.push(box(offset));
      const position = offset[0] || offset[1] || below ? map.containerPointToLatLng(point.add(offset)) : at;
      const marker = L.marker(position, {
        interactive: Boolean(code), keyboard: Boolean(code),
        icon: L.divIcon({ className: `map-label ${kind}${code === selectedCommune && code ? ' selected' : ''}`, iconSize: null,
          html: `<span class="label-inner">${name}</span>` }),
      }).addTo(labelLayer);
      if (code) marker.on('click keypress', () => selectCommune(code));
    });
  }

  map.on('moveend zoomend', render);
  checkbox('show-names').addEventListener('change', render);
  checkbox('show-hubs').addEventListener('change', render);
  onLanguage(render);
  onSelection(render);
  // Les communes sont chargées par app.js : premier affichage dès qu'elles sont là
  const wait = setInterval(() => { if (communes.length) { clearInterval(wait); render(); } }, 100);
  quartersReady.then(render).catch(console.error);
  // Gares et aéroports sont chargés par transport.js
  window.addEventListener('load', () => hubsReady.then(render).catch(console.error));
})();
