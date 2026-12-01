// Fonds de carte. Le plan est vectoriel (OpenFreeMap, données OpenStreetMap) pour n'afficher les noms que dans une langue.
// Règles reprises de la carte des téichopolitiques : pays en capitales espacées, eau en italique bleu, une langue à la fois.
(() => {
  const esri = (service) => `https://server.arcgisonline.com/ArcGIS/rest/services/${service}/MapServer/tile/{z}/{y}/{x}`;
  // Noms OpenStreetMap : langue choisie, sinon repli
  const nameExpression = () => {
    const keys = { fr: ['name:fr'], nl: ['name:nl'], en: ['name:en', 'name_en', 'name:fr'] }[lang];
    return ['coalesce', ...keys.map((k) => ['get', k]), ['get', 'name:latin'], ['get', 'name']];
  };
  let namedLayers = []; // couches du style portant un nom
  let vector;

  async function loadStyle() {
    const [style, region] = await Promise.all([
      fetch('https://tiles.openfreemap.org/styles/liberty').then((r) => r.json()), regionReady]);
    style.layers.forEach((layer) => {
      const field = JSON.stringify(layer.layout?.['text-field'] || '');
      if (layer.type !== 'symbol' || !field.includes('name')) return;
      namedLayers.push(layer.id);
      layer.layout['text-field'] = nameExpression();
      if (layer.id.startsWith('label_')) {
        // Dans la région, les noms de lieux sont ceux de labels.js (communes et quartiers officiels)
        layer.filter = ['all', layer.filter, ['!', ['within', region.features[0].geometry]]];
      }
      if (layer.id.startsWith('label_country')) {
        Object.assign(layer.layout, { 'text-transform': 'uppercase', 'text-letter-spacing': 0.08 });
      }
      if (layer.id.startsWith('water')) layer.paint = { ...layer.paint, 'text-color': '#2f5f7a' };
    });
    return style;
  }

  const plan = L.layerGroup();
  const bases = {
    basePlan: plan,
    baseLight: L.tileLayer(esri('Canvas/World_Light_Gray_Base'), { maxZoom: 19, maxNativeZoom: 16, attribution: 'Tiles &copy; Esri' }),
    baseSatellite: L.tileLayer(esri('World_Imagery'), { maxZoom: 19, attribution: 'Tiles &copy; Esri, Maxar, Earthstar Geographics' }),
  };
  let current = 'basePlan';
  let control;

  function buildControl() {
    if (control) control.remove();
    control = L.control.layers(Object.fromEntries(Object.entries(bases).map(([key, layer]) => [t(key), layer])),
      null, { collapsed: false }).addTo(map);
  }

  plan.addTo(map);
  map.options.maxZoom = 19;
  buildControl();

  loadStyle().then((style) => {
    vector = L.maplibreGL({
      style,
      attribution: '<a href="https://openfreemap.org">OpenFreeMap</a> &copy; <a href="https://openmaptiles.org">OpenMapTiles</a> &copy; OpenStreetMap',
    });
    plan.addLayer(vector);
  }).catch(console.error);

  // Sur l'image satellite, les limites passent en blanc pour rester visibles
  map.on('baselayerchange', (e) => {
    current = Object.keys(bases).find((key) => bases[key] === e.layer);
    const satellite = current === 'baseSatellite';
    mapElement.classList.toggle('satellite', satellite);
    COMMUNE_STYLE.color = satellite ? '#fff' : '#34495e';
    refreshCommunes();
    if (regionOutline) regionOutline.setStyle({ color: satellite ? '#ffd54a' : '#1f2a37' });
  });

  onLanguage(() => {
    buildControl();
    const gl = vector?.getMaplibreMap?.();
    if (!gl) return;
    namedLayers.forEach((id) => { if (gl.getLayer(id)) gl.setLayoutProperty(id, 'text-field', nameExpression()); });
  });
})();
