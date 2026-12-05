// Bruit : cartes stratégiques de Bruxelles Environnement (service WMS officiel, indices Lden et Ln) ; valeur à l'adresse par GetFeatureInfo
(() => {
  const SERVICE = 'https://ows.environnement.brussels/noise';
  // Couches publiées : noise_{source}_{indice}_{année} ; l'avion 2025 est écrit sur 4 chiffres, les autres sur 2
  const YEARS = { multi: [2021, 2016], road: [2021, 2016], rail: [2021, 2016], air: [2025, 2021, 2016] };
  const layerName = (source, indicator, year) => `noise_${source}_${indicator}_${year === 2025 ? 2025 : String(year).slice(2)}`;
  const toggleBox = checkbox('show-noise');
  const options = document.getElementById('noise-options');
  const sourceSelect = document.getElementById('noise-source');
  const indicatorSelect = document.getElementById('noise-indicator');
  const yearSelect = document.getElementById('noise-year');
  const info = document.getElementById('noise-info');
  map.createPane('noise').style.zIndex = 362;
  let layer = null;

  const legendUrl = (name) => `${SERVICE}?SERVICE=WMS&VERSION=1.3.0&REQUEST=GetLegendGraphic&LAYER=${name}&FORMAT=image/png`;
  function fillYears() {
    const years = YEARS[sourceSelect.value];
    const current = Number(yearSelect.value);
    yearSelect.innerHTML = years.map((y) => `<option value="${y}">${y}</option>`).join('');
    yearSelect.value = String(years.includes(current) ? current : years[0]);
  }
  function refreshTexts() {
    info.textContent = t('noiseInfo');
    [...sourceSelect.options].forEach((o) => { o.textContent = t(`noiseSource_${o.value}`); });
    [...indicatorSelect.options].forEach((o) => { o.textContent = t(`noiseInd_${o.value}`); });
  }
  function remove() {
    if (layer) { map.removeLayer(layer); layer = null; }
    mapLegend.setTheme();
  }
  function render() {
    remove();
    options.hidden = !toggleBox.checked;
    if (!toggleBox.checked) return;
    const name = layerName(sourceSelect.value, indicatorSelect.value, Number(yearSelect.value));
    layer = L.tileLayer.wms(SERVICE, { layers: name, format: 'image/png', transparent: true, version: '1.3.0', pane: 'noise', opacity: 0.65, attribution: 'Bruxelles Environnement' }).addTo(map);
    mapLegend.setTheme(`${t('noiseSource_' + sourceSelect.value)} · ${t('noiseInd_' + indicatorSelect.value)}, ${yearSelect.value}<br><img class="noise-legend" alt="${t('noise')}" src="${legendUrl(name)}">`, []);
    if (map.getZoom() < 11 && !selectedCommune) map.setView([50.85, 4.37], 12);
  }

  // Une seule couche de couleur à la fois : population, criminalité et air se retirent quand le bruit s'active, et inversement
  const OTHERS = ['show-pop', 'show-crime', 'show-air'];
  toggleBox.addEventListener('change', () => {
    if (toggleBox.checked) OTHERS.forEach((id) => { const box = checkbox(id); if (box.checked) { box.checked = false; box.dispatchEvent(new Event('change', { bubbles: true })); } });
    render();
  });
  OTHERS.forEach((id) => checkbox(id).addEventListener('change', (e) => { if (e.target.checked && toggleBox.checked) { toggleBox.checked = false; render(); } }));
  sourceSelect.addEventListener('change', () => { fillYears(); render(); });
  [indicatorSelect, yearSelect].forEach((el) => el.addEventListener('change', render));
  fillYears();
  refreshTexts();
  onLanguage(() => { refreshTexts(); if (toggleBox.checked) render(); });

  // Valeur à une adresse : tranche de décibels de la couche (maille de 10 m), dernière année de chaque source, indice Lden
  async function band(source, latlng) {
    const name = layerName(source, 'lden', YEARS[source][0]);
    const d = 0.0005;
    const bbox = `${latlng.lat - d},${latlng.lng - d},${latlng.lat + d},${latlng.lng + d}`;
    const url = `${SERVICE}?service=WMS&version=1.3.0&request=GetFeatureInfo&layers=${name}&query_layers=${name}&styles=&crs=EPSG:4326&bbox=${bbox}&width=101&height=101&i=50&j=50&info_format=application/json`;
    const json = await fetch(url).then((r) => r.json());
    const p = json.features?.[0]?.properties;
    return p ? { lo: p.db_lo, hi: p.db_hi, year: YEARS[source][0] } : { lo: null, hi: null, year: YEARS[source][0] };
  }
  window.noiseApi = {
    at: async (latlng) => {
      const sources = ['multi', 'road', 'rail', 'air'];
      const values = await Promise.all(sources.map((s) => band(s, latlng).catch(() => null)));
      return Object.fromEntries(sources.map((s, i) => [s, values[i]]));
    },
  };
})();
