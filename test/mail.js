'use strict';
/* Test poczty: potwierdzanie adresu, ponowne wysłanie, reset hasła i zmiana e-maila.
   Serwer zapisuje listy do pliku (MAIL_OUTBOX) zamiast wysyłać je przez SMTP. */
const { spawn } = require('child_process');
const fs = require('fs');
const os = require('os');
const path = require('path');
const assert = require('assert');

const PORT = 4100 + Math.floor(Math.random() * 90);
const BASE = `http://127.0.0.1:${PORT}`;
const DATA = fs.mkdtempSync(path.join(os.tmpdir(), 'mn-mail-'));
const OUT = path.join(DATA, 'outbox.jsonl');
const srv = spawn(process.execPath, [path.join(__dirname, '..', 'server.js')], { env: { ...process.env, PORT, DATA_DIR: DATA,
  PUBLIC_URL: BASE, MAIL_FROM: 'Miasto Nocy <noreply@test.pl>', MAIL_OUTBOX: OUT, RATE_LIMIT: 100 }, stdio: 'inherit' });
const sleep = ms => new Promise(r => setTimeout(r, ms));
const post = async (p, b, cookie = '') => {
  const r = await fetch(BASE + p, { method: 'POST', headers: { 'Content-Type': 'application/json', Cookie: cookie }, body: JSON.stringify(b) });
  const sid = (r.headers.getSetCookie() || []).map(c => c.split(';')[0]).find(c => /^sid=./.test(c));
  return { status: r.status, j: await r.json(), sid };
};
const mails = () => fs.existsSync(OUT) ? fs.readFileSync(OUT, 'utf8').trim().split('\n').map(l => JSON.parse(l)) : [];
async function lastMail(to, n) {
  for (let i = 0; i < 50; i++) { const m = mails().filter(x => x.to[0].address.toLowerCase() === to.toLowerCase()); if (m.length >= n) return m[n - 1]; await sleep(40); }
  throw new Error('Brak listu do ' + to);
}
const tokenOf = (m, kind) => { const x = m.text.match(new RegExp(`${BASE.replace(/[.]/g, '\\.')}/#${kind}=([\\w-]+)`)); assert.ok(x, 'link w liście'); return x[1]; };

