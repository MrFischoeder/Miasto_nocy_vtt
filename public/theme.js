// paleta kolorów zapisana w przeglądarce – ustawiana przed narysowaniem strony
try { const t = localStorage.getItem("mn-theme"); if (t) document.documentElement.dataset.theme = t; } catch (e) { /* bez localStorage */ }
