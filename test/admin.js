'use strict';
/* Test panelu administratora: właściciel z adresu (OWNER_EMAILS), mianowanie adminów, dziennik zmian,
   usuwanie kont i gier z kopią bazy, porządki, ustawienia serwera i przywracanie kopii. */
const { spawn } = require('child_process');
const fs = require('fs');
const os = require('os');
const path = require('path');
const assert = require('assert');
const WebSocket = require('ws');

const PORT = 4200 + Math.floor(Math.random() * 90);
const BASE = `http://127.0.0.1:${PORT}`;
const DATA = fs.mkdtempSync(path.join(os.tmpdir(), 'mn-admin-'));
const OUT = path.join(DATA, 'outbox.jsonl');
const srv = spawn(process.execPath, [path.join(__dirname, '..', 'server.js')], { env: { ...process.env, PORT, DATA_DIR: DATA, OWNER_EMAILS: 'Szef@Test.pl',
  PUBLIC_URL: BASE, MAIL_FROM: 'Miasto Nocy <noreply@test.pl>', MAIL_OUTBOX: OUT, RATE_LIMIT: 500 }, stdio: 'inherit' });
const sleep = ms => new Promise(r => setTimeout(r, ms));
const post = async (p, b, cookie = '') => {
  const r = await fetch(BASE + p, { method: 'POST', headers: { 'Content-Type': 'application/json', Cookie: cookie }, body: JSON.stringify(b || {}) });
  const sid = (r.headers.getSetCookie() || []).map(c => c.split(';')[0]).find(c => /^sid=./.test(c));
  return { status: r.status, j: await r.json(), sid };
};
const adm = (p, b, c) => post('/api/admin/' + p, b, c);
const mails = () => fs.existsSync(OUT) ? fs.readFileSync(OUT, 'utf8').trim().split('\n').map(l => JSON.parse(l)) : [];
async function account(email, login, verify = true) {
  const r = await post('/api/register', { email, login, pass: 'haslo-testowe', pass2: 'haslo-testowe' });
  assert.ok(r.j.verify, 'rejestracja ' + login);
  if (!verify) return null;
  let m; for (let i = 0; i < 50 && !m; i++) { m = mails().find(x => x.to[0].address.toLowerCase() === email.toLowerCase()); if (!m) await sleep(40); }
  const t = m.text.match(/#potwierdz=([\w-]+)/)[1];
  return (await post('/api/verify', { t })).sid;
}
function wsOf(cookie) {
  const ws = new WebSocket(`ws://127.0.0.1:${PORT}/ws`, { headers: { Cookie: cookie, Origin: BASE } }), box = [];
  ws.on('message', d => box.push(JSON.parse(d)));
  const wait = async (f, ms = 3000) => { for (let t = 0; t < ms; t += 20) { const i = box.findIndex(f); if (i >= 0) return box.splice(i, 1)[0]; await sleep(20); } throw new Error('brak wiadomości'); };
  return new Promise(ok => ws.on('open', () => ok({ ws, box, wait, send: m => ws.send(JSON.stringify(m)) })));
}

(async () => {
  for (let i = 0; i < 50; i++) { try { await fetch(BASE + '/healthz'); break; } catch (e) { await sleep(100); } }
  const szef = await account('szef@test.pl', 'Szef'), ola = await account('ola@test.pl', 'Ola'), ala = await account('ala@test.pl', 'Ala');
  await account('nikt@test.pl', 'Nikt', false);
  const me = async c => (await fetch(BASE + '/api/me', { headers: { Cookie: c } }).then(r => r.json())).user;
  assert.strictEqual((await me(szef)).role, 'owner', 'adres z OWNER_EMAILS (potwierdzony) to właściciel');
  assert.strictEqual((await me(ola)).role, '', 'zwykłe konto bez roli');
  assert.strictEqual((await adm('przeglad', {}, ola)).status, 403, 'zwykły gracz nie wchodzi do panelu');
  assert.strictEqual((await adm('przeglad', {})).status, 401, 'bez logowania nie ma panelu');

  const ov = await adm('przeglad', {}, szef);
  assert.ok(ov.j.ok && ov.j.owner && ov.j.stats.users === 4 && ov.j.stats.unverified === 1, 'przegląd: liczby kont');
  let users = (await adm('konta', {}, szef)).j.users;
  const id = l => users.find(u => u.login === l).id;
  const pv = await adm('podglad', { kind: 'user', id: id('Ola') }, szef);
  assert.ok(pv.j.doc.login === 'Ola' && !pv.j.doc.hash && !pv.j.doc.salt && pv.j.doc.hasPass, 'podgląd konta bez hasła');

  // mianowanie admina: tylko właściciel
  assert.strictEqual((await adm('konto', { id: id('Ola'), do: 'admin' }, szef)).status, 200);
  assert.strictEqual((await me(ola)).role, 'admin', 'Ola jest adminem');
  assert.strictEqual((await adm('konto', { id: id('Ala'), do: 'admin' }, ola)).status, 403, 'admin nie mianuje innych');
  assert.strictEqual((await adm('konto', { id: id('Szef'), do: 'wyloguj' }, ola)).status, 400, 'admin nie rusza konta właściciela');
  assert.strictEqual((await adm('przywroc', { name: 'db-x.json' }, ola)).status, 403, 'admin nie przywraca kopii');

  // ustawienia: rejestracja zamknięta, limit gier
  const st = await adm('ustawienia', { set: { reg: 'closed', maxGames: 1, announce: 'Przerwa w sobotę' } }, ola);
  assert.ok(st.j.ok && st.j.settings.reg === 'closed' && st.j.settings.maxGames === 1, 'admin zmienia ustawienia');
  const meAnon = await fetch(BASE + '/api/me').then(r => r.json());
  assert.ok(meAnon.regClosed && meAnon.announce === 'Przerwa w sobotę', 'ekran logowania widzi ogłoszenie i zamkniętą rejestrację');
  const reg = await post('/api/register', { email: 'x@test.pl', login: 'Iks', pass: 'haslo-testowe' });
  assert.ok(reg.status === 400 && /wyłączone/.test(reg.j.error), 'zamknięta rejestracja');
  assert.strictEqual((await adm('ustawienia', { set: { reg: 'code', regCode: '' } }, ola)).status, 400, 'tryb z kodem wymaga kodu');

  // Ala zakłada grę i postać – dziennik zmian je widzi; drugiej gry nie założy (limit 1)
  const a = await wsOf(ala);
  a.send({ op: 'lobby' }); const lob = await a.wait(m => m.op === 'lobby');
  assert.ok(lob.role === '' && lob.announce === 'Przerwa w sobotę', 'lobby: rola i ogłoszenie');
  a.send({ op: 'gameCreate', name: 'Kampania Ali' }); const cr = await a.wait(m => m.op === 'created');
  a.send({ op: 'gameCreate', name: 'Druga' }); assert.ok(/limit/.test((await a.wait(m => m.op === 'err')).msg), 'limit gier z ustawień');
  a.send({ op: 'put', coll: 'chars', id: 'postac1', doc: { name: 'Rysiek' } }); await a.wait(m => m.op === 'upd' && m.id === 'postac1');
  await sleep(100);
  const dz = await adm('dziennik', { u: id('Ala') }, szef);
  assert.ok(dz.j.list.some(e => e.a === 'gameCreate' && e.gn === 'Kampania Ali') && dz.j.list.some(e => e.a === 'put' && e.n === 'Rysiek'), 'dziennik: gra i postać Ali');
  assert.ok((await adm('dziennik', { a: 'admin' }, szef)).j.list.some(e => e.a === 'admin:ustawienia' && e.l === 'Ola'), 'dziennik: działania administracji');
  assert.ok((await adm('dziennik', { a: 'login' }, szef)).j.n === 0 && (await adm('dziennik', { a: 'verify' }, szef)).j.n >= 3, 'dziennik: potwierdzenia adresów');
  const games = (await adm('gry', {}, szef)).j.games;
  assert.ok(games.length === 1 && games[0].gmLogin === 'Ala' && games[0].chars === 0, 'lista gier');

  // usuwanie: właściciela nie, prowadzącej grę bez zgody nie, z grami – tak (i kopia bazy)
  users = (await adm('konta', {}, szef)).j.users;
  let del = await adm('usun', { users: [id('Szef'), id('Ala'), id('Nikt')] }, ola);
  assert.ok(del.j.users === 1 && del.j.skipped.length === 2 && del.j.kopia, 'pominięto właściciela i prowadzącą grę, usunięto niepotwierdzone');
  assert.ok(fs.existsSync(path.join(DATA, 'kopie', del.j.kopia)), 'kopia przed usunięciem');
  del = await adm('usun', { users: [id('Ala')], ownGames: true }, ola);
  assert.ok(del.j.users === 1 && del.j.games === 1, 'konto z grą usunięte');
  await new Promise(r => { a.ws.on('close', r); setTimeout(r, 2000); });
  const ov2 = (await adm('przeglad', {}, szef)).j;
  assert.ok(ov2.stats.users === 2 && ov2.stats.games === 0 && ov2.stats.chars === 0, 'po usunięciu: 2 konta, 0 gier, 0 postaci');

  // porządki
  const ses = await adm('porzadki', { what: 'sesje', dry: true }, ola);
  assert.ok(ses.j.ok && typeof ses.j.n === 'number', 'porządki: sprawdzenie sesji');
  assert.strictEqual((await adm('porzadki', { what: 'dziennik' }, ola)).status, 403, 'dziennik czyści tylko właściciel');

  // kopie: pobiera i przywraca tylko właściciel
  const dl = await fetch(`${BASE}/api/admin/kopia/${del.j.kopia}`, { headers: { Cookie: ola } });
  assert.strictEqual(dl.status, 403, 'admin nie pobiera kopii');
  const dl2 = await fetch(`${BASE}/api/admin/kopia/${del.j.kopia}`, { headers: { Cookie: szef } });
  assert.ok(dl2.status === 200 && (await dl2.json()).users, 'właściciel pobiera kopię');
  const rs = await adm('przywroc', { name: del.j.kopia }, szef);
  assert.ok(rs.j.ok && rs.j.before, 'przywrócenie kopii');
  const ov3 = (await adm('przeglad', {}, szef)).j;
  assert.ok(ov3.stats.users === 3 && ov3.stats.games === 1, 'po przywróceniu Ala i jej gra wróciły');

  // odebranie uprawnień
  assert.strictEqual((await adm('konto', { id: id('Ola'), do: 'odbierz' }, szef)).status, 200);
  assert.strictEqual((await adm('przeglad', {}, ola)).status, 403, 'po odebraniu brak panelu');

  srv.kill('SIGTERM'); await sleep(200);
  fs.rmSync(DATA, { recursive: true, force: true });
  console.log('OK – panel administratora: wszystkie sprawdzenia przeszły.');
})().catch(e => { console.error('BŁĄD:', e.stack || e.message); srv.kill(); process.exit(1); });
