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
const srv = spawn(process.execPath, [path.join(__dirname, '..', 'server.js')], { env: { ...process.env, PORT, DATA_DIR: DATA }, stdio: 'inherit' });
const sleep = ms => new Promise(r => setTimeout(r, ms));

async function account(login) {
  const r = await fetch(BASE + '/api/register', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ login, pass: 'haslo-testowe' }) });
  assert.strictEqual(r.status, 200, 'rejestracja ' + login);
  return r.headers.get('set-cookie').split(';')[0];
}
function client(cookie) {
  const ws = new WebSocket(`ws://127.0.0.1:${PORT}/ws`, { headers: { Cookie: cookie, Origin: BASE } });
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

  const bad = await fetch(BASE + '/api/login', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ login: 'mistrz', pass: 'zle-haslo' }) });
  assert.strictEqual(bad.status, 401, 'złe hasło odrzucone');

  const noOrigin = new WebSocket(`ws://127.0.0.1:${PORT}/ws`, { headers: { Cookie: gmC, Origin: 'http://evil.example' } });
  await new Promise(r => { noOrigin.on('error', r); noOrigin.on('unexpected-response', r); });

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
  gm.send({ op: 'memberAdd', game: gameId, login: 'GRACZ2' });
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
  assert.ok(!Object.keys(p2.cache[`g/${g1}/log`] || {}).length, 'druga drużyna nie widzi dziennika pierwszej');

  e0 = p2.msgs.filter(m => m.op === 'err').length;
  p2.send({ op: 'put', coll: 'chars', id: 'c1', doc: { name: 'przejęta' } });
  await p2.wait(() => p2.msgs.filter(m => m.op === 'err').length > e0, 'cudza postać chroniona');

  gm.send({ op: 'memberDel', game: gameId, user: Object.entries(gm.cache.members).find(([, m]) => m.login === 'gracz2')[0] });
  await p2.wait(() => p2.msgs.some(m => m.op === 'kick'), 'wyrzucenie z gry');

  for (const c of [gm, p1, p2]) c.ws.close();
  srv.kill('SIGTERM');
  await sleep(300);
  const saved = JSON.parse(fs.readFileSync(path.join(DATA, 'db.json'), 'utf8'));
  assert.ok(saved.games[gameId], 'baza zapisana na dysku');
  assert.strictEqual(saved.chars.c2.game, null, 'postać usuniętego gracza wróciła do niego');
  fs.rmSync(DATA, { recursive: true, force: true });
  console.log('OK – wszystkie sprawdzenia przeszły.');
})().catch(e => { console.error('BŁĄD:', e.message); srv.kill(); process.exit(1); });
