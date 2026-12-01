// Couche population : population et densité par commune (IBSA / Statbel)
// getPopulation(ins, annee) sert aussi au taux de criminalité par habitant.
let population;
const populationReady = getJson('population.json').then((json) => { population = json; return json; });
const getPopulation = (ins, year) => population.communes[ins][population.annees.indexOf(year)];

(() => {
  const COLORS = ['#eff3ff', '#bdd7e7', '#6baed6', '#3182bd', '#08519c'];
  const toggleBox = checkbox('show-pop');
  const options = document.getElementById('pop-options');
  const metricSelect = document.getElementById('pop-metric');
  const yearSelect = document.getElementById('pop-year');
  const levelSelect = document.getElementById('pop-level');
  const NO_DATA = '#d1d5db';
  let quarters; // couche des quartiers, créée à la première demande
  let quartersData;
  // Les quartiers passent au-dessus des communes, dont le contour est redessiné par-dessus
  map.createPane('quarters').style.zIndex = 395;
  const outlinePane = map.createPane('outlines');
  outlinePane.style.zIndex = 396;
  outlinePane.style.pointerEvents = 'none';
  let outlines;
  const legend = L.control({ position: 'bottomleft' });
  legend.onAdd = () => L.DomUtil.create('div', 'legend');

  const format = (v) => Math.round(v).toLocaleString('fr-BE');
  const density = (p, year) => getPopulation(p.NISCODE, year) / (p.AREA / 1e6);
  const value = (p, year) => (metricSelect.value === 'density' ? density(p, year) : getPopulation(p.NISCODE, year));

  function breaks() {
    const all = communes.flatMap((c) => population.annees.map((y) => value(c.properties, y))).sort((a, b) => a - b);
    return [0.2, 0.4, 0.6, 0.8].map((q) => all[Math.floor(q * (all.length - 1))]);
  }

  function popup(p) {
    const rows = population.annees.map((year) => `<tr><td>${year}</td><td>${format(getPopulation(p.NISCODE, year))}</td>`
      + `<td>${format(density(p, year))}</td></tr>`).join('');
    return `<b>${p.NAMEFRE}</b><br>Superficie : ${(p.AREA / 1e6).toLocaleString('fr-BE', { maximumFractionDigits: 2 })} km²`
      + `<table class="series"><tr><th>1er janvier</th><th>Habitants</th><th>hab./km²</th></tr>${rows}</table>`
      + '<small>Source : IBSA &amp; Statbel (Registre national)</small>';
  }

  const colorFor = (v, limits) => COLORS[limits.filter((limit) => v > limit).length];

  function showLegend(title, limits) {
    const bounds = [0, ...limits];
    legend.addTo(map);
    legend.getContainer().innerHTML = `<b>${title}</b><br>`
      + COLORS.map((color, i) => `<i style="background:${color}"></i>`
        + (i === COLORS.length - 1 ? `plus de ${format(bounds[i])}` : `${format(bounds[i])} – ${format(bounds[i + 1])}`)).join('<br>');
  }

  function removeQuarters() {
    if (quarters) map.removeLayer(quarters);
    if (outlines) map.removeLayer(outlines);
  }

  async function renderQuarters() {
    quartersData = quartersData || await getJson('quartiers.geojson');
    // L'utilisateur a pu changer d'avis pendant le chargement
    if (!toggleBox.checked || levelSelect.value !== 'quartiers') return;
    removeQuarters();
    legend.remove();
    const field = metricSelect.value === 'density' ? 'densite' : 'population';
    const all = quartersData.features.map((f) => f.properties[field]).filter((v) => v !== null).sort((a, b) => a - b);
    const limits = [0.2, 0.4, 0.6, 0.8].map((q) => all[Math.floor(q * (all.length - 1))]);
    quarters = L.geoJSON(quartersData, {
      pane: 'quarters',
      style: (f) => ({
        color: '#fff', weight: 0.8, fillOpacity: 0.8,
        fillColor: f.properties[field] === null ? NO_DATA : colorFor(f.properties[field], limits),
      }),
      onEachFeature: (f, layer) => {
        const p = f.properties;
        layer.bindPopup(`<b>${p.nom}</b><br>${p.nom_nl}<br>Habitants (2025) : ${format(p.population)}<br>`
          + `Densité : ${p.densite === null ? 'non affichée par la source' : `${format(p.densite)} hab./km²`}<br>`
          + `Superficie : ${p.superficie.toLocaleString('fr-BE', { maximumFractionDigits: 2 })} km²<br>`
          + '<small>Source : Monitoring des Quartiers (IBSA), Statbel</small>');
      },
    }).addTo(map);
    outlines = outlines || L.geoJSON(communesLayer.toGeoJSON(), {
      pane: 'outlines', interactive: false, style: { color: '#111827', weight: 1.8, fill: false },
    });
    outlines.addTo(map);
    showLegend(`${field === 'densite' ? 'Densité (hab./km²)' : 'Population'} par quartier, 2025`, limits);
  }

  function render() {
    const byQuarter = levelSelect.value === 'quartiers';
    options.hidden = !toggleBox.checked;
    yearSelect.hidden = byQuarter;
    document.getElementById('pop-note').hidden = !byQuarter;
    legend.remove();
    removeQuarters();
    if (toggleBox.checked && byQuarter && communesLayer) {
      if (checkbox('show-crime').checked) checkbox('show-crime').click();
      styleFor = () => COMMUNE_STYLE;
      popupFor = communePopup;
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
      popupFor = popup;
      showLegend(`${metricSelect.value === 'density' ? 'Densité (hab./km²)' : 'Population'}, ${year}`, limits);
      if (!checkbox('show-communes').checked) checkbox('show-communes').click();
    } else {
      styleFor = () => COMMUNE_STYLE;
      popupFor = communePopup;
    }
    refreshCommunes();
  }

  populationReady.then(() => {
    [...population.annees].reverse().forEach((year) => yearSelect.add(new Option(year, year)));
    toggleBox.disabled = false;
  }).catch(console.error);

  [toggleBox, levelSelect, metricSelect, yearSelect].forEach((el) => el.addEventListener('change', render));
})();
