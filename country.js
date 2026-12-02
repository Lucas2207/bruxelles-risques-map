// Fiche de la Belgique : population, superficie, PIB, routes, rail, aérien, ports (chiffres de belgique.json, avec leur source)
let showCountry = () => {};

(() => {
  const card = document.getElementById('country-card');
  const factsReady = getJson('belgique.json');
  let facts;
  const open = {};
  let visible = false;

  const link = (item) => `<a href="${item.url}" target="_blank" rel="noopener">${item.source}</a>`;
  const src = (item, year) => `<p class="src">${t('sourceWord')} : ${link(item)}${year ? ` · ${year}` : ''}${item.verifie === false ? ` · ${t('toConfirm')}` : ''}</p>`;
  const row = (label, value) => `<dt>${label}</dt><dd>${value}</dd>`;
  const section = (id, title, html) => `<details data-section="${id}"${open[id] === false ? '' : ' open'}><summary>${title}</summary>${html}</details>`;

  function render() {
    card.hidden = !visible;
    document.body.classList.toggle('country-open', visible);
    if (!visible || !facts) return;
    const f = facts;
    const year = (date) => String(date).slice(0, 4);
    const density = Math.round(f.population.valeur / f.superficie.valeur);
    const scroll = card.scrollTop;
    card.innerHTML = `<header class="box-head"><h2>${t('countryName')}</h2><button type="button" class="fold" data-close aria-label="${t('close')}">×</button></header>`
      + `<dl class="facts">${row(`${t('inhabitants')} (${year(f.population.date)})`, number(f.population.valeur))}`
      + row(t('area'), `${number(f.superficie.valeur)} km²`)
      + row(t('density'), number(density))
      + row(`${t('gdp')} (${f.pib.date})`, `${number(f.pib.valeur, 1)} ${t('billionEur')}`)
      + `${row(t('gdpPerCapita'), `${number(f.pib.par_habitant)} €`)}</dl>`
      + `<p class="src">${t('sourceWord')} : ${link(f.population)} · ${link(f.superficie)} · ${link(f.pib)}</p>`
      + section('roads', t('roads'), `<dl class="facts">${row(`${t('roadTotal')} (2023)`, `${number(f.routes.total_km)} km`)}${row(`${t('motorways')} (2015)`, `${number(f.routes.autoroutes_km)} km`)}</dl>${src(f.routes)}`)
      + section('rail', t('railway'), `<dl class="facts">${row(t('railLines'), `${number(f.rail.lignes_km)} km`)}${row(t('railTracks'), `${number(f.rail.voies_km)} km`)}</dl>${src(f.rail, f.rail.date)}`)
      + section('air', t('airSection'), `<dl class="facts">${row(t('commercialAirports'), f.air.commerciaux)}`
        + `${row(`${t('passengers')} (${f.air.date_passagers})`, t('moreThan36'))}`
        + `${row(t('aerodromesShown'), `${f.air.carte.civil + f.air.carte.militaire + f['air'].carte['aérodrome']}`)}`
        + `${row(t('ofWhichMilitary'), f.air.carte.militaire)}</dl>${src(f.air, f.air.date_passagers)}`)
      + section('ports', t('portsSection'), `<dl class="facts">${row(t('seaportsShown'), f.ports.carte.maritime)}${row(t('inlandPortsShown'), f.ports.carte['intérieur'])}`
        + `${row(t('antwerpTraffic'), `≈ ${f.ports.anvers_bruges_mt} ${t('millionTonnes')}`)}`
        + `${row(`${t('seaTraffic')} (${f.ports.statbel.date})`, `${number(f.ports.statbel.charges_mt, 1)} / ${number(f.ports.statbel.decharges_mt, 1)} ${t('millionTonnes')}`)}</dl>`
        + `<p class="src">${t('sourceWord')} : ${link(f.ports)} · <a href="${f.ports.statbel.url}" target="_blank" rel="noopener">Statbel</a> · ${t('toConfirm')}</p>`)
      + `<p class="note">${t('countryNote')}</p>`;
    card.scrollTop = scroll;
    card.querySelectorAll('details').forEach((el) => el.addEventListener('toggle', () => { open[el.dataset.section] = el.open; }));
  }

  showCountry = () => {
    map.closePopup();
    visible = true;
    factsReady.then((json) => { facts = json; render(); }).catch(console.error);
  };
  card.addEventListener('click', (e) => { if (e.target.closest('[data-close]')) { visible = false; render(); } });
  // Choisir une commune referme la fiche du pays
  onSelection(() => { if (selectedCommune) { visible = false; render(); } });
  onLanguage(render);
})();
