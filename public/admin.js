/* Panel administratora Miasta Nocy: konta, gry, dziennik zmian, porządki, kopie bazy, ustawienia serwera.
   Widzi go właściciel serwera i mianowani przez niego administratorzy. app.js woła window.mnAdmin(rola, ogłoszenie). */
(() => {
  'use strict';
  const $ = s => document.querySelector(s), $$ = s => [...document.querySelectorAll(s)];
  const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const post = (u, b) => fetch('/api/admin/' + u, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(b || {}) })
    .then(async r => ({ ok: r.ok, j: await r.json().catch(() => ({})) })).catch(() => ({ ok: false, j: { error: 'Serwer nie odpowiada.' } }));
  const day = 864e5, now = () => Date.now();
  const dt = t => t ? new Date(t).toLocaleString('pl-PL', { dateStyle: 'short', timeStyle: 'short' }) : '—';
  const ago = t => { if (!t) return 'nigdy'; const d = Math.floor((now() - t) / day); return d < 1 ? 'dziś' : d === 1 ? 'wczoraj' : d + ' dni temu'; };
  const mb = n => n >= 1048576 ? (n / 1048576).toFixed(1) + ' MB' : Math.max(1, Math.round(n / 1024)) + ' kB';
  const ROLE = { owner: '👑 właściciel', admin: '🛡️ admin' };
  const ACT = { put: 'zapis', del: 'usunięcie', login: 'logowanie', logout: 'wylogowanie', register: 'nowe konto', verify: 'potwierdzenie adresu', reset: 'nowe hasło z linku',
    password: 'zmiana hasła', profile: 'zmiana danych konta', upload: 'wgranie pliku', 'google/finish': 'nowe konto Google', 'google/unlink': 'odłączenie Google',
    gameCreate: 'nowa gra', gameDelete: 'usunięcie gry', gameRename: 'zmiana nazwy gry', memberAdd: 'dodanie gracza', memberDel: 'usunięcie gracza z gry',
    invite: 'zaproszenie', inviteAnswer: 'odpowiedź na zaproszenie', assign: 'przydział postaci', charOwner: 'zmiana właściciela postaci', fileDel: 'usunięcie pliku',
    catBulk: 'import do katalogu', catFrom: 'katalog z innej gry', cityFrom: 'miasto z innej gry', cityServerPack: 'pakiet mapy', gameFx: 'efekty gry' };
  const act = a => String(a).startsWith('admin:') ? '🛡️ ' + String(a).slice(6).replace(/-/g, ' ') : ACT[a] || a;
  let role = '', me = '', A = { users: [], games: [], ov: null }, tabNow = 'przeglad';

  /* ---------- ogłoszenie dla wszystkich ---------- */
  function announce(t) {
    for (const el of $$('.ann')) {
      const hide = !t || localStorage.getItem('mn-ann') === t;
      el.classList.toggle('hide', hide);
      if (!hide) el.innerHTML = `<b>📢 Ogłoszenie:</b> <span>${esc(t)}</span> <button type="button" class="sm f0" data-annx title="Nie pokazuj więcej">✕</button>`;
    }
  }
  document.addEventListener('click', e => { if (!e.target.closest('[data-annx]')) return; const t = e.target.closest('.ann').querySelector('span').textContent; localStorage.setItem('mn-ann', t); announce(''); });

  window.mnAdmin = (r, ann) => {
    if (r !== undefined) { role = r || ''; $('#toAdm')?.classList.toggle('hide', !role); $('#admCard')?.classList.toggle('hide', !role); if (!role) close(); }
    if (ann !== undefined) announce(ann);
  };

  /* ---------- okno panelu ---------- */
  const ov = () => $('#adm');
  function open(t) { if (!role) return; ov().classList.remove('hide'); document.body.classList.add('admon'); tab(t || tabNow); }
  function close() { ov()?.classList.add('hide'); document.body.classList.remove('admon'); }
  function msg(t, bad) { const m = $('#admMsg'); m.textContent = t || ''; m.className = 'admmsg' + (bad ? ' bad' : ''); if (t) clearTimeout(msg.t), msg.t = setTimeout(() => { m.textContent = ''; }, 8000); }
  function ask(title, body, okT = 'Tak, wykonaj') {
    const d = $('#admDlg'); $('#admDlgT').textContent = title; $('#admDlgB').innerHTML = body; $('#admDlgOk').textContent = okT;
    d.returnValue = ''; d.showModal(); return new Promise(r => { d.onclose = () => r(d.returnValue === 'ok'); });
  }
  function show(title, doc) {
    const txt = JSON.stringify(doc, null, 2), url = URL.createObjectURL(new Blob([txt], { type: 'application/json' }));
    ask(title, `<p class="mut">${mb(txt.length)} · <a href="${url}" download="${esc(title.replace(/[^\w.-]+/g, '_'))}.json">⬇ pobierz JSON</a></p><pre class="admpre">${esc(txt.length > 400000 ? txt.slice(0, 400000) + '\n… (dalej w pobranym pliku)' : txt)}</pre>`, 'Zamknij');
  }
  async function tab(t) {
    tabNow = t;
    $$('#adm .admtabs button').forEach(b => { const on = b.dataset.at === t; b.classList.toggle('on', on); b.setAttribute('aria-selected', on); });
    $('#admB').innerHTML = '<p class="mut">Wczytuję…</p>';
    try { await VIEW[t](); } catch (e) { console.error(e); $('#admB').innerHTML = '<p class="bad">Nie udało się wczytać.</p>'; }
  }
  async function load(what) {
    const r = await post(what);
    if (!r.ok) { msg(r.j.error || 'Błąd', 1); if (r.j.error && /uprawnień/.test(r.j.error)) window.mnAdmin(''); throw new Error(r.j.error); }
    return r.j;
  }

  /* ---------- widoki ---------- */
  const VIEW = {
    async przeglad() {
      const o = A.ov = await load('przeglad'); me = o.me; role = o.role;
      const s = o.stats, tile = (n, l, h = '') => `<div class="admtile" title="${esc(h)}"><b>${n}</b><span>${l}</span></div>`;
      $('#admB').innerHTML = `<p>Zalogowano jako <b>${ROLE[o.role]}</b>. ${o.owner ? 'Masz pełne prawa: mianujesz administratorów, pobierasz i przywracasz kopie bazy.' : 'Administratorów mianuje właściciel serwera.'}</p>
        <div class="admtiles">${tile(s.users, 'kont', 'bez kont pokazowych')}${tile(s.online, 'teraz online')}${tile(s.active30, 'aktywnych w 30 dni')}${tile(s.unverified, 'niepotwierdzonych')}
        ${tile(s.google, 'z Google')}${tile(s.admins, 'administratorów', 'z właścicielem')}${tile(s.games, 'gier')}${tile(s.chars, 'postaci')}${tile(s.demo, 'pokazów w toku')}${tile(s.sessions, 'aktywnych sesji')}
        ${tile(mb(s.dbSize), 'baza danych')}${tile(mb(s.uploads), 'wgrane pliki')}${tile(mb(s.audit), 'dziennik zmian')}${tile(o.backups.length, 'kopii bazy')}</div>
        <p class="mut">Poczta (potwierdzanie adresów): <b>${o.mailOn ? 'włączona' : 'wyłączona'}</b> · logowanie Google: <b>${o.googleOn ? 'włączone' : 'wyłączone'}</b> ·
        rejestracja: <b>${{ open: 'otwarta', code: 'z kodem zaproszenia', closed: 'zamknięta' }[o.settings.reg]}</b></p>
        <div class="tools"><button type="button" class="sm" data-a="kopia">💾 Zrób kopię bazy teraz</button></div>`;
    },
    async konta() {
      A.users = (await load('konta')).users;
      if (!A.ov) A.ov = await load('przeglad');
      $('#admB').innerHTML = `<div class="admf">
        <input id="aQ" placeholder="szukaj: nazwa albo e-mail" style="flex:1 1 200px">
        <label class="f0"><input type="checkbox" id="aEmpty"> bez postaci i gier</label>
        <label class="f0"><input type="checkbox" id="aUnv"> niepotwierdzone</label>
        <label class="f0">nieaktywne ponad <input id="aDays" type="number" min="0" max="3650" value="0" style="width:70px"> dni</label></div>
        <div class="admscroll"><table class="admt"><thead><tr><th><input type="checkbox" id="aAll" title="zaznacz widoczne"></th><th>Konto</th><th>E-mail</th><th>Założone</th><th>Ostatnio</th><th>Postacie</th><th>Gry MG / gracz</th><th></th></tr></thead><tbody id="aU"></tbody></table></div>
        <div class="admbar"><span id="aN">0 zaznaczonych</span>
        <label>postacie w cudzych grach <select id="aCh"><option value="del">usuń razem z kontem</option><option value="gm">przekaż MG tej gry</option></select></label>
        <label><input type="checkbox" id="aOwnG"> usuń też gry, które te konta prowadzą</label>
        <button type="button" class="sm bad" data-a="usunKonta">🗑 Usuń zaznaczone konta</button></div>
        <p class="mut">Przed każdym usunięciem serwer robi kopię bazy (zakładka „Porządki i kopie”). Konta właściciela nie da się usunąć, a konto administratora usuwa tylko właściciel.</p>`;
      for (const id of ['aQ', 'aEmpty', 'aUnv', 'aDays']) $('#' + id).oninput = drawUsers;
      $('#aAll').onchange = e => { $$('#aU input[data-sel]').forEach(c => { c.checked = e.target.checked; }); countSel(); };
      $('#aU').onchange = countSel;
      drawUsers();
    },
    async gry() {
      A.games = (await load('gry')).games;
      if (!A.users.length) A.users = (await load('konta')).users;
      $('#admB').innerHTML = `<div class="admf"><input id="gQ" placeholder="szukaj: nazwa gry albo MG" style="flex:1 1 200px">
        <label class="f0">bez zmian od ponad <input id="gDays" type="number" min="0" max="3650" value="0" style="width:70px"> dni</label></div>
        <div class="admscroll"><table class="admt"><thead><tr><th><input type="checkbox" id="gAll" title="zaznacz widoczne"></th><th>Gra</th><th>MG</th><th>Gracze</th><th>Ostatnia zmiana</th><th>Rozmiar</th><th>Pliki</th><th></th></tr></thead><tbody id="gL"></tbody></table></div>
        <div class="admbar"><span id="gN">0 zaznaczonych</span><button type="button" class="sm bad" data-a="usunGry">🗑 Usuń zaznaczone gry</button></div>
        <p class="mut">Usunięcie gry usuwa jej mapy, dzienniki, katalog i pliki; postacie wracają do właścicieli jako wolne. Przed usunięciem serwer robi kopię bazy.</p>`;
      $('#gQ').oninput = $('#gDays').oninput = drawGames;
      $('#gAll').onchange = e => { $$('#gL input[data-gsel]').forEach(c => { c.checked = e.target.checked; }); countSel(); };
      $('#gL').onchange = countSel;
      drawGames();
    },
    async zmiany(f = {}) {
      if (!A.users.length) A.users = (await load('konta')).users;
      if (!A.games.length) A.games = (await load('gry')).games;
      $('#admB').innerHTML = `<div class="admf">
        <label class="f0">z ostatnich <select id="zD"><option>1</option><option>7</option><option selected>30</option><option>90</option><option>365</option><option value="3650">wszystkie</option></select> dni</label>
        <select id="zU" class="f0"><option value="">każdy</option>${A.users.map(u => `<option value="${esc(u.id)}">${esc(u.login)}</option>`).join('')}</select>
        <select id="zG" class="f0"><option value="">każda gra</option>${A.games.map(g => `<option value="${esc(g.id)}">${esc(g.name)}</option>`).join('')}</select>
        <select id="zA" class="f0"><option value="">każda zmiana</option><option value="admin">🛡️ działania administracji</option>${Object.entries(ACT).map(([k, v]) => `<option value="${esc(k)}">${esc(v)}</option>`).join('')}</select>
        <input id="zQ" placeholder="szukaj w treści wpisu" style="flex:1 1 160px"><button type="button" class="sm f0" data-a="zmianySzukaj">🔎 Pokaż</button></div><div id="zR"></div>`;
      if (f.u) $('#zU').value = f.u;
      if (f.g) $('#zG').value = f.g;
      drawAudit();
    },
    async porzadki() {
      const o = A.ov = await load('przeglad');
      const item = (k, t, d, own) => own && !o.owner ? '' : `<li><div class="grow"><b>${t}</b><div class="mut">${d}</div><div class="mut" id="pr-${k}"></div></div>
        <button type="button" class="sm" data-a="spr" data-k="${k}">🔎 Sprawdź</button><button type="button" class="sm bad" data-a="czysc" data-k="${k}">🧹 Wyczyść</button></li>`;
      $('#admB').innerHTML = `<h3>Porządki w bazie</h3><ul class="list">
        ${item('sesje', 'Wygasłe sesje i linki', 'Stare logowania, linki z e-maili i niedokończone zakładanie kont przez Google.')}
        ${item('pokazy', 'Pokazy walki', 'Kończy wszystkie trwające pokazy (tymczasowe gry i konta pokazowe).')}
        ${item('sieroty', 'Osierocone wpisy', 'Postacie usuniętych kont, odwołania do usuniętych gier i kont.')}
        ${item('pliki', 'Nieużywane pliki', 'Pliki gier, których już nie ma, i obrazki usunięte z gier, a zostawione na dysku.')}
        ${item('dziennik', 'Dziennik zmian', 'Kasuje całą historię zmian (tylko właściciel).', 1)}</ul>
        <p class="mut">Nieużywane konta i stare gry usuwasz w zakładkach „Konta” i „Gry” – tam zaznaczasz, co dokładnie ma zniknąć.</p>
        <h3>Kopie bazy</h3><p class="mut">Serwer trzyma ${30} ostatnich kopii. Robi je sam przed każdym usuwaniem i przywracaniem.${o.owner ? ' Przywrócenie kopii cofa całą bazę do jej stanu i wylogowuje wszystkich, którzy logowali się później.' : ' Pobierać i przywracać kopie może właściciel.'}</p>
        <div class="tools"><button type="button" class="sm" data-a="kopia">💾 Zrób kopię teraz</button></div>
        <ul class="list">${o.backups.map(b => `<li><div class="grow"><b>${esc(b.name)}</b><div class="mut">${dt(b.t)} · ${mb(b.size)}</div></div>
          ${o.owner ? `<a class="sm btnl" href="/api/admin/kopia/${encodeURIComponent(b.name)}" download>⬇ pobierz</a><button type="button" class="sm bad" data-a="przywroc" data-n="${esc(b.name)}">↩ przywróć</button>` : ''}</li>`).join('') || '<li class="mut">Brak kopii.</li>'}</ul>`;
    },
    async ustawienia() {
      const o = A.ov = await load('przeglad'), s = o.settings;
      const num = (k, l, lo, hi, h) => `<label>${l}<input type="number" data-s="${k}" min="${lo}" max="${hi}" value="${esc(s[k])}"><span class="mut">${h}</span></label>`;
      $('#admB').innerHTML = `<form id="sF" class="aform admset">
        <label>Rejestracja nowych kont<select data-s="reg"><option value="open">otwarta – każdy może założyć konto</option><option value="code">z kodem zaproszenia</option><option value="closed">zamknięta – nowe konta nie powstają</option></select></label>
        <label>Kod zaproszenia<input data-s="regCode" maxlength="40" value="${esc(s.regCode)}"><span class="mut">potrzebny, gdy rejestracja jest „z kodem”</span></label>
        ${num('upMb', 'Największy wgrywany plik (MB)', 1, 100, 'tło mapy, handout, portret')}
        ${num('gameMb', 'Miejsce na pliki jednej gry (MB)', 10, 5000, '')}
        ${num('maxGames', 'Ile gier może prowadzić jedno konto', 1, 200, '')}
        ${num('maxChars', 'Ile postaci może mieć jedno konto', 1, 500, '')}
        <label><span><input type="checkbox" data-s="demo" ${s.demo ? 'checked' : ''}> Pokaz walki bez logowania włączony</span></label>
        ${num('demoMax', 'Najwięcej pokazów naraz', 1, 100, '')}
        <label>Ogłoszenie dla wszystkich<textarea data-s="announce" maxlength="1000" rows="3" placeholder="np. W sobotę o 20:00 przerwa techniczna.">${esc(s.announce)}</textarea><span class="mut">widać je na ekranie logowania i w lobby; puste – brak ogłoszenia</span></label>
        <button class="pri">💾 Zapisz ustawienia</button></form>`;
      $('#sF [data-s=reg]').value = s.reg;
      $('#sF').onsubmit = async e => {
        e.preventDefault(); const set = {};
        $$('#sF [data-s]').forEach(i => { set[i.dataset.s] = i.type === 'checkbox' ? i.checked : i.value; });
        const r = await post('ustawienia', { set });
        msg(r.ok ? 'Ustawienia zapisane.' : r.j.error, !r.ok); if (r.ok) announce(r.j.settings.announce);
      };
    },
    async admini() {
      A.users = (await load('konta')).users;
      if (!A.ov) A.ov = await load('przeglad');
      const list = A.users.filter(u => u.role), cand = A.users.filter(u => !u.role && u.ev);
      $('#admB').innerHTML = `<p><b>Właściciel</b> ma prawa absolutne i jako jedyny mianuje administratorów. <b>Administratorzy</b> pomagają pilnować serwera: przeglądają konta, gry i dziennik zmian,
        usuwają nieużywane konta i gry, robią porządki i kopie, zmieniają ustawienia serwera. Nie mianują innych, nie przywracają kopii i nie usuwają kont administratorów.</p>
        <ul class="list">${list.map(u => `<li><div class="grow"><b>${esc(u.login)}</b> <span class="badge">${ROLE[u.role]}</span><div class="mut">${esc(u.email || u.googleEmail)}${u.by ? ' · mianował(a): ' + esc(u.by) : ''} · ostatnio ${ago(u.seen)}</div></div>
          ${A.ov.owner && u.role === 'admin' ? `<button type="button" class="sm bad" data-a="konto" data-do="odbierz" data-id="${esc(u.id)}">Odbierz uprawnienia</button>` : ''}</li>`).join('')}</ul>
        ${A.ov.owner ? `<div class="admf"><select id="mA" style="flex:1 1 220px"><option value="">— wybierz konto —</option>${cand.map(u => `<option value="${esc(u.id)}">${esc(u.login)} (${esc(u.email || u.googleEmail || 'bez e-maila')})</option>`).join('')}</select>
          <button type="button" class="sm pri f0" data-a="mianuj">🛡️ Mianuj administratorem</button></div>` : ''}`;
    }
  };

  /* ---------- konta ---------- */
  function usersShown() {
    const q = ($('#aQ')?.value || '').toLowerCase(), empty = $('#aEmpty')?.checked, unv = $('#aUnv')?.checked, days = +($('#aDays')?.value || 0);
    return A.users.filter(u => (!q || (u.login + ' ' + u.email + ' ' + u.googleEmail).toLowerCase().includes(q)) && (!empty || (!u.chars && !u.gm && !u.member))
      && (!unv || !u.ev) && (!days || now() - (u.seen || u.created) > days * day));
  }
  function drawUsers() {
    const own = A.ov?.owner;
    $('#aU').innerHTML = usersShown().map(u => {
      const lock = u.id === me || u.role === 'owner' || (u.role === 'admin' && !own);
      return `<tr><td>${lock ? '' : `<input type="checkbox" data-sel="${esc(u.id)}">`}</td>
      <td><b>${u.online ? '<span class="admon1" title="online">●</span> ' : ''}${esc(u.login)}</b>${u.role ? ` <span class="badge">${ROLE[u.role]}</span>` : ''}${u.ev ? '' : ' <span class="badge bad">niepotwierdzone</span>'}</td>
      <td>${esc(u.email)}${u.googleEmail && u.googleEmail !== u.email ? `<div class="mut">Google: ${esc(u.googleEmail)}</div>` : u.googleEmail ? ' <span class="mut">(Google)</span>' : ''}</td>
      <td>${dt(u.created)}</td><td title="${dt(u.seen)}">${ago(u.seen)}</td><td>${u.chars}</td><td>${u.gm} / ${u.member}</td>
      <td class="admact"><button type="button" class="sm" data-a="podglad" data-k="user" data-id="${esc(u.id)}" title="Podgląd wpisu w bazie">🔍</button>
      <button type="button" class="sm" data-a="dziennikU" data-id="${esc(u.id)}" title="Zmiany tego konta">📜</button>
      ${lock && u.id !== me ? '' : `<button type="button" class="sm" data-a="konto" data-do="wyloguj" data-id="${esc(u.id)}" title="Wyloguj ze wszystkich urządzeń (${u.sessions} sesji)">⏏</button>
      ${u.email ? `<button type="button" class="sm" data-a="konto" data-do="reset" data-id="${esc(u.id)}" title="Wyślij link do ustawienia nowego hasła">✉</button>` : ''}
      ${u.ev ? '' : `<button type="button" class="sm" data-a="konto" data-do="potwierdz" data-id="${esc(u.id)}" title="Potwierdź adres ręcznie">✓</button>`}`}
      ${own && !u.role && u.ev ? `<button type="button" class="sm" data-a="konto" data-do="admin" data-id="${esc(u.id)}" title="Mianuj administratorem">🛡️</button>` : ''}
      ${own && u.role === 'admin' ? `<button type="button" class="sm" data-a="konto" data-do="odbierz" data-id="${esc(u.id)}" title="Odbierz uprawnienia administratora">🛡️✕</button>` : ''}</td></tr>`;
    }).join('') || '<tr><td colspan="8" class="mut">Brak kont spełniających warunki.</td></tr>';
    countSel();
  }
  function countSel() {
    if ($('#aN')) $('#aN').textContent = $$('#aU input[data-sel]:checked').length + ' zaznaczonych';
    if ($('#gN')) $('#gN').textContent = $$('#gL input[data-gsel]:checked').length + ' zaznaczonych';
  }

  /* ---------- gry ---------- */
  function drawGames() {
    const q = ($('#gQ').value || '').toLowerCase(), days = +($('#gDays').value || 0);
    const users = A.users.filter(u => u.ev);
    $('#gL').innerHTML = A.games.filter(g => (!q || (g.name + ' ' + g.gmLogin).toLowerCase().includes(q)) && (!days || now() - g.at > days * day)).map(g => `<tr>
      <td><input type="checkbox" data-gsel="${esc(g.id)}"></td><td><b>${esc(g.name)}</b><div class="mut">założona ${dt(g.created)} · ${g.groups} drużyn · ${g.chars} postaci</div></td>
      <td>${esc(g.gmLogin)}</td><td>${g.members.map(esc).join(', ') || '—'}</td><td title="${dt(g.at)}">${ago(g.at)}</td><td>${mb(g.size)}</td><td>${g.files} · ${mb(g.filesSize)}</td>
      <td class="admact"><button type="button" class="sm" data-a="podglad" data-k="game" data-id="${esc(g.id)}" title="Podgląd całej gry w bazie">🔍</button>
      <button type="button" class="sm" data-a="dziennikG" data-id="${esc(g.id)}" title="Zmiany w tej grze">📜</button>
      <select data-a2="przekaz" data-id="${esc(g.id)}" title="Przekaż grę innemu MG"><option value="">↪ przekaż MG…</option>${users.filter(u => u.id !== g.gm).map(u => `<option value="${esc(u.id)}">${esc(u.login)}</option>`).join('')}</select></td></tr>`).join('')
      || '<tr><td colspan="8" class="mut">Brak gier spełniających warunki.</td></tr>';
    countSel();
  }

  /* ---------- dziennik zmian ---------- */
  async function drawAudit() {
    const r = await post('dziennik', { days: $('#zD').value, u: $('#zU').value, g: $('#zG').value, a: $('#zA').value, q: $('#zQ').value, limit: 500 });
    if (!r.ok) return msg(r.j.error, 1);
    const s = r.j.stats, max = Math.max(1, ...s.byDay.map(d => d[1]));
    const top = (t, l) => `<div><h4>${t}</h4><ol class="admtop">${l.map(([k, n]) => `<li><span>${esc(k)}</span><b>${n}</b></li>`).join('') || '<li class="mut">—</li>'}</ol></div>`;
    $('#zR').innerHTML = `<p class="mut">Pasujących zmian: <b>${r.j.n}</b> (w dzienniku razem ${r.j.total}). Lista pokazuje najnowsze 500.</p>
      <div class="admdays" title="zmiany dzień po dniu">${s.byDay.map(([d, n]) => `<i style="height:${Math.max(4, n / max * 60)}px" title="${d}: ${n}"></i>`).join('')}</div>
      <div class="admstats">${top('Kto najwięcej zmienia', s.byUser)}${top('Rodzaje zmian', s.byAct.map(([k, n]) => [act(k), n]))}${top('Gry', s.byGame)}</div>
      <div class="admscroll"><table class="admt"><thead><tr><th>Kiedy</th><th>Kto</th><th>Co</th><th>Gra</th><th>Obiekt</th></tr></thead><tbody>
      ${r.j.list.map(e => `<tr><td>${dt(e.t)}</td><td>${esc(e.l || '—')}${e.ip ? `<div class="mut">${esc(e.ip)}</div>` : ''}</td><td>${esc(act(e.a))}</td><td>${esc(e.gn || '')}</td>
        <td>${esc(e.n || '')}${e.c ? `<div class="mut">${esc(e.c)}${e.i ? ' · ' + esc(e.i) : ''}${e.sz ? ' · ' + mb(e.sz) : ''}</div>` : e.i ? `<div class="mut">${esc(e.i)}</div>` : ''}</td></tr>`).join('') || '<tr><td colspan="5" class="mut">Brak zmian.</td></tr>'}</tbody></table></div>`;
  }

  /* ---------- przyciski ---------- */
  async function doAct(b) {
    const a = b.dataset.a;
    if (a === 'kopia') { const r = await post('kopia'); msg(r.ok ? 'Zapisano kopię: ' + r.j.name : r.j.error, !r.ok); if (r.ok && tabNow !== 'konta') tab(tabNow); return; }
    if (a === 'podglad') { const r = await post('podglad', { kind: b.dataset.k, id: b.dataset.id }); return r.ok ? show((b.dataset.k === 'game' ? 'gra-' : 'konto-') + (r.j.doc.name || r.j.doc.login || b.dataset.id), r.j.doc) : msg(r.j.error, 1); }
    if (a === 'dziennikU' || a === 'dziennikG') { tabNow = 'zmiany'; $$('#adm .admtabs button').forEach(x => x.classList.toggle('on', x.dataset.at === 'zmiany')); return VIEW.zmiany(a === 'dziennikU' ? { u: b.dataset.id } : { g: b.dataset.id }); }
    if (a === 'zmianySzukaj') return drawAudit();
    if (a === 'konto' || a === 'mianuj') {
      const id = a === 'mianuj' ? $('#mA').value : b.dataset.id, d = a === 'mianuj' ? 'admin' : b.dataset.do, u = A.users.find(x => x.id === id);
      if (!id) return msg('Wybierz konto.', 1);
      const q = { wyloguj: ['Wylogować to konto?', 'Wszystkie urządzenia konta zostaną wylogowane.'], reset: ['Wysłać link do nowego hasła?', 'Konto dostanie e-mail z linkiem do ustawienia hasła.'],
        potwierdz: ['Potwierdzić adres ręcznie?', 'Konto zacznie działać bez klikania w link z e-maila. Zrób to tylko, gdy wiesz, że adres należy do tej osoby.'],
        admin: ['Mianować administratorem?', 'Ta osoba zobaczy wszystkie konta, gry i dziennik zmian, będzie mogła usuwać nieużywane konta i gry oraz zmieniać ustawienia serwera.'],
        odbierz: ['Odebrać uprawnienia administratora?', 'Konto zostaje, znika tylko dostęp do panelu.'] }[d];
      if (!await ask(q[0] + ` (${u?.login || ''})`, `<p>${q[1]}</p>`)) return;
      const r = await post('konto', { id, do: d });
      msg(r.ok ? r.j.msg || 'Zrobione.' : r.j.error, !r.ok); if (r.ok) tab(tabNow);
      return;
    }
    if (a === 'usunKonta') {
      const ids = $$('#aU input[data-sel]:checked').map(c => c.dataset.sel); if (!ids.length) return msg('Zaznacz konta do usunięcia.', 1);
      const l = ids.map(id => A.users.find(x => x.id === id)), ownG = $('#aOwnG').checked;
      const ch = l.reduce((n, u) => n + u.chars, 0), gm = l.reduce((n, u) => n + u.gm, 0);
      if (!await ask(`Usunąć ${ids.length} kont?`, `<p>${l.map(u => '<b>' + esc(u.login) + '</b>').join(', ')}</p><p>Razem z nimi: ${ch} postaci${gm ? `, prowadzone gry: ${gm} (${ownG ? '<b>zostaną usunięte</b>' : 'konta, które prowadzą gry, zostaną pominięte'})` : ''}. Tego nie da się cofnąć inaczej niż przywróceniem kopii bazy.</p>`, '🗑 Usuń')) return;
      const r = await post('usun', { users: ids, chars: $('#aCh').value === 'gm' ? 'gm' : 'del', ownGames: ownG });
      if (!r.ok) return msg(r.j.error, 1);
      msg(`Usunięto kont: ${r.j.users}, gier: ${r.j.games}.${r.j.skipped.length ? ' Pominięte: ' + r.j.skipped.map(s => s.login + ' – ' + s.why).join('; ') : ''} Kopia: ${r.j.kopia}`);
      A.games = []; return tab('konta');
    }
    if (a === 'usunGry') {
      const ids = $$('#gL input[data-gsel]:checked').map(c => c.dataset.gsel); if (!ids.length) return msg('Zaznacz gry do usunięcia.', 1);
      if (!await ask(`Usunąć ${ids.length} gier?`, `<p>${ids.map(id => '<b>' + esc(A.games.find(g => g.id === id)?.name) + '</b>').join(', ')}</p><p>Znikną mapy, dzienniki, katalogi i pliki tych gier. Postacie wrócą do właścicieli jako wolne.</p>`, '🗑 Usuń')) return;
      const r = await post('usun', { games: ids });
      msg(r.ok ? `Usunięto gier: ${r.j.games}. Kopia: ${r.j.kopia}` : r.j.error, !r.ok); A.users = []; return tab('gry');
    }
    if (a === 'spr' || a === 'czysc') {
      const k = b.dataset.k, dry = a === 'spr';
      if (!dry && !await ask('Wyczyścić?', `<p>${esc(b.closest('li').querySelector('b').textContent)} – tego nie da się cofnąć.</p>`, '🧹 Wyczyść')) return;
      const r = await post('porzadki', { what: k, dry });
      if (!r.ok) return msg(r.j.error, 1);
      $('#pr-' + k).textContent = (dry ? 'Do usunięcia – ' : 'Usunięto – ') + r.j.msg;
      return;
    }
    if (a === 'przywroc') {
      if (!await ask('Przywrócić bazę z kopii?', `<p>Cała baza wróci do stanu z <b>${esc(b.dataset.n)}</b>. Wszystko, co zmieniono później, zniknie (zanim to nastąpi, serwer zapisze kopię obecnego stanu). Wszyscy zostaną rozłączeni.</p>`, '↩ Przywróć')) return;
      const r = await post('przywroc', { name: b.dataset.n });
      if (!r.ok) return msg(r.j.error, 1);
      msg('Przywrócono. Kopia stanu sprzed przywrócenia: ' + r.j.before);
      setTimeout(() => location.reload(), 2500);
    }
  }
  document.addEventListener('DOMContentLoaded', () => {
    const o = ov(); if (!o) return;
    $('#toAdm').onclick = () => { $('#acct')?.removeAttribute('open'); open(); };
    $('#admOpen').onclick = () => open();
    $('#admX').onclick = close;
    o.addEventListener('keydown', e => { if (e.key === 'Escape' && !$('#admDlg').open) close(); });
    $$('#adm .admtabs button').forEach(b => { b.onclick = () => tab(b.dataset.at); });
    o.addEventListener('click', e => { const b = e.target.closest('button[data-a]'); if (b && !b.disabled) { b.disabled = true; doAct(b).finally(() => { b.disabled = false; }); } });
    o.addEventListener('change', async e => {
      const s = e.target.closest('select[data-a2=przekaz]'); if (!s || !s.value) return;
      const g = A.games.find(x => x.id === s.dataset.id), u = A.users.find(x => x.id === s.value);
      if (await ask('Przekazać grę?', `<p>Gra <b>${esc(g?.name)}</b> dostanie nowego MG: <b>${esc(u?.login)}</b>. Dotychczasowy MG (${esc(g?.gmLogin)}) zostanie w niej jako gracz.</p>`, '↪ Przekaż')) {
        const r = await post('przekaz-gre', { id: s.dataset.id, to: s.value }); msg(r.ok ? 'Gra przekazana.' : r.j.error, !r.ok); if (r.ok) return tab('gry');
      }
      s.value = '';
    });
  });
})();
