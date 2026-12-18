'use strict';
/* Test dymny: uruchamia serwer na wolnym porcie z pustą bazą i sprawdza główne ścieżki i uprawnienia. */
const { spawn } = require('child_process');
const fs = require('fs');
const os = require('os');
const path = require('path');
const assert = require('assert');
const WebSocket = require('ws');

const PORT = 3900 + Math.floor(Math.random() * 90);
const BASE = `http://127.0.0.1:${PORT}`;
const DATA = fs.mkdtempSync(path.join(os.tmpdir(), 'mn-test-'));
// prywatny pakiet katalogu (jak na serwerze grupy) – trafia do zwykłych gier, ale nie do pokazu dla obcych
fs.mkdirSync(path.join(DATA, 'pakiet-katalog'));
fs.writeFileSync(path.join(DATA, 'pakiet-katalog', 'test.katalog.json'), JSON.stringify({ items: [{ n: 'Prywatny wszczep testowy', cat: 'Wszczepy', kind: 'cyber' }] }));
const http = require('http');
const FAKE = PORT + 100;
// Udawany serwer Google: zwraca id_token z polem sub równym otrzymanemu kodowi.
const fake = http.createServer((req, res) => {
  let d = ''; req.on('data', c => d += c); req.on('end', () => {
    const q = new URLSearchParams(d);
    const b64 = o => Buffer.from(JSON.stringify(o)).toString('base64url');
    const idt = [b64({ alg: 'none' }), b64({ iss: 'test-issuer', aud: 'cid', sub: q.get('code'), email: q.get('code') + '@example.com',
      email_verified: true, name: 'Test', exp: Math.floor(Date.now() / 1000) + 600 }), 'x'].join('.');
    res.writeHead(q.get('code_verifier') ? 200 : 400, { 'Content-Type': 'application/json' });
    res.end(JSON.stringify({ id_token: idt }));
  });
}).listen(FAKE, '127.0.0.1');
const srv = spawn(process.execPath, [path.join(__dirname, '..', 'server.js')], { env: { ...process.env, PORT, DATA_DIR: DATA,
  GOOGLE_CLIENT_ID: 'cid', GOOGLE_CLIENT_SECRET: 'sec', PUBLIC_URL: BASE, GOOGLE_ISSUER: 'test-issuer',
  GOOGLE_AUTH_URL: `http://127.0.0.1:${FAKE}/auth`, GOOGLE_TOKEN_URL: `http://127.0.0.1:${FAKE}/token` }, stdio: 'inherit' });
const ck = r => (r.headers.getSetCookie ? r.headers.getSetCookie() : [r.headers.get('set-cookie')]).map(c => c.split(';')[0]).filter(c => !/=$/.test(c));
async function googleFlow(code, cookie = '', mode = '') {
  const a = await fetch(BASE + '/auth/google' + (mode ? '?mode=' + mode : ''), { redirect: 'manual', headers: { Cookie: cookie } });
  assert.strictEqual(a.status, 302, 'przekierowanie do Google');
  const loc = new URL(a.headers.get('location'));
  assert.strictEqual(loc.searchParams.get('code_challenge_method'), 'S256', 'PKCE');
  const oas = ck(a)[0];
  const bad = await fetch(`${BASE}/auth/google/callback?code=${code}&state=zly`, { redirect: 'manual', headers: { Cookie: oas } });
  assert.ok(bad.headers.get('location').includes('blad-google-stan'), 'zły state odrzucony');
  const r = await fetch(`${BASE}/auth/google/callback?code=${code}&state=${loc.searchParams.get('state')}`, { redirect: 'manual', headers: { Cookie: [oas, cookie].filter(Boolean).join('; ') } });
  return { loc: r.headers.get('location'), cookies: ck(r) };
}
const sleep = ms => new Promise(r => setTimeout(r, ms));

async function account(login) {
  const r = await fetch(BASE + '/api/register', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ email: login + '@test.pl', login, pass: 'haslo-testowe' }) });
  assert.strictEqual(r.status, 200, 'rejestracja ' + login);
  return r.headers.get('set-cookie').split(';')[0];
}
function client(cookie, q = '') {
  const ws = new WebSocket(`ws://127.0.0.1:${PORT}/ws${q}`, { headers: { Cookie: cookie, Origin: BASE } });
  const c = { ws, msgs: [], cache: {}, game: null, lobby: [] };
  ws.on('message', d => {
    const m = JSON.parse(d); c.msgs.push(m);
    if (m.op === 'snap') { c.cache = m.colls; c.game = m.game; }
    if (m.op === 'upd') { const o = c.cache[m.coll] ??= {}; if (m.doc) o[m.id] = m.doc; else delete o[m.id]; }
    if (m.op === 'lobby') c.lobby = m.games;
  });
  c.send = m => ws.send(JSON.stringify(m));
  c.ready = new Promise(r => ws.on('open', r));
  c.wait = async (pred, what) => { for (let i = 0; i < 50; i++) { if (pred()) return; await sleep(40); } throw new Error('Nie doczekałem się: ' + what); };
  return c;
}

