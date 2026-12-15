// Performance énergétique (certificats PEB, Bruxelles Environnement) par commune, présentée comme le DPE de la carte de Paris.
// Données : logement.json (peb = % des classes A à G des certificats valides, peb_couvert = % de logements certifiés).
const PEB_LABELS = 'ABCDEFG'.split('');
const PEB_COLORS = { A: '#009c6d', B: '#52b153', C: '#a5cc74', D: '#f4e70f', E: '#f0b40f', F: '#eb8235', G: '#d7221f' };
const pebClasses = (h, letters) => (h?.peb ? letters.split('').reduce((s, l) => s + h.peb[PEB_LABELS.indexOf(l)], 0) : null);
const PEB_INDICATORS = {
  pebFG: { value: (h) => pebClasses(h, 'FG'), year: 2025 },
  pebG: { value: (h) => pebClasses(h, 'G'), year: 2025 },
  pebAC: { value: (h) => pebClasses(h, 'ABC'), year: 2025 },
  pebCover: { value: (h) => h?.peb_couvert ?? null, year: 2025 },
};
const pebValue = (key, h) => (h ? PEB_INDICATORS[key].value(h) : null);
const pebText = (key, v) => housingPercent(v);

// Fiche : barres A → G aux couleurs de l'étiquette, part des certificats valides
function pebHtml(h) {
  if (!h?.peb) return `<p class="note">${t('pebNone')}</p>`;
  const max = Math.max(...h.peb);
  const ref = housingData.region;
  return `<p class="sub">${t('pebRating')}</p><table class="peb-bars"><tr><th></th><th></th><th>%</th></tr>`
    + PEB_LABELS.map((l, i) => `<tr><th scope="row"><span class="peb-letter" style="background:${PEB_COLORS[l]}">${l}</span></th>`
      + `<td class="bar"><i style="width:${(h.peb[i] / max) * 100}%;background:${PEB_COLORS[l]}"></i></td><td>${housingPercent(h.peb[i])}</td></tr>`).join('')
    + '</table><p>'
    + `${t('hind_pebFG')} : <b>${housingPercent(pebValue('pebFG', h))}</b><br>`
    + `${t('hind_pebAC')} : <b>${housingPercent(pebValue('pebAC', h))}</b><br>`
    + `${t('hind_pebCover')} : <b>${housingPercent(h.peb_couvert)}</b> · ${t('regionAvg')} : ${housingPercent(ref.peb_couvert)}</p>`
    + `<p class="note">${t('pebNote')}</p><p class="note">${t('pebSource')}</p>`;
}

// Couche : par commune (rouge : classes les moins bonnes ; vert : les meilleures ; gris-bleu : part certifiée)
choroplethLayer({
  id: 'peb', indicators: PEB_INDICATORS, initial: 'pebFG', text: pebText,
  value: (level, code, key) => pebValue(key, housingOf(level, code)),
  colors: (key) => {
    const rgb = key === 'pebAC' ? '0,128,85' : key === 'pebCover' ? '37,99,135' : '185,28,28';
    return [0.08, 0.22, 0.36, 0.52, 0.68].map((a) => `rgba(${rgb},${a})`);
  },
});
