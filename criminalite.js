// Couche criminalité : colore les communes selon les statistiques de la Police fédérale
let crimeData;
let crimeLayer;
let crimeReadyResolve;
const crimeReady = new Promise((resolve) => { crimeReadyResolve = resolve; });
(() => {
  const COLORS = ['#fee5d9', '#fcae91', '#fb6a4a', '#de2d26', '#a50f15'];
  const toggleBox = checkbox('show-crime');
  const options = document.getElementById('crime-options');
  const indicatorSelect = document.getElementById('crime-indicator');
  const yearSelect = document.getElementById('crime-year');
  const metricSelect = document.getElementById('crime-metric');
  let data;

  const UNITS = { rate: 'unitRate', count: 'unitCount', km2: 'unitKm2', vs: 'unitVs' };
  // Écart à la moyenne régionale : bleu sous la moyenne, rouge au-dessus, en transparence
  const DIVERGING = ['#2166ac', '#67a9cf', '#b8d5e8', '#d9d9d9', '#f4b9a0', '#ef8a62', '#b2182b'];
  const VS_LIMITS = [-50, -25, -10, 10, 25, 50];
  const gapText = (v) => `${v > 0 ? '+' : v < 0 ? '−' : ''}${Math.abs(v)} %`;
  const regionRate = (yearIndex) => {
    const key = indicatorSelect.value;
    const year = data.annees[yearIndex];
    const total = communes.reduce((sum, c) => sum + data.communes[c.properties.NISCODE][key][yearIndex], 0);
    return (total / communes.reduce((sum, c) => sum + getPopulation(c.properties.NISCODE, year), 0)) * 1000;
  };
  const format = (v) => number(v, v < 1 ? 2 : v < 10 ? 1 : 0);
  const label = () => t(`ind_${indicatorSelect.value}`);
  const rate = (p, count, year) => (count / getPopulation(p.NISCODE, year)) * 1000;
  const value = (p, yearIndex) => {
    const count = data.communes[p.NISCODE][indicatorSelect.value][yearIndex];
    if (metricSelect.value === 'vs') return (rate(p, count, data.annees[yearIndex]) / regionRate(yearIndex) - 1) * 100;
    if (metricSelect.value === 'rate') return rate(p, count, data.annees[yearIndex]);
    return metricSelect.value === 'km2' ? count / (p.AREA / 1e6) : count;
  };

  // Mêmes seuils pour les 5 années (quintiles), pour que les années soient comparables
  function breaks() {
    const all = communes.flatMap((c) => data.annees.map((_, i) => value(c.properties, i))).sort((a, b) => a - b);
    const quantiles = [0.2, 0.4, 0.6, 0.8].map((q) => all[Math.floor(q * (all.length - 1))]);
    return [...new Set(quantiles)].filter((limit) => limit > 0 && limit < all[all.length - 1]);
  }

  function render() {
    const on = toggleBox.checked && data && communesLayer;
    options.hidden = !toggleBox.checked;
    if (on) {
      if (checkbox('show-pop').checked) checkbox('show-pop').click();
      const yearIndex = data.annees.indexOf(Number(yearSelect.value));
      if (metricSelect.value === 'vs') {
        const reference = regionRate(yearIndex);
        const classOf = (feature) => VS_LIMITS.filter((limit) => value(feature.properties, yearIndex) > limit).length;
        styleFor = (feature) => ({ ...COMMUNE_STYLE, fillOpacity: 0.55, fillColor: DIVERGING[classOf(feature)] });
        const labels = ['−50 % ' + t('orLess'), '−50 → −25 %', '−25 → −10 %', `−10 → +10 % (${t('closeToAverage')})`, '+10 → +25 %', '+25 → +50 %', `+50 % ${t('orMore')}`];
        mapLegend.setTheme(`${label()}<br>${t('unitVs')}, ${yearSelect.value}<br>${t('regionAvg')} : ${format(reference)} ${t('addressPer1000')}`, DIVERGING.map((color, i) => [color, labels[i]]));
        if (!checkbox('show-communes').checked) checkbox('show-communes').click();
        refreshCommunes();
        return;
      }
      const limits = breaks();
      styleFor = (feature) => ({
        ...COMMUNE_STYLE,
        fillOpacity: 0.72,
        fillColor: COLORS[limits.filter((limit) => value(feature.properties, yearIndex) > limit).length],
      });
      const bounds = [0, ...limits];
      const classes = COLORS.slice(0, limits.length + 1);
      mapLegend.setTheme(`${label()}<br>${t(UNITS[metricSelect.value])}, ${yearSelect.value}`, classes.map((color, i) => [color,
        i === classes.length - 1 ? `${t('moreThan')} ${format(bounds[i])}` : `${format(bounds[i])} – ${format(bounds[i + 1])}`]));
      if (!checkbox('show-communes').checked) checkbox('show-communes').click();
    } else {
      styleFor = () => COMMUNE_STYLE;
      if (!checkbox('show-pop').checked) mapLegend.setTheme();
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

  // Utilisé par la fiche de commune
  crimeLayer = {
    active: () => (toggleBox.checked ? { indicator: indicatorSelect.value, year: Number(yearSelect.value) } : null),
    show(indicator, year) {
      indicatorSelect.value = indicator;
      yearSelect.value = String(year);
      toggleBox.checked = true;
      render();
      toggleBox.dispatchEvent(new Event('change'));
    },
    hide() {
      toggleBox.checked = false;
      toggleBox.dispatchEvent(new Event('change'));
    },
  };

  [toggleBox, indicatorSelect, yearSelect, metricSelect].forEach((el) => el.addEventListener('change', render));
})();
