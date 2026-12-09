/* Pokaz strzelaniny („demo”): serwer zakłada jednorazową grę z kontami MG i dwojga graczy (/api/demo),
   a ten skrypt prowadzi walkę krok po kroku – klika w prawdziwy interfejs i przełącza widok między MG a graczami
   (przeładowanie karty z innym tokenem sesji). Rzuty są prawdziwe, więc każdy pokaz kończy się trochę inaczej.
   Stan pokazu: sessionStorage 'mn-demo' = {game, toks:{gm,p1,p2}, as, step, run, cap, auto}. */
(() => {
  const $ = s => document.querySelector(s), $$ = s => [...document.querySelectorAll(s)];
  const KEY = 'mn-demo', sl = ms => new Promise(r => setTimeout(r, ms));
  const get = () => { try { return JSON.parse(sessionStorage.getItem(KEY) || 'null'); } catch (e) { return null; } };
  const put = d => { try { sessionStorage.setItem(KEY, JSON.stringify(d)); } catch (e) { /* tryb prywatny */ } };
  const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

  // wejście do pokazu: przyciski [data-demo] na ekranie logowania, w lobby i w menu gry
  async function start() {
    const b = $$('[data-demo]');
    b.forEach(x => { x.disabled = true; });
    try {
      const r = await fetch('/api/demo', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: '{}' });
      const j = await r.json().catch(() => ({}));
      if (!r.ok || !j.game) throw new Error(j.error || 'Nie udało się uruchomić pokazu.');
      put({ game: j.game, toks: j.toks, as: 'gm', step: -1, run: 0, cap: '', auto: false });
      location.href = LINK ? '/demo' : '/';
    } catch (e) { alert(e.message); if (LINK) location.href = '/'; b.forEach(x => { x.disabled = false; }); }
  }
  document.addEventListener('click', e => { const b = e.target.closest('[data-demo]'); if (b) { e.preventDefault(); start(); } });

  // link do wysłania znajomym: /demo od razu zakłada pokaz – bez logowania i bez klikania
  const LINK = location.pathname === '/demo';
  const D = get();
  if (LINK && !D?.toks?.[D?.as]) {
    const w = document.createElement('div');
    w.className = 'demoWait';
    w.innerHTML = '<h2>Miasto Nocy</h2><p>Przygotowuję pokaz strzelaniny…</p>';
    document.body.append(w);
    start();
    return;
  }
  if (!D || !D.toks?.[D.as]) return;
  const WHO = { gm: 'Mistrz Gry', p1: 'Ola – gra Kirą', p2: 'Bartek – gra Vexem' };

  /* ---------- pomocnicy: klikanie w prawdziwy interfejs ---------- */
  async function until(f, ms = 8000) { const t = Date.now(); for (;;) { const v = f(); if (v) return v; if (Date.now() - t > ms) return null; await sl(80); } }
  const tab = async t => { $(`#tabs [data-t="${t}"]`)?.click(); await sl(350); };
  function hi(sel) {
    $$('.demoHi').forEach(e => e.classList.remove('demoHi'));
    const e = sel && $(sel);
    if (e) { e.classList.add('demoHi'); e.scrollIntoView({ block: 'center', behavior: 'smooth' }); }
  }
  const optBy = (sel, txt) => [...($(sel)?.options || [])].find(o => o.textContent.includes(txt));
  async function pick(sel, txt) {
    const o = await until(() => optBy(sel, txt), 4000);
    if (!o) return false;
    $(sel).value = o.value; $(sel).dispatchEvent(new Event('change', { bubbles: true })); await sl(250);
    return true;
  }
  const check = (sel, on) => { const e = $(sel); if (e && e.checked !== on) { e.checked = on; e.dispatchEvent(new Event('change', { bubbles: true })); } };
  const val = (sel, v) => { const e = $(sel); if (e) { e.value = v; e.dispatchEvent(new Event('change', { bubbles: true })); } };
  async function dlgOk(fill = {}) {
    if (!await until(() => $('#dlg[open]'), 4000)) return false;
    for (const [k, v] of Object.entries(fill)) { const e = $(`#dlgB [name="${k}"]`); if (e) e.value = v; }
    await sl(500); $('#dlg button[value=ok]').click(); await sl(300);
    return true;
  }
  const alive = n => $$('#fList tr').some(tr => !tr.classList.contains('mut') && tr.cells[0]?.textContent.trim() === n);
  const lastNote = () => $('#last .mut')?.textContent || '';
  const nowActs = () => $('#iniNow .nm')?.textContent || '';
  // „Następny” w inicjatywie aż do wskazanej postaci (z pominięciem reszty kolejki)
  async function turnTo(name) {
    await tab('init');
    for (let i = 0; i < 8 && !nowActs().includes(name); i++) { $('#next')?.click(); await sl(450); }
    return nowActs().includes(name);
  }
  // pełny atak przez zakładkę „Walka”: kto, w kogo, czym; forsuje pudło, zatwierdza i zwraca opis wyniku
  async function attack(a, t, w, ammo, push = true) {
    await tab('fight');
    if (!await pick('#fA', a)) return `(${a} nie może teraz atakować)`;
    if (!await pick('#fT', t)) return `(nie widać celu: ${t})`;
    if (w) await pick('#fW', w);
    check('#fAim', true); await sl(150);
    val('#fAmmo', String(ammo)); await sl(250);
    hi('.fcard');
    const why = $('#fInfo .bad')?.textContent;
    if (why) return `${esc(a)} nie może strzelić: ${esc(why)}`;
    $('#fGo').click();
    if (!await until(() => $('#fApply'), 9000)) return 'Rzut się nie udał – brak połączenia.';
    await sl(1600);
    let roll = $('#fRes .res')?.textContent || '', pushed = '';
    if (push && /PUDŁO/.test(roll) && $('#fPush')) {
      pushed = ` Pudło – ${esc(a)} <b>forsuje</b> rzut (przerzuca kości bez sukcesu, ale jedynki zostają – przy broni palnej obniżają jej niezawodność).`;
      $('#fPush').click(); await until(() => !$('#fPush'), 9000); await sl(1400);
      roll = $('#fRes .res')?.textContent || roll;
    }
    const before = $('#last').innerHTML;
    $('#fApply').click();
    await until(() => $('#last').innerHTML !== before, 9000); await sl(600);
    return `${pushed} Wynik: <b>${esc(roll)}</b>.<br><span class="mut">${esc(lastNote())}</span>`;
  }

  /* ---------- scenariusz ---------- */
  const STEPS = [
    { as: 'gm', t: 'Zasadzka w Magazynie 7', run: async () => {
      await tab('scene'); hi('#map');
      return 'Patrzysz oczami <b>Mistrza Gry</b>. Drużyna <b>Nocne Kruki</b> – Kira (gra nią Ola) i Vex (Bartek) – weszła do hali w dokach. ' +
        'Za kontenerami czekają trzej <b>Szczurzy</b> gangsterzy, a na dachu biura po prawej leży <b>Snajper</b>. ' +
        'Szare pola po prawej to <b>mgła wojny</b>: MG widzi pod nią wszystko, gracze – nic.'; } },
    { as: 'gm', t: 'Inicjatywa', run: async () => {
      await tab('init'); hi('#t-init .ini');
      const order = $$('#initL .who').map(e => e.firstChild?.textContent?.trim()).filter(Boolean).join(' → ');
      return `Każdy uczestnik dostał kartę 1–10, działa się od najniższej. Kolejność: <b>${esc(order)}</b>. ` +
        'MG przekazuje turę przyciskiem „Następny ▶”. Gracze widzą tę samą listę – bez Snajpera, dopóki stoi we mgle.'; } },
    { as: 'p1', t: 'Oczami gracza', run: async () => {
      await tab('scene'); hi('#map');
      return 'Teraz to samo oczami <b>Oli</b>, która gra Kirą. Na jej mapie <b>nie ma Snajpera</b> – serwer w ogóle nie wysyła graczom żetonów stojących we mgle. ' +
        'Ola widzi tylko odsłonięte pola, swoją drużynę i Szczurów za kontenerami.'; } },
    { as: 'p1', t: 'Karta Kiry: broń', run: async () => {
      await tab('sheet'); await until(() => $('#sheet .wcard'), 4000); hi('#sheet .wcard');
      return 'Kira to <b>Solo</b>: karabin smart (sprzęg Smart Weapon Interface daje premię automatycznie), ciężki pistolet i katana. ' +
        'Na karcie widać naboje, zapas magazynków i <b>niezawodność</b> broni.'; } },
    { as: 'p1', t: 'Kira strzela', run: async () => {
      const r = await attack('Kira', 'Szczur 1', 'Sowa', 2);
      return `Tura Kiry. Ola wybiera cel (Szczur 1 w półosłonie przy kontenerze), broń i 2 kości amunicji, zaznacza „celował” i klika „Atakuj”. ` +
        `Program sam liczy zasięg, osłonę i premię z wszczepu.${r}`; } },
    { as: 'gm', t: 'Ruch Szczurów', run: async () => {
      const who = ['Szczur 1', 'Szczur 2', 'Szczur 3'].find(alive) || 'Szczur 2', down = who !== 'Szczur 1' ? 'Szczur 1 leży po strzale Kiry, więc ' : '';
      await turnTo(who);
      const r = await attack(who, 'Vex', '', 3, false);
      return `Wracamy do <b>MG</b>. ${down}MG prowadzi ruch: ${esc(who)} strzela do Vexa serią z kośćmi amunicji.${r}` +
        '<br>Każda szóstka amunicji to dodatkowe obrażenia, a ostrzał zmusza cel do testu CUF (opanowania pod ogniem).'; } },
    { as: 'p2', t: 'Vex pod ogniem', run: async () => {
      await tab('fight');
      const b = await until(() => $('#fCuf button[data-fc]:not([disabled])'), 2500);
      if (!b) { hi('#fList'); return 'Oczami <b>Bartka</b> (Vex). Seria nie wymusiła testu CUF – Vex zachowuje zimną krew.'; }
      hi('#fCuf'); await sl(800);
      const before = $('#last').innerHTML; b.click(); await until(() => $('#last').innerHTML !== before, 9000); await sl(600);
      return `Oczami <b>Bartka</b>, który gra Vexem. Po ostrzale Vex musi zdać <b>test CUF</b> – Bartek klika „Testuj CUF”.<br><span class="mut">${esc(lastNote())}</span>`; } },
    { as: 'p2', t: 'Tura Vexa', run: async () => {
      await turnTo('Vex');
      const sup = /przygwożdżony/.test($('#iniNow')?.textContent || '');
      if (sup) { hi('#iniNow'); return 'Vex jest <b>przygwożdżony</b> – leży za kontenerem i traci tę turę. Bartek może tylko czekać.'; }
      const r = await attack('Vex', 'Szczur 3', '', 1);
      return `Vex odpowiada ogniem – celuje w Szczura 3 (to <b>statysta</b>: każde trafienie od razu go przygważdża).${r}`; } },
    { as: 'gm', t: 'Strzał z ciemności', run: async () => {
      await turnTo('Snajper');
      const r = await attack('Snajper', 'Kira', '', 0, false);
      return `<b>MG</b>: tura Snajpera. Strzela z dachu do Kiry. Gracze zobaczą w dzienniku, że trafił ich „Snajper”, ale na ich mapie go nie ma – nie wiedzą, gdzie się ukrył.${r}`; } },
    { as: 'p1', t: 'Granat z furgonetki', run: async () => {
      await tab('stash');
      const ch = await until(() => optBy('#stC', 'Kira'), 3000); if (ch) val('#stC', ch.value);
      await sl(300); $$('#stL details').forEach(d => { d.open = true; });
      const btn = await until(() => $$('#stL [data-sa^="take|"]').find(b => b.closest('li,tr,div')?.textContent.includes('Granat')), 3000);
      hi('#t-stash .card');
      if (!btn) return 'W bagażniku nie ma już granatów.';
      await sl(900); btn.click(); await dlgOk({ q: '1' }); await sl(600);
      return 'Oczami <b>Oli</b>: Kira przypada do <b>Szarej Furgonetki</b> i bierze granat z bagażnika (zakładka „Pojazdy i bazy”). ' +
        'Granat sam trafia do broni na karcie Kiry, a w bagażniku ubywa sztuka – widzi to cała drużyna.'; } },
    { as: 'p1', t: 'Rzut granatem', run: async () => {
      await turnTo('Kira');
      const r = await attack('Kira', 'Szczur 2', 'Granat', 0);
      return `Kolejna runda. Kira rzuca granatem w Szczura 2 (zasięg daleki, test Refleks + Sprawność).${r}`; } },
    { as: 'gm', t: 'Bilans walki', run: async () => {
      await tab('fight'); await until(() => $('#fTally table'), 3000); hi('.ftally');
      return '<b>MG</b> widzi <b>bilans walki</b>: kto ile razy trafił, ile zadał i przyjął obrażeń, kogo wyłączył i ile zużył amunicji. ' +
        'Wszystkie rzuty losuje serwer, a dziennik pokazuje każdy wynik z kośćmi – nikt nie oszuka.'; } },
    { as: 'gm', t: 'Koniec walki', run: async () => {
      await tab('init'); $('#endI')?.click(); await dlgOk(); await tab('tools'); hi('#log');
      return 'MG kończy walkę: podsumowanie trafia do <b>dziennika</b>. To był cały pokaz – możesz dalej klikać sam (jako MG albo któryś z graczy), ' +
        'zacząć od nowa albo wyjść. Gra pokazowa zniknie sama po dwóch godzinach.'; } }
  ];

  /* ---------- pasek pokazu ---------- */
  const bar = document.createElement('div');
  bar.id = 'demoBar';
  bar.innerHTML = `<div class="dbh"><b>▶ POKAZ</b> <span id="dbN"></span><span class="f1"></span>
    <label>Patrz jako <select id="dbAs">${Object.entries(WHO).map(([k, v]) => `<option value="${k}">${v}</option>`).join('')}</select></label></div>
    <div id="dbT" aria-live="polite"></div>
    <div class="dbb"><button class="pri" id="dbNext">Dalej ▶</button><button id="dbAuto">⏵ Odtwarzaj sam</button>
    <button class="sm" id="dbHide" title="Zwiń pasek">▾</button><span class="f1"></span><button class="sm" id="dbNew">Od nowa</button><button class="sm" id="dbOut">Wyjdź z pokazu</button></div>`;
  document.body.append(bar);
  $('#dbAs').value = D.as;
  // na telefonie pasek boczny jest dolnym menu – pasek pokazu stoi nad nim
  const fit = () => { const n = $('nav.side'); const fixed = n && getComputedStyle(n).position === 'fixed';
    bar.style.setProperty('--dbB', fixed ? Math.max(4, innerHeight - n.getBoundingClientRect().top + 4) + 'px' : '4px'); };
  addEventListener('resize', fit); setInterval(fit, 1500); fit();
  let busy = false, autoT = null;
  const draw = () => {
    const i = D.step, s = STEPS[i];
    $('#dbN').textContent = s ? `${i + 1}/${STEPS.length} · ${s.t} · widok: ${WHO[D.as]}` : `widok: ${WHO[D.as]}`;
    $('#dbT').innerHTML = busy ? '<span class="mut">…trwa akcja…</span>' + (D.cap ? '<br>' + D.cap : '') : D.cap || 'Kliknij „Dalej”, a program rozegra walkę krok po kroku.';
    $('#dbNext').disabled = busy || i >= STEPS.length - 1;
    $('#dbNext').textContent = i >= STEPS.length - 1 ? 'Koniec pokazu' : 'Dalej ▶';
    $('#dbAuto').textContent = D.auto ? '⏸ Pauza' : '⏵ Odtwarzaj sam';
  };
  const switchTo = as => { D.as = as; put(D); location.reload(); };
  async function go(i) {
    const s = STEPS[i];
    if (!s || busy) return;
    clearTimeout(autoT);
    if (s.as !== D.as) { D.run = i; D.cap = `<span class="mut">Przełączam widok: ${WHO[s.as]}…</span>`; put(D); return switchTo(s.as); }
    busy = true; draw();
    let cap;
    try { cap = await s.run(); } catch (e) { console.error(e); cap = 'Ten krok się nie udał – kliknij „Dalej”, żeby iść dalej.'; }
    busy = false; D.step = i; D.cap = cap; delete D.run; put(D); draw();
    if (D.auto && i < STEPS.length - 1) autoT = setTimeout(() => go(D.step + 1), 9000);
  }
  $('#dbNext').onclick = () => go(D.step + 1);
  $('#dbAuto').onclick = () => { D.auto = !D.auto; put(D); draw(); clearTimeout(autoT); if (D.auto && !busy) go(D.step + 1); };
  $('#dbAs').onchange = () => switchTo($('#dbAs').value);
  $('#dbHide').onclick = () => bar.classList.toggle('min');
  $('#dbNew').onclick = start;
  $('#dbOut').onclick = () => { try { sessionStorage.removeItem(KEY); } catch (e) { /* nic */ } location.href = '/'; };
  draw();

  // po wczytaniu: czekaj na grę i mapę, potem dokończ krok, dla którego przełączono widok
  (async () => {
    const ok = await until(() => $('#game:not(.hide)') && $('#map .tok'), 15000);
    if (!ok) return;
    await sl(600);
    if (Number.isInteger(D.run)) go(D.run);
    else if (D.step >= 0 && D.auto) autoT = setTimeout(() => go(D.step + 1), 4000);
  })();
})();
