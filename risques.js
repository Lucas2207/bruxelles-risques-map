// Risques naturels (inondations, séismes) et industriels (Seveso, électricité, nucléaire).
// Données : data/processed/risques/ (voir scripts/build_risques.py).
let riskLegend = () => '';
const riskApi = {};

(() => {
  const BELGIUM = L.latLngBounds([49.45, 2.5], [51.6, 6.45]);
  const FLOOD = { 25: ['#08519c', 'T25'], 100: ['#3182bd', 'T100'], 1000: ['#9ecae1', 'T1000'] };
  const CHEM = { chimie: '#7e22ce', surface: '#0f766e', incineration: '#c2410c' };
  const NEARBY = { fuel: '#ca8a04', dryclean: '#db2777' };
  const LEVEL = { haut: '#c0392b', bas: '#f59e0b', inconnu: '#7f8c8d' };
  // Zones du plan d'urgence nucléaire : réflexe, évacuation, mise à l'abri et iode, extension
  const NUC = {
    reflexe: { color: '#b91c1c', weight: 1.2, fillColor: '#ef4444', fillOpacity: 0.3 },
    evacuation: { color: '#c2410c', weight: 1.2, fillColor: '#f97316', fillOpacity: 0.2 },
    abri: { color: '#9a6b00', weight: 1.4, dashArray: '6 5', fillColor: '#f5c518', fillOpacity: 0.1 },
    extension: { color: '#0f5f8c', weight: 2.2, dashArray: '3 7', fillColor: '#0ea5e9', fillOpacity: 0.07 },
  };
  const VOLT = (kv) => (kv >= 380 ? '#5b21b6' : kv >= 220 ? '#8b5cf6' : '#c4b5fd');
  const NATIONAL = ['chk-seveso', 'chk-seveso-zones', 'chk-power', 'chk-subs', 'chk-lines', 'chk-water', 'chk-nuclear', 'chk-nuclear-zones', 'chk-nuclear-ext', 'show-air'];
  // [identifiant de case, groupe, clé du libellé]
  const DEFS = [
    ['chk-flood25', 'naturalRisks', 'flood25'], ['chk-flood100', 'naturalRisks', 'flood100'], ['chk-flood1000', 'naturalRisks', 'flood1000'],
    ['chk-quake', 'naturalRisks', 'quake'],
    ['chk-seveso', 'industrialRisks', 'seveso'], ['chk-seveso-zones', 'industrialRisks', 'sevesoZones'],
    ['chk-chem', 'industrialRisks', 'chemSites'], ['chk-fuel', 'industrialRisks', 'place_stations_fuel'], ['chk-dryclean', 'industrialRisks', 'dryCleaners'],
    ['chk-power', 'industrialRisks', 'power'], ['chk-subs', 'industrialRisks', 'subs'], ['chk-lines', 'industrialRisks', 'lines'], ['chk-water', 'industrialRisks', 'waterSites'],
    ['chk-nuclear', 'industrialRisks', 'nuclear'], ['chk-nuclear-zones', 'industrialRisks', 'nuclearZones'], ['chk-nuclear-ext', 'industrialRisks', 'nuclearExt'],
  ];
  DEFS.forEach(([id, group, label]) => riskLayers.push({ id, group, label }));

  map.createPane('riskAreas').style.zIndex = 360;
  map.createPane('riskMarkers').style.zIndex = 399;

  const files = {};
  const data = {};
  // Les stations-service viennent du fichier de la couche « Carburant » (stations.json, type 0)
  const fuelFeatures = (d) => d.points.filter((p) => p[3] === 0).map((p) => ({ geometry: { type: 'Point', coordinates: [p[0], p[1]] },
    properties: { nom: p[2], adresse: p[4], carburants: p[5] } }));
  const load = (name) => {
    files[name] = files[name] || (name === 'fuel' ? getJson('stations.json').then(fuelFeatures) : getJson(`risques/${name}.geojson`).then((d) => d.features))
      .then((features) => { data[name] = features; return features; });
    return files[name];
  };
  const layers = {};
  const row = (label, value) => (value || value === 0 ? `${label} : ${value}<br>` : '');
  const km = (p) => `<small>${number(p.km)} km ${t('kmFrom')}</small>`;
  const icon = (cls, html, size) => L.divIcon({ className: `risk-icon ${cls}`, html: `<span>${html}</span>`, iconSize: [size, size] });

  // Réacteurs belges (tableau d'ENGIE Electrabel) : puissance, mise en service, arrêt définitif ou fin d'exploitation prévue
  const day = (iso) => new Date(iso).toLocaleDateString(LOCALES[lang], { day: 'numeric', month: 'short', year: 'numeric' });
  const reactorsHtml = (p) => (!p.reacteurs ? '' : `<table class="reactors"><tr><th></th><th>MW</th><th>${t('inService')}</th><th>${t('statusLabel')}</th></tr>`
    + p.reacteurs.map((r) => `<tr><td>${r.nom}</td><td>${number(r.mw)}</td><td>${new Date(r.service).getFullYear()}</td>`
      + `<td>${r.etat === 'arrêt' ? `${t('shutDown')} ${day(r.fin)}` : `${t('licensedUntil')} ${new Date(r.fin).getFullYear()}`}</td></tr>`
      + (r.arret ? `<tr><td colspan="4"><small>${t('outage2026')} ${day(r.arret.debut)} → ${day(r.arret.reprise)}. ${t('outageAfter')} ${day(r.arret.dernier_message)}. <a href="${p.arrets_source}" target="_blank" rel="noopener">Nord Pool UMM</a></small></td></tr>` : '')).join('')
    + `</table><small>${t('reactorNote')} <a href="${p.reacteurs_source}" target="_blank" rel="noopener">ENGIE Electrabel</a></small>`);

  const siteDots = async (name, color, html) => L.layerGroup((await load(name)).map(({ geometry, properties: p }) => L.circleMarker(
    [geometry.coordinates[1], geometry.coordinates[0]], { pane: 'riskMarkers', radius: 5.5, color: '#fff', weight: 1.2, fillColor: color(p), fillOpacity: 0.95 },
  ).bindPopup(() => html(p))));

  const builders = {
    chem: () => siteDots('chimie_sites', (p) => CHEM[p.kind], (p) => `<b>${p.nom}</b><br>${t(`chem_${p.kind}`)}<br>${t(`act_${p.activite}`)}<br>${row(t('address'), p.adresse)}`),
    fuel: () => siteDots('fuel', () => NEARBY.fuel, (p) => `<b>${p.nom || t('near_fuel')}</b><br>${row(t('address'), p.adresse)}${p.carburants || ''}`),
    dryclean: () => siteDots('pressings', () => NEARBY.dryclean, (p) => `<b>${p.nom || t('near_dryclean')}</b><br>${p.nom ? `${t('near_dryclean')}<br>` : ''}${row(t('address'), p.adresse)}`),
    async flood(level) {
      const features = (await load('inondations')).filter((f) => f.properties.class === FLOOD[level][1]);
      return L.geoJSON(features, { pane: 'riskAreas', interactive: false,
        style: { color: FLOOD[level][0], weight: 0.4, fillColor: FLOOD[level][0], fillOpacity: 0.55 } });
    },
    async quake() {
      const min = Number(document.getElementById('quake-min').value);
      return L.layerGroup((await load('seismes')).filter((f) => f.properties.mag >= min).map(({ geometry, properties: p }) => L.circleMarker(
        [geometry.coordinates[1], geometry.coordinates[0]], { pane: 'riskMarkers', radius: 3 + (p.mag - 2.5) * 3.2, color: '#0f4c5c', weight: 1,
          fillColor: '#2aa198', fillOpacity: 0.55 },
      ).bindPopup(() => `<b>${t('magnitude')} ${number(p.mag, 1)}</b> <small>(${p.mtype})</small> – ${new Date(p.date).toLocaleDateString(LOCALES[lang], { year: 'numeric', month: 'long', day: 'numeric' })}<br>${p.place}<br>`
        + `${row(t('maxIntensity'), p.intensite)}${km(p)}<br><small><a href="${p.url}" target="_blank" rel="noopener">${t('quakeSheet')}</a></small>`)));
    },
    async seveso() {
      return L.layerGroup((await load('seveso_sites')).map(({ geometry, properties: p }) => L.circleMarker(
        [geometry.coordinates[1], geometry.coordinates[0]], { pane: 'riskMarkers', radius: p.seuil === 'haut' ? 7 : 5, color: '#fff', weight: 1.2,
          fillColor: LEVEL[p.seuil], fillOpacity: 0.95 },
      ).bindPopup(() => `<b>${p.nom}</b><br>${t(`seuil_${p.seuil}`)} – ${t(`region_${p.region}`)}<br>${row(t('address'), p.adresse)}`
        + `${p.rayon ? `${row(t('effectsDistance'), `${number(p.rayon)} m`)}` : ''}${p.risques ? row(t('riskTypes'), p.risques.length ? p.risques.map((k) => t(`risk_${k}`)).join(', ') : '–') : ''}`
        + `${p.transfrontalier ? `${t('crossBorder')}<br>` : ''}${p.inspection ? row(t('lastInspection'), new Date(p.inspection).toLocaleDateString(LOCALES[lang], { year: 'numeric', month: 'long', day: 'numeric' })) : ''}${km(p)}`)));
    },
    async 'seveso-zones'() {
      return L.geoJSON(await load('seveso_zones'), { pane: 'riskAreas', interactive: false,
        style: ({ properties: p }) => ({ color: LEVEL[p.seuil], weight: 1, fillColor: LEVEL[p.seuil], fillOpacity: 0.16 }) });
    },
    async power() {
      return L.layerGroup((await load('electricite')).filter((f) => f.properties.kind === 'centrale' && f.properties.source !== 'nucléaire').map(({ geometry, properties: p }) => L.marker(
        [geometry.coordinates[1], geometry.coordinates[0]], { pane: 'riskMarkers', icon: icon('power', '⚡︎', 20) },
      ).bindPopup(() => `<b>${p.nom || t('power')}</b><br>${row(t('fuel'), t(`src_${p.source}`))}${row(t('output'), p.puissance ? `${number(p.puissance)} MW` : '')}`
        + `${row(t('operator'), p.exploitant)}${km(p)}`)));
    },
    async subs() {
      return L.layerGroup((await load('electricite')).filter((f) => f.properties.kind === 'poste').map(({ geometry, properties: p }) => L.marker(
        [geometry.coordinates[1], geometry.coordinates[0]], { pane: 'riskMarkers', icon: icon('sub', '', 12) },
      ).on('add', (e) => { e.target.getElement().firstChild.style.background = VOLT(p.kv); })
        .bindPopup(() => `<b>${p.nom || t('subs')}</b><br>${row(t('voltage'), `${p.kv} kV`)}${row(t('operator'), p.exploitant)}${km(p)}`)));
    },
    // Lignes de 150 kV et plus : trait plus épais aux tensions élevées, pointillés pour les câbles souterrains
    async lines() {
      return L.geoJSON(await load('lignes_ht'), { pane: 'riskAreas', interactive: false,
        style: ({ properties: p }) => ({ color: VOLT(p.kv), weight: p.kv >= 380 ? 2.6 : p.kv >= 220 ? 1.9 : 1.3, opacity: 0.95, dashArray: p.souterrain ? '3 4' : null }) });
    },
    // Châteaux d'eau, réservoirs, cuves et stations d'eau (OpenStreetMap, incomplet)
    async water() {
      const size = { tour: 20, reservoir: 18, cuve: 14, station: 18 };
      return L.layerGroup((await load('reservoirs_eau')).map(({ geometry, properties: p }) => L.marker(
        [geometry.coordinates[1], geometry.coordinates[0]], { pane: 'riskMarkers', icon: icon(`water ${p.kind}`, p.kind === 'station' ? '⚙︎' : '≋', size[p.kind]) },
      ).bindPopup(() => `<b>${p.nom || t(`water_${p.kind}`)}</b>${p.nom ? `<br>${t(`water_${p.kind}`)}` : ''}<br>${row(t('operator'), p.exploitant)}`
        + `${row(t('capacity'), p.capacite ? `${number(p.capacite)} m³` : '')}${row(t('heightLabel'), p.hauteur ? `${p.hauteur} m` : '')}${row(t('since'), p.depuis)}${km(p)}`
        + `<small><a href="https://www.openstreetmap.org/${p.osm}" target="_blank" rel="noopener">OpenStreetMap</a></small>`)));
    },
    async nuclear() {
      return L.layerGroup((await load('nucleaire_sites')).map(({ geometry, properties: p }) => L.marker(
        [geometry.coordinates[1], geometry.coordinates[0]], { pane: 'riskMarkers', icon: icon('nuclear', '☢︎', 28) },
      ).bindTooltip(() => p.noms[lang], { permanent: true, direction: 'right', offset: [14, 0], className: 'risk-tip' })
        .bindPopup(() => `<b>${p.noms[lang]}</b><br>${t(`nk_${p.kind}`)} – ${t(`country_${p.pays}`)}<br>`
          + `${Object.entries(p.zones || {}).map(([zone, radius]) => `${t(`nz_${zone}`)} : ${radius} km<br>`).join('')}${km(p)}${reactorsHtml(p)}`, { maxWidth: 340 })));
    },
    async 'nuclear-zones'() {
      return L.geoJSON((await load('nucleaire_zones')).filter((f) => f.properties.zone !== 'extension'), { pane: 'riskAreas', interactive: false, style: ({ properties: p }) => NUC[p.zone] });
    },
    async 'nuclear-ext'() {
      return L.geoJSON((await load('nucleaire_zones')).filter((f) => f.properties.zone === 'extension'), { pane: 'riskAreas', interactive: false, style: NUC.extension });
    },
  };
  const builderOf = (id) => {
    const key = id.replace('chk-', '');
    return key.startsWith('flood') ? () => builders.flood(Number(key.slice(5))) : builders[key];
  };

  // Une seule construction par couche, même si plusieurs cases la demandent en même temps (« Tout cocher »)
  const building = {};
  const buildOnce = (id) => { building[id] = building[id] || builderOf(id)(); return building[id]; };

  let fitted = false;
  async function apply(id) {
    const on = checkbox(id).checked;
    if (on && !layers[id]) layers[id] = await buildOnce(id);
    if (layers[id]) toggle(layers[id], checkbox(id).checked);
    // Les zones partent des sites : le symbole de la centrale reste affiché tant qu'une zone l'est, même si la case des sites est décochée
    if (['chk-nuclear', 'chk-nuclear-zones', 'chk-nuclear-ext'].includes(id)) {
      const zonesOn = checkbox('chk-nuclear-zones').checked || checkbox('chk-nuclear-ext').checked;
      if (on && id !== 'chk-nuclear' && !checkbox('chk-nuclear').checked) checkbox('chk-nuclear').checked = true;
      const show = checkbox('chk-nuclear').checked || zonesOn;
      if (show && !layers['chk-nuclear']) layers['chk-nuclear'] = await buildOnce('chk-nuclear');
      toggle(layers['chk-nuclear'], show);
    }
    // Étendues dans l'ordre : les aléas faibles dessous, les élevés dessus
    [1000, 100, 25].forEach((level) => { const layer = layers[`chk-flood${level}`]; if (layer && map.hasLayer(layer)) layer.bringToFront(); });
    if (on && NATIONAL.includes(id) && !fitted && !selectedCommune) { fitted = true; map.fitBounds(BELGIUM, { padding: [20, 20] }); }
    // En vue nationale, le voile qui grise l'extérieur de la Région serait gênant
    map.getPane('mask').style.opacity = NATIONAL.some((key) => checkbox(key).checked) ? 0 : 1;
    mapLegend.refresh();
    document.dispatchEvent(new Event('risks-changed'));
  }
  DEFS.forEach(([id]) => checkbox(id).addEventListener('change', () => apply(id).catch(console.error)));
  const quakeMin = document.getElementById('quake-min');
  quakeMin.addEventListener('change', async () => {
    if (!layers['chk-quake']) return;
    map.removeLayer(layers['chk-quake']);
    layers['chk-quake'] = null;
    delete building['chk-quake'];
    if (checkbox('chk-quake').checked) await apply('chk-quake');
  });
  checkbox('chk-quake').addEventListener('change', (e) => { quakeMin.hidden = !e.target.checked; });
  document.getElementById('see-belgium').addEventListener('click', () => map.fitBounds(BELGIUM, { padding: [20, 20] }));

  // Légende : seulement les couches affichées
  riskLegend = () => {
    const on = (id) => checkbox(id).checked;
    const dot = (color, label, shape = 'dot') => `<div><i class="swatch ${shape}" style="background:${color}"></i><span>${label}</span></div>`;
    const sym = (cls, text, label) => `<div><i class="swatch sym ${cls}">${text}</i><span>${label}</span></div>`;
    return [
      ...[25, 100, 1000].filter((level) => on(`chk-flood${level}`)).map((level) => dot(FLOOD[level][0], t(`flood${level}`), 'fill')),
      on('chk-quake') ? `<div><i class="swatch dot" style="background:rgba(42,161,152,.55);border-color:#0f4c5c"></i><span>${t('quakeLegend')}</span></div>` : '',
      on('chk-seveso') ? dot(LEVEL.haut, t('seuil_haut')) + dot(LEVEL.bas, t('seuil_bas')) : '',
      on('chk-seveso-zones') ? dot('rgba(192,57,43,.2)', t('sevesoZones'), 'fill') : '',
      on('chk-chem') ? Object.entries(CHEM).map(([k, color]) => dot(color, t(`chem_${k}`))).join('') : '',
      on('chk-fuel') ? dot(NEARBY.fuel, t('near_fuel')) : '',
      on('chk-dryclean') ? dot(NEARBY.dryclean, t('near_dryclean')) : '',
      on('chk-power') ? sym('power', '⚡︎', t('power')) : '',
      on('chk-subs') ? dot(VOLT(380), '380 kV', 'sq') + dot(VOLT(220), '220 kV', 'sq') + dot(VOLT(150), '150 kV', 'sq') : '',
      on('chk-lines') ? `<div><i class="swatch line" style="background:${VOLT(380)}"></i><span>380 kV</span></div><div><i class="swatch line" style="background:${VOLT(220)}"></i><span>220 kV</span></div><div><i class="swatch line" style="background:${VOLT(150)}"></i><span>150 kV</span></div>` : '',
      on('chk-water') ? sym('water', '≋', t('water_tour')) + sym('water', '≋', t('water_reservoir')) + sym('water', '≋', t('water_cuve')) + sym('water', '⚙︎', t('water_station')) : '',
      on('chk-nuclear') ? sym('nuclear', '☢︎', t('nuclear')) : '',
      on('chk-nuclear-zones') ? dot('rgba(239,68,68,.45)', t('nz_reflexe'), 'fill') + dot('rgba(249,115,22,.4)', t('nz_evacuation'), 'fill') + dot('rgba(245,197,24,.3)', t('nz_abri'), 'fill zone') : '',
      on('chk-nuclear-ext') ? dot('rgba(14,165,233,.25)', t('nuclearExt'), 'fill zone ext') : '',
    ].join('');
  };

  // Fiche d'une commune : cases reliées à celles de l'encart, et nombre de sites situés sur son territoire
  const count = (name, geometry, test) => (data[name] || []).filter((f) => inGeometry(f.geometry.coordinates, geometry) && test(f.properties)).length;
  riskApi.sectionHtml = (commune) => {
    const geometry = (commune.layer ? commune.layer.feature : commune).geometry;
    Promise.all(['seveso_sites', 'electricite', 'chimie_sites', 'fuel', 'pressings'].map(load)).then(() => { if (!riskApi.counted) { riskApi.counted = true; document.dispatchEvent(new Event('risks-changed')); } });
    const box = ([id, , label]) => `<label><input type="checkbox" data-risk="${id}"${checkbox(id).checked ? ' checked' : ''}> ${t(label)}</label>`;
    const here = data.seveso_sites && data.electricite && data.chimie_sites && data.fuel && data.pressings
      ? `<p class="note">${t('sevesoIn')} : ${count('seveso_sites', geometry, () => true)} · ${t('subs')} : ${count('electricite', geometry, (p) => p.kind === 'poste')}`
        + ` · ${t('power')} : ${count('electricite', geometry, (p) => p.kind === 'centrale')}`
        + ` · ${t('chemShort')} : ${count('chimie_sites', geometry, () => true)} · ${t('place_stations_fuel')} : ${count('fuel', geometry, () => true)}`
        + ` · ${t('dryCleaners')} : ${count('pressings', geometry, () => true)}</p>` : '';
    return `<p class="note">${t('riskScope')}</p>${here}<h4>${t('naturalRisks')}</h4>${DEFS.filter((d) => d[1] === 'naturalRisks').map(box).join('')}`
      + `<h4>${t('industrialRisks')}</h4>${DEFS.filter((d) => d[1] === 'industrialRisks').map(box).join('')}`;
  };
  riskApi.set = (id, on) => { checkbox(id).checked = on; checkbox(id).dispatchEvent(new Event('change')); };
  onLanguage(() => mapLegend.refresh());
})();
