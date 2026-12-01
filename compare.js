// Comparaison côte à côte de 2 à 4 territoires. Un territoire = { id, type, name(), searchNames, ... } :
// communes et quartiers aujourd'hui ; d'autres villes pourront suivre le même modèle (docs/extension.md).
(() => {
  const MAX = 4;
  const YEAR_POP = 2025; // même année pour communes et quartiers
  const panel = document.getElementById('compare');
  const chosen = []; // identifiants
  let query = '';
  let crimeYear = 2025;
  let crimeMetric = 'rate';

  const plain = (s) => s.normalize('NFD').replace(/\p{Diacritic}/gu, '').toLowerCase();

  function territories() {
    const list = communes.map(({ properties: p }) => ({
      id: `c:${p.NISCODE}`, type: 'commune', code: p.NISCODE, name: () => communeName(p),
      searchNames: [p.NAMEFRE, p.NAMEDUT, p.NAMEFRE === 'Bruxelles' ? 'Brussels' : ''],
      population: () => (population ? getPopulation(p.NISCODE, YEAR_POP) : null),
      area: p.AREA / 1e6,
      density: () => (population ? getPopulation(p.NISCODE, YEAR_POP) / (p.AREA / 1e6) : null),
    }));
    (quartersData?.features || []).forEach(({ properties: p }) => list.push({
      id: `q:${p.code}`, type: 'quarter', code: p.code, name: () => quarterName(p),
      searchNames: Object.values(p.noms), population: () => p.population, area: p.superficie, density: () => p.densite,
    }));
    return list;
  }

  const find = (id) => territories().find((x) => x.id === id);
  const row = (title, cells) => `<tr><th scope="row">${title}</th>${cells.map((c) => `<td>${c}</td>`).join('')}</tr>`;
  const show = (v, digits = 0) => (v === null || v === undefined ? '—' : number(v, digits));

  function crimeValue(territory, indicator) {
    if (territory.type !== 'commune' || !crimeData) return null;
    const count = crimeData.communes[territory.code][indicator][crimeData.annees.indexOf(crimeYear)];
    if (crimeMetric === 'count') return count;
    if (crimeMetric === 'km2') return count / territory.area;
    return (count / getPopulation(territory.code, crimeYear)) * 1000;
  }

  function table(items) {
    if (!items.length) return '';
    const head = items.map((x) => `<th scope="col">${x.name()}<button type="button" class="remove" data-remove="${x.id}" `
      + `title="${t('remove')}" aria-label="${t('remove')} ${x.name()}">×</button></th>`).join('');
    let body = row(t('type'), items.map((x) => t(x.type)))
      + row(t('populationYear'), items.map((x) => show(x.population())))
      + row(t('area') + ' (km²)', items.map((x) => show(x.area, 2)))
      + row(t('density'), items.map((x) => show(x.density())));
    let crime = '';
    if (crimeData && items.some((x) => x.type === 'commune')) {
      const select = (name, options, value) => `<select data-setting="${name}">${options.map(([v, label]) => `<option value="${v}"${String(v) === String(value) ? ' selected' : ''}>${label}</option>`).join('')}</select>`;
      crime = `<tr class="group"><th colspan="${items.length + 1}">${t('crime')} `
        + select('year', [...crimeData.annees].reverse().map((y) => [y, y]), crimeYear)
        + select('metric', [['rate', t('rate')], ['count', t('count')], ['km2', t('km2')]], crimeMetric)
        + '</th></tr>'
        + Object.keys(crimeData.indicateurs).map((key) => row(t(`ind_${key}`), items.map((x) => {
          const v = crimeValue(x, key);
          return show(v, v !== null && v < 1 ? 2 : v < 10 ? 1 : 0);
        }))).join('');
    }
    body += crime;
    const hasQuarter = items.some((x) => x.type === 'quarter');
    return `<table class="compare-table"><thead><tr><td></td>${head}</tr></thead><tbody>${body}</tbody></table>`
      + (hasQuarter ? `<p class="note">${t('noQuarterCrime')}</p>` : '')
      + `<p class="note">${t('compareCare')}</p>`
      + (crime ? `<p class="note">${t('crimeNote')}</p>` : '')
      + `<p class="note">${t('srcPop')} · ${t('srcQuarters')} · ${t('srcCrime')}</p>`;
  }

  function matches() {
    const q = plain(query.trim());
    if (!q) return '';
    const found = territories()
      .filter((x) => !chosen.includes(x.id) && x.searchNames.some((n) => plain(n).includes(q)))
      .sort((a, b) => plain(b.name()).startsWith(q) - plain(a.name()).startsWith(q) || a.type.localeCompare(b.type))
      .slice(0, 8);
    return found.length
      ? found.map((x) => `<li><button type="button" data-pick="${x.id}">${x.name()} <small>${t(x.type)}</small></button></li>`).join('')
      : `<li class="note">${t('noMatch')}</li>`;
  }

  function render() {
    if (panel.hidden) return;
    const items = chosen.map(find).filter(Boolean);
    panel.innerHTML = `<header><h2>${t('compareTerritories')}</h2><button type="button" data-close>${t('close')}</button></header>`
      + (chosen.length < MAX
        ? `<p class="note">${t('compareHelp')}</p><input type="search" id="compare-input" placeholder="${t('compareInput')}" `
          + `aria-label="${t('compareInput')}" autocomplete="off"><ul id="compare-list">${matches()}</ul>`
        : `<p class="note">${t('compareFull')}</p>`)
      + table(items);
    const input = document.getElementById('compare-input');
    if (input) input.value = query;
  }

  function open() { panel.hidden = false; render(); }

  function add(id) {
    if (!chosen.includes(id) && chosen.length < MAX) chosen.push(id);
    query = '';
    open();
  }

  document.getElementById('compare-open').addEventListener('click', open);
  // Boutons placés dans les fiches de la carte
  mapElement.addEventListener('click', (e) => {
    const button = e.target.closest('[data-compare-id]');
    if (!button) return;
    add(button.dataset.compareId);
    map.closePopup();
  }, true);
  panel.addEventListener('click', (e) => {
    const target = e.target.closest('button');
    if (!target) return;
    if (target.dataset.pick) add(target.dataset.pick);
    else if (target.dataset.remove) { chosen.splice(chosen.indexOf(target.dataset.remove), 1); render(); }
    else if ('close' in target.dataset) panel.hidden = true;
  });
  panel.addEventListener('input', (e) => {
    if (e.target.id !== 'compare-input') return;
    query = e.target.value;
    document.getElementById('compare-list').innerHTML = matches();
  });
  panel.addEventListener('change', (e) => {
    if (e.target.dataset.setting === 'year') crimeYear = Number(e.target.value);
    else if (e.target.dataset.setting === 'metric') crimeMetric = e.target.value;
    else return;
    render();
  });
  onLanguage(render);
  Promise.all([crimeReady, quartersReady, populationReady]).then(render).catch(console.error);
})();