(async () => {
  for (let i = 0; i < 50; i++) { try { await fetch(BASE + '/healthz'); break; } catch (e) { await sleep(100); } }
  const gmC = await account('mistrz'), p1C = await account('gracz1'), p2C = await account('gracz2');

  const bad = await fetch(BASE + '/api/login', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ email: 'mistrz@test.pl', pass: 'zle-haslo' }) });
  assert.strictEqual(bad.status, 401, 'złe hasło odrzucone');

  const noOrigin = new WebSocket(`ws://127.0.0.1:${PORT}/ws`, { headers: { Cookie: gmC, Origin: 'http://evil.example' } });
  await new Promise(r => { noOrigin.on('error', r); noOrigin.on('unexpected-response', r); });

  const post = (u, b, c = '') => fetch(BASE + u, { method: 'POST', headers: { 'Content-Type': 'application/json', Cookie: c }, body: JSON.stringify(b) });
  assert.strictEqual((await post('/api/register', { email: 'MISTRZ@test.pl', login: 'inny', pass: 'haslo-testowe' })).status, 400, 'e-mail jest unikalny');
  assert.strictEqual((await post('/api/register', { email: 'zly-adres', login: 'inny', pass: 'haslo-testowe' })).status, 400, 'zły e-mail odrzucony');
  assert.strictEqual((await post('/api/login', { email: 'Gracz1@Test.pl', pass: 'haslo-testowe' })).status, 200, 'logowanie e-mailem');
  assert.strictEqual((await post('/api/profile', { login: 'Gracz Jeden', email: 'nowy@test.pl', old: 'zle' }, p1C)).status, 403, 'zmiana e-maila wymaga hasła');
  assert.strictEqual((await post('/api/profile', { login: 'gracz1', email: 'gracz1@test.pl' }, p1C)).status, 200, 'zapis profilu');
  const gm = client(gmC), p1 = client(p1C), p2 = client(p2C);
  await Promise.all([gm.ready, p1.ready, p2.ready]);
  for (const c of [gm, p1, p2]) c.send({ op: 'lobby' });

  gm.send({ op: 'gameCreate', name: 'Doki' });
  await gm.wait(() => gm.lobby.length === 1, 'gra w lobby MG');
  const gameId = gm.lobby[0].id;
  gm.send({ op: 'open', game: gameId });
  await gm.wait(() => gm.game && Object.keys(gm.cache.groups).length === 1, 'snapshot gry');
  const g1 = Object.keys(gm.cache.groups)[0];
  gm.send({ op: 'put', coll: 'groups', id: 'g2', doc: { name: 'Drużyna 2', color: '#05d9e8', day: '3' } });
  await gm.wait(() => gm.cache.groups.g2, 'druga drużyna');

  p1.send({ op: 'open', game: gameId });
  await p1.wait(() => p1.msgs.some(m => m.op === 'err'), 'odmowa przed dodaniem');

  gm.send({ op: 'memberAdd', game: gameId, login: 'gracz1' });
  gm.send({ op: 'memberAdd', game: gameId, login: 'GRACZ2@test.pl' });
  await p1.wait(() => p1.lobby.length === 1, 'gracz1 widzi grę');

  p1.send({ op: 'put', coll: 'chars', id: 'c1', doc: { name: 'Vex', attr: { Cialo: 'B', Refleks: 'A', Umysl: 'B', Psyche: 'C' } } });
  p2.send({ op: 'put', coll: 'chars', id: 'c2', doc: { name: 'Mara', attr: { Cialo: 'B', Refleks: 'A', Umysl: 'B', Psyche: 'C' } } });
  await p1.wait(() => p1.cache.chars?.c1, 'postać gracza1');
  await gm.wait(() => gm.cache.chars?.c1 && gm.cache.chars?.c2, 'MG widzi postacie graczy');

  gm.send({ op: 'assign', game: gameId, char: 'c1', group: g1 });
  gm.send({ op: 'assign', game: gameId, char: 'c2', group: 'g2' });
  await gm.wait(() => gm.cache.chars.c2.group === 'g2', 'przydział');

  p1.send({ op: 'open', game: gameId }); p2.send({ op: 'open', game: gameId });
  await p1.wait(() => p1.game && p1.cache.groups?.[g1], 'gracz1 w drużynie 1');
  await p2.wait(() => p2.game && p2.cache.groups?.g2, 'gracz2 w drużynie 2');
  assert.ok(!p1.cache.groups.g2, 'gracz1 nie widzi drużyny 2');
  assert.ok(!p1.cache.chars.c2, 'gracz1 nie widzi postaci z drużyny 2');
  // efekty ekranu: ustawia tylko MG, dostają je wszyscy przy stole
  assert.strictEqual(p1.game.fx.scan, 45, 'domyślne efekty w snapie');
  p1.send({ op: 'gameFx', game: gameId, fx: { glitch: false } });
  await p1.wait(() => p1.msgs.some(m => m.op === 'err' && /tylko MG/.test(m.msg)), 'gracz nie zmienia efektów');
  gm.send({ op: 'gameFx', game: gameId, fx: { glitch: false, scan: 500, every: 3, hack: 1 } });
  await p2.wait(() => p2.msgs.some(m => m.op === 'fx'), 'efekty dotarły do gracza');
  const fxm = p2.msgs.find(m => m.op === 'fx').fx;
  assert.ok(fxm.glitch === false && fxm.scan === 100 && fxm.every === 3 && !('hack' in fxm), 'efekty przycięte do zakresu');
  gm.send({ op: 'glitchNow', game: gameId });
  await p1.wait(() => p1.msgs.some(m => m.op === 'glitch'), 'zakłócenie na żądanie MG');
  // notatnik MG: drzewo przygody i NPC nie trafiają do graczy
  gm.send({ op: 'put', coll: 'plot', id: 'p1', doc: { title: 'Napad na magazyn', parent: '', status: 'w toku' } });
  gm.send({ op: 'put', coll: 'npcs', id: 'n1', doc: { name: 'Jinx', att: { ['g:' + g1]: -2 }, secret: 'zdrajca' } });
  await gm.wait(() => gm.cache.plot?.p1 && gm.cache.npcs?.n1, 'MG widzi swoje notatki');
  p1.send({ op: 'put', coll: 'npcs', id: 'n2', doc: { name: 'podróbka' } });
  await p1.wait(() => p1.msgs.some(m => m.op === 'err' && /notatki MG/.test(m.msg)), 'gracz nie pisze notatek MG');
  p1.send({ op: 'open', game: gameId });
  await sleep(200);
  assert.ok(!p1.cache.plot && !p1.cache.npcs, 'snapshot gracza bez notatek MG');
  assert.ok(!p1.msgs.some(m => m.op === 'upd' && (m.coll === 'plot' || m.coll === 'npcs')), 'gracz nie dostaje zmian notatek MG');
  assert.ok(!JSON.stringify(p2.msgs).includes('zdrajca'), 'sekret NPC nie wyciekł');
  // prywatne notatki: widzi właściciel i MG, nikt inny; pisze tylko właściciel
  const p1Id = p1.msgs.find(m => m.op === 'snap').me.id, gmId = gm.msgs.find(m => m.op === 'snap').me.id;
  p1.send({ op: 'put', coll: 'pnotes', id: p1Id, doc: { text: 'Nie ufam Jinx.', t: 1 } });
  await gm.wait(() => gm.cache.pnotes?.[p1Id]?.text === 'Nie ufam Jinx.', 'MG widzi notatki gracza');
  p1.send({ op: 'put', coll: 'pnotes', id: gmId, doc: { text: 'podmiana' } });
  await p1.wait(() => p1.msgs.some(m => m.op === 'err' && /cudze notatki/.test(m.msg)), 'gracz nie pisze cudzych notatek');
  gm.send({ op: 'put', coll: 'pnotes', id: p1Id, doc: { text: 'MG zmienia' } });
  await gm.wait(() => gm.msgs.some(m => m.op === 'err' && /cudze notatki/.test(m.msg)), 'MG tylko czyta notatki gracza');
  await sleep(150);
  assert.ok(!JSON.stringify(p2.msgs).includes('Nie ufam Jinx'), 'inny gracz nie widzi prywatnych notatek');
  // księga drużyny: autor i edytujący nadawani przez serwer, konflikt wersji, inne drużyny nie widzą
  const bk = `g/${g1}/book`;
  p1.send({ op: 'put', coll: bk, id: 'b1', doc: { title: 'Sesja 1', text: 'Byliśmy w Neon Pit.', by: 'ktos-inny', byName: 'Podróbka' } });
  await gm.wait(() => gm.cache[bk]?.b1, 'MG widzi księgę drużyny');
  assert.ok(gm.cache[bk].b1.by === p1Id && gm.cache[bk].b1.byName === 'gracz1' && gm.cache[bk].b1.rev === 1, 'autor ustawiony przez serwer');
  gm.send({ op: 'put', coll: bk, id: 'b1', base: 1, doc: { title: 'Sesja 1', text: 'Byliśmy w Neon Pit. Jinx kłamała.' } });
  await p1.wait(() => p1.cache[bk]?.b1?.rev === 2, 'edycja MG dotarła do gracza');
  assert.ok(p1.cache[bk].b1.by === p1Id && p1.cache[bk].b1.eds.some(e => e.uid === gmId), 'edycja podpisana, autor bez zmian');
  p1.send({ op: 'put', coll: bk, id: 'b1', base: 1, doc: { text: 'stara wersja' } });
  await p1.wait(() => p1.msgs.some(m => m.op === 'err' && /zmienił ten fragment/.test(m.msg)), 'konflikt wersji wykryty');
  assert.strictEqual(gm.cache[bk].b1.text, 'Byliśmy w Neon Pit. Jinx kłamała.', 'konflikt nie nadpisał tekstu');
  p2.send({ op: 'put', coll: bk, id: 'b2', doc: { text: 'wtargnięcie' } });
  await p2.wait(() => p2.msgs.some(m => m.op === 'err' && /nie twoja drużyna/i.test(m.msg)), 'obca drużyna nie pisze w księdze');
  assert.ok(!JSON.stringify(p2.msgs).includes('Neon Pit.'), 'obca drużyna nie widzi księgi');
  const big = 'x'.repeat(120000);
  p1.send({ op: 'put', coll: bk, id: 'b3', doc: { text: big } });
  await gm.wait(() => gm.cache[bk]?.b3?.text.length === 120000, 'długi wklejony tekst przechodzi');
  gm.send({ op: 'del', coll: bk, id: 'b3' });

  gm.send({ op: 'put', coll: 'world', id: 'w1', doc: { title: 'Sekret', vis: ['g2'], hist: [] } });
  gm.send({ op: 'put', coll: 'world', id: 'w2', doc: { title: 'Doki', vis: [], hist: [] } });
  await p2.wait(() => p2.cache.world?.w1 && p2.cache.world?.w2, 'drużyna 2 widzi oba wpisy');
  await p1.wait(() => p1.cache.world?.w2, 'drużyna 1 widzi wpis publiczny');
  assert.ok(!p1.cache.world.w1, 'drużyna 1 nie widzi ukrytego wpisu');

  const errs = () => p1.msgs.filter(m => m.op === 'err').length;
  let e0 = errs();
  p1.send({ op: 'put', coll: 'world', id: 'w3', doc: { title: 'hack' } });
  await p1.wait(() => errs() > e0, 'gracz nie zapisze świata');
  e0 = errs();
  p1.send({ op: 'put', coll: 'g/g2/toks', id: 't1', doc: { x: 1, y: 1 } });
  await p1.wait(() => errs() > e0, 'gracz nie pisze do cudzej drużyny');
  e0 = errs();
  p1.send({ op: 'put', coll: 'chron', id: 'k1', doc: { team: 'g2', text: 'nie moja', title: 'x' } });
  await p1.wait(() => errs() > e0, 'gracz nie zgłasza za cudzą drużynę');

  p1.send({ op: 'put', coll: 'chron', id: 'k2', doc: { team: g1, text: 'Spaliliśmy magazyn', title: 'Doki', entry: 'w2', status: 'zatwierdzona' } });
  await gm.wait(() => gm.cache.chron?.k2, 'MG widzi zgłoszenie');
  assert.strictEqual(gm.cache.chron.k2.status, 'oczekuje', 'gracz nie zatwierdzi sam');
  assert.ok(!p2.cache.chron?.k2, 'druga drużyna nie widzi oczekującego zgłoszenia');

  p1.send({ op: 'roll', q: 1, dice: ['A', 'C'] });
  await p1.wait(() => p1.msgs.some(m => m.op === 'rolled'), 'rzut serwera');
  const r = p1.msgs.find(m => m.op === 'rolled');
  p1.send({ op: 'put', coll: `g/${g1}/log`, id: 'l1', doc: { label: 'test', vals: r.vals, x: 0, s: 99, f: 0, rt: [r.token] } });
  p1.send({ op: 'put', coll: `g/${g1}/log`, id: 'l2', doc: { label: 'oszustwo', vals: [{ l: 'A', v: 12 }, { l: 'A', v: 12 }], x: 0, s: 4, f: 0 } });
  await gm.wait(() => gm.cache[`g/${g1}/log`]?.l1 && gm.cache[`g/${g1}/log`]?.l2, 'wpisy w dzienniku');
  const L = gm.cache[`g/${g1}/log`];
  assert.strictEqual(L.l1.ok, true, 'prawdziwy rzut potwierdzony');
  assert.notStrictEqual(L.l1.s, 99, 'liczba sukcesów liczona przez serwer');
  assert.strictEqual(L.l2.ok, false, 'zmyślony rzut oznaczony');
  // zasady grupy: fumbl redukuje sukces, nadmiar fumbli to krytyczna porażka
  p1.send({ op: 'put', coll: `g/${g1}/log`, id: 'l5', doc: { label: 'fumble', vals: [{ l: 'A', v: 1 }, { l: 'A', v: 11 }, { l: 'B', v: 7 }], x: 0 } });
  p1.send({ op: 'put', coll: `g/${g1}/log`, id: 'l6', doc: { label: 'krytyczna', vals: [{ l: 'A', v: 1 }, { l: 'B', v: 1 }, { l: 'C', v: 7 }], x: 0 } });
  await gm.wait(() => gm.cache[`g/${g1}/log`]?.l5 && gm.cache[`g/${g1}/log`]?.l6, 'wpisy z fumblami');
  assert.deepStrictEqual([L.l5.s, L.l5.f, !!L.l5.kp], [2, 1, false], 'fumbl redukuje sukces');
  assert.deepStrictEqual([L.l6.s, L.l6.f, L.l6.kp], [0, 2, 1], 'nadmiar fumbli to krytyczna porażka');
  assert.ok(!Object.keys(p2.cache[`g/${g1}/log`] || {}).length, 'druga drużyna nie widzi dziennika pierwszej');

  // wynik ataku (lokacja trafienia) – kości sprawdzone, ale bez liczenia sukcesów
  p1.send({ op: 'roll', q: 2, dice: ['D', 'D'] });
  await p1.wait(() => p1.msgs.filter(m => m.op === 'rolled').length > 1, 'rzut lokacji');
  const h = p1.msgs.filter(m => m.op === 'rolled')[1];
  p1.send({ op: 'put', coll: `g/${g1}/log`, id: 'l3', doc: { kind: 'hit', label: 'Wynik ataku', vals: h.vals.slice(0, 1), x: 0, s: 5, f: 2, rt: [h.token], note: 'tułów' } });
  await gm.wait(() => gm.cache[`g/${g1}/log`]?.l3, 'wpis wyniku ataku');
  assert.strictEqual(gm.cache[`g/${g1}/log`].l3.ok, true, 'kość lokacji z serwera');
  assert.strictEqual(gm.cache[`g/${g1}/log`].l3.s, 0, 'wynik ataku nie liczy sukcesów');

  // katalog: pisze MG, ukryte pozycje nie trafiają do graczy, import hurtowy
  gm.send({ op: 'put', coll: 'cat', id: 'k1', doc: { n: 'Cyberoko', cat: 'Cyberoptyka', price: 600, cp: 1, kind: 'cyber', w: { k: 'gun', d: 2, rof: 99 }, junk: 'x' } });
  gm.send({ op: 'put', coll: 'cat', id: 'k2', doc: { n: 'Tajny prototyp', cat: 'Cyberoptyka', price: 1, hid: true } });
  await p1.wait(() => p1.cache.cat?.k1, 'gracz widzi katalog');
  await gm.wait(() => gm.cache.cat?.k2, 'MG widzi ukrytą pozycję');
  assert.ok(!p1.cache.cat.k2, 'ukryta pozycja nie trafia do gracza');
  assert.strictEqual(p1.cache.cat.k1.junk, undefined, 'serwer czyści pola pozycji');
  assert.strictEqual(p1.cache.cat.k1.w.rof, 20, 'serwer ogranicza liczby');
  e0 = p1.msgs.filter(m => m.op === 'err').length;
  gm.send({ op: 'put', coll: 'cat', id: 'd1', doc: { n: 'Rdza', cat: 'Dragi', kind: 'drug', price: 40, fx: { t: 600, m: { Refleks: 9, 'Walka Wręcz': 1, x: 0 }, dt: 99999999, ad: 2, adm: 9, wf: 'tak', purge: 'tak', evil: 1 } } });
  await p1.wait(() => p1.cache.cat?.d1, 'drag w katalogu');
  assert.deepStrictEqual(p1.cache.cat.d1.fx, { t: 600, m: { Refleks: 4, 'Walka Wręcz': 1 }, dt: 2592000, ad: 2, adm: 3, wf: 1, purge: 1 }, 'serwer czyści działanie dragu');
  p1.send({ op: 'put', coll: 'cat', id: 'k3', doc: { n: 'Darmowy czołg', price: 0 } });
  await p1.wait(() => p1.msgs.filter(m => m.op === 'err').length > e0, 'gracz nie edytuje katalogu');
  gm.send({ op: 'catBulk', game: gameId, docs: { b1: { n: 'Nóż', cat: 'Broń' }, b2: { n: 'Apteczka', cat: 'Sprzęt' } } });
  await p1.wait(() => p1.cache.cat?.b1 && p1.cache.cat?.b2, 'import hurtowy');
  gm.send({ op: 'catBulk', game: gameId, clearCat: 'Broń', docs: {} });
  await p1.wait(() => !p1.cache.cat?.b1 && p1.cache.cat?.b2, 'usunięcie kategorii');
  p1.send({ op: 'catBulk', game: gameId, clear: true, docs: {} });
  await p1.wait(() => p1.msgs.some(m => m.op === 'err' && /MG/.test(m.msg)), 'gracz nie czyści katalogu');
  // katalog z innej gry MG: dochodzą tylko brakujące pozycje
  gm.send({ op: 'gameCreate', name: 'Druga' });
  await gm.wait(() => gm.msgs.filter(m => m.op === 'created').length === 2, 'druga gra MG');
  const game2 = gm.msgs.filter(m => m.op === 'created')[1].game;
  gm.send({ op: 'catBulk', game: game2, docs: { x1: { n: 'Kastet testowy', cat: 'Broń', kind: 'weapon', w: { k: 'melee', d: 2, c: 3 } }, x2: { n: 'Apteczka', cat: 'Sprzęt' }, x3: { n: 'Start testowy', cat: 'Zestawy', kind: 'kit', kit: [{ id: 'x1', q: 2 }, { id: 'x2', q: 99 }, { id: '../zly', q: 1 }] } } });
  await gm.wait(() => gm.msgs.filter(m => m.op === 'catDone').length >= 3, 'katalog drugiej gry');
  const apt = () => Object.values(p1.cache.cat).filter(e => e.n === 'Apteczka' && e.cat === 'Sprzęt').length, apt0 = apt();
  gm.send({ op: 'catFrom', game: gameId, from: game2 });
  await p1.wait(() => Object.values(p1.cache.cat || {}).some(e => e.n === 'Kastet testowy' && e.w?.d === 2), 'katalog z innej gry');
  assert.strictEqual(apt(), apt0, 'katalog z innej gry nie dubluje pozycji');
  await p1.wait(() => Object.values(p1.cache.cat).some(e => e.kind === 'kit'), 'zestaw z innej gry');
  { const C = p1.cache.cat, kit = Object.values(C).find(e => e.kind === 'kit'), ks = Object.entries(C).find(([, e]) => e.n === 'Kastet testowy')[0];
    assert.deepStrictEqual(kit.kit.map(k => [C[k.id]?.n, k.q]), [['Kastet testowy', 2], ['Apteczka', 20]], 'zestaw wskazuje pozycje tej gry, liczba sztuk ograniczona');
    assert.ok(kit.kit.some(k => k.id === ks), 'id kastetu przemapowane'); }
  // wspólna baza MG: pozycje są z założenia wspólne dla wszystkich jego kampanii, wyjątek – „tylko ta kampania”
  gm.send({ op: 'put', coll: 'cat', id: 'lb1', doc: { n: 'Rewolwer z bazy', cat: 'Broń', kind: 'weapon', price: 777, w: { k: 'gun', d: 3, c: 4 } } });
  await p1.wait(() => p1.cache.cat?.lb1, 'pozycja w katalogu');
  gm.send({ op: 'gameCreate', name: 'Trzecia' });
  await gm.wait(() => gm.msgs.filter(m => m.op === 'created').length === 3, 'trzecia gra');
  const game3 = gm.msgs.filter(m => m.op === 'created')[2].game;
  gm.send({ op: 'open', game: game3 });
  await gm.wait(() => gm.game?.id === game3 && Object.values(gm.cache.cat || {}).some(e => e.n === 'Rewolwer z bazy' && e.price === 777), 'nowa gra startuje ze wspólną bazą');
  const g3id = Object.entries(gm.cache.cat).find(([, e]) => e.n === 'Rewolwer z bazy')[0];
  gm.send({ op: 'put', coll: 'cat', id: g3id, doc: { ...gm.cache.cat[g3id], price: 999, hid: true } });
  await p1.wait(() => p1.cache.cat?.lb1?.price === 999, 'zmiana w jednej kampanii jest we wszystkich');
  assert.ok(!p1.cache.cat.lb1.hid, 'ukrycie zostaje w każdej grze swoje');
  gm.send({ op: 'put', coll: 'cat', id: 'loc1', doc: { n: 'Pamiątka z Trzeciej', cat: 'Sprzęt', price: 5, loc: true } });
  await gm.wait(() => gm.cache.cat.loc1?.loc === true, 'pozycja tylko tej kampanii');
  gm.send({ op: 'put', coll: 'cat', id: 'sp1', doc: { n: 'Wspólny granat', cat: 'Broń', price: 50 } });
  await p1.wait(() => Object.values(p1.cache.cat).some(e => e.n === 'Wspólny granat'), 'nowa pozycja trafia do wszystkich kampanii');
  assert.ok(!Object.values(p1.cache.cat).some(e => e.n === 'Pamiątka z Trzeciej'), '„tylko ta kampania” nie wychodzi poza swoją grę');
  gm.send({ op: 'del', coll: 'cat', id: g3id });
  await p1.wait(() => !p1.cache.cat?.lb1, 'usunięcie wspólnej pozycji – we wszystkich kampaniach');
  gm.send({ op: 'libList', game: game3 });
  await gm.wait(() => gm.msgs.some(m => m.op === 'lib'), 'lista bazy');
  const lib = gm.msgs.filter(m => m.op === 'lib').pop().items;
  assert.ok(!lib.some(e => e.n === 'Rewolwer z bazy' || e.n === 'Pamiątka z Trzeciej') && lib.some(e => e.n === 'Wspólny granat'), 'baza: bez usuniętej i bez lokalnej');
  gm.send({ op: 'open', game: gameId });
  await gm.wait(() => gm.game?.id === gameId, 'powrót do gry');
  const nl = p1.msgs.filter(m => m.op === 'err').length;
  p1.send({ op: 'libList', game: gameId });
  await p1.wait(() => p1.msgs.filter(m => m.op === 'err').length > nl, 'gracz nie widzi bazy MG');
  const nf = p1.msgs.filter(m => m.op === 'err').length;
  p1.send({ op: 'catFrom', game: gameId, from: game2 });
  await p1.wait(() => p1.msgs.filter(m => m.op === 'err').length > nf, 'gracz nie przenosi katalogu');

  // pliki MG i handouty: wgrywa tylko MG, gracz widzi tylko to, co do niego trafiło
  const png = Buffer.from('89504e470d0a1a0a0000000d49484452000000010000000108060000001f15c4890000000d4944415478da63f8cfc0f01f0005000201a0c8ab6f0000000049454e44ae426082', 'hex');
  const up = (c, body, o = BASE) => fetch(`${BASE}/api/upload?game=${gameId}&name=mapa.png`, { method: 'POST', headers: { 'Content-Type': 'image/png', Cookie: c, Origin: o }, body });
  assert.strictEqual((await up(p1C, png)).status, 403, 'gracz nie wgrywa plików');
  assert.strictEqual((await up(gmC, png, 'http://zla.strona')).status, 403, 'wgrywanie tylko z tej strony');
  assert.strictEqual((await up(gmC, Buffer.from('<svg onload=alert(1)></svg>          '))).status, 415, 'tylko prawdziwe obrazki');
  const f1 = await (await up(gmC, png)).json(), f2 = await (await up(gmC, png)).json();
  assert.ok(f1.id && f1.ext === 'png', 'plik zapisany');
  await gm.wait(() => gm.cache.files?.[f2.id], 'MG widzi listę plików');
  assert.ok(!p1.cache.files, 'gracz nie dostaje listy plików');
  const get = (c, f) => fetch(`${BASE}/up/${gameId}/${f.id}.${f.ext}`, { headers: { Cookie: c } }).then(r => r.status);
  assert.strictEqual(await get(gmC, f1), 200, 'MG widzi plik');
  assert.strictEqual(await get(p1C, f1), 404, 'gracz nie widzi pliku, którego nie dostał');
  gm.send({ op: 'put', coll: 'hand', id: 'h1', doc: { title: 'List', text: 'Spotkanie o północy', img: f1.id, to: 'all', sent: false } });
  await gm.wait(() => gm.cache.hand?.h1?.imgx === 'png', 'szkic handoutu');
  assert.ok(!p1.cache.hand?.h1, 'szkic nie trafia do gracza');
  const p1id = Object.entries(gm.cache.members).find(([, m]) => m.login === 'gracz1')[0], p2id = Object.entries(gm.cache.members).find(([, m]) => m.login === 'gracz2')[0];
  gm.send({ op: 'put', coll: 'hand', id: 'h1', doc: { title: 'List', text: 'Spotkanie o północy', img: f1.id, to: [p2id, 'obcy'], sent: true, pop: Date.now() } });
  await p2.wait(() => p2.cache.hand?.h1, 'handout dla wybranego gracza');
  assert.deepStrictEqual(gm.cache.hand.h1.to, [p2id], 'odbiorcy tylko spośród graczy');
  assert.ok(!p1.cache.hand?.h1, 'inny gracz go nie widzi');
  assert.strictEqual(await get(p1C, f1), 404, 'ani obrazka');
  assert.strictEqual(await get(p2C, f1), 200, 'odbiorca widzi obrazek');
  gm.send({ op: 'put', coll: 'hand', id: 'h1', doc: { ...gm.cache.hand.h1, to: 'all' } });
  await p1.wait(() => p1.cache.hand?.h1, 'handout dla wszystkich');
  gm.send({ op: 'put', coll: `g/${g1}/table`, id: 'map', doc: { cells: '', bg: f2.id, bgx: 'png', w: 30, h: 20 } });
  await p1.wait(() => p1.cache[`g/${g1}/table`]?.map?.bg === f2.id, 'tło mapy');
  assert.strictEqual(await get(p1C, f2), 200, 'drużyna widzi tło swojej mapy');
  assert.strictEqual(await get(p2C, f2), 404, 'inna drużyna nie widzi cudzej mapy');
  // mgła wojny: NPC w zasłoniętym polu znika graczom, postać gracza zostaje
  const tk = `g/${g1}/toks`, mp = { ...gm.cache[`g/${g1}/table`].map };
  gm.send({ op: 'put', coll: tk, id: 'npc1', doc: { name: 'Ochroniarz', x: 5, y: 5, side: 'wróg' } });
  gm.send({ op: 'put', coll: tk, id: 'pc1', doc: { char: 'c1', x: 6, y: 6 } });
  await p1.wait(() => p1.cache[tk]?.npc1 && p1.cache[tk]?.pc1, 'żetony bez mgły');
  const fc = '0'.repeat(600).split('');
  gm.send({ op: 'put', coll: `g/${g1}/table`, id: 'map', doc: { ...mp, fog: true, fogc: fc.join('') } });
  await p1.wait(() => !p1.cache[tk].npc1, 'NPC znika we mgle');
  assert.ok(p1.cache[tk].pc1 && gm.cache[tk].npc1, 'postać gracza widać, MG widzi wszystko');
  fc[5 * 30 + 5] = '1';
  gm.send({ op: 'put', coll: `g/${g1}/table`, id: 'map', doc: { ...mp, fog: true, fogc: fc.join('') } });
  await p1.wait(() => p1.cache[tk].npc1, 'odsłonięte pole pokazuje NPC');
  gm.send({ op: 'put', coll: tk, id: 'npc1', doc: { name: 'Ochroniarz', x: 7, y: 7, side: 'wróg' } });
  await p1.wait(() => !p1.cache[tk].npc1, 'NPC wchodzi w mgłę');
  gm.send({ op: 'put', coll: `g/${g1}/table`, id: 'map', doc: { ...mp, fog: false, fogc: fc.join('') } });
  await p1.wait(() => p1.cache[tk].npc1, 'wyłączona mgła pokazuje wszystko');
  // pościg: tajny wybór manewru – treść widzi tylko MG i wybierający, po odkryciu przeszkody można już tylko zrezygnować
  const tb = `g/${g1}/table`;
  e0 = errs();
  p1.send({ op: 'put', coll: tb, id: 'cv-U', doc: { m: 'pu' } });
  await p1.wait(() => errs() > e0, 'bez pościgu nie ma wyboru manewru');
  gm.send({ op: 'put', coll: tb, id: 'chase', doc: { on: 1, ph: 'wybór', kind: 'pieszy', dist: 2, sides: { U: { lead: 'c1' }, S: { lead: '' } } } });
  await p1.wait(() => p1.cache[tb]?.chase, 'gracz widzi pościg');
  e0 = errs();
  p1.send({ op: 'put', coll: tb, id: 'cv-S', doc: { m: 'cut' } });
  await p1.wait(() => errs() > e0, 'gracz nie wybiera za cudzą stronę');
  p1.send({ op: 'put', coll: tb, id: 'cv-U', doc: { m: 'hide', uid: 'podrobiony', pass: true } });
  await gm.wait(() => gm.cache[tb]?.['cv-U']?.m === 'hide', 'MG widzi wybór gracza');
  assert.ok(!gm.cache[tb]['cv-U'].pass && gm.cache[tb]['cv-U'].uid !== 'podrobiony', 'w fazie wyboru bez rezygnacji i podrobionego autora');
  p1.send({ op: 'put', coll: tb, id: 'cv-U', doc: { m: 'stop', push: true } });
  await gm.wait(() => gm.cache[tb]?.['cv-U']?.m === 'stop', 'gracz wybiera „Zatrzymaj się i walcz”');
  assert.ok(gm.cache[tb]['cv-U'].push, 'zaznaczone forsowanie dociera do MG');
  p1.send({ op: 'put', coll: tb, id: 'cv-U', doc: { m: 'hide' } });
  await gm.wait(() => gm.cache[tb]?.['cv-U']?.m === 'hide', 'zmiana manewru');
  gm.send({ op: 'put', coll: tb, id: 'cv-S', doc: { m: 'cut' } });
  await p1.wait(() => p1.cache[tb]?.['cv-S'], 'gracz widzi, że druga strona wybrała');
  assert.ok(!p1.cache[tb]['cv-S'].m && p1.cache[tb]['cv-S'].ready, 'ale nie widzi jaki manewr');
  gm.send({ op: 'put', coll: tb, id: 'chase', doc: { ...gm.cache[tb].chase, ph: 'przeszkoda', obs: 3 } });
  await p1.wait(() => p1.cache[tb].chase.ph === 'przeszkoda', 'przeszkoda odkryta');
  p1.send({ op: 'put', coll: tb, id: 'cv-U', doc: { m: 'pu', pass: true } });
  await gm.wait(() => gm.cache[tb]['cv-U'].pass, 'rezygnacja po odkryciu przeszkody');
  assert.strictEqual(gm.cache[tb]['cv-U'].m, 'hide', 'manewru nie da się już zmienić');
  e0 = errs();
  p1.send({ op: 'del', coll: tb, id: 'cv-U' });
  await p1.wait(() => errs() > e0, 'wyboru nie da się wycofać po odkryciu przeszkody');
  gm.send({ op: 'del', coll: tb, id: 'cv-U' }); gm.send({ op: 'del', coll: tb, id: 'cv-S' }); gm.send({ op: 'del', coll: tb, id: 'chase' });
  await p1.wait(() => !p1.cache[tb].chase && !p1.cache[tb]['cv-S'], 'pościg zamknięty');
  // mapa miasta: lokacje drużyn, odkrywanie i ❓ przy kolizji
  gm.send({ op: 'put', coll: 'city', id: 'cfg', doc: { name: 'Miasto', ar: 1 } });
  gm.send({ op: 'put', coll: 'city', id: 'tajna', doc: { k: 'pin', name: 'Kryjówka Triady', x: 0.5, y: 0.5, see: 'disc', vis: [] } });
  gm.send({ op: 'put', coll: 'city', id: 'bar', doc: { k: 'pin', name: 'Bar', x: 0.1, y: 0.1, hid: true } });
  await gm.wait(() => gm.cache.city?.tajna && gm.cache.city?.bar, 'lokacje MG');
  assert.strictEqual(gm.cache.city.bar.see, 'gm', 'stare „hid” = tylko MG');
  await sleep(200);
  assert.ok(!p1.cache.city?.tajna && !p1.cache.city?.bar, 'nieodkrytych lokacji gracz nie dostaje');
  p1.send({ op: 'put', coll: 'city', id: 'pl1', doc: { k: 'pin', name: 'Nasza melina', x: 0.3, y: 0.3, by: g1, see: 'all', vis: ['g2'] } });
  await p1.wait(() => p1.cache.city?.pl1, 'gracz dodaje lokację drużyny');
  await gm.wait(() => gm.cache.city?.pl1, 'MG widzi lokację gracza');
  assert.deepStrictEqual([gm.cache.city.pl1.see, gm.cache.city.pl1.vis, gm.cache.city.pl1.by], ['disc', [g1], g1], 'lokacja gracza widoczna tylko dla jego drużyny');
  await sleep(200);
  assert.ok(!p2.cache.city?.pl1, 'inna drużyna nie widzi cudzej lokacji');
  p2.send({ op: 'put', coll: 'city', id: 'pl2', doc: { k: 'pin', name: 'Też melina', x: 0.305, y: 0.302, by: 'g2' } });
  await p2.wait(() => p2.msgs.some(m => m.op === 'cityHit' && m.id === 'pl1'), 'kolizja z nieodkrytą lokacją');
  await p2.wait(() => p2.cache.city?.pl1?.unk, 'druga drużyna widzi ❓');
  assert.deepStrictEqual(Object.keys(p2.cache.city.pl1).sort(), ['id', 'k', 'unk', 'x', 'y'].filter(k => k !== 'id').sort(), '❓ bez nazwy i opisu');
  assert.ok(!p2.cache.city.pl2, 'odrzucona lokacja nie zostaje');
  assert.ok(!p1.cache.city.pl1.unk && gm.cache.city.pl1.kn.includes('g2'), 'MG widzi, kto wie o miejscu');
  p2.send({ op: 'put', coll: 'city', id: 'pl3', doc: { k: 'pin', name: 'Kolizja z tajną', x: 0.5, y: 0.505, by: 'g2' } });
  await p2.wait(() => p2.cache.city?.tajna?.unk, '❓ także dla lokacji MG');
  p2.send({ op: 'put', coll: 'city', id: 'pl1', doc: { k: 'pin', name: 'Przejęta', x: 0.3, y: 0.3 } });
  await p2.wait(() => p2.msgs.some(m => m.op === 'err' && /inna drużyna/.test(m.msg)), 'cudzej lokacji gracz nie zmienia');
  gm.send({ op: 'put', coll: 'city', id: 'pl1', doc: { ...gm.cache.city.pl1, vis: [g1, 'g2'], kn: [] } });
  await p2.wait(() => p2.cache.city?.pl1?.name === 'Nasza melina', 'MG odkrywa lokację drugiej drużynie');
  assert.strictEqual(gm.cache.city.pl1.by, g1, 'autor zostaje po zmianie MG');
  p1.send({ op: 'del', coll: 'city', id: 'pl1' });
  await p1.wait(() => p1.msgs.some(m => m.op === 'err' && /odkryły już inne/.test(m.msg)), 'odkrytej przez innych gracz nie usuwa');
  // kopia mapy do innej kampanii tego MG
  gm.send({ op: 'cityFrom', game: game2, from: gameId, mode: 'merge', disc: 'keep' });
  await gm.wait(() => gm.msgs.some(m => m.op === 'cityDone'), 'mapa skopiowana');
  assert.strictEqual(gm.msgs.find(m => m.op === 'cityDone').added, 2, 'bez lokacji drużyn: tajna + bar');
  gm.send({ op: 'cityServerPack', game: game2 });
  await gm.wait(() => gm.msgs.some(m => m.op === 'err' && /pakietu mapy/.test(m.msg)), 'bez pakietu na serwerze – komunikat');
  p1.send({ op: 'cityFrom', game: game2, from: gameId });
  await p1.wait(() => p1.msgs.some(m => m.op === 'err' && /tylko MG/.test(m.msg)), 'gracz nie kopiuje map');
  // czat i szepty
  const ch = `g/${g1}/chat`, gmid = gm.game.gm;
  p1.send({ op: 'put', coll: ch, id: 'm1', doc: { text: 'Cześć', uid: 'podrobiony', name: 'ktoś' } });
  await gm.wait(() => gm.cache[ch]?.m1, 'MG widzi czat drużyny');
  assert.strictEqual(gm.cache[ch].m1.name, 'gracz1', 'autora wpisuje serwer');
  assert.ok(!p2.cache[ch]?.m1, 'inna drużyna nie widzi czatu');
  gm.send({ op: 'put', coll: ch, id: 'm2', doc: { text: 'tylko dla ciebie', to: [p1id] } });
  await p1.wait(() => p1.cache[ch]?.m2, 'szept MG do gracza');
  p1.send({ op: 'put', coll: ch, id: 'm3', doc: { text: 'do MG', to: [gmid] } });
  await gm.wait(() => gm.cache[ch]?.m3, 'szept gracza do MG');
  e0 = gm.msgs.filter(m => m.op === 'err').length;
  gm.send({ op: 'put', coll: ch, id: 'm4', doc: { text: 'do obcej drużyny', to: [p2id] } });
  await gm.wait(() => gm.msgs.filter(m => m.op === 'err').length > e0, 'szept do kogoś spoza drużyny odrzucony');
  e0 = p1.msgs.filter(m => m.op === 'err').length;
  p1.send({ op: 'put', coll: ch, id: 'm1', doc: { text: 'zmieniona' } });
  await p1.wait(() => p1.msgs.filter(m => m.op === 'err').length > e0, 'wiadomości nie da się zmienić');
  // propozycje NPC od graczy: gracz widzi tylko swoje, MG wszystkie i tylko MG je rozpatruje
  p1.send({ op: 'put', coll: 'nprop', id: 'np1', doc: { char: 'c1', name: 'Lina', rel: 'siostra', att: 9, status: 'przyjęty', uid: 'ktoś' } });
  await gm.wait(() => gm.cache.nprop?.np1, 'MG widzi propozycję NPC');
  assert.strictEqual(gm.cache.nprop.np1.status, 'oczekuje', 'gracz nie zatwierdza sam');
  assert.strictEqual(gm.cache.nprop.np1.att, 3, 'stosunek w skali −3..+3');
  assert.strictEqual(gm.cache.nprop.np1.by, 'gracz1', 'autora wpisuje serwer');
  await sleep(100);
  assert.ok(!p2.cache.nprop?.np1, 'inny gracz nie widzi cudzej propozycji');
  e0 = p2.msgs.filter(m => m.op === 'err').length;
  p2.send({ op: 'put', coll: 'nprop', id: 'np2', doc: { char: 'c1', name: 'Podróba' } });
  await p2.wait(() => p2.msgs.filter(m => m.op === 'err').length > e0, 'propozycja tylko dla własnej postaci');
  gm.send({ op: 'put', coll: 'nprop', id: 'np1', doc: { ...gm.cache.nprop.np1, status: 'przyjęty', npc: 'n9', reply: 'Wchodzi do gry', name: 'zmienione' } });
  await p1.wait(() => p1.cache.nprop?.np1?.status === 'przyjęty', 'gracz widzi decyzję MG');
  assert.strictEqual(p1.cache.nprop.np1.name, 'Lina', 'MG zmienia tylko decyzję, nie treść gracza');
  e0 = p1.msgs.filter(m => m.op === 'err').length;
  p1.send({ op: 'put', coll: 'nprop', id: 'np1', doc: { char: 'c1', name: 'Lina 2' } });
  await p1.wait(() => p1.msgs.filter(m => m.op === 'err').length > e0, 'przyjętej propozycji gracz nie zmienia');
  gm.send({ op: 'put', coll: 'nprop', id: 'np3', doc: { char: 'c1', name: 'Wąż', uid: p1id, status: 'odrzucony', reply: 'nie pasuje' } });
  await p1.wait(() => p1.cache.nprop?.np3, 'odrzucona propozycja u gracza');
  p1.send({ op: 'put', coll: 'nprop', id: 'np3', doc: { char: 'c1', name: 'Wąż 2' } });
  await gm.wait(() => gm.cache.nprop.np3.status === 'oczekuje' && gm.cache.nprop.np3.name === 'Wąż 2', 'poprawiona wraca do MG');
  // mapa miasta: dzielnice rysuje tylko MG, ukryte lokacje i znaczniki drużyn tylko dla właściwych graczy
  e0 = p1.msgs.filter(m => m.op === 'err').length;
  p1.send({ op: 'put', coll: 'city', id: 'z0', doc: { k: 'zone', name: 'moja', pts: [[0, 0], [.2, 0], [.1, .1]] } });
  await p1.wait(() => p1.msgs.filter(m => m.op === 'err').length > e0, 'gracz nie rysuje dzielnic');
  const f3 = await (await up(gmC, png)).json();
  assert.strictEqual(await get(p1C, f3), 404, 'plik przed podpięciem jako mapa miasta niewidoczny');
  gm.send({ op: 'put', coll: 'city', id: 'cfg', doc: { bg: f3.id, ar: 1.5, name: 'Miasto' } });
  gm.send({ op: 'put', coll: 'city', id: 'z1', doc: { k: 'zone', name: 'Doki', pts: [[0, 0], [2, 0], [.5, .5]], vis: ['obca'] } });
  gm.send({ op: 'put', coll: 'city', id: 'c1', doc: { k: 'pin', name: 'Kryjówka', x: .2, y: .3, vis: ['g2'] } });
  gm.send({ op: 'put', coll: 'city', id: 't1', doc: { k: 'team', team: g1, x: .1, y: .1 } });
  gm.send({ op: 'put', coll: 'city', id: 't2', doc: { k: 'team', team: 'g2', x: .9, y: .9 } });
  await p2.wait(() => p2.cache.city?.t2 && p2.cache.city?.c1 && p2.cache.city?.z1, 'gracz2 widzi swoje na mapie miasta');
  await p1.wait(() => p1.cache.city?.t1 && p1.cache.city?.z1 && p1.cache.city?.cfg, 'gracz1 widzi mapę miasta');
  assert.deepStrictEqual(gm.cache.city.z1.pts[1], [1, 0], 'punkty w granicach mapy');
  assert.deepStrictEqual(gm.cache.city.z1.vis, [], 'nieznane drużyny odrzucone');
  assert.ok(!p1.cache.city.c1 && !p1.cache.city.t2, 'gracz1 nie widzi ukrytej lokacji ani cudzej drużyny');
  assert.ok(!p2.cache.city.t1, 'gracz2 nie widzi drużyny 1');
  assert.strictEqual(await get(p1C, f3), 200, 'obrazek mapy miasta widzą gracze tej gry');
  // kafelki pełnej rozdzielczości, lokacja ukryta przed graczami, link i kronika miejsca
  const f4 = await (await up(gmC, png)).json();
  assert.strictEqual(await get(p1C, f4), 404, 'kafelek przed podpięciem niewidoczny');
  gm.send({ op: 'put', coll: 'city', id: 'cfg', doc: { bg: f3.id, ar: 1.5, name: 'Miasto', tiles: [{ f: f4.id, x: 0, y: 0, w: .5, h: .5 }, { f: 'zly', x: 0, y: 0, w: 1, h: 1 }] } });
  gm.send({ op: 'put', coll: 'city', id: 'h1', doc: { k: 'pin', name: 'Sekret', x: .4, y: .4, hid: true } });
  gm.send({ op: 'put', coll: 'city', id: 'c2', doc: { k: 'pin', name: 'Bar', code: 'A7', x: .6, y: .6, icon: '', url: 'javascript:alert(1)', log: [{ d: '12.03', text: 'Strzelanina' }, { text: '' }] } });
  gm.send({ op: 'put', coll: 'city', id: 'c3', doc: { k: 'pin', name: 'Klub', x: .6, y: .6, url: 'https://example.com/a' } });
  await p1.wait(() => p1.cache.city?.c3 && p1.cache.city?.cfg?.tiles?.length === 1, 'kafelki i lokacje u gracza');
  assert.ok(!p1.cache.city.h1 && gm.cache.city.h1, 'ukryta lokacja tylko dla MG');
  assert.strictEqual(p1.cache.city.c2.url, '', 'tylko linki http(s)');
  assert.strictEqual(p1.cache.city.c3.url, 'https://example.com/a', 'poprawny link zostaje');
  assert.deepStrictEqual(p1.cache.city.c2.log.map(e => e.text), ['Strzelanina'], 'kronika bez pustych wpisów');
  assert.strictEqual(p1.cache.city.c2.icon, '', 'punkt bez ikony');
  assert.strictEqual(await get(p1C, f4), 200, 'kafelek mapy miasta widzą gracze tej gry');
  e0 = gm.msgs.filter(m => m.op === 'err').length;
  gm.send({ op: 'put', coll: 'city', id: 'z2', doc: { k: 'zone', name: 'za mało', pts: [[0, 0], [1, 1]] } });
  await gm.wait(() => gm.msgs.filter(m => m.op === 'err').length > e0, 'dzielnica wymaga 3 punktów');
  // ping: tylko do drużyny
  p1.send({ op: 'cast', team: g1, k: 'ping', x: 3.5, y: 2 });
  await gm.wait(() => gm.msgs.some(m => m.op === 'cast' && m.k === 'ping' && m.name === 'gracz1'), 'MG dostaje ping');
  await sleep(100);
  assert.ok(!p2.msgs.some(m => m.op === 'cast'), 'inna drużyna nie dostaje pingu');
  e0 = p1.msgs.filter(m => m.op === 'err').length;
  p1.send({ op: 'put', coll: 'hand', id: 'h2', doc: { title: 'x', to: 'all', sent: true } });
  await p1.wait(() => p1.msgs.filter(m => m.op === 'err').length > e0, 'gracz nie rozdaje handoutów');
  gm.send({ op: 'fileDel', game: gameId, id: f2.id });
  await gm.wait(() => !gm.cache.files[f2.id], 'usunięcie pliku');
  assert.strictEqual(await get(gmC, f2), 404, 'usunięty plik znika');

  e0 = p2.msgs.filter(m => m.op === 'err').length;
  p2.send({ op: 'put', coll: 'chars', id: 'c1', doc: { name: 'przejęta' } });
  await p2.wait(() => p2.msgs.filter(m => m.op === 'err').length > e0, 'cudza postać chroniona');

  // ---- pojazdy i miejscówki: prywatne, udostępnione, zamknięte schowki ----
  const p2uid = Object.entries(gm.cache.members).find(([, m]) => m.login === 'gracz2')[0];
  p1.send({ op: 'put', coll: 'stash', id: 'v1', doc: { kind: 'veh', name: 'Furgon', share: 'private', veh: { hp: 7, ap: 1 }, owner: 'ktos', boxes: [
    { id: 'b1', n: 'Bagażnik', lock: 0, items: [{ n: 'Apteczka', q: 2 }] }, { id: 'b2', n: 'Skrytka', lock: 1, items: [{ n: 'Kasa', q: 500 }] }] } });
  await gm.wait(() => gm.cache.stash?.v1, 'MG widzi pojazd gracza');
  assert.strictEqual(gm.cache.stash.v1.owner, p1Id, 'właściciela ustawia serwer');
  await sleep(100);
  assert.ok(!p2.cache.stash?.v1, 'prywatny pojazd niewidoczny dla innych');
  p1.send({ op: 'put', coll: 'stash', id: 'v1', doc: { ...p1.cache.stash.v1, share: 'list', allow: [p2uid] } });
  await p2.wait(() => p2.cache.stash?.v1, 'udostępniony wybranemu graczowi');
  const sv = p2.cache.stash.v1;
  assert.ok(sv.boxes[1].hidden && !sv.boxes[1].items.length, 'zawartość cudzego zamkniętego schowka nie wychodzi z serwera');
  p2.send({ op: 'put', coll: 'stash', id: 'v1', doc: { ...sv, name: 'Mój furgon', share: 'private', boxes: [
    { ...sv.boxes[0], items: [{ n: 'Apteczka', q: 1 }] }, { id: 'b2', n: 'Skrytka', lock: 0, items: [] }, { id: 'b3', n: 'Szafka Mary', lock: 1, items: [{ n: 'Nóż', q: 1 }] }] } });
  await gm.wait(() => gm.cache.stash.v1.boxes.length === 3, 'gracz dokłada własny schowek');
  const gv = gm.cache.stash.v1;
  assert.strictEqual(gv.name, 'Furgon', 'gracz z dostępem nie zmienia nazwy');
  assert.strictEqual(gv.share, 'list', 'ani ustawień dostępu');
  assert.strictEqual(gv.boxes[0].items[0].q, 1, 'bierze z otwartego bagażnika');
  assert.deepStrictEqual([gv.boxes[1].lock, gv.boxes[1].items[0].q], [1, 500], 'cudzy zamknięty schowek nietknięty');
  assert.strictEqual(gv.boxes[2].owner, p2uid, 'nowy schowek należy do tego, kto go założył');
  await p1.wait(() => p1.cache.stash.v1.boxes[2]?.hidden, 'właściciel pojazdu nie zagląda do cudzej szafki');
  e0 = p2.msgs.filter(m => m.op === 'err').length;
  p2.send({ op: 'del', coll: 'stash', id: 'v1' });
  await p2.wait(() => p2.msgs.filter(m => m.op === 'err').length > e0, 'cudzego pojazdu nie usunie');
  assert.ok(gm.cache.stash.v1, 'pojazd został');
  p1.send({ op: 'put', coll: 'stash', id: 'v1', doc: { ...p1.cache.stash.v1, share: 'team', team: g1 } });
  await p2.wait(() => !p2.cache.stash?.v1, 'baza drużyny niewidoczna dla innej drużyny');
  // system zabezpieczeń miejscówki: projekt zapisuje właściciel, postęp montażu może wpisać każdy z dostępem
  p1.send({ op: 'put', coll: 'stash', id: 'b1', doc: { kind: 'loc', name: 'Baza', share: 'list', allow: [p2uid], boxes: [],
    sec: { cen: 9, sw: 2, hw: 4, els: [{ id: 'k1', k: 'cam', t: 'wie', m: 1, sw: 3, f: ['szyfr', 'xx'] }] } } });
  await p2.wait(() => p2.cache.stash?.b1?.sec, 'baza z systemem zabezpieczeń');
  const sb = p2.cache.stash.b1.sec;
  assert.ok(sb.cen === 0 && sb.sw === 2 && sb.hw === undefined && sb.els[0].t === 'wie' && sb.els[0].f.join() === 'szyfr', 'serwer porządkuje dane systemu');
  p2.send({ op: 'put', coll: 'stash', id: 'b1', doc: { ...p2.cache.stash.b1, sec: { ...sb, sw: 6, done: 4 } } });
  await p1.wait(() => p1.cache.stash.b1.sec.done === 4, 'postęp montażu od gracza z dostępem');
  assert.strictEqual(p1.cache.stash.b1.sec.sw, 2, 'projekt systemu zmienia tylko właściciel');
  assert.strictEqual(p1.cache.stash.b1.sec.st, 'gotowy', 'zebrany Montaż przełącza system w tryb „zbudowany”');
  p2.send({ op: 'put', coll: 'stash', id: 'b1', doc: { ...p2.cache.stash.b1, sec: { ...p2.cache.stash.b1.sec, st: 'bud', ovr: { price: 1 }, done: 3 } } });
  await p1.wait(() => p1.cache.stash.b1.sec.done === 3, 'kolejny zapis gracza');
  assert.ok(p1.cache.stash.b1.sec.st === 'gotowy' && p1.cache.stash.b1.sec.ovr.price === null, 'tryb i wartości ręczne zmienia tylko właściciel');
  p1.send({ op: 'put', coll: 'stash', id: 'b1', doc: { ...p1.cache.stash.b1, sec: { ...p1.cache.stash.b1.sec, st: 'bud', ovr: { price: 999, montaz: 7 } } } });
  await p2.wait(() => p2.cache.stash.b1.sec.st === 'bud', 'właściciel przełącza tryb');
  assert.ok(p2.cache.stash.b1.sec.ovr.price === 999 && p2.cache.stash.b1.sec.ovr.montaz === 7, 'ręczna edycja właściciela');

  // ---- MG przygotowuje postać i oddaje ją graczowi ----
  const p1uid = Object.entries(gm.cache.members).find(([, m]) => m.login === 'gracz1')[0];
  gm.send({ op: 'put', coll: 'chars', id: 'cmg', doc: { name: 'Nowa od MG', attr: { Cialo: 'B', Refleks: 'B', Umysl: 'B', Psyche: 'B' } } });
  await gm.wait(() => gm.cache.chars?.cmg, 'postać MG');
  let n0 = p1.msgs.filter(m => m.op === 'err').length;
  p1.send({ op: 'charOwner', game: gameId, char: 'cmg', user: p1uid });
  await p1.wait(() => p1.msgs.filter(m => m.op === 'err').length > n0, 'gracz nie przejmie postaci sam');
  gm.send({ op: 'assign', game: gameId, char: 'cmg', group: g1 });
  gm.send({ op: 'charOwner', game: gameId, char: 'cmg', user: p1uid });
  await p1.wait(() => p1.cache.chars?.cmg?.owner === p1uid, 'gracz dostał postać od MG');
  assert.strictEqual(p1.cache.chars.cmg.group, g1, 'przekazana postać zostaje w drużynie');
  p1.send({ op: 'put', coll: 'chars', id: 'cmg', doc: { ...p1.cache.chars.cmg, name: 'Moja od MG' } });
  await gm.wait(() => gm.cache.chars?.cmg?.name === 'Moja od MG', 'nowy właściciel edytuje kartę');
  n0 = gm.msgs.filter(m => m.op === 'err').length;
  gm.send({ op: 'charOwner', game: gameId, char: 'cmg', user: 'obcy' });
  await gm.wait(() => gm.msgs.filter(m => m.op === 'err').length > n0, 'nie można oddać postaci komuś spoza gry');

  // ---- pokaz strzelaniny (demo) ----
  const dr = await post('/api/demo', {});
  assert.strictEqual(dr.status, 200, 'demo się tworzy');
  const demo = await dr.json();
  assert.ok(demo.game && demo.toks.gm && demo.toks.p1 && demo.toks.p2, 'demo zwraca grę i trzy tokeny');
  const dws = tok => client('', `?demo=${encodeURIComponent(tok)}`);
  const dg = dws(demo.toks.gm), dp = dws(demo.toks.p1);
  await Promise.all([dg.ready, dp.ready]);
  dg.send({ op: 'open', game: demo.game }); dp.send({ op: 'open', game: demo.game });
  await dg.wait(() => dg.game?.id === demo.game, 'MG demo w grze');
  await dp.wait(() => dp.game?.id === demo.game, 'gracz demo w grze');
  const dtk = k => Object.values(k.cache).length && Object.entries(k.cache).find(([c]) => /\/toks$/.test(c))?.[1] || {};
  assert.ok(Object.values(dtk(dg)).some(t => t.name === 'Snajper'), 'MG widzi snajpera we mgle');
  assert.ok(Object.values(gm.cache.cat || {}).some(e => e.n === 'Prywatny wszczep testowy'), 'zwykła gra ma prywatny pakiet');
  assert.ok(Object.keys(dg.cache.cat || {}).length > 50, 'pokaz ma publiczny katalog');
  assert.ok(!Object.values(dg.cache.cat || {}).some(e => e.n === 'Prywatny wszczep testowy'), 'pokaz nie dostaje prywatnego pakietu');
  assert.strictEqual((await fetch(BASE + '/api/me', { headers: { Cookie: 'sid=' + demo.toks.gm } }).then(r => r.json())).user, null, 'token pokazu nie działa jako ciasteczko');
  assert.ok(!Object.values(dtk(dp)).some(t => t.name === 'Snajper'), 'gracz demo nie widzi snajpera we mgle');
  assert.strictEqual(Object.keys(dtk(dp)).length, 5, 'gracz widzi postacie i Szczurów');
  for (const op of ['memberAdd', 'usersList', 'gameDelete', 'invite']) {
    const n0 = dg.msgs.filter(m => m.op === 'err').length;
    dg.send({ op, game: demo.game, login: 'gracz1', user: 'x' });
    await dg.wait(() => dg.msgs.filter(m => m.op === 'err').length > n0, 'demo blokuje ' + op);
  }
  const ne = dg.msgs.filter(m => m.op === 'err').length;
  dg.send({ op: 'gameCreate', name: 'Moja' });
  await dg.wait(() => dg.msgs.filter(m => m.op === 'err').length > ne, 'demo nie zakłada gier');
  gm.send({ op: 'usersList', game: gameId });
  await gm.wait(() => gm.msgs.some(m => m.op === 'users'), 'lista kont');
  assert.ok(!gm.msgs.filter(m => m.op === 'users').pop().users.some(u => /demo/.test(u.login)), 'konta demo nie trafiają na listę zaproszeń');
  const nm = gm.msgs.filter(m => m.op === 'err').length;
  gm.send({ op: 'memberAdd', game: gameId, login: 'MG (demo)' });
  await gm.wait(() => gm.msgs.filter(m => m.op === 'err').length > nm, 'konta demo nie da się dodać do gry');
  assert.strictEqual((await post('/api/login', { login: 'MG (demo)', pass: 'cokolwiek' })).status, 401, 'na konto demo nie da się zalogować');
  const fake2 = new WebSocket(`ws://127.0.0.1:${PORT}/ws?demo=zly-token`, { headers: { Origin: BASE, Cookie: gmC } });
  await new Promise(r => { fake2.on('error', r); fake2.on('unexpected-response', r); });
  const realTok = gmC.split('=')[1], fake3 = new WebSocket(`ws://127.0.0.1:${PORT}/ws?demo=${realTok}`, { headers: { Origin: BASE } });
  await new Promise(r => { fake3.on('error', r); fake3.on('unexpected-response', r); });
  dg.ws.close(); dp.ws.close();

  gm.send({ op: 'memberDel', game: gameId, user: Object.entries(gm.cache.members).find(([, m]) => m.login === 'gracz2')[0] });
  await p2.wait(() => p2.msgs.some(m => m.op === 'kick'), 'wyrzucenie z gry');

  // ---- logowanie przez Google ----
  const g1r = await googleFlow('gsub1');
  assert.strictEqual(g1r.loc, '/#nowe-konto', 'nowe konto Google wymaga wyboru loginu');
  const pend = g1r.cookies.find(c => c.startsWith('pend='));
  const me0 = await (await fetch(BASE + '/api/me', { headers: { Cookie: pend } })).json();
  assert.ok(me0.pending && me0.pending.suggest, 'propozycja loginu');
  const taken = await fetch(BASE + '/api/google/finish', { method: 'POST', headers: { 'Content-Type': 'application/json', Cookie: pend }, body: JSON.stringify({ login: 'mistrz' }) });
  assert.strictEqual(taken.status, 400, 'zajęty login odrzucony');
  const fin = await fetch(BASE + '/api/google/finish', { method: 'POST', headers: { 'Content-Type': 'application/json', Cookie: pend }, body: JSON.stringify({ login: 'gosia' }) });
  assert.strictEqual(fin.status, 200, 'konto z Google utworzone');
  const g2r = await googleFlow('gsub1');
  assert.strictEqual(g2r.loc, '/', 'drugie logowanie od razu wpuszcza');
  const me1 = await (await fetch(BASE + '/api/me', { headers: { Cookie: g2r.cookies.find(c => c.startsWith('sid=')) } })).json();
  assert.strictEqual(me1.user.login, 'gosia', 'zalogowano właściwe konto');
  assert.strictEqual(me1.user.hasPass, false, 'konto bez hasła');
  const pw = await fetch(BASE + '/api/login', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ email: 'gsub1@example.com', pass: 'cokolwiek1' }) });
  assert.strictEqual(pw.status, 401, 'konto Google nie loguje się hasłem');
  const link = await googleFlow('gsub2', gmC, 'link');
  assert.strictEqual(link.loc, '/#konto-polaczone', 'połączenie Google z istniejącym kontem');
  const me2 = await (await fetch(BASE + '/api/me', { headers: { Cookie: gmC } })).json();
  assert.ok(me2.user.google && me2.user.googleEmail === 'gsub2@example.com' && me2.user.email === 'mistrz@test.pl', 'konto MG ma Google');
  await post('/api/register', { email: 'kolizja@example.com', login: 'kolizja', pass: 'haslo-testowe' });
  const clash = await googleFlow('kolizja');
  assert.ok(clash.loc.includes('blad-google-email-zajety'), 'Google nie przejmuje konta z tym samym e-mailem');
  const dup = await googleFlow('gsub1', p1C, 'link');
  assert.ok(dup.loc.includes('blad-google-zajete'), 'jedno konto Google = jedno konto w grze');

  for (const c of [gm, p1, p2]) c.ws.close();
  fake.close();
  srv.kill('SIGTERM');
  await sleep(300);
  const saved = JSON.parse(fs.readFileSync(path.join(DATA, 'db.json'), 'utf8'));
  assert.ok(saved.games[gameId], 'baza zapisana na dysku');
  assert.strictEqual(saved.chars.c2.game, null, 'postać usuniętego gracza wróciła do niego');
  fs.rmSync(DATA, { recursive: true, force: true });
  console.log('OK – wszystkie sprawdzenia przeszły.');
})().catch(e => { console.error('BŁĄD:', e.message); srv.kill(); fake.close(); process.exit(1); });