(async () => {
  for (let i = 0; i < 50; i++) { try { await fetch(BASE + '/healthz'); break; } catch (e) { await sleep(100); } }
  const me = await (await fetch(BASE + '/api/me')).json();
  assert.strictEqual(me.mailOn, true, 'poczta włączona');

  // rejestracja – bez sesji, z listem aktywacyjnym
  const reg = await post('/api/register', { email: 'Ola@Test.pl', login: 'Ola', pass: 'haslo-testowe', pass2: 'haslo-testowe' });
  assert.ok(reg.status === 200 && reg.j.verify && !reg.sid, 'rejestracja czeka na potwierdzenie');
  const m1 = await lastMail('Ola@Test.pl', 1);
  assert.ok(/potwierdź adres/i.test(m1.subject) && m1.text.includes('Ola'), 'list aktywacyjny');
  const lg = await post('/api/login', { email: 'ola@test.pl', pass: 'haslo-testowe' });
  assert.ok(lg.status === 403 && lg.j.unverified, 'logowanie przed potwierdzeniem zablokowane');
  const badPw = await post('/api/login', { email: 'ola@test.pl', pass: 'zle-haslo!' });
  assert.ok(badPw.status === 401 && !badPw.j.unverified, 'złe hasło nie zdradza stanu konta');

  // ponowne wysłanie: najwyżej raz na minutę, odpowiedź zawsze ta sama
  const rs = await post('/api/verify/resend', { email: 'ola@test.pl' });
  const rsNo = await post('/api/verify/resend', { email: 'nikt@test.pl' });
  assert.deepStrictEqual(rs.j, rsNo.j, 'odpowiedź nie zdradza, czy konto istnieje');
  await sleep(200);
  assert.strictEqual(mails().length, 1, 'limit jednego listu na minutę');

  const tok = tokenOf(m1, 'potwierdz');
  assert.strictEqual((await post('/api/verify', { t: 'x'.repeat(43) })).status, 400, 'zły token odrzucony');
  const v = await post('/api/verify', { t: tok });
  assert.ok(v.status === 200 && v.sid && v.j.user.login === 'Ola', 'potwierdzenie loguje');
  assert.strictEqual((await post('/api/verify', { t: tok })).status, 400, 'token działa raz');
  assert.strictEqual((await post('/api/login', { email: 'ola@test.pl', pass: 'haslo-testowe' })).status, 200, 'logowanie po potwierdzeniu');
  const olaC = v.sid;

  // reset hasła
  const fg = await post('/api/forgot', { email: 'OLA@test.pl' });
  const fgNo = await post('/api/forgot', { email: 'nikt@test.pl' });
  assert.deepStrictEqual(fg.j, fgNo.j, 'reset nie zdradza, czy konto istnieje');
  const m2 = await lastMail('Ola@Test.pl', 2);
  assert.ok(/nowe hasło/i.test(m2.subject), 'list z resetem');
  const rt = tokenOf(m2, 'reset');
  assert.strictEqual((await post('/api/reset', { t: rt, pass: 'krotkie' })).status, 400, 'za krótkie hasło');
  const rr = await post('/api/reset', { t: rt, pass: 'nowe-haslo-1', pass2: 'nowe-haslo-1' });
  assert.ok(rr.status === 200 && rr.sid, 'reset ustawia hasło i loguje');
  assert.strictEqual((await post('/api/reset', { t: rt, pass: 'nowe-haslo-2' })).status, 400, 'link resetu działa raz');
  const old = await (await fetch(BASE + '/api/me', { headers: { Cookie: olaC } })).json();
  assert.strictEqual(old.user, null, 'reset wylogowuje stare sesje');
  assert.strictEqual((await post('/api/login', { email: 'ola@test.pl', pass: 'haslo-testowe' })).status, 401, 'stare hasło nie działa');
  const s2 = (await post('/api/login', { email: 'ola@test.pl', pass: 'nowe-haslo-1' })).sid;
  assert.ok(s2, 'nowe hasło działa');

  // zmiana e-maila – działa dopiero po kliknięciu linku na nowy adres
  const pr = await post('/api/profile', { login: 'Ola', email: 'ola.nowa@test.pl', old: 'nowe-haslo-1' }, s2);
  assert.ok(pr.status === 200 && pr.j.user.email === 'Ola@Test.pl' && pr.j.user.newEmail === 'ola.nowa@test.pl', 'nowy adres czeka');
  const m3 = await lastMail('ola.nowa@test.pl', 1);
  const reg2 = await post('/api/register', { email: 'ola.nowa@test.pl', login: 'Inny', pass: 'haslo-testowe' });
  assert.strictEqual(reg2.status, 200, 'niepotwierdzony nowy adres nie blokuje innych');
  const ce = await post('/api/verify', { t: tokenOf(m3, 'potwierdz') });
  assert.strictEqual(ce.status, 409, 'adres zajęty w międzyczasie – zmiana odrzucona');
  const pr2 = await post('/api/profile', { login: 'Ola', email: 'ola.druga@test.pl', old: 'nowe-haslo-1' }, s2);
  assert.strictEqual(pr2.status, 200);
  const ce2 = await post('/api/verify', { t: tokenOf(await lastMail('ola.druga@test.pl', 1), 'potwierdz') });
  assert.ok(ce2.status === 200 && ce2.j.user.email === 'ola.druga@test.pl' && !ce2.j.user.newEmail, 'zmiana e-maila potwierdzona');
  assert.strictEqual((await post('/api/login', { email: 'ola.druga@test.pl', pass: 'nowe-haslo-1' })).status, 200, 'logowanie nowym adresem');

  srv.kill('SIGTERM');
  await sleep(300);
  fs.rmSync(DATA, { recursive: true, force: true });
  console.log('OK – poczta: wszystkie sprawdzenia przeszły.');
})().catch(e => { console.error('BŁĄD:', e.message); srv.kill(); process.exit(1); });
