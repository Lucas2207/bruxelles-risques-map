// Recherche d'adresse (géocodeur régional UrbIS) : point sur la carte et fenêtre avec les chiffres du secteur, du quartier et de la commune
(() => {
  const form = document.getElementById('address-form');
  const input = document.getElementById('address');
  const message = document.getElementById('address-msg');
  const results = document.getElementById('address-results');
  const SERVICE = 'https://geoservices.irisnet.be/localization/Rest/Localize/getaddresses';
  const marker = L.layerGroup().addTo(map);
  let found = [];
  let areas = {};
  const highlight = L.layerGroup().addTo(map);
  // Contour du territoire dont la section est ouverte (quartier par défaut)
  function outline(part) {
    highlight.clearLayers();
    const feature = areas[part] || areas.quarter;
    if (feature) L.geoJSON(feature, { pane: 'highlight', interactive: false, style: { color: '#f59e0b', weight: 4, fillColor: '#f59e0b', fillOpacity: 0.12 } }).addTo(highlight);
  }

  const say = (text) => { message.textContent = text || ''; message.hidden = !text; };
  const label = (r) => {
    const { street, number } = r.address;
    return `${street.name}${number ? ` ${number}` : ''}, ${street.postCode} ${street.municipality}`;
  };
  const inFeature = (point, feature) => inGeometry([point.lng, point.lat], feature.geometry);
  const named = (names) => names[lang] || names.fr;

  function communeStats(commune) {
    const p = commune.properties;
    const region = regionFigures();
    let html = '';
    if (population) {
      const year = population.annees[population.annees.length - 1];
      const residents = getPopulation(p.NISCODE, year);
      html += `${t('inhabitants')} (${year}) : ${number(residents)}<br>${t('density')} : ${number(Math.round(residents / (p.AREA / 1e6)))} ${vsRegion(residents / (p.AREA / 1e6), region?.density)}<br>${t('area')} : ${number(p.AREA / 1e6, 2)} km²`;
    }
    if (crimeData && population && region && population.annees.includes(region.crimeYear)) {
      const i = region.crimeIndex;
      const record = crimeData.communes[p.NISCODE];
      const residents = getPopulation(p.NISCODE, region.crimeYear);
      const rows = Object.keys(crimeData.indicateurs).map((key) => {
        const rate = (record[key][i] / residents) * 1000;
        const gap = Math.round((rate / region.rate[key] - 1) * 100);
        return `<tr><td><button type="button" class="pick" data-indicator="${key}" aria-pressed="false" title="${t('addressShowLayer')}">${t(`ind_${key}`)}</button></td><td>${number(rate, rate < 1 ? 2 : rate < 10 ? 1 : 0)}</td><td>${number(region.rate[key], region.rate[key] < 1 ? 2 : region.rate[key] < 10 ? 1 : 0)}</td>`
          + `<td class="vs">${gap > 0 ? '▲ +' : gap < 0 ? '▼ ' : '= '}${number(gap)} %</td></tr>`;
      }).join('');
      html += `<p class="sub">${t('addressCrime')} (${region.crimeYear}), ${t('addressPer1000')}</p><p class="note">${t('addressPickHint')}</p><table class="series"><tr><th></th><th>${communeName(p)}</th><th>${t('regionAvg')}</th><th></th></tr>${rows}</table>`;
    }
    return html;
  }

  async function popup(r, latlng) {
    const [sectors] = await Promise.all([sectorsReady(), quartersReady]);
    const commune = communes.find((c) => inFeature(latlng, c.layer.feature));
    const quarter = quartersData.features.find((f) => inFeature(latlng, f));
    const sector = sectors.features.find((f) => inFeature(latlng, f));
    const open = { sector: false, quarter: false, commune: false };
    const part = (id, title, name, body) => `<details data-part="${id}"${open[id] ? ' open' : ''}><summary><b>${title}</b> : ${name}</summary>${body}</details>`;
    let rows = '';
    if (sector) {
      const p = sector.properties;
      rows += part('sector', t('addressSector'), named(p.nom), `${t('inhabitants')} (2026) : ${number(p.population)}<br>${t('density')} : ${number(Math.round(p.densite))} ${vsRegion(p.densite, regionFigures()?.density)}`);
    }
    if (quarter) {
      const p = quarter.properties;
      rows += part('quarter', t('addressQuarter'), quarterName(p), p.code >= 900 ? t('naturalArea')
        : `${t('inhabitants')} (2025) : ${number(p.population)}<br>${t('density')} : ${number(Math.round(p.densite))} ${vsRegion(p.densite, regionFigures()?.density)}`);
    }
    if (commune) rows += part('commune', t('addressCommune'), communeName(commune.properties), communeStats(commune));
    const buttons = `<div class="row">${commune ? `<button type="button" class="action" data-commune="${commune.properties.NISCODE}">${t('zoomCommune')}</button>` : ''}`
      + `${quarter ? compareButton(`q:${quarter.properties.code}`) : ''}</div>`;
    areas = { sector, quarter, commune: commune?.layer.feature };
    return `<div class="address-popup"><b>${label(r)}</b>${rows}${buttons}<small>${t('regionAvgNote')}<br>${t('addressSource')}</small></div>`;
  }

  async function show(r) {
    const latlng = L.latLng(r.point.y, r.point.x);
    results.hidden = true;
    say('');
    marker.clearLayers();
    L.marker(latlng, { title: label(r) }).addTo(marker);
    map.setView(latlng, Math.max(map.getZoom(), 16), { animate: true });
    const content = await popup(r, latlng);
    const box = L.popup({ maxWidth: 320, offset: [0, -45], autoPan: true, autoPanPaddingTopLeft: window.innerWidth > 700 ? [330, 20] : [15, 15], autoPanPaddingBottomRight: [20, 20] })
      .setLatLng(latlng).setContent(content);
    box.once('remove', () => highlight.clearLayers());
    box.openOn(map);
    outline('quarter');
  }

  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    const query = input.value.trim();
    if (!query) return;
    say(t('addressSearching'));
    results.hidden = true;
    try {
      // Le service attend la langue de la rue : on interroge en français et en néerlandais, et on garde la réponse la mieux notée
      const ask = (language) => fetch(`${SERVICE}?language=${language}&spatialReference=4326&address=${encodeURIComponent(query)}`)
        .then((r) => r.json()).then((j) => j.result || []);
      const top = (list) => Math.max(0, ...list.map((r) => r.score));
      const [fr, nl] = await Promise.all([ask('fr'), ask('nl')]);
      const json = { result: (lang === 'nl' ? top(nl) >= top(fr) : top(nl) > top(fr)) ? nl : fr };
      // On ne garde que les points situés dans la Région
      const region = await regionReady;
      found = (json.result || []).filter((r) => r.point && inGeometry([r.point.x, r.point.y], region.features[0].geometry));
      if (!found.length) { say(t('addressNone')); return; }
      if (found.length === 1 || found[0].score >= 100 && (found[1]?.score ?? 0) < 100) { show(found[0]); return; }
      say(t('addressChoose'));
      results.innerHTML = found.slice(0, 8).map((r, i) => `<li><button type="button" class="action" data-i="${i}">${label(r)}</button></li>`).join('');
      results.hidden = false;
    } catch (error) {
      console.error(error);
      say(t('addressError'));
    }
  });
  // Section ouverte : son territoire est mis en évidence sur la carte
  document.addEventListener('toggle', (e) => {
    const part = e.target.closest?.('.address-popup') && e.target.dataset?.part;
    if (part) outline(e.target.open ? part : 'quarter');
  }, true);
  // Un type de fait : couche de criminalité sur la carte (un second clic la retire)
  document.addEventListener('click', (e) => {
    const button = e.target.closest('.address-popup [data-indicator]');
    if (!button) return;
    const on = button.getAttribute('aria-pressed') === 'true';
    if (on) crimeLayer.hide();
    else {
      // Le tableau compare à la moyenne régionale : la carte montre le même écart
      const metric = document.getElementById('crime-metric');
      if (metric.value !== 'vs') { metric.value = 'vs'; metric.dispatchEvent(new Event('change')); }
      crimeLayer.show(button.dataset.indicator, regionFigures().crimeYear);
    }
    document.querySelectorAll('.address-popup [data-indicator]').forEach((b) => b.setAttribute('aria-pressed', String(!on && b === button)));
  });
  results.addEventListener('click', (e) => {
    const button = e.target.closest('[data-i]');
    if (button) show(found[Number(button.dataset.i)]);
  });
  input.addEventListener('input', () => { if (!input.value) { say(''); results.hidden = true; marker.clearLayers(); } });
  onLanguage(() => { if (!results.hidden) { results.hidden = true; say(''); } });
})();
