// paleta kolorów zapisana w przeglądarce – ustawiana przed narysowaniem strony.
// „prosty” i „dos” to wyglądy bez efektów: data-plain wyłącza animacje (CSS) i efekty z fx.js.
window.mnTheme = t => {
  const r = document.documentElement;
  if (t) r.dataset.theme = t; else delete r.dataset.theme;
  if (t === 'prosty' || t === 'dos') r.dataset.plain = ''; else delete r.dataset.plain;
};
try { const t = localStorage.getItem("mn-theme"); if (t) window.mnTheme(t); } catch (e) { /* bez localStorage */ }
