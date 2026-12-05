// Accidents de la route avec blessés ou morts (Statbel / police fédérale, géolocalisés, 2017-2024) + zones à concentration d'accidents (Bruxelles Mobilité)
(() => {
  const SEVERITY_COLORS = { 1: '#7f1d1d', 2: '#e8590c', 3: '#f2b134' };
  const toggleBox = checkbox('show-accidents');
  const options = document.getElementById('accidents-options');
  const severitySelect = document.getElementById('accidents-severity');
  const usersSelect = document.getElementById('accidents-users');
  const yearSelect = document.getElementById('accidents-year');
  const zacaBox = checkbox('show-zaca');
  const summary = document.getElementById('accidents-summary');
  const legend = document.getElementById('accidents-legend');
  map.createPane('accidents').style.zIndex = 396;
  map.createPane('zaca').style.zIndex = 394;
  const renderer = L.canvas({ padding: 0.3, pane: 'accidents' });
  let points = null;
  let layer = null;
  let zaca = null;

  const ready = getJson('accidents.json').then((json) => { points = json.points; return points; });
  const zacaReady = getJson('zaca.geojson');

  function filtered() {
    const severity = Number(severitySelect.value);
    const users = Number(usersSelect.value);
    const year = Number(yearSelect.value);
    return points.filter((p) => (!year || p[2] === year) && p[3] <= severity && (!users || (p[4] & users)));
  }
  function fillYears() {
    const first = 2017;
    const last = 2024;
    const current = yearSelect.value || '0';
    yearSelect.innerHTML = `<option value="0">${t('accidentsAllYears')} (${first}-${last})</option>` + Array.from({ length: last - first + 1 }, (_, i) => `<option value="${last - i}">${last - i}</option>`).join('');
    yearSelect.value = current;
  }
  function refreshTexts() {
    const severityLabels = { 3: t('accidentsAll'), 2: t('accidentsSerious'), 1: t('accidentsFatal') };
    [...severitySelect.options].forEach((o) => { o.textContent = severityLabels[o.value]; });
    [...usersSelect.options].forEach((o) => { o.textContent = t(`accidentsUsers_${o.value}`); });
    fillYears();
    legend.innerHTML = [[3, 'accidentsLight'], [2, 'accidentsSeriousShort'], [1, 'accidentsFatalShort']]
      .map(([k, key]) => `<span class="dot-item"><i class="dot" style="background:${SEVERITY_COLORS[k]}"></i>${t(key)}</span>`).join('');
  }
  // Points plus petits quand on dézoome, pour que la carte reste lisible
  const SIZE = { 3: 2.5, 2: 3.5, 1: 4.5 };
  const radius = (severity) => SIZE[severity] * Math.min(1, Math.max(0.3, (map.getZoom() - 9) / 5));
  map.on('zoomend', () => { if (layer) layer.eachLayer((m) => m.setRadius(radius(m.options.severity))); });
  function removePoints() { if (layer) { map.removeLayer(layer); layer = null; } }
  function render() {
    removePoints();
    options.hidden = !toggleBox.checked;
    if (!toggleBox.checked) return;
    ready.then(() => {
      if (!toggleBox.checked) return;
      const list = filtered();
      layer = L.layerGroup(list.map((p) => L.circleMarker([p[1], p[0]], { renderer, radius: radius(p[3]), color: SEVERITY_COLORS[p[3]], fillColor: SEVERITY_COLORS[p[3]], fillOpacity: 0.55, weight: 0.5, opacity: 0.8, interactive: false, severity: p[3] }))).addTo(map);
      summary.textContent = `${number(list.length)} ${t('accidentsCount')}`;
      if (map.getZoom() < 11 && !selectedCommune) map.setView([50.85, 4.37], 12);
    }).catch(console.error);
  }
  function renderZaca() {
    if (zaca) { map.removeLayer(zaca); zaca = null; }
    if (!zacaBox.checked) return;
    zacaReady.then((json) => {
      if (!zacaBox.checked) return;
      zaca = L.geoJSON(json, { pane: 'zaca', style: { color: '#c92a2a', weight: 2, fillColor: '#ff6b6b', fillOpacity: 0.25 } })
        .bindTooltip((l) => (lang === 'nl' ? l.feature.properties.short_name_nl : l.feature.properties.short_name_fr), { sticky: true }).addTo(map);
    }).catch(console.error);
  }

  toggleBox.addEventListener('change', render);
  [severitySelect, usersSelect, yearSelect].forEach((el) => el.addEventListener('change', render));
  zacaBox.addEventListener('change', renderZaca);
  refreshTexts();
  onLanguage(() => { refreshTexts(); if (zacaBox.checked) renderZaca(); });

  // Accidents dans un rayon donné autour d'un point (fenêtre d'adresse)
  window.accidentsApi = {
    near: async (latlng, radius = 100) => {
      await ready;
      const near = points.filter((p) => map.distance([p[1], p[0]], latlng) <= radius);
      return { total: near.length, serious: near.filter((p) => p[3] <= 2).length, fatal: near.filter((p) => p[3] === 1).length, radius, first: 2017, last: 2024 };
    },
  };
})();
