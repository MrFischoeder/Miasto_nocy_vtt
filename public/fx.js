'use strict';
/* Efekty ekranu: paski CRT, cyfrowe zakłócenia, iskry na krawędziach okien i „ładowanie” przy przełączaniu widoków.
   Ustawienia przychodzą od MG (FX.apply). Gracz może je u siebie przyciszyć (FX.setCalm), a przy systemowym
   „ogranicz ruch” animacje są wyłączone. */
(() => {
  const DEF = { glitch: false, every: 4, scan: 45, spark: true, matrix: true };
  const reduce = matchMedia('(prefers-reduced-motion: reduce)');
  let cfg = { ...DEF }, calm = localStorage.getItem('fxCalm') === '1';
  const moving = () => !calm && !reduce.matches && !document.hidden && !document.documentElement.hasAttribute('data-plain');

  const layer = document.createElement('div');
  layer.id = 'fx';
  layer.setAttribute('aria-hidden', 'true');
  document.addEventListener('DOMContentLoaded', () => document.body.append(layer));
  if (document.body) document.body.append(layer);

  function apply(fx) {
    cfg = { ...DEF, ...(fx || {}) };
    const s = cfg.scan / 100;
    const root = document.documentElement.style;
    root.setProperty('--scan', (s * 0.5).toFixed(3));        // ciemność pasków
    document.documentElement.classList.toggle('crisp', cfg.scan < 15);
  }

  /* ---------- zakłócenie: przesunięte pasy ekranu, rozszczepienie kolorów, cyfrowy szum ---------- */
  function rng(seed) { let x = seed >>> 0 || 1; return () => ((x = (x * 1664525 + 1013904223) >>> 0) / 4294967296); }
  function glitch(seed = Math.random() * 1e9, power = 1) {
    if (!moving()) return;
    const r = rng(seed), box = document.createElement('div');
    box.className = 'gl-box';
    const bands = 3 + Math.floor(r() * 4) + power * 2;
    for (let i = 0; i < bands; i++) {
      const b = document.createElement('i');
      const h = 2 + r() * (power > 1 ? 9 : 6);
      b.style.cssText = `top:${(r() * (100 - h)).toFixed(1)}%;height:${h.toFixed(1)}%;--dx:${((r() - .5) * 40 * power).toFixed(0)}px;` +
        `animation-delay:${(r() * 220).toFixed(0)}ms;--c:${r() < .5 ? 'var(--acc)' : 'var(--acc2)'}`;
      box.append(b);
    }
    for (let i = 0; i < 2 + power; i++) {
      const t = document.createElement('b');
      t.textContent = Array.from({ length: 6 + Math.floor(r() * 18) }, () => GLYPHS[Math.floor(r() * GLYPHS.length)]).join('');
      t.style.cssText = `top:${(r() * 92).toFixed(1)}%;left:${(r() * 80).toFixed(1)}%;animation-delay:${(r() * 300).toFixed(0)}ms`;
      box.append(t);
    }
    layer.append(box);
    document.documentElement.classList.add('glitching');
    const dur = 650 + power * 250;
    setTimeout(() => { box.remove(); document.documentElement.classList.remove('glitching'); }, dur);
  }

  /* ---------- iskra biegnąca po krawędzi losowego okna ---------- */
  function spark() {
    if (!cfg.spark || !moving()) return;
    const cards = [...document.querySelectorAll('.card, .tray, dialog[open]')].filter(el => {
      const b = el.getBoundingClientRect();
      return b.width > 80 && b.height > 40 && b.bottom > 0 && b.top < innerHeight && el.offsetParent !== null;
    });
    if (!cards.length) return;
    const b = cards[Math.floor(Math.random() * cards.length)].getBoundingClientRect();
    // obwód prostokąta jako lista punktów; iskra przebiega 25–60% obwodu od losowego miejsca
    const pts = [[b.left, b.top], [b.right, b.top], [b.right, b.bottom], [b.left, b.bottom]];
    const sides = pts.map((p, i) => { const q = pts[(i + 1) % 4]; return Math.hypot(q[0] - p[0], q[1] - p[1]); });
    const per = sides.reduce((a, c) => a + c, 0);
    const at = d => { d = ((d % per) + per) % per; for (let i = 0; i < 4; i++) { if (d <= sides[i]) { const p = pts[i], q = pts[(i + 1) % 4], k = d / sides[i]; return [p[0] + (q[0] - p[0]) * k, p[1] + (q[1] - p[1]) * k]; } d -= sides[i]; } return pts[0]; };
    const start = Math.random() * per, len = per * (0.25 + Math.random() * 0.35), dir = Math.random() < .5 ? 1 : -1;
    const steps = Math.max(12, Math.round(len / 18)), frames = [];
    for (let i = 0; i <= steps; i++) {
      const [x, y] = at(start + dir * len * i / steps);
      const j = i % 3 === 0 ? 0 : (Math.random() - .5) * 3; // drganie – wygląda jak wyładowanie
      frames.push({ transform: `translate(${(x + j).toFixed(1)}px,${(y + j).toFixed(1)}px)`, opacity: i === 0 || i === steps ? 0 : 1 });
    }
    const dur = Math.min(2600, 500 + len * 2.2);
    for (let k = 0; k < 8; k++) {
      const s = document.createElement('i');
      s.className = 'spark' + (k ? ' tail' : '');
      s.style.setProperty('--k', k);
      layer.append(s);
      s.animate(frames, { duration: dur, delay: k * 9, easing: 'cubic-bezier(.3,.1,.3,1)', fill: 'both' }).finished.then(() => s.remove(), () => s.remove());
    }
    if (Math.random() < .5) setTimeout(() => flash(at(start + dir * len)), dur);
  }
  function flash([x, y]) {
    const f = document.createElement('i');
    f.className = 'zap';
    f.style.transform = `translate(${x}px,${y}px)`;
    layer.append(f);
    setTimeout(() => f.remove(), 400);
  }
  (function loop() { setTimeout(() => { spark(); loop(); }, 3500 + Math.random() * 7000); })();

  /* ---------- „ładowanie” widoku: spadające znaki, potem odsłonięcie treści ---------- */
  const GLYPHS = '01アイウエオカキクケコサシスセソタチツテトナニヌネノハヒフヘホ0123456789ABCDEF$#%&<>/\\=+*';
  function boot(el) {
    if (!el || !cfg.matrix || !moving()) return;
    const b = el.getBoundingClientRect();
    const top = Math.max(b.top, 0), h = Math.min(b.bottom, innerHeight) - top;
    if (b.width < 40 || h < 40) return;
    el.classList.remove('booting'); void el.offsetWidth; el.classList.add('booting');
    setTimeout(() => el.classList.remove('booting'), 700);
    const cv = document.createElement('canvas'), dpr = Math.min(2, devicePixelRatio || 1);
    cv.className = 'rain';
    Object.assign(cv.style, { left: b.left + 'px', top: top + 'px', width: b.width + 'px', height: h + 'px' });
    cv.width = b.width * dpr; cv.height = h * dpr;
    layer.append(cv);
    const c = cv.getContext('2d'), fs = 15, cols = Math.ceil(b.width / fs);
    c.scale(dpr, dpr);
    c.font = `${fs}px "Share Tech Mono", monospace`;
    const y = Array.from({ length: cols }, () => -Math.random() * h * 0.6);
    const sp = Array.from({ length: cols }, () => 9 + Math.random() * 14);
    const t0 = performance.now(), T = 620, CS = getComputedStyle(document.documentElement), cv1 = CS.getPropertyValue('--acc').trim() || '#ff2a6d', cv2 = CS.getPropertyValue('--acc2').trim() || '#05d9e8', cv3 = CS.getPropertyValue('--ink').trim() || '#9ff7ff';
    (function frame(now) {
      const t = (now - t0) / T;
      if (t >= 1) return cv.remove();
      c.fillStyle = 'rgba(7,4,15,.35)';
      c.fillRect(0, 0, b.width, h);
      for (let i = 0; i < cols; i++) {
        y[i] += sp[i];
        const ch = GLYPHS[(Math.random() * GLYPHS.length) | 0];
        c.fillStyle = Math.random() < .08 ? cv1 : (Math.random() < .5 ? cv2 : cv3);
        c.fillText(ch, i * fs, y[i]);
      }
      cv.style.opacity = t < .55 ? 1 : (1 - (t - .55) / .45).toFixed(2);
      requestAnimationFrame(frame);
    })(t0);
  }

  window.FX = {
    apply, glitch, boot, spark,
    get calm() { return calm; },
    setCalm(v) { calm = !!v; localStorage.setItem('fxCalm', calm ? '1' : '0'); },
    DEF
  };
  apply(DEF);
})();
