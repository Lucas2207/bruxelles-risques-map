// Axes de transport (préparation, secours, ravitaillement) : autoroutes, voies rapides, routes principales, grandes lignes de
// train et aérodromes civils ou militaires. Données : scripts/maj_lieux.py (transport/axes.json), rafraîchies chaque mois.
(() => {
  const STYLES = {
    motorway: { color: '#dc2626', weight: 3.5 },
    trunk: { color: '#f59e0b', weight: 2.5 },
    primary: { color: '#d97706', weight: 1.6 },
    rail: { color: '#6d28d9', weight: 2.2, dashArray: '7 4' },
  };
  // Grandes sorties depuis Bruxelles : directions indicatives, à partir des numéros européens
  const EXITS = [['E19 ↑', 'Antwerpen · Rotterdam'], ['E19 ↓', 'Mons · Paris'], ['E40 ←', 'Gent · Oostende'], ['E40 →', 'Leuven · Liège · Aachen'],
    ['E411', 'Namur · Luxembourg'], ['E429', 'Tournai · Lille'], ['A12', 'Antwerpen']];
  // Pays des terminus étrangers connus ; les autres terminus des trains intérieurs sont en Belgique
  const ABROAD = [[/London/, 'uk'], [/Amsterdam|Rotterdam|Lelystad/, 'nl'], [/Paris|Marne-la-Vallée|Strasbourg|Nice|Nantes|Perpignan|Lyon/, 'fr'],
    [/Frankfurt|Dortmund|Köln/, 'de'], [/Luxembourg/, 'lu'], [/Praha/, 'cz'], [/Milano/, 'it']];
  const CITY = [[/London.*/, 'London'], [/Frankfurt.*/, 'Frankfurt'], [/Paris.*/, 'Paris'], [/Marne.*/, 'Marne-la-Vallée'], [/Lyon.*/, 'Lyon'],
    [/Nice.*/, 'Nice'], [/(Amsterdam|Rotterdam|Lelystad).*/, '$1'], [/Praha.*/, 'Praha'], [/Milano.*/, 'Milano'], [/Antwerpen.*/, 'Antwerpen'],
    [/Charleroi.*/, 'Charleroi'], [/Gent.*/, 'Gent'], [/Liège.*/, 'Liège']];
  const inBrussels = (name) => /Bru(xelles|ssel(?!s Airport))|Schaarbeek/.test(name);
  function destinations(trains) {
    const found = {};
    trains.forEach(([service, , from, to]) => {
      [from, to].filter((name) => !inBrussels(name)).forEach((name) => {
        const abroad = ABROAD.find(([pattern]) => pattern.test(name));
        const country = abroad ? abroad[1] : ['international', 'high_speed', 'night'].includes(service) ? 'other' : 'be';
        const [pattern, short] = CITY.find(([p]) => p.test(name)) || [];
        (found[country] = found[country] || new Set()).add(pattern ? name.replace(pattern, short) : name);
      });
    });
    return ['uk', 'fr', 'nl', 'de', 'lu', 'cz', 'it', 'other', 'be'].filter((c) => found[c])
      .map((c) => `<b>${t(`country_${c}`)}</b> : ${[...found[c]].sort().map(escapeHtml).join(', ')}`).join('<br>');
  }

  // Les deux directions de chaque autoroute (indicatif, d'après les numéros européens)
  const MOTORWAYS = {
    E19: ['Antwerpen · Breda', 'Mons · Paris'], E40: ['Gent · Brugge · Calais', 'Leuven · Liège · Aachen'], E411: ['Bruxelles', 'Namur · Arlon · Luxembourg'],
    E42: ['Tournai · Lille', 'Charleroi · Namur · Liège'], E25: ['Maastricht', 'Liège · Bastogne · Arlon'], E17: ['Antwerpen', 'Gent · Kortrijk · Lille'],
    E313: ['Antwerpen', 'Hasselt · Liège'], E314: ['Leuven', 'Genk · Aachen'], E34: ['Antwerpen', 'Turnhout · Eindhoven'], E403: ['Brugge', 'Kortrijk · Tournai'],
    E429: ['Bruxelles', 'Tournai · Lille'], A12: ['Antwerpen', 'Bruxelles'], E420: ['Nivelles', 'Charleroi · Reims'],
  };
  // Les deux extrémités des lignes de train : OpenStreetMap (relations route=railway, 2026-12-18) ; L1, L2, L25, L27 et L50 à la main
  const LINES = {"242000": ["Creil","Jeumont"],"L03": ["Bruxelles-Midi","Bruxelles-Nord"],"L1": ["Bruxelles-Midi","Lille · Paris · London"],"L112": ["Marchienne-au-Pont","La Louvière-Centre"],"L117": ["Braine-le-Comte","Luttre"],"L12": ["Antwerpen-Centraal","Essen (frontière)"],"L123": ["Geraardsbergen","Enghien"],"L124": ["Charleroi-Central","Bruxelles-Midi"],"L124A": ["Luttre","Charleroi-Central"],"L125": ["Liège-Guillemins","Namur"],"L130": ["Namur","Charleroi-Central"],"L130B": ["Namur","Flawinne"],"L139": ["Leuven","Ottignies"],"L161": ["Schaerbeek","Namur"],"L162": ["Namur","Sterpenich (frontière)"],"L165": ["Libramont","Athus"],"L2": ["Leuven","Liège"],"L21": ["Landen","Hasselt"],"L21A": ["Hasselt","Genk-Goederen-Museumlijn"],"L25": ["Bruxelles-Nord","Antwerpen"],"L27": ["Bruxelles-Nord","Antwerpen"],"L34": ["Liège-Guillemins","Hasselt"],"L35": ["Hasselt","Leuven"],"L36": ["Bruxelles-Nord","Liège-Guillemins"],"L36N": ["Bruxelles-Nord","Leuven"],"L37": ["Liège-Guillemins","Hergenrath (frontière)"],"L40": ["Froidmont","Visé (frontière)"],"L42": ["Rivage","Gouvy (frontière)"],"L50": ["Bruxelles-Midi","Gent"],"L50A": ["Bruxelles-Midi","Oostende"],"L50C": ["Bruxelles-Midi","Denderleeuw"],"L51": ["Brugge","Blankenberge"],"L53": ["Schellebelle","Leuven"],"L55": ["Wondelgem","Zelzate (frontière)"],"L57": ["Dendermonde","Lokeren"],"L60": ["Jette","Dendermonde"],"L66": ["Brugge","Kortrijk"],"L75": ["Gent-Sint-Pieters","Mouscron (frontière)"],"L75A": ["Mouscron","Froyennes"],"L78": ["Saint-Ghislain","Tournai"],"L86": ["De Pinte","Ronse"],"L90": ["Denderleeuw","Ath"],"L90C": ["Ath","Jurbise"],"L94": ["Halle","Blandain (frontière)"],"L96": ["Bruxelles-Midi","Quévy (frontière)"],"L96E": ["Lot","Halle"],"L96N": ["Bruxelles-Midi","Halle"],"L97": ["Mons","Quiévrain"]};
  // [[numéro, départ, arrivée]] pour un tronçon (un tronçon peut porter plusieurs numéros)
  function directions(p) {
    const names = `${p.ref};${p.int_ref}`.split(';').map((r) => r.replace(/\s|\./g, '')).filter(Boolean);
    const table = p.kind === 'rail' ? LINES : p.kind === 'primary' ? {} : MOTORWAYS;
    return [...new Set(names)].filter((r) => table[r]).map((r) => [r, ...table[r]]);
  }
  const directionsHtml = (p) => directions(p).map(([ref, a, b]) => `<b>${ref}</b><br>→ ${t('axesTowards')} ${a}<br>→ ${t('axesTowards')} ${b}`).join('<br>');

  // Icônes, tailles et couleurs de la carte de Londres (style.css, .hub.airport)
  const PLANES = { civil: ['civil', 28, 'axes_civil'], militaire: ['militaire', 25, 'axes_military'], 'aérodrome': ['aerodrome', 16, 'axes_aerodrome'] };
  const PLANE_COLORS = { civil: '#b3261e', militaire: '#5b6236', aerodrome: '#c26a1b' };
  const boxes = ['roads', 'rail', 'air'].map((key) => [key, checkbox(`show-axes-${key}`)]);
  const [roads, rail, air] = boxes.map(([, box]) => box);
  map.createPane('axes').style.zIndex = 397;
  const renderer = L.svg({ pane: 'axes' });
  const group = L.layerGroup().addTo(map);
  let data;
  let airports;
  let trains;
  const load = () => {
    data = data || Promise.all([getJson('transport/axes.json'), getJson('transport/aeroports_be.geojson'), getJson('transport/trains.json'), getJson('transport/pistes.json')])
      .then(([axes, fields, services, runways]) => {
        trains = services;
        // Règle de la carte de Londres : les petits terrains en herbe n'ont pas d'intérêt pour l'acheminement
        airports = fields.features.map((f) => ({ ...f, runway: runways[f.properties.icao] }))
          .filter((f) => f.properties.type !== 'aérodrome' || (f.runway && f.runway[0] >= 800 && f.runway[1] === 'dur'));
        return axes;
      });
    return data;
  };
  const refOf = (p) => [p.ref, p.int_ref].filter(Boolean).join(' · ').replace(/;/g, ', ');

  async function render() {
    const on = boxes.some(([, box]) => box.checked);
    document.getElementById('axes-options').hidden = !on;
    group.clearLayers();
    const list = document.getElementById('axes-trains');
    list.innerHTML = '';
    if (!on) return;
    const axes = await load();
    if (rail.checked) {
      list.innerHTML = `<p class="note"><b>${t('axesTrains')}</b><br>${destinations(trains.trains)}<br><small>${t('axesTrainsNote')} ${new Date(trains.maj)
        .toLocaleDateString(LOCALES[lang], { day: 'numeric', month: 'long', year: 'numeric' })}.</small></p>`;
    }
    group.clearLayers();
    const shown = (kind) => (kind === 'rail' ? rail.checked : roads.checked);
    L.geoJSON({ type: 'FeatureCollection', features: axes.features.filter((f) => shown(f.properties.kind)) }, {
      renderer,
      style: (f) => ({ ...STYLES[f.properties.kind], opacity: 0.85 }),
      onEachFeature: (f, layer) => {
        const p = f.properties;
        if (directions(p).length) layer.bindTooltip(() => directionsHtml(p), { sticky: true });
        layer.bindPopup(() => `<b>${escapeHtml(refOf(p) || t(`axes_${p.kind}`))}</b><br>${t(`axes_${p.kind}`)}`
          + `${directions(p).length ? `<br>${directionsHtml(p)}<br><small>${t('axesDirNote')}</small>` : ''}`
          + `<br><small>${t('commercesSource')} ${new Date(axes.maj).toLocaleDateString(LOCALES[lang], { day: 'numeric', month: 'long', year: 'numeric' })}</small>`);
      },
    }).addTo(group);
    if (air.checked) {
      airports.forEach((f) => {
        const [lon, lat] = f.geometry.coordinates;
        const [cls, size, label] = PLANES[f.properties.type];
        const name = f.properties.names[lang] || f.properties.names.fr;
        L.marker([lat, lon], { title: name, zIndexOffset: 400, icon: L.divIcon({ className: `hub airport ${cls}`, iconSize: [size, size], html: '<span>✈︎</span>' }) })
          .bindPopup(() => `<b>${escapeHtml(name)}</b>${f.properties.icao ? ` (${f.properties.icao})` : ''}<br>${t(label)}`
            + `${f.runway ? `<br>${t('runway')} : ${number(f.runway[0])} m${f.runway[1] ? ` (${t(`surface_${f.runway[1]}`)})` : ''}<br><small>${t('axesRunwayNote')}</small>` : ''}`)
          .addTo(group);
      });
    }
  }

  function writeLegend() {
    const line = (key, color) => `<span><i style="display:inline-block;width:16px;height:3px;background:${color};vertical-align:middle"></i> ${t(`axes_${key}`)}</span>`;
    const plane = ([cls, , label]) => `<span><i class="dot" style="background:${PLANE_COLORS[cls]}"></i> ✈︎ ${t(label)}</span>`;
    document.getElementById('axes-legend').innerHTML = Object.entries(STYLES).map(([key, s]) => line(key, s.color)).join(' ')
      + Object.values(PLANES).map(plane).join(' ');
    document.getElementById('axes-exits').innerHTML = `<p class="note"><b>${t('axesExits')}</b><br>${EXITS.map(([ref, where]) => `${ref} : ${where}`).join('<br>')}</p>`;
  }

  boxes.forEach(([, box]) => box.addEventListener('change', () => render().catch(console.error)));
  document.getElementById('axes-country').addEventListener('click', () => map.fitBounds([[49.5, 2.55], [51.5, 6.4]]));
  onLanguage(() => { writeLegend(); render().catch(console.error); });
  writeLegend();
})();
