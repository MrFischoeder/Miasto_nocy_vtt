/* Zrzuty ekranu do samouczka: stawia serwer na pustej bazie, buduje pokazową kampanię „Doki”
   (MG + dwoje graczy + nowy gracz) i fotografuje program. Surowe PNG: tools/samouczek/out/,
   potem tools/samouczek/jpg.py robi z nich lekkie JPG do public/samouczek/.
   Uruchamiaj przez: npm run samouczek. Wymaga Playwright z Chromium. */
const { chromium, devices } = require('playwright');
const WebSocket = require('ws');
const { spawn } = require('child_process'); const fs = require('fs'); const path = require('path'); const os = require('os');
const ROOT = path.join(__dirname, '..', '..'), M = path.join(__dirname, 'out') + '/', O = M + 'shots/', MAPDEMO = path.join(__dirname, '..', 'instrukcja', 'mapa-demo.html');
fs.mkdirSync(O, { recursive: true });
const D = fs.mkdtempSync(path.join(os.tmpdir(), 'mn-instr-')); const PORT = 4350 + Math.floor(Math.random() * 40), B = 'http://127.0.0.1:' + PORT;
const srv = spawn(process.execPath, [path.join(ROOT, 'server.js')], { env: { ...process.env, PORT, DATA_DIR: D, SMTP_HOST: '', REGISTER_CODE: '' }, stdio: 'ignore' });
const sl = ms => new Promise(r => setTimeout(r, ms));
const reg = async (email, login) => (await fetch(B + '/api/register', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ email, login, pass: 'haslo-testowe' }) })).headers.get('set-cookie').split(';')[0];
const conn = async sid => { const ws = new WebSocket(`ws://127.0.0.1:${PORT}/ws`, { headers: { Cookie: sid, Origin: B } }); ws.msgs = []; ws.on('message', d => ws.msgs.push(JSON.parse(d))); await new Promise(r => ws.on('open', r)); ws.s = m => ws.send(JSON.stringify(m)); return ws; };
const fails = [];
const step = async (n, f) => { try { await f(); console.log('✓', n); } catch (e) { fails.push(n); console.log('✗', n, e.message.split('\n').slice(0, 4).join(' | ')); } };
(async () => {
  for (let i = 0; i < 40; i++) { try { await fetch(B + '/'); break; } catch { await sl(250); } }
  const gs = await reg('mg@test.pl', 'Mistrz'), ks = await reg('kira@test.pl', 'Ola'), vs = await reg('vex@test.pl', 'Bartek'), ns = await reg('nowy@test.pl', 'Kuba');
  const g = await conn(gs); g.s({ op: 'gameCreate', name: 'Miasto Nocy – Doki' }); let game; while (!(game = g.msgs.find(m => m.op === 'created')?.game)) await sl(50);
  g.s({ op: 'open', game }); await sl(300); const grp = Object.keys(g.msgs.filter(m => m.op === 'snap').pop().colls.groups)[0];
  g.s({ op: 'put', coll: 'groups', id: grp, doc: { name: 'Nocne Kruki', color: '#ff2a6d', day: '4', note: '' } });
  g.s({ op: 'put', coll: 'groups', id: 'g2', doc: { name: 'Szczury z Kanałów', color: '#05d9e8', day: '2', note: '' } });
  g.s({ op: 'memberAdd', game, login: 'Ola' }); g.s({ op: 'memberAdd', game, login: 'Bartek' }); await sl(300);
  const kw = await conn(ks), vw = await conn(vs);
  kw.s({ op: 'put', coll: 'chars', id: 'kira', doc: { name: 'Kira „Brzytwa”', role: 'Solo', color: '#ff2a6d', attr: { Cialo: 'B', Refleks: 'A', Umysl: 'C', Psyche: 'B' },
    skills: { Strzelanie: 'A', 'Walka Wręcz': 'B', Atletyka: 'C', Szybkość: 'C', Percepcja: 'C', Opanowanie: 'C', Wytrzymałość: 'D' }, talents: [{ name: 'Zimna krew', lvl: 1, skill: 'Opanowanie' }],
    cyber: [{ name: 'Smart Weapon Interface – sprzęg broni smart', p: 2 }, { name: 'NightVision – wzmacniacz światła', p: 1 }], items: [], dmg: 1,
    cb: { sel: 0, ar: { h: 0, t: 2, a: 1, l: 0 }, w: [
      { n: 'Sowa SR – karabin smart', k: 'gun', d: 2, c: 3, r: 14, rof: 3, mag: 20, a: 14, mags: 2, am: 0, light: 0, sg: 0, rel: 2, relM: 3, wt: 4.5, smart: 1 },
      { n: 'Ferrum H12 – ciężki pistolet', k: 'gun', d: 2, c: 3, r: 4, rof: 2, mag: 10, a: 10, mags: 1, am: 0, light: 1, sg: 0, rel: 4, relM: 4, wt: 1.2 },
      { n: 'Katana z kompozytu', k: 'melee', d: 2, c: 2, r: 0, rof: 0, mag: 0, a: 0, mags: 0, am: 0, light: 0, sg: 0, wt: 1.1 }] }, stress: 1, cash: 4200, rep: 2, xp: 14, cufPen: 0, gear: '', notes: '' } });
  vw.s({ op: 'put', coll: 'chars', id: 'vex', doc: { name: 'Vex', role: 'Netrunner', color: '#05d9e8', attr: { Cialo: 'C', Refleks: 'B', Umysl: 'A', Psyche: 'B' },
    skills: { Technika: 'A', Wiedza: 'B', Sprawność: 'C', Charyzma: 'C', Percepcja: 'B', Strzelanie: 'D' }, talents: [{ name: 'Włamywacz', lvl: 2, skill: 'Technika' }],
    cyber: [{ name: 'Neuroport', p: 1 }, { name: 'Cyberdeck wszczepiony', p: 2 }], items: [], dmg: 0, stress: 2, cash: 2600, rep: 1, xp: 8, cufPen: 0, gear: '', notes: '' } });
  await sl(300);
  g.s({ op: 'assign', game, char: 'kira', group: grp }); g.s({ op: 'assign', game, char: 'vex', group: grp }); await sl(400);
  kw.s({ op: 'open', game }); await sl(400);
  kw.s({ op: 'put', coll: 'stash', id: 'woz', doc: { kind: 'veh', name: 'Szara Furgonetka', type: 'Furgonetka', where: 'garaż pod Neon Pit', desc: 'Stary dostawczak z podrobionymi blachami.', share: 'team', team: grp,
    veh: { hp: 7, dmg: 2, ap: 1, as: 1, ar: 1, spd: 130, seats: 3, cap: 1200 }, boxes: [{ id: 'bag', n: 'Bagażnik', lock: 0, items: [{ n: 'Apteczka', q: 2 }, { n: 'Lina z hakiem', q: 1 }, { n: 'Magazynek do karabinu', q: 4 }] }] } });
  kw.s({ op: 'put', coll: 'stash', id: 'baza', doc: { kind: 'loc', name: 'Magazyn przy Dokach', type: 'baza drużyny', where: 'Doki, hala 7', share: 'team', team: grp, boxes: [
    { id: 'zbr', n: 'Zbrojownia', lock: 0, items: [{ n: 'Granat odłamkowy', q: 6 }, { n: 'Magazynek do pistoletu', q: 10 }, { n: 'Kamizelka kuloodporna', q: 2 }] },
    { id: 'szk', n: 'Szafka Kiry', lock: 1, items: [{ n: 'Zapasowa tożsamość', q: 1 }, { n: 'Gotówka (e$)', q: 2000 }] }] } });
  vw.s({ op: 'open', game }); await sl(400);
  vw.s({ op: 'put', coll: 'stash', id: 'baza', doc: { boxes: [{ id: 'szv', n: 'Szafka Vexa', lock: 1, items: [{ n: 'Zapasowy cyberdeck', q: 1 }] }] } }); await sl(300);
  g.s({ op: 'usersList', game }); let ul; while (!(ul = g.msgs.find(m => m.op === 'users'))) await sl(50);
  g.s({ op: 'invite', game, user: ul.users.find(x => x.login === 'Kuba').id }); await sl(300);
  g.close(); kw.close(); vw.close();

  const br = await chromium.launch();
  const mkPage = async (sid, opt = {}) => { const ctx = await br.newContext({ viewport: { width: 1360, height: 1000 }, deviceScaleFactor: 1.5, ...opt }); await ctx.addCookies([{ name: 'sid', value: sid.split('=')[1], url: B }]);
    await ctx.addInitScript(() => addEventListener('DOMContentLoaded', () => { const st = document.createElement('style'); st.textContent = '#tutHint{display:none!important}'; document.head.append(st); }));
    const p = await ctx.newPage(); p.errs = []; p.on('pageerror', e => p.errs.push(e.message)); p.on('console', m => m.type() === 'error' && p.errs.push(m.text())); return p; };
  const open = async p => { await p.goto('about:blank'); await p.goto(B + '/#gra-' + game); await p.waitForSelector('#game:not(.hide)'); await p.evaluate(() => FX.setCalm(true)); await sl(300); };
  // ekran logowania i lobby
  await step('login', async () => { const ctx = await br.newContext({ viewport: { width: 1360, height: 820 }, deviceScaleFactor: 1.5 }); const p = await ctx.newPage(); await p.goto(B); await sl(1200); await p.evaluate(() => window.FX && FX.setCalm(true)); await sl(300); await p.screenshot({ path: O + 'login.png' }); await ctx.close(); });
  const G = await mkPage(gs), P = await mkPage(ks), V = await mkPage(vs);
  await step('lobby', async () => { await P.goto(B); await sl(1200); await P.evaluate(() => FX.setCalm(true)); await sl(300); await P.screenshot({ path: O + 'lobby.png' }); });
  // nowy gracz: zaproszenie w lobby i kreator postaci
  await step('nowy', async () => { const clip = async (p, sel, f) => { const b = await p.$eval(sel, e => { e.scrollIntoView(); const r = e.getBoundingClientRect(); return { x: r.x, y: r.y + scrollY, width: r.width, height: r.height }; }); await p.screenshot({ path: O + f, clip: b, fullPage: true, timeout: 60000 }); };
    const N = await mkPage(ns); await N.goto(B); await sl(4000); await N.evaluate(() => FX.setCalm(true)); await sl(300);
    await N.locator('.card:has(#gamesL)').screenshot({ path: O + 'zaproszenie.png' });
    await N.click('[data-wizgo]'); await sl(4000); await N.fill('#wzN', 'Kuba „Iskra”'); await N.click('[data-wr="Solo"]'); await sl(200); await clip(N, '#wiz', 'kreator-1.png');
    await N.click('#wzNext'); await sl(200); await N.click('#wzAuto'); await sl(200); await clip(N, '#wiz', 'kreator-2.png');
    await N.click('#wzNext'); await sl(200); for (const [k, n] of [['Strzelanie', 3], ['Szybkość', 2], ['Atletyka', 2], ['Percepcja', 2], ['Opanowanie', 2]]) for (let i = 0; i < n; i++) { await N.click(`[data-ws="${k}|1"]`).catch(() => {}); await sl(40); }
    await clip(N, '#wiz', 'kreator-3.png');
    await N.click('#wzNext'); await sl(200); await N.click('[data-wp="Precyzyjny atak"]').catch(() => {}); await N.click('[data-wp="Błyskawiczna reakcja"]').catch(() => {}); await N.click('[data-wg="Rewolwerowiec|Strzelanie"]').catch(() => {}); await N.click('[data-wg="Zimne nerwy|Opanowanie"]').catch(() => {}); await sl(200);
    await clip(N, '#wiz', 'kreator-4.png');
    await N.click('#wzNext'); await sl(200); await clip(N, '#wiz', 'kreator-5.png');
    await N.click('#wzDone'); await sl(1200); await clip(N, '#t-sheet', 'karta-podglad.png');
    await N.context().close(); });
  await open(G); await open(P); await open(V);
  const go = async (p, t) => { await p.click(`#tabs [data-t=${t}]`); await sl(250); };
  const ok = async (p = G) => { await p.click('#dlg button[value=ok]'); await sl(400); };
  const card = (p, sel) => p.locator(`.card:has(${sel})`).first();
  // katalog
  await step('katalog', async () => {
    await go(G, 'ks'); await sl(400); await G.locator('#t-ks').screenshot({ path: O + 'ksiega.png' });
    await go(P, 'ks'); await P.click('#t-ks [data-go=cat]'); await sl(300);
    for (const q of ['Grzmot', 'pistolet']) { await P.fill('#kQ', q); await sl(300); await P.click('#kL [data-kb]'); await sl(500); if (await P.$('#dlg[open]')) await ok(P); }
    await P.fill('#kQ', ''); await sl(200); await G.click('#t-ks [data-go=cat]'); await sl(300); await G.fill('#kQ', 'cyber'); await sl(400);
    await G.locator('#t-cat').screenshot({ path: O + 'katalog.png' }); await G.fill('#kQ', ''); });
  // rozdawanie jednej pozycji kilku postaciom
  await step('rozdaj', async () => {
    await G.selectOption('#kK', 'weapon'); await sl(300); await G.click('#kL [data-kg]'); await sl(300);
    const n = await G.$$eval('#dlgB [data-ck=who] input', l => { l.forEach(i => i.checked = true); return l.length; }); if (!n) throw new Error('brak postaci w rozdawaniu');
    await G.locator('#dlg').screenshot({ path: O + 'rozdaj.png' }); await ok(); await sl(800);
    // zestaw startowy: zaznacz kilka pozycji, zapisz, rozdaj
    const ids = await G.$$eval('#kL [data-ksel]', l => l.slice(0, 2).map(e => e.dataset.ksel)); for (const i of ids) { await G.check(`#kL [data-ksel="${i}"]`); await sl(150); }
    await G.selectOption('#kK', 'item'); await sl(300); await G.check('#kL [data-ksel]'); await sl(150);
    await G.click('#kSel [data-ks=kit]'); await sl(300); await G.fill('#dlgB [data-kt=n]', 'Start drużyny – ulica'); await G.fill('#dlgB [data-kq="0"]', '2'); await sl(150);
    await G.locator('#dlg').screenshot({ path: O + 'zestaw.png' }); await ok();
    await G.selectOption('#kK', 'kit'); await sl(400); if (!await G.$('#kL [data-kg]')) throw new Error('zestaw nie zapisany');
    await G.click('#kL [data-kg]'); await sl(300); await G.$$eval('#dlgB [data-ck=who] input', l => l.forEach(i => i.checked = true)); await ok(); await sl(800);
    await G.selectOption('#kK', '');
    // baza sprzętu MG
    await G.click('#kLib'); await sl(600); await G.locator('#dlg').screenshot({ path: O + 'baza.png' }); await G.keyboard.press('Escape'); await sl(300); });
  // przygoda: akt, sceny, NPC (formularze jak w testach)
  await step('przygoda', async () => {
    await G.click('#tabs [data-t=adv]'); await sl(300); await G.click('[data-m=list]'); await sl(200);
    const fill = async vals => { for (const [k, v] of Object.entries(vals)) { const el = await G.$(`#dlgB [name="${k}"]`); if ((await el.evaluate(e => e.tagName)) === 'SELECT') await el.selectOption({ label: v }); else await el.fill(v); } };
    await G.click('#pAdd'); await fill({ title: 'Akt I: Krew na dokach', points: 'Wprowadzenie Jinx\nKontrakt na przesyłkę\nZasadzka w Magazynie 7' }); await ok();
    const act = await G.$eval('#pL > li', e => e.dataset.id);
    await G.click(`[data-add="${act}"]`); await fill({ title: 'Spotkanie w barze Neon Pit', where: 'Neon Pit', day: '1', points: 'Jinx proponuje robotę\nKira rozpoznaje tatuaż Szczurów', result: 'Drużyna przyjęła zlecenie, Vex skopiował dane z czipu Jinx.' }); await ok();
    await G.click(`[data-add="${act}"]`); await fill({ title: 'Magazyn 7 – zasadzka', where: 'Doki', status: 'w toku', points: 'Snajper na dachu\nTrzech Szczurów przy kontenerach' }); await ok();
    await G.click(`[data-add="${act}"]`); await fill({ title: 'Ucieczka kanałami', kind: 'Wątek' }); await ok();
    const sc = await G.$$eval('#pL > li > ul > li', l => l.map(e => e.dataset.id));
    await G.click(`[data-pt="${sc[0]}|0"]`); await sl(200); await G.click(`[data-st="${sc[0]}"]`); await sl(150); await G.click(`[data-st="${sc[0]}"]`); await sl(300);
    await G.locator('#t-adv').screenshot({ path: O + 'przygoda-lista.png' }); await G.click('[data-m=map]'); await sl(300); await G.click('#gFit').catch(()=>{}); await sl(300); await G.locator('#t-adv').screenshot({ path: O + 'przygoda.png' });
    await G.click('#advTabs [data-v=npc]'); await sl(200);
    await G.click('#nAdd'); await fill({ name: 'Jinx', role: 'paserka', faction: 'Szczury Portowe', where: 'Neon Pit', desc: 'Szybka, nerwowa, zawsze z lizakiem.', secret: 'Donosi Helix Dynamics.' }); await ok();
    const jinx = await G.$$eval('#nL [data-npc]', l => l.find(e => e.querySelector('h3').textContent === 'Jinx').dataset.npc);
    await G.click(`[data-att="${jinx}|c:vex|-1"]`); await fill({ why: 'Vex skopiował jej dane' }); await G.selectOption('#dlgB [name=to]', '-2'); await ok();
    await G.click(`[data-att="${jinx}|c:kira|1"]`); await fill({ why: 'Kira uratowała jej brata' }); await ok();
    const mk = async (arch, name, n) => { await G.click('#nGen'); await sl(200); await G.selectOption('#dlgB [data-w=arch]', arch); await G.fill('#dlgB [data-w=name]', name); await ok();
      const id = await G.$$eval('#nL .npc', (l, nm) => l.find(e => e.querySelector('h3').textContent === nm).dataset.npc, name);
      await G.click(`[data-ntok="${id}"]`); await sl(150); await G.fill('#dlgB [name=count]', String(n)); await G.fill('#dlgB [name=name]', name); await ok(); };
    await G.click('#nGen'); await sl(200); await G.selectOption('#dlgB [data-g=fac]', 'yakuza'); await G.click('#dlgB [data-g=all]'); await sl(150);
    await G.locator('#dlg').screenshot({ path: O + 'npcgen.png' }); await ok();
    await mk('Gangster uliczny', 'Szczur', 3); await mk('Najemnik', 'Snajper', 1);
    await G.$$eval('#nL details', d => d.forEach(x => x.open = true));
    await G.locator('#t-adv').screenshot({ path: O + 'npc.png' });
    await G.click('#advTabs [data-v=rel]'); await sl(300); await G.locator('#t-adv').screenshot({ path: O + 'relacje.png' });
    await G.click('#advTabs [data-v=tree]'); await sl(200); });
  // mapa: tło, osłony, żetony
  await step('mapa', async () => {
    const mk = await br.newPage({ viewport: { width: 1440, height: 960 } }); await mk.goto('file://' + MAPDEMO); await mk.screenshot({ path: M + 'mapa.png' }); await mk.close();
    for (const p of [G, P, V]) await go(p, 'scene'); await G.$$eval('details.mgtools', d => d.forEach(x => x.open = true));
    await G.click('#mapBg'); await sl(300); await G.setInputFiles('#mdF', M + 'mapa.png'); await sl(1800);
    await G.fill('#mdW', '24'); await G.fill('#mdH', '16'); await G.fill('#mdM', '2'); await G.selectOption('#mdG', '1'); await ok(); await sl(800);
    await G.fill('#scene', 'Doki – Magazyn 7'); await G.dispatchEvent('#scene', 'change'); await sl(300);
    const cs = await G.$eval('#map .c', e => e.offsetWidth);
    const at = async (x, y) => { const m = await G.$eval('#map', e => { const r = e.getBoundingClientRect(); return { x: r.x, y: r.y }; }); return [m.x + x * cs + cs / 2, m.y + y * cs + cs / 2]; };
    await G.$eval('#map', e => e.scrollIntoView());
    const paint = async (b, cells) => { await G.click(`[data-b="${b}"]`); for (const [x, y] of cells) { const [a, c] = await at(x, y); await G.mouse.click(a, c); await sl(60); } };
    await paint('p', [[3, 4], [4, 4], [6, 3], [7, 3], [7, 5], [4, 9], [5, 9], [6, 9], [4, 10], [5, 10], [6, 10], [8, 9], [9, 10]]);
    await paint('f', [[20, 8], [20, 9], [20, 10]]);
    await paint('w', [[1, 6], [2, 6], [3, 6], [5, 6], [6, 6], [7, 6], [8, 6], [9, 6], [9, 5], [9, 4]]);
    await paint('h', [[12, 13], [13, 13]]);
    await G.click('[data-b=""]');
    for (const [p, ch] of [[P, 'kira'], [V, 'vex']]) { await go(p, 'sheet'); await p.selectOption('#pick', ch).catch(() => {}); await sl(200); await p.$eval('#tokC', b => b.click()); await sl(500); await go(p, 'scene'); }
    const drag = async (name, x, y) => { await G.$eval('#map', e => e.scrollIntoView()); const box = await G.$eval(`.tok[title^="${name}"]`, e => { const r = e.getBoundingClientRect(); return { x: r.x + r.width / 2, y: r.y + r.height / 2 }; });
      const [a, c] = await at(x, y); await G.mouse.move(box.x, box.y); await G.mouse.down(); await G.mouse.move(a, c, { steps: 6 }); await G.mouse.up(); await sl(300); };
    await drag('Kira', 4, 5); await drag('Vex', 2, 4); await drag('Szczur 1', 5, 11); await drag('Szczur 2', 7, 10); await drag('Szczur 3', 10, 8); await drag('Snajper', 21, 9);
    await card(G, '#map').screenshot({ path: O + 'mapa-mg.png' }); });
  // mgła
  await step('mgla', async () => {
    await G.click('#fogT'); await sl(500); await G.click('#fogPc'); await sl(500);
    await G.click('[data-b=R]'); const cs = await G.$eval('#map .c', e => e.offsetWidth); const m = await G.$eval('#map', e => { const r = e.getBoundingClientRect(); return { x: r.x, y: r.y }; });
    const c = (x, y) => [m.x + x * cs + cs / 2, m.y + y * cs + cs / 2];
    await G.keyboard.down('Shift'); let [a, b] = c(1, 7); await G.mouse.move(a, b); await G.mouse.down(); [a, b] = c(10, 12); await G.mouse.move(a, b, { steps: 6 }); await G.mouse.up(); await G.keyboard.up('Shift'); await sl(500);
    await G.click('[data-b=""]'); await sl(300);
    await card(G, '#map').screenshot({ path: O + 'mgla-mg.png' }); await P.$eval('#map', e => e.scrollIntoView()); await card(P, '#map').screenshot({ path: O + 'mgla-gracz.png' }); });
  // linijka i ping
  await step('linijka', async () => {
    await P.$eval('#map', e => e.scrollIntoView()); await P.click('#rulB'); const cs = await P.$eval('#map .c', e => e.offsetWidth); const m = await P.$eval('#map', e => { const r = e.getBoundingClientRect(); return { x: r.x, y: r.y }; });
    await P.mouse.move(m.x + 4.5 * cs, m.y + 5.5 * cs); await P.mouse.down(); await P.mouse.move(m.x + 10.5 * cs, m.y + 8.5 * cs, { steps: 8 }); await sl(400);
    await V.$eval('#map', e => e.scrollIntoView()); const mv = await V.$eval('#map', e => { const r = e.getBoundingClientRect(); return { x: r.x, y: r.y }; }); await V.mouse.dblclick(mv.x + 6.5 * cs, mv.y + 11.5 * cs); await sl(250);
    await G.$eval('#map', e => e.scrollIntoView()); await G.locator('.mapwrap').screenshot({ path: O + 'linijka-ping.png' });
    await P.mouse.up(); await P.click('#rulB'); });
  // inicjatywa
  await step('inicjatywa', async () => { await G.click('#tabs [data-t=init]'); await G.click('#deal'); await sl(500); await G.locator('#t-init').screenshot({ path: O + 'inicjatywa.png' }); });
  // walka
  await step('walka', async () => {
    await G.click('#tabs [data-t=fight]'); await sl(300);
    const kid = await G.$eval('.tok[title^="Kira"]', e => e.dataset.id), tid = await G.$eval('.tok[title^="Szczur 1"]', e => e.dataset.id);
    await G.click(`[data-fg="${kid}"]`); await sl(300); const gp = await G.$$eval('#gP option', l => l.map(o => o.value || o.textContent));
    await G.selectOption('#gP', gp.find(x => /karabin/i.test(x)) || gp[1]); await G.click('#gAdd'); await sl(150); const ga = await G.$$eval('#gA option', l => l.map(o => o.value || o.textContent)); await G.selectOption('#gA', ga.find(x => /lekki|kurtka/i.test(x)) || ga[1]); await G.click('#gAA'); await ok(); await sl(300);
    await G.selectOption('#fA', kid); await sl(200); await G.selectOption('#fT', tid); await sl(300);
    if (await G.$('#fW option')) await G.selectOption('#fW', { index: 0 }); await sl(200);
    await G.click('#fGo', { timeout: 3000 }); await sl(700);
    await G.locator('#t-fight').screenshot({ path: O + 'walka.png' });
    await go(G, 'scene'); await G.$eval('#map', e => e.scrollIntoView()); await G.locator('.mapwrap').screenshot({ path: O + 'walka-mapa.png' }); await go(G, 'fight');
    await G.click('#fApply'); await sl(1500); await G.locator('.ftally').screenshot({ path: O + 'bilans.png' }); });
  // tacka z kośćmi i dziennik
  await step('kosci', async () => {
    await go(P, 'scene'); await P.$eval('#who', s => { s.value = 'kira'; s.dispatchEvent(new Event('change', { bubbles: true })); }); await P.click('#trayB'); await sl(300);
    await P.selectOption('#rA', 'Refleks'); await P.selectOption('#rS', 'Strzelanie'); await sl(200);
    await P.click('#roll'); await sl(5200); await P.locator('#tray').screenshot({ path: O + 'kosci.png' }); await P.click('#trayX'); await sl(200); });
  // karta postaci z dragiem
  await step('karta', async () => {
    const i = await P.$$eval('#sheet [data-it$="|n"]', l => l.findIndex(x => x.value === 'Grzmot'));
    if (i >= 0) { await P.$eval(`#sheet [data-take="${i}"]`, b => b.click()); await sl(1300); if (await P.$('#dlg[open]')) await ok(P); }
    await sl(5000); await go(P, 'sheet'); await P.locator('#t-sheet').screenshot({ path: O + 'karta.png' }); });
  await step('pojazdy', async () => { await go(P, 'stash'); await sl(400); await P.$$eval('#stL details.stcard', d => d.forEach(x => x.open = true)); await sl(300); await P.locator('#t-stash').screenshot({ path: O + 'pojazdy.png' }); });
  // system zabezpieczeń: nowa kryjówka, projekt (centralka, pamięć, kamery, czujnik), karta z podsumowaniem
  await step('zabezpieczenia', async () => { await go(P, 'stash'); await sl(300); await P.click('#stLoc'); await sl(300);
    await P.fill('#dlgB [name=name]', 'Kryjówka w dokach'); await P.click('#dlg button[value=ok]'); await sl(800);
    const card = P.locator('#stL details.stcard', { hasText: 'Kryjówka w dokach' }); await card.evaluate(d => d.open = true); await sl(200);
    await card.locator('[data-sa^="sec|"]').click(); await sl(400);
    await P.selectOption('#dlgB [data-z=cen]', '3'); await P.selectOption('#dlgB [data-z=ctl]', '2'); await P.fill('#dlgB [data-z=mem]', '1');
    for (const k of ['cam', 'cam', 'sen']) { await P.click(`#dlgB [data-zadd=${k}]`); await sl(150); }
    await P.selectOption('#dlgB [data-ze="0|t"]', 'cam:wie'); await sl(150); await P.selectOption('#dlgB [data-ze="0|sw"]', '2'); await P.fill('#dlgB [data-ze="0|n"]', 'wejście');
    await P.check('#dlgB [data-zf="0|szyfr"]'); await P.selectOption('#dlgB [data-ze="1|m"]', '2'); await P.fill('#dlgB [data-ze="1|n"]', 'garaż');
    await P.selectOption('#dlgB [data-ze="2|hw"]', '1'); await P.fill('#dlgB [data-ze="2|n"]', 'drzwi ewakuacyjne'); await P.fill('#dlgB [data-z="cab.pw"]', '1'); await sl(200);
    await P.check('#dlgB [data-zc=dsz]'); await P.click('#dlgB [data-zadd=tur]'); await sl(200); await P.selectOption('#dlgB [data-ze="3|bg"]', 'M249'); await sl(300);
    await P.locator('#dlg').screenshot({ path: O + 'zabezpieczenia-projekt.png' }); await P.click('#dlg button[value=ok]'); await sl(800);
    await card.evaluate(d => d.open = true); await sl(200); if (!(await card.locator('.stsec .sttab tr').count())) throw new Error('brak elementów systemu w karcie');
    await P.evaluate(() => document.querySelector('#toast')?.classList.remove('on')); await card.locator('.stsec').screenshot({ path: O + 'zabezpieczenia.png' });
    // edycja ręczna: zebrany Montaż i ręczny poziom systemowy kamery w garażu
    await card.locator('[data-sa^="secr|"]').click(); await sl(400); await P.fill('#dlgB [data-zr=done]', '6'); await P.fill('#dlgB [data-zr="e1.sw"]', '4'); await P.fill('#dlgB [data-zr="e1.p"]', '650'); await P.focus('#dlgB [data-zr=st]'); await P.evaluate(() => { document.querySelector('#dlg').scrollTop = 0; }); await sl(300);
    await P.locator('#dlg').screenshot({ path: O + 'zabezpieczenia-reczna.png' }); await P.click('#dlg button[value=no]'); await sl(400); });
  await step('bron', async () => { await go(P, 'sheet'); await sl(300); await P.$eval('#sheet details.wtile', d => d.open = true); await sl(300); await P.locator('#sheet .wcard').screenshot({ path: O + 'bron.png' }); });
  await step('bron-kopia', async () => { await P.click('#sheet [data-wa="ed|-1"]'); await sl(300); const r0 = await P.$$eval('#gW [data-wr]', l => l.length);
    await P.click('#gW [data-wdup="0"]'); await sl(200); const r1 = await P.$$eval('#gW [data-wr]', l => l.length); if (r1 !== r0 + 1) throw new Error(`kopia broni: ${r0} → ${r1}`);
    await P.keyboard.press('Escape'); await sl(300); });
  // strzał prosto z karty: ⚔ przy broni palnej → cel, rodzaj strzału → wynik w zakładce Walka
  await step('strzal', async () => { await go(P, 'sheet'); await sl(300);
    const gi = await P.$$eval('#sheet details.wtile', l => l.findIndex(d => /broń palna/.test(d.textContent))); if (gi < 0) throw new Error('brak broni palnej w karcie');
    await P.locator('#sheet details.wtile .wgo').nth(gi).click(); await sl(400);
    if (await P.$('#dlgB input[value=short]')) await P.check('#dlgB input[value=short]'); await sl(150);
    await P.locator('#dlg').screenshot({ path: O + 'strzal.png' }); await ok(P); await sl(6000);
    const res = await P.$eval('#fRes', e => e.textContent);
    if (!/TRAFIENIE|PUDŁO/.test(res)) { const dt = await P.$('#dlg[open]') ? await P.$eval('#dlg', e => e.textContent.replace(/\s+/g, ' ')) : ''; if (dt) await P.keyboard.press('Escape');
      throw new Error('brak wyniku strzału: ' + res.slice(0, 80) + ' | okno: ' + dt.slice(0, 200) + ' | info: ' + (await P.$eval('#fInfo', e => e.textContent.replace(/\s+/g, ' '))).slice(0, 300)); }
    await P.locator('#t-fight .fcard').screenshot({ path: O + 'strzal-wynik.png' });
    if (await P.$('#fCancel')) { await P.click('#fCancel'); await sl(300); } });
  // pościg: MG ustawia strony, gracz w tajemnicy wybiera manewr, MG losuje przeszkodę i rozstrzyga
  await step('poscig', async () => { const cc = p => p.locator('#t-chase .card');
    await go(G, 'chase'); await G.click('#chNew'); await sl(300); await G.selectOption('#chK', 'naziemny'); await sl(300);
    await G.fill('#chSet fieldset[data-side=U] [data-f=name]', 'Kurier korporacji'); await G.selectOption('#chSet fieldset[data-side=U] [data-f=lead]', '');
    await G.selectOption('#chSet fieldset[data-side=U] [data-f=veh]', 'Motocykl');
    await G.fill('#chSet fieldset[data-side=S] [data-f=name]', 'Nocne Kruki'); await G.selectOption('#chSet fieldset[data-side=S] [data-f=lead]', 'kira');
    await G.selectOption('#chSet fieldset[data-side=S] [data-f=veh]', 'st:woz'); await G.check('#chSet fieldset[data-side=S] [data-pas][value="c:vex"]'); await sl(200);
    await cc(G).screenshot({ path: O + 'poscig-nowy.png' }); await G.click('#chGo'); await sl(800);
    await go(P, 'chase'); await P.click('[data-chm="S|pu"]'); await sl(500); await cc(P).screenshot({ path: O + 'poscig-wybor.png' });
    await G.click('[data-chm="U|pu"]'); await sl(300); await G.click('[data-cha=draw]'); await sl(1200); await cc(G).screenshot({ path: O + 'poscig-mg.png' });
    await G.click('[data-cha=resolve]'); for (let i = 0; i < 40 && !(await P.$('#chBody > .chres')); i++) await sl(200);
    if (!(await P.$('#chBody > .chres'))) throw new Error('brak wyniku rundy pościgu u gracza'); await sl(600);
    await cc(P).screenshot({ path: O + 'poscig-wynik.png' });
    if (await G.$('[data-cha=end]')) { await G.click('[data-cha=end]'); await sl(300); await ok(G); }
    await G.click('[data-cha=close]'); await sl(300); await ok(G); await sl(300); if (await G.$('#dlg[open]')) await ok(G); });
  // pokaz strzelaniny: osobna, jednorazowa gra z /api/demo, zrzut z kroku „Kira strzela”
  await step('pokaz', async () => { const ctx = await br.newContext({ viewport: { width: 1360, height: 950 }, deviceScaleFactor: 1.5 }); const p = await ctx.newPage();
    await p.goto(B); await p.click('#auth [data-demo]'); await p.waitForSelector('#demoBar');
    for (let i = 0; i < 6; i++) {
      await p.waitForFunction(() => { const b = document.querySelector('#dbNext'), t = document.querySelector('#dbT'); return b && t && !b.disabled && !/trwa akcja|Przełączam|Kliknij „Dalej”/.test(t.textContent); }, null, { timeout: 40000 });
      if (/^5\//.test(await p.$eval('#dbN', e => e.textContent))) break;
      await p.click('#dbNext'); await sl(800);
    }
    await sl(1500); await p.screenshot({ path: O + 'pokaz.png' }); await ctx.close(); });
  // testy specjalne
  await step('testy', async () => { await P.click('#tabs [data-t=tools]'); await sl(300); await P.locator('#t-tools').screenshot({ path: O + 'testy.png' }); });
  // handouty
  await step('handout', async () => {
    await G.click('#tabs [data-t=hand]'); await sl(300); await G.selectOption('#hTpl', 'corp'); await sl(200); await G.click('#hEx'); await sl(300);
    await G.locator('#hForm').screenshot({ path: O + 'handout-form.png' });
    await G.click('#hShow'); await sl(1200);
    const w = P.locator('.hwin').first(); await w.screenshot({ path: O + 'handout-okno.png' });
    await G.selectOption('#hTpl', 'wanted'); await G.click('#hEx'); await sl(200); await G.fill('#hDir', 'Dowody'); await G.click('#hSend'); await sl(500);
    await G.selectOption('#hTpl', 'hack'); await G.click('#hEx'); await sl(200); await G.fill('#hDir', 'Dowody'); await G.click('#hSend'); await sl(500);
    await G.selectOption('#hTpl', 'news'); await G.click('#hEx'); await sl(200); await G.fill('#hDir', 'Wiadomości'); await G.click('#hSend'); await sl(700);
    await P.keyboard.press('Escape'); await sl(200); await P.click('#hFolder'); await sl(400); await P.locator('#t-hand').screenshot({ path: O + 'teczka.png' }); });
  // czat
  await step('czat', async () => {
    await P.click('#chatB'); for (const t of ['Widzę snajpera na dachu biura Helix!', '/me przykuca za kontenerem i przeładowuje', '/mg Mam w bucie ukryty nóż – nikt o nim nie wie.']) { await P.fill('#chatIn', t); await P.press('#chatIn', 'Enter'); await sl(250); }
    await V.click('#chatB'); await V.fill('#chatIn', 'Daj mi 30 sekund, wchodzę w ich sieć.'); await V.press('#chatIn', 'Enter'); await sl(250);
    await G.click('#chatB'); await G.selectOption('#chatTo', { label: 'szept do: Ola' }).catch(async () => G.selectOption('#chatTo', { index: 1 })); await G.fill('#chatIn', 'Czujesz zapach ozonu. Coś iskrzy pod podłogą – tylko ty to zauważasz.'); await G.press('#chatIn', 'Enter');
    await G.selectOption('#chatTo', ''); await G.fill('#chatIn', 'Z oddali słychać syreny. Macie dwie minuty.'); await G.press('#chatIn', 'Enter'); await sl(700);
    await P.locator('#chat').screenshot({ path: O + 'czat.png' }); for (const p of [P, V, G]) await p.click('#chatX'); });
  // świat i kronika
  await step('swiat', async () => {
    await G.click('#tabs [data-t=world]'); await sl(200);
    const add = async (title, kind, status, text) => { await G.click('#wAdd'); await sl(200); await G.fill('#dlgB [name=title]', title); await G.selectOption('#dlgB [name=kind]', kind); await G.fill('#dlgB [name=status]', status); await G.fill('#dlgB [name=text]', text); await ok(); };
    await add('Bar Neon Pit', 'Lokacja', 'otwarty, pod ochroną Szczurów', 'Najgłośniejsza speluna w dokach. Tu załatwia się zlecenia i kupuje informacje.');
    await add('Helix Dynamics', 'Frakcja', 'aktywna, szuka przecieku', 'Korporacja biotechnologiczna. Ma biuro w porcie i własną ochronę.');
    await add('Szczury Portowe', 'Frakcja', 'osłabieni po strzelaninie', 'Gang przemytników. Kontrolują kanały i część nabrzeża.');
    await P.click('#tabs [data-t=world]'); await sl(300); await P.locator('#t-world').screenshot({ path: O + 'swiat.png' }); });
  // notatki
  await step('notatki', async () => {
    await P.click('#tabs [data-t=notes]'); await sl(200); await P.fill('#bookF [name=title]', 'Sesja 4 – Doki');
    await P.fill('#bookF [name=text]', 'Jinx dała nam zlecenie na przesyłkę z Magazynu 7. Vex skopiował dane z jej czipu: przesyłka należy do Helix Dynamics.\nW magazynie czekała zasadzka – trzech Szczurów i snajper na dachu biura.');
    await P.click('#bookF button.pri'); await sl(500); await P.fill('#myNote', 'Nie ufać Jinx. Sprawdzić, kto płaci za ochronę Neon Pit.').catch(() => {}); await sl(300);
    await P.locator('#t-notes').screenshot({ path: O + 'notatki.png' }); });
  await step('kampania', async () => { await G.click('#tabs [data-t=camp]'); await sl(300); await G.locator('#t-camp').screenshot({ path: O + 'kampania.png' }); await G.locator('.card:has(#invL)').screenshot({ path: O + 'zapros.png' }); });
  await step('zasady', async () => { await P.click('#tabs [data-t=rules]'); await sl(300); await P.locator('#t-rules').screenshot({ path: O + 'zasady.png' }); });
  await step('inicjatywa-2', async () => { await go(G, 'init'); await sl(300); await G.locator('#t-init').screenshot({ path: O + 'inicjatywa.png' }); });
  await step('caly-ekran', async () => { await G.click('#tabs [data-t=scene]'); await G.evaluate(() => scrollTo(0, 0)); await sl(300); await G.screenshot({ path: O + 'ekran-mg.png' }); });
  await step('telefon', async () => { const T = await mkPage(ks, { ...devices['iPhone 13'] }); delete T.deviceScaleFactor; await open(T); await sl(800); await T.keyboard.press('Escape'); await T.$$eval('.hwin [data-hwx]', b => b.forEach(x => x.click())).catch(()=>{}); await sl(500); await T.screenshot({ path: O + 'telefon.png' }); });
  console.log('fails', fails); console.log('errs', G.errs, P.errs, V.errs);
  await br.close(); srv.kill(); await sl(600); try { fs.rmSync(D, { recursive: true, force: true }); } catch (e) {} process.exit(fails.length ? 1 : 0);
})().catch(e => { console.error(e); srv.kill(); process.exit(1); });
