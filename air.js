// Qualité de l'air : moyennes annuelles du modèle RIO d'IRCELINE (grille de 4 x 4 km, Belgique entière)
(() => {
  const toggleBox = checkbox('show-air');
  const options = document.getElementById('air-options');
  const pollutantSelect = document.getElementById('air-pollutant');
  const yearSelect = document.getElementById('air-year');
  const BELGIUM = L.latLngBounds([49.45, 2.5], [51.6, 6.45]);
  const COLORS = ['#fff7bc', '#fec44f', '#fe9929', '#d95f0e', '#993404'];
  // Seuils annuels (µg/m³) : valeur guide OMS 2021, milieu, limite UE 2030, limite UE actuelle (NO₂, PM10, PM2,5). L'ozone n'a pas de seuil annuel : échelle indicative.
  const BREAKS = { no2: [10, 15, 20, 40], pm10: [15, 17.5, 20, 40], pm25: [5, 7.5, 10, 25], o3: [40, 45, 50, 55] };
  const NAME = { no2: 'NO₂', pm10: 'PM10', pm25: 'PM2,5', o3: 'O₃' };
  map.createPane('air').style.zIndex = 361;
  map.getPane('air').style.pointerEvents = 'none';
  let data;
  let layer;
  let cells; // { bounds, rings, props } pour retrouver la cellule sous la souris
  const tip = L.tooltip({ sticky: false, className: 'air-tip', direction: 'top', offset: [0, -4] });

  const pollutant = () => pollutantSelect.value;
  const yearIndex = () => data.annees.indexOf(Number(yearSelect.value));
  const value = (p) => p[pollutant()][yearIndex()];
  const classOf = (v) => BREAKS[pollutant()].filter((b) => v > b).length;
  const fmt = (v) => number(v, 1);

  function legend() {
    const b = BREAKS[pollutant()];
    const rows = COLORS.map((color, i) => [color, i === 0 ? `≤ ${fmt(b[0])}` : i === COLORS.length - 1 ? `> ${fmt(b[3])}` : `${fmt(b[i - 1])} – ${fmt(b[i])}`]);
    mapLegend.setTheme(`${t(`air_${pollutant()}`)}, ${yearSelect.value}<br>${t('airUnit')}`, rows);
  }

  function remove() {
    if (layer) map.removeLayer(layer);
    layer = null;
    map.off('mousemove', onMove);
    map.off('mouseout', hideTip);
    hideTip();
  }

  const hideTip = () => { if (map.hasLayer(tip)) map.removeLayer(tip); };
  const inRing = (x, y, ring) => {
    let inside = false;
    for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
      const [xi, yi] = ring[i];
      const [xj, yj] = ring[j];
      if ((yi > y) !== (yj > y) && x < ((xj - xi) * (y - yi)) / (yj - yi) + xi) inside = !inside;
    }
    return inside;
  };
  function onMove(e) {
    const { lng, lat } = e.latlng;
    const cell = cells.find((c) => lng >= c.bounds[0] && lng <= c.bounds[2] && lat >= c.bounds[1] && lat <= c.bounds[3]
      && c.polygons.some((poly) => inRing(lng, lat, poly[0]) && !poly.slice(1).some((hole) => inRing(lng, lat, hole))));
    if (!cell) { hideTip(); return; }
    const p = cell.props;
    const i = yearIndex();
    tip.setLatLng(e.latlng)
      .setContent(`<b>${t(`air_${pollutant()}`)} ${yearSelect.value} : ${fmt(value(p))} µg/m³</b><br>${['no2', 'pm10', 'pm25', 'o3'].filter((k) => k !== pollutant()).map((k) => `${NAME[k]} : ${fmt(p[k][i])}`).join(' · ')}<br><small>${t('airCell')}</small>`);
    if (!map.hasLayer(tip)) tip.addTo(map);
  }

  async function render() {
    options.hidden = !toggleBox.checked;
    remove();
    if (!toggleBox.checked) { if (!checkbox('show-pop').checked && !checkbox('show-crime').checked) mapLegend.setTheme(); return; }
    // Une seule couche thématique à la fois
    ['show-pop', 'show-crime'].forEach((id) => { if (checkbox(id).checked) checkbox(id).click(); });
    data = data || await getJson('air.geojson');
    if (!toggleBox.checked) return;
    if (!yearSelect.options.length) [...data.annees].reverse().forEach((y) => yearSelect.add(new Option(y, y)));
    if (!cells) {
      cells = data.features.map((f) => {
        const xs = f.geometry.coordinates.flat(2).map((c) => c[0]);
        const ys = f.geometry.coordinates.flat(2).map((c) => c[1]);
        return { bounds: [Math.min(...xs), Math.min(...ys), Math.max(...xs), Math.max(...ys)], polygons: f.geometry.coordinates, props: f.properties };
      });
    }
    layer = L.geoJSON(data, { pane: 'air', interactive: false, style: (f) => ({ color: '#fff', weight: 0.3, fillColor: COLORS[classOf(value(f.properties))], fillOpacity: 0.72 }) }).addTo(map);
    map.on('mousemove', onMove);
    map.on('mouseout', hideTip);
    legend();
    map.getPane('mask').style.opacity = 0;
    if (!window.__airFitted && !selectedCommune) { window.__airFitted = true; map.fitBounds(BELGIUM, { padding: [20, 20] }); }
  }

  [toggleBox, pollutantSelect, yearSelect].forEach((el) => el.addEventListener('change', () => render().catch(console.error)));
  // Pop. / criminalité colorent aussi les communes : une seule à la fois
  ['show-pop', 'show-crime'].forEach((id) => checkbox(id).addEventListener('change', (e) => { if (e.target.checked && toggleBox.checked) { toggleBox.checked = false; render().catch(console.error); } }));
  onLanguage(() => { if (toggleBox.checked && layer) legend(); });
})();
