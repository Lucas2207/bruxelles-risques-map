// Eau du robinet : pas de données ouvertes, on renvoie vers l'outil officiel de Vivaqua et la note PFAS
(() => {
  const box = document.getElementById('water-panel');
  const draw = () => {
    box.innerHTML = `<p class="note">${t('addressWaterText')}</p>`
      + `<p><a class="action link" href="${VIVAQUA[lang] || VIVAQUA.fr}" target="_blank" rel="noopener">${t('addressWaterLink')}</a></p>`
      + pfasHtml();
  };
  draw();
  onLanguage(draw);
})();
