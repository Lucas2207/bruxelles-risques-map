// PFAS (Bruxelles Environnement) : parcelles à risque théorique + analyses d'eau souterraine et de sol
(() => {
  const RISK = { 1: '#7b2cbf', 2: '#c77dff' };
  const RESULT = { 1: '#2b8a3e', 2: '#f08c00', 3: '#c92a2a' };
  const RING = { eau: '#1c7ed6', sol: '#7f4f24' };
  const SOURCE = 'https://geodata.environnement.brussels/client/view/map/13e9e42d-6172-4255-a925-a61cbb14a695';
  const boxes = { parcels: checkbox('show-pfas-parcels'), eau: checkbox('show-pfas-water'), sol: checkbox('show-pfas-soil') };
  const legend = document.getElementById('pfas-legend');
  const status = document.getElementById('pfas-status');
  map.createPane('pfas').style.zIndex = 395;
  const cache = {};
  const load = (file) => { cache[file] = cache[file] || getJson(file).catch((e) => { delete cache[file]; throw e; }); return cache[file]; };
  const safe = (text) => String(text).replace(/[&<>"]/g, (c) => `&#${c.charCodeAt(0)};`);
  const source = () => `<br><small><a href="${SOURCE}" target="_blank" rel="noopener">${t('pfasSource')}</a></small>`;

  const parcelPopup = (data, [level, flags, codes]) => {
    const activities = codes ? codes.split(',').map((c) => (data.rubriques[c] || [c, c])[lang === 'nl' ? 1 : 0]) : [];
    return `<b>${t(level === 1 ? 'pfasVeryHigh' : 'pfasHigh')}</b><br><small>${t('pfasTheoretical')}</small>`
      + (activities.length ? `<br>${t('pfasActivities')} :<br>• ${activities.map(safe).join('<br>• ')}` : '')
      + [[1, 'pfasFlagProven'], [2, 'pfasFlagSuspected'], [4, 'pfasFlagFoam']].filter(([bit]) => flags & bit).map(([, key]) => `<br><b>${t(key)}</b>`).join('')
      + source();
  };
  const pointPopup = (medium, [, , category, date, name, ...values]) => {
    const names = medium === 'eau' ? [['Σ20 PFAS', 'µg/l'], [t('pfasTotal'), 'µg/l']] : [['PFOA', 'µg/kg'], ['PFOS', 'µg/kg'], ['Σ PFAS', 'µg/kg']];
    return `<b>${t(medium === 'eau' ? 'pfasWaterPoint' : 'pfasSoilPoint')}</b><br>${safe(name)}${date ? ` · ${safe(date)}` : ''}<br>`
      + names.map(([label, unit], i) => `${label} : ${values[i] == null ? '–' : `${safe(values[i])} ${unit}`}`).join('<br>')
      + `<br><b style="color:${RESULT[category]}">${t(`pfasResult${category}`)}</b>`
      + (medium === 'eau' ? `<br><small>${t('pfasNotTap')}</small>` : '') + source();
  };

  let renderer = null;
  let group = null;
  let token = 0;
  function drawLegend() {
    const dot = (color, key) => `<span class="dot-item"><i class="dot" style="background:${color}"></i>${t(key)}</span>`;
    legend.innerHTML = (boxes.parcels.checked ? dot(RISK[1], 'pfasVeryHigh') + dot(RISK[2], 'pfasHigh') : '')
      + (boxes.eau.checked || boxes.sol.checked ? [1, 2, 3].map((k) => dot(RESULT[k], `pfasResult${k}`)).join('') : '')
      + (boxes.eau.checked ? dot(RING.eau, 'pfasRingWater') : '') + (boxes.sol.checked ? dot(RING.sol, 'pfasRingSoil') : '');
  }
  async function render() {
    const mine = ++token;
    drawLegend();
    const want = { parcels: boxes.parcels.checked, eau: boxes.eau.checked, sol: boxes.sol.checked };
    const clear = () => {
      if (group) { map.removeLayer(group); group = null; }
      if (renderer) { map.removeLayer(renderer); renderer = null; }
    };
    if (!want.parcels && !want.eau && !want.sol) { clear(); status.textContent = ''; return; }
    status.textContent = t('pfasLoading');
    const parcels = want.parcels ? await load('pfas_parcelles.json') : null;
    const points = want.eau || want.sol ? await load('pfas_analyses.json') : null;
    if (mine !== token) return;
    clear();
    renderer = L.canvas({ pane: 'pfas', padding: 0.3, tolerance: 3 });
    group = L.layerGroup().addTo(map);
    if (parcels) {
      parcels.parcelles.forEach((row) => {
        const shapes = row[3].map((rings) => rings.map((ring) => ring.map(([lon, lat]) => [lat, lon])));
        L.polygon(shapes, { renderer, color: RISK[row[0]], weight: 0.6, fillColor: RISK[row[0]], fillOpacity: 0.45 })
          .bindPopup(() => parcelPopup(parcels, row)).addTo(group);
      });
    }
    ['sol', 'eau'].filter((m) => want[m]).forEach((medium) => {
      points[medium].forEach((row) => {
        L.circleMarker([row[1], row[0]], { renderer, radius: 5, color: RING[medium], weight: 2, fillColor: RESULT[row[2]], fillOpacity: 0.95 })
          .bindPopup(() => pointPopup(medium, row)).addTo(group);
      });
    });
    status.textContent = '';
    if (map.getZoom() < 11 && !selectedCommune) map.setView([50.85, 4.37], 12);
  }
  const run = () => render().catch((e) => { console.error(e); status.textContent = t('pfasError'); });
  Object.values(boxes).forEach((box) => box.addEventListener('change', run));
  onLanguage(() => { map.closePopup(); drawLegend(); });
})();
