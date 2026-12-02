// Couche population : population et densité par commune (IBSA / Statbel)
// getPopulation(ins, annee) sert aussi au taux de criminalité par habitant.
let population;
const populationReady = getJson('population.json').then((json) => { population = json; return json; });
const getPopulation = (ins, year) => population.communes[ins][population.annees.indexOf(year)];
let popLayer;

(() => {
  const COLORS = ['#eff3ff', '#bdd7e7', '#6baed6', '#3182bd', '#08519c'];
  const toggleBox = checkbox('show-pop');
  const options = document.getElementById('pop-options');
  const metricSelect = document.getElementById('pop-metric');
  const yearSelect = document.getElementById('pop-year');
  const levelSelect = document.getElementById('pop-level');
  const NO_DATA = '#d1d5db';
  let quarters; // couche des quartiers, créée à la première demande
  // Les quartiers passent au-dessus des communes, dont le contour est redessiné par-dessus
  map.createPane('quarters').style.zIndex = 395;
  const outlinePane = map.createPane('outlines');
  outlinePane.style.zIndex = 396;
  outlinePane.style.pointerEvents = 'none';
  let outlines;

  // Quartiers cliquables en permanence (traits invisibles) : un clic donne leurs chiffres
  map.createPane('quarterHit').style.zIndex = 391;
  quartersReady.then((data) => L.geoJSON(data, {
    pane: 'quarterHit',
    style: { color: '#f59e0b', weight: 2.5, opacity: 0, fill: true, fillOpacity: 0 },
    onEachFeature: (f, layer) => {
      layer.bindPopup(() => quarterPopup(f.properties));
      layer.on('mouseover', () => layer.setStyle({ opacity: 1 }));
      layer.on('mouseout', () => layer.setStyle({ opacity: 0 }));
    },
  }).addTo(map)).catch(console.error);

  const format = (v) => number(Math.round(v));
  const density = (p, year) => getPopulation(p.NISCODE, year) / (p.AREA / 1e6);
  const value = (p, year) => (metricSelect.value === 'density' ? density(p, year) : getPopulation(p.NISCODE, year));

  function breaks() {
    const all = communes.flatMap((c) => population.annees.map((y) => value(c.properties, y))).sort((a, b) => a - b);
    return [0.2, 0.4, 0.6, 0.8].map((q) => all[Math.floor(q * (all.length - 1))]);
  }

  const colorFor = (v, limits) => COLORS[limits.filter((limit) => v > limit).length];

  function showLegend(title, limits) {
    const bounds = [0, ...limits];
    mapLegend.setTheme(title, COLORS.map((color, i) => [color,
      i === COLORS.length - 1 ? `${t('moreThan')} ${format(bounds[i])}` : `${format(bounds[i])} – ${format(bounds[i + 1])}`]));
  }

  function removeQuarters() {
    if (quarters) map.removeLayer(quarters);
    if (outlines) map.removeLayer(outlines);
  }

  async function renderQuarters() {
    await quartersReady;
    // L'utilisateur a pu changer d'avis pendant le chargement
    if (!toggleBox.checked || levelSelect.value !== 'quartiers') return;
    removeQuarters();
    const field = metricSelect.value === 'density' ? 'densite' : 'population';
    const all = quartersData.features.map((f) => f.properties[field]).filter((v) => v !== null).sort((a, b) => a - b);
    const limits = [0.2, 0.4, 0.6, 0.8].map((q) => all[Math.floor(q * (all.length - 1))]);
    quarters = L.geoJSON(quartersData, {
      pane: 'quarters',
      // Commune choisie : seuls ses quartiers sont affichés
      filter: (f) => !selectedCommune || communeOfQuarter(f.properties) === selectedCommune,
      style: (f) => ({
        color: '#fff', weight: 0.8, fillOpacity: 0.8,
        fillColor: f.properties[field] === null ? NO_DATA : colorFor(f.properties[field], limits),
      }),
      onEachFeature: (f, layer) => { layer.bindPopup(() => quarterPopup(f.properties)); },
    }).addTo(map);
    outlines = outlines || L.geoJSON(communesLayer.toGeoJSON(), {
      pane: 'outlines', interactive: false, style: { color: '#111827', weight: 1.8, fill: false },
    });
    outlines.addTo(map);
    showLegend(`${field === 'densite' ? t('density') : t('population')} ${t('perQuarter')}, 2025`, limits);
  }

  function render() {
    const byQuarter = levelSelect.value === 'quartiers';
    options.hidden = !toggleBox.checked;
    yearSelect.hidden = byQuarter;
    document.getElementById('pop-note').hidden = !byQuarter;
    removeQuarters();
    if (toggleBox.checked && byQuarter && communesLayer) {
      if (checkbox('show-crime').checked) checkbox('show-crime').click();
      styleFor = () => COMMUNE_STYLE;
      map.closePopup();
      renderQuarters().catch(console.error);
    } else if (toggleBox.checked && population && communesLayer) {
      // Une seule couche colore les communes à la fois
      if (checkbox('show-crime').checked) checkbox('show-crime').click();
      const limits = breaks();
      const year = Number(yearSelect.value);
      styleFor = (feature) => ({
        ...COMMUNE_STYLE,
        fillOpacity: 0.72,
        fillColor: colorFor(value(feature.properties, year), limits),
      });
      showLegend(`${metricSelect.value === 'density' ? t('density') : t('population')}, ${year}`, limits);
      if (!checkbox('show-communes').checked) checkbox('show-communes').click();
    } else {
      styleFor = () => COMMUNE_STYLE;
      if (!checkbox('show-crime').checked) mapLegend.setTheme();
    }
    refreshCommunes();
  }

  populationReady.then(() => {
    [...population.annees].reverse().forEach((year) => yearSelect.add(new Option(year, year)));
    toggleBox.disabled = false;
  }).catch(console.error);

  [toggleBox, levelSelect, metricSelect, yearSelect].forEach((el) => el.addEventListener('change', render));
  onLanguage(() => { if (toggleBox.checked) render(); });
  onSelection(() => { if (toggleBox.checked && levelSelect.value === 'quartiers') render(); });

  // Utilisé par la fiche de commune
  popLayer = {
    quartersShown: () => toggleBox.checked && levelSelect.value === 'quartiers',
    showQuarters(on) {
      levelSelect.value = 'quartiers';
      toggleBox.checked = on;
      toggleBox.dispatchEvent(new Event('change'));
    },
  };
})();
