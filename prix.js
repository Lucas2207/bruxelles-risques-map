// Prix de vente et loyers médians : couche de carte, fiches et comparateur, sur le modèle de « Prix au m² » de Paris.
// Données : scripts/build_prix.py (prix.json). Communes : 2016-2025 ; quartiers : appartements, dernière année du Monitoring.
let priceData;
const priceReady = getJson('prix.json').then((json) => { priceData = json; return json; });

const priceLevel = () => document.getElementById('price-level').value;
const lastOf = (v) => (v ? v[v.length - 1] : null);
const communePrices = (code) => (code === 'region' ? priceData?.region : priceData?.communes[String(code)]) || null;
const changeOf = (series) => {
  if (!series) return null;
  const now = lastOf(series);
  const before = series[series.length - 6]; // cinq ans plus tôt
  return now && before ? (now / before - 1) * 100 : null;
};
// quartier : [ventes, prix médian]
const quarterPrices = (code) => priceData?.quartiers[String(code)] || null;
const euros = (v) => `${number(v)} €`;
const signed = (v) => `${v > 0 ? '+' : ''}${number(v, 0)} %`;
const priceYear = () => (priceLevel() === 'communes' ? lastOf(priceData?.annees) : priceData?.annee_quartiers) || '';

const PRICE_INDICATORS = {
  priceFlat: { text: euros, value: (level, code) => (level === 'communes' ? lastOf(communePrices(code)?.app) : quarterPrices(code)?.[1]) },
  priceSales: { text: (v) => number(v), value: (level, code) => (level === 'communes' ? lastOf(communePrices(code)?.app_n) : quarterPrices(code)?.[0]) },
  rent: { communesOnly: true, text: euros, value: (level, code) => lastOf(communePrices(code)?.loyer) },
  rentChange: { communesOnly: true, text: signed, value: (level, code) => changeOf(communePrices(code)?.loyer) },
  priceHouse: { communesOnly: true, text: euros, value: (level, code) => lastOf(communePrices(code)?.mai) },
  priceChange: { communesOnly: true, text: signed, value: (level, code) => changeOf(communePrices(code)?.app) },
};
Object.values(PRICE_INDICATORS).forEach((ind) => Object.defineProperty(ind, 'year', { get: priceYear }));
const priceText = (key, v) => (v === null || v === undefined || Number.isNaN(v) ? '—' : PRICE_INDICATORS[key].text(v));

// Fiche de commune : dernière année, évolution, puis le détail année par année
function priceHtml(code) {
  const p = communePrices(code);
  if (!p) return '';
  const ref = priceData.region;
  const year = lastOf(priceData.annees);
  const row = (label, key) => `<tr><th scope="row">${label}</th><td>${lastOf(p[key]) ? euros(lastOf(p[key])) : '—'}</td>`
    + `<td>${changeOf(p[key]) === null ? '—' : signed(changeOf(p[key]))}</td><td class="ref">${euros(lastOf(ref[key]))}</td></tr>`;
  return `<table class="housing"><tr><th>${year}</th><th>${t('priceMedianShort')}</th><th>${t('priceFiveYears')}</th><th class="ref">${t('regionAvg')}</th></tr>`
    + row(t('priceFlatLabel'), 'app') + row(t('priceHouseLabel'), 'mai')
    + `</table><p class="note">${t('priceSalesLabel')} (${year}) : ${number(lastOf(p.app_n))} ${t('priceFlats')}, ${number(lastOf(p.mai_n))} ${t('priceHouses')}</p>`
    + `<table class="housing"><tr><th></th><th>${t('priceFlatLabel')}</th><th>${t('priceHouseLabel')}</th></tr>`
    + priceData.annees.map((y, i) => `<tr><th scope="row">${y}</th><td>${p.app[i] ? euros(p.app[i]) : '—'}</td><td>${p.mai[i] ? euros(p.mai[i]) : '—'}</td></tr>`).join('')
    + `</table><p class="note">${t('priceNote')}</p>` + rentHtml(p);
}

// Loyer médian des appartements (baux enregistrés) : pas de médiane régionale publiée
function rentHtml(p) {
  if (!p.loyer) return '';
  const change = changeOf(p.loyer);
  return `<p class="sub">${t('rentTitle')}</p><table class="housing"><tr><th></th><th>${t('rentMonthly')}</th></tr>`
    + priceData.annees_loyers.map((y, i) => `<tr><th scope="row">${y}</th><td>${p.loyer[i] ? euros(p.loyer[i]) : '—'}</td></tr>`).join('')
    + `</table><p class="note">${change === null ? '' : `${t('hind_rentChange')} : ${signed(change)}. `}${t('rentNote')}</p>`;
}

// Bloc repliable pour la fenêtre d'un quartier
function priceDetails(code) {
  const q = priceData && quarterPrices(code);
  if (!q) return '';
  return `<details class="housing-box"><summary>${t('priceTitle')}</summary><table class="housing">`
    + `<tr><th></th><th>${priceData.annee_quartiers}</th><th class="ref">${t('regionAvg')}</th></tr>`
    + `<tr><th scope="row">${t('hind_priceFlat')}</th><td>${q[1] ? euros(q[1]) : '—'}</td><td class="ref">${euros(priceData.region_quartiers)}</td></tr>`
    + `<tr><th scope="row">${t('hind_priceSales')}</th><td>${number(q[0])}</td><td class="ref"></td></tr></table>`
    + `<p class="note">${t('priceQuarterNote')}</p></details>`;
}

choroplethLayer({
  id: 'price', indicators: PRICE_INDICATORS, initial: 'priceFlat', tooFew: 'priceTooFew', text: priceText, ready: priceReady,
  value: (level, code, key) => PRICE_INDICATORS[key].value(level, code) ?? null,
});
