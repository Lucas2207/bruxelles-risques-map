// Logement : composition du parc (commune et Région), résumé par quartier. Données : scripts/build_logement.py
let housing = null;
const housingReady = getJson('logement.json').then((d) => { housing = d; }).catch(console.error);

const percent = (v, digits = 1) => (v === null || v === undefined ? '–' : `${number(v, digits)} %`);

// Tableau d'une répartition : nombre, part de la commune, part de la Région
// reference = null pour la Région elle-même : pas de colonne de comparaison
function housingTable(title, labels, values, reference) {
  const sum = (v) => v.reduce((a, b) => a + b, 0);
  const rows = labels.map((label, i) => `<tr><td>${label}</td><td>${number(values[i])}</td><td>${percent((values[i] / sum(values)) * 100)}</td>`
    + `${reference ? `<td>${percent((reference[i] / sum(reference)) * 100)}</td>` : ''}</tr>`).join('');
  return `<h4>${title}</h4><table class="series housing"><tr><th></th><th>${t('housingCount')}</th><th>%</th>${reference ? `<th>${t('regionColumn')}</th>` : ''}</tr>${rows}</table>`;
}

// 1 à 5 pièces, 6 et plus, non indiqué
const groupRooms = (v) => [...v.slice(0, 5), v.slice(5, 9).reduce((a, b) => a + b, 0), v[9]];

// Section de la fiche de commune et du bandeau ; sans code : la Région
function housingHtml(code) {
  const c = code ? housing?.communes[code] : housing?.region;
  if (!c) return '';
  const r = housing.region;
  const ref = code ? r : null;
  const versus = (text) => (ref ? `<br><small>${t('regionColumn')} : ${text}</small>` : '');
  const sum = (v) => v.reduce((a, b) => a + b, 0);
  const social = (v) => `<dt>${v.label}</dt><dd>${v.value}${versus(v.region)}</dd>`;
  return `<p class="note">${t('housingTotal')} : <b>${number(sum(c.types))}</b></p>`
    + housingTable(`${t('housingType')} (2021)`, [t('housingHouse'), t('housingFlat'), t('housingOther')], c.types, ref?.types)
    + housingTable(`${t('housingTenure')} (2021)`, [t('housingOwner'), t('housingTenant'), t('housingEmpty')], c.occupation, ref?.occupation)
    + `<h4>${t('housingSocial')}</h4><dl class="facts">`
    + social({ label: `${t('housingSocialRented')} (2021)`, value: `${number(c.loues_social)} (${percent((c.loues_social / sum(c.types)) * 100)})`, region: `${number(r.loues_social)} (${percent((r.loues_social / sum(r.types)) * 100)})` })
    + social({ label: `${t('housingSocialRate')} (2025)`, value: number(c.social, 1), region: number(r.social, 1) })
    + `</dl><p class="note">${t('housingSocialBedrooms')} (2025) : ${[1, 2, 3, 4].map((i) => `${t(`housingBed${i}`)} ${percent(c[`social_${i}`])}`).join(' · ')}</p>`
    + housingTable(`${t('housingRooms')} (2021)`, ['1', '2', '3', '4', '5', t('housingSixPlus'), t('housingUnknown')], groupRooms(c.pieces), ref && groupRooms(ref.pieces))
    + housingTable(`${t('housingPeriod')} (2021)`, [t('housingBefore1945'), '1946–1960', '1961–1980', '1981–2000', t('housingSince2001'), t('housingUnknown')], c.periodes, ref?.periodes)
    + `<h4>${t('housingGarden')} (2001)</h4><p>${percent(c.jardin)}${ref ? ` <small>(${t('regionColumn')} : ${percent(r.jardin)})</small>` : ''}</p>`
    + `<p class="note">${t('housingGardenNote')}</p><p class="note">${t('housingNote')}</p>`;
}

// Fenêtre d'un quartier : parts seulement ; null = non publié (trop peu de logements)
function housingLines(code) {
  const q = housing?.quartiers[code];
  if (!q || q.maisons === null && q.proprietaires === null) return '';
  return `<b>${t('housing')}</b><br>${t('housingHouse')} : ${percent(q.maisons)} · ${t('housingFlat')} : ${percent(q.appartements)} (2021)<br>`
    + `${t('housingOwner')} : ${percent(q.proprietaires)} · ${t('housingTenant')} : ${percent(q.locataires)} (2021)<br>`
    + `${t('housingSocialRate')} : ${q.social === null ? '–' : number(q.social, 1)} (2025)<br>`
    + `${t('housingGarden')} : ${percent(q.jardin)} (2001)<br>`;
}

// Bandeau de gauche, sous « Mon quartier » : la commune choisie, sinon la Région
(() => {
  const panel = document.getElementById('housing-panel');
  const render = () => {
    const commune = communes.find((c) => c.properties.NISCODE === selectedCommune);
    panel.innerHTML = `<h4>${commune ? communeName(commune.properties) : t('regionWhole')}</h4>`
      + `${commune ? '' : `<p class="note">${t('housingPick')}</p>`}${housingHtml(commune?.properties.NISCODE)}`;
  };
  onSelection(render);
  onLanguage(render);
  housingReady.then(render);
})();
