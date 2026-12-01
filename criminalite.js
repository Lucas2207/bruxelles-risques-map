// Couche criminalité : colore les communes selon les statistiques de la Police fédérale
let crimeData;
let crimeReadyResolve;
const crimeReady = new Promise((resolve) => { crimeReadyResolve = resolve; });
(() => {
  const COLORS = ['#fee5d9', '#fcae91', '#fb6a4a', '#de2d26', '#a50f15'];
  const toggleBox = checkbox('show-crime');
  const options = document.getElementById('crime-options');
  const indicatorSelect = document.getElementById('crime-indicator');
  const yearSelect = document.getElementById('crime-year');
  const metricSelect = document.getElementById('crime-metric');
  const legend = L.control({ position: 'bottomleft' });
  legend.onAdd = () => L.DomUtil.create('div', 'legend');
  let data;

  const UNITS = { rate: 'unitRate', count: 'unitCount', km2: 'unitKm2' };
  const format = (v) => number(v, v < 1 ? 2 : v < 10 ? 1 : 0);
  const label = () => t(`ind_${indicatorSelect.value}`);
  const rate = (p, count, year) => (count / getPopulation(p.NISCODE, year)) * 1000;
  const value = (p, yearIndex) => {
    const count = data.communes[p.NISCODE][indicatorSelect.value][yearIndex];
    if (metricSelect.value === 'rate') return rate(p, count, data.annees[yearIndex]);
    return metricSelect.value === 'km2' ? count / (p.AREA / 1e6) : count;
  };

  // Mêmes seuils pour les 5 années (quintiles), pour que les années soient comparables
  function breaks() {
    const all = communes.flatMap((c) => data.annees.map((_, i) => value(c.properties, i))).sort((a, b) => a - b);
    const quantiles = [0.2, 0.4, 0.6, 0.8].map((q) => all[Math.floor(q * (all.length - 1))]);
    return [...new Set(quantiles)].filter((limit) => limit > 0 && limit < all[all.length - 1]);
  }

  function popup(p) {
    const series = data.communes[p.NISCODE][indicatorSelect.value];
    const rows = data.annees.map((year, i) => `<tr><td>${year}</td><td>${format(series[i])}</td>`
      + `<td>${format(rate(p, series[i], year))}</td></tr>`).join('');
    const change = series[0] ? Math.round((series[series.length - 1] / series[0] - 1) * 100) : null;
    return `<b>${communeName(p)}</b><br>${label()}`
      + `<table class="series"><tr><th>${t('year')}</th><th>${t('facts')}</th><th>${t('perThousand')}</th></tr>${rows}</table>`
      + (change === null ? '' : `${t('change')} : ${change > 0 ? '+' : ''}${change} %<br>`)
      + `<small>${t('srcCrime')}<br>${t('srcPop')}</small>`;
  }

  function render() {
    const on = toggleBox.checked && data && communesLayer;
    options.hidden = !toggleBox.checked;
    legend.remove();
    if (on) {
      if (checkbox('show-pop').checked) checkbox('show-pop').click();
      const limits = breaks();
      const yearIndex = data.annees.indexOf(Number(yearSelect.value));
      styleFor = (feature) => ({
        ...COMMUNE_STYLE,
        fillOpacity: 0.72,
        fillColor: COLORS[limits.filter((limit) => value(feature.properties, yearIndex) > limit).length],
      });
      popupFor = popup;
      legend.addTo(map);
      const bounds = [0, ...limits];
      const classes = COLORS.slice(0, limits.length + 1);
      legend.getContainer().innerHTML = `<b>${label()}</b><br>`
        + `${t(UNITS[metricSelect.value])}, ${yearSelect.value}<br>`
        + classes.map((color, i) => `<i style="background:${color}"></i>`
          + (i === classes.length - 1 ? `${t('moreThan')} ${format(bounds[i])}` : `${format(bounds[i])} – ${format(bounds[i + 1])}`)).join('<br>');
      if (!checkbox('show-communes').checked) checkbox('show-communes').click();
    } else {
      styleFor = () => COMMUNE_STYLE;
      popupFor = communePopup;
    }
    refreshCommunes();
  }

  Promise.all([getJson('criminalite.json'), getJson('homicides.json'), populationReady]).then(([json, homicides]) => {
    data = json;
    crimeData = json;
    // Les homicides viennent des rapports communaux : même découpage, mêmes années
    Object.assign(data.indicateurs, homicides.indicateurs);
    Object.entries(homicides.communes).forEach(([ins, series]) => Object.assign(data.communes[ins], series));
    Object.keys(data.indicateurs).forEach((key) => indicatorSelect.add(new Option(t(`ind_${key}`), key)));
    indicatorSelect.value = 'cambriolage_habitation';
    [...data.annees].reverse().forEach((year) => yearSelect.add(new Option(year, year)));
    toggleBox.disabled = false;
    crimeReadyResolve(data);
  }).catch(console.error);

  onLanguage(() => {
    [...indicatorSelect.options].forEach((option) => { option.textContent = t(`ind_${option.value}`); });
    if (toggleBox.checked) render();
  });

  [toggleBox, indicatorSelect, yearSelect, metricSelect].forEach((el) => el.addEventListener('change', render));
})();
