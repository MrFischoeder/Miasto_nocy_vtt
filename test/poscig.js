'use strict';
/* testy akceptacyjne silnika pościgów (public/poscig.js) – bez serwera, z ustawionymi wynikami rzutów */
const assert = require('assert');
require('../public/poscig.js');
const P = globalThis.POSCIG;

// io: kolejka wyników sukcesów dla każdego testu (klucz: strona+test), domyślnie 0
function io(scr, opt = {}) {
  const calls = [];
  return {
    calls,
    roll: async (s, t, mod, label, o) => { calls.push([s, t, mod]); const q = scr[s + t] || []; return { s: q.length ? q.shift() : 0, f: 0 }; },
    d: async () => Array.isArray(opt.d) ? (opt.d.length ? opt.d.shift() : 1) : (opt.d || 1),
    pool: async () => opt.pool ?? 1,
    veh: s => !!(opt.veh && opt.veh[s]),
    cop: s => !!(opt.cop && opt.cop[s]),
    hp: s => (opt.hp && opt.hp[s]) || 6,
    armorRoll: async s => (opt.ar && opt.ar[s]) || 0,
    pas: s => (opt.pas && opt.pas[s]) || 1,
    armed: s => !!(opt.armed && opt.armed[s])
  };
}
const st = (dist, obs, kind = 'pieszy', extra = {}) => ({ dist, obs, kind, sides: { U: { dmg: 0 }, S: { dmg: 0 } }, ...extra });
let n = 0;
async function t(name, fn) { await fn(); n++; }

(async () => {
  await t('Goń/Uciekaj: każdy sukces to kategoria dystansu', async () => {
    const r = await P.resolve(st(3, 0), { U: { m: 'pu' }, S: { m: 'pu' } }, io({ Umob: [2], Smob: [2] }));
    assert.strictEqual(r.dist, 3); assert.strictEqual(r.end, null);
  });
  await t('Po obu manewrach dalej niż Bardzo daleki → koniec pościgu', async () => {
    const r = await P.resolve(st(4, 0), { U: { m: 'pu' }, S: { m: 'pu' } }, io({ Umob: [2], Smob: [1] }));
    assert.ok(r.end && r.end.win === 'U');
  });
  await t('Blokuj drogę: +1, ścigający oblewa Impet → jego manewr się nie udaje', async () => {
    const i = io({ Uforce: [3], Sforce: [0], Smob: [5] });
    const r = await P.resolve(st(2, 0), { U: { m: 'block' }, S: { m: 'pu' } }, i);
    assert.strictEqual(r.dist, 3); assert.ok(!i.calls.some(c => c[0] === 'S' && c[1] === 'mob'));
  });
  await t('Przetnij drogę przy Bardzo dalekim: remis → koniec pościgu; przy Średnim → Bardzo daleki', async () => {
    const r = await P.resolve(st(4, 0), { U: { m: 'pass' }, S: { m: 'cut' } }, io({ Smob: [1], Umob: [1] }));
    assert.ok(r.end && r.end.win === 'U');
    const r2 = await P.resolve(st(2, 0), { U: { m: 'pass' }, S: { m: 'cut' } }, io({ Smob: [0], Umob: [0] }));
    assert.strictEqual(r2.dist, 4); assert.strictEqual(r2.end, null);
  });
  await t('Przetnij drogę przy Dalekim: utrudnienie; wygrana → Obok i atak', async () => {
    const i = io({ Smob: [2], Umob: [1], Smelee: [1] });
    const r = await P.resolve(st(3, 0), { U: { m: 'pass' }, S: { m: 'cut', po: 'atak' } }, i);
    assert.deepStrictEqual(i.calls[0], ['S', 'mob', -1]); assert.strictEqual(r.dist, 0);
    assert.ok(i.calls.some(c => c[1] === 'melee'));
  });
  await t('Obok po obu manewrach: atak testem prostym, dystans zostaje Obok', async () => {
    const i = io({ Smob: [1], Smelee: [1] });
    const r = await P.resolve(st(1, 0), { U: { m: 'pass' }, S: { m: 'pu', po: 'atak' } }, i);
    assert.strictEqual(r.dist, 0); assert.strictEqual(r.end, null); assert.ok(i.calls.some(c => c[1] === 'melee'));
  });
  await t('Poniżej Obok bez ataku: ścigający wyprzedza, nadmiar sukcesów to dystans', async () => {
    const r = await P.resolve(st(1, 0), { U: { m: 'pass' }, S: { m: 'pu', po: 'wyprzedź' } }, io({ Smob: [3] }));
    assert.ok(r.swap); assert.strictEqual(r.dist, 2);
  });
  await t('Kryj się: tylko powyżej Bliskiego; Średni utrudnia, Bardzo daleki ułatwia, Daleki bez zmian', async () => {
    const i = io({});
    await P.resolve(st(1, 0), { U: { m: 'hide' }, S: { m: 'pass' } }, i);
    assert.ok(!i.calls.some(c => c[1] === 'stealth'));
    for (const [d, m] of [[2, -1], [3, 0], [4, 1]]) {
      const j = io({ Ustealth: [1] });
      await P.resolve(st(d, 0), { U: { m: 'hide' }, S: { m: 'pass' } }, j);
      assert.deepStrictEqual(j.calls[0], ['U', 'stealth', m], 'dystans ' + d);
    }
    const k = io({ Ustealth: [2], Sobs: [1] });
    const r = await P.resolve(st(3, 0), { U: { m: 'hide' }, S: { m: 'pu' } }, k);
    assert.ok(r.end && r.end.hide);
  });
  await t('Zatrzymaj się i walcz kończy pościg przed przeszkodą', async () => {
    const i = io({});
    const r = await P.resolve(st(2, 1), { U: { m: 'stop' }, S: { m: 'pu' } }, i);
    assert.ok(r.end && r.end.fight); assert.strictEqual(i.calls.length, 0);
  });
  await t('Ślepy zaułek: Uciekaj ściganego automatycznie się nie udaje', async () => {
    const i = io({ Umob: [3] });
    const r = await P.resolve(st(2, 1), { U: { m: 'pu' }, S: { m: 'pass' } }, i);
    assert.strictEqual(r.dist, 2); assert.ok(!i.calls.some(c => c[1] === 'mob'));
  });
  await t('Ułatwienie i utrudnienie się znoszą (Czerwone światło + Średni przy Kryj się)', async () => {
    const i = io({ Ustealth: [1] });
    await P.resolve(st(2, 2), { U: { m: 'hide' }, S: { m: 'pass' } }, i);
    assert.deepStrictEqual(i.calls[0], ['U', 'stealth', 0]);
  });
  await t('Witryna: porażka Impetu – manewr anulowany i K3 obrażeń', async () => {
    const r = await P.resolve(st(2, 3), { U: { m: 'pu' }, S: { m: 'pass' } }, io({ Uforce: [0] }, { d: 6 }));
    assert.strictEqual(r.hurt.U, 3); assert.strictEqual(r.dist, 2);
  });
  await t('Parasole: ścigający oblewa Obserwację – jego manewr się nie udaje', async () => {
    const i = io({ Sobs: [0], Smob: [3] });
    const r = await P.resolve(st(2, 5), { U: { m: 'pass' }, S: { m: 'pu' } }, i);
    assert.strictEqual(r.dist, 2); assert.ok(!i.calls.some(c => c[1] === 'mob'));
  });
  await t('Patrol: glina z udanymi Kontaktami wyłącza przeszkodę', async () => {
    const i = io({ Sconn: [1], Smob: [1] }, { cop: { S: 1 } });
    await P.resolve(st(2, 7), { U: { m: 'pass' }, S: { m: 'pu' } }, i);
    assert.deepStrictEqual(i.calls.find(c => c[1] === 'mob'), ['S', 'mob', 0]);
  });
  await t('Otwarty teren: kierowca goniący biegacza ma ułatwienie do Goń', async () => {
    const i = io({ Smob: [1] }, { veh: { S: 1 } });
    await P.resolve(st(3, 0, 'pieszy', { open: 1 }), { U: { m: 'pass' }, S: { m: 'pu' } }, i);
    assert.deepStrictEqual(i.calls[0], ['S', 'mob', 1]);
  });
  await t('Wąska uliczka: kto odwoła manewr, jedzie bez testu; porażka testu to Rozbity', async () => {
    const i = io({ Sdrive: [0] }, { veh: { U: 1, S: 1 } });
    const r = await P.resolve(st(2, 12, 'naziemny'), { U: { m: 'pass' }, S: { m: 'pu' } }, i);
    assert.ok(!i.calls.some(c => c[0] === 'U')); assert.ok(r.end && r.end.wreck === 'S');
  });
  await t('Ciężarówka: nieudane Goń → K6 obrażeń pojazdu (bez uszkodzenia z tabeli); Wytrzymałość wyczerpana → Rozbity', async () => {
    const r = await P.resolve({ ...st(2, 11, 'naziemny'), sides: { U: { dmg: 0 }, S: { dmg: 1 } } }, { U: { m: 'pass' }, S: { m: 'pu' } }, io({}, { veh: { U: 1, S: 1 }, d: 6, hp: { S: 6 } }));
    assert.strictEqual(r.dmg.S, 6); assert.ok(r.end && r.end.wreck === 'S'); assert.strictEqual(r.ppl.length, 0, 'na ziemi Rozbity nie rani załogi');
  });
  await t('Taksówka (naziemna): porażka dowolnego manewru → K3 dla pojazdu', async () => {
    const r = await P.resolve(st(2, 4, 'naziemny'), { U: { m: 'block' }, S: { m: 'pass' } }, io({ Uforce: [0] }, { veh: { U: 1, S: 1 }, d: 5 }));
    assert.strictEqual(r.dmg.U, 3);
  });
  await t('Taran: połowa Wytrzymałości + nadmiarowe sukcesy − Pancerz, uszkodzenie Kością Ran wg Wytrzymałości', async () => {
    const r = await P.resolve(st(1, 0, 'naziemny'), { U: { m: 'pass' }, S: { m: 'pu', po: 'atak' } }, io({ Smob: [1], Smelee: [2] }, { veh: { U: 1, S: 1 }, hp: { U: 12, S: 9 }, ar: { U: 1 }, d: [4] }));
    assert.strictEqual(r.dmg.U, 5, '5 + 1 − 1'); assert.deepStrictEqual(r.ppl[0], { s: 'U', who: 'driver', n: 5, wound: 1, why: 'kierowca trafiony' });
  });
  await t('Taran zatrzymany przez Pancerz – bez uszkodzenia', async () => {
    const r = await P.resolve(st(1, 0, 'naziemny'), { U: { m: 'pass' }, S: { m: 'pu', po: 'atak' } }, io({ Smob: [1], Smelee: [1] }, { veh: { U: 1, S: 1 }, hp: { U: 9, S: 6 }, ar: { U: 3 }, d: [4] }));
    assert.strictEqual(r.dmg.U, 0); assert.strictEqual(r.ppl.length, 0);
  });
  await t('Pasażer trafiony bez pasażerów i uszkodzenie broni w nieuzbrojonym → przerzut', async () => {
    const r = await P.vehHit(st(2, 0, 'naziemny'), 'U', 3, 12, io({}, { veh: { U: 1 }, hp: { U: 9 }, d: [5, 9, 6] }));
    assert.ok(r.cr.U.tire); assert.strictEqual(r.ppl.length, 0);
  });
  await t('Eksplozja: Rozbity, zniszczony, wybuch o Sile Rażenia B dla każdego na pokładzie', async () => {
    const r = await P.vehHit(st(2, 0, 'naziemny'), 'U', 3, 12, io({}, { veh: { U: 1 }, hp: { U: 12 }, d: [12] }));
    assert.ok(r.end && r.end.boom && r.end.wreck === 'U'); assert.strictEqual(r.ppl[0].pool, 'B');
  });
  await t('Brutalne zderzenie w powietrzu: K6 + strefy wysokości, zmniejsza Pancerz i Sprawność', async () => {
    const s0 = st(2, 0, 'powietrzny'); s0.sides.U.alt = 3;
    const r = await P.vehHit(s0, 'U', 3, 12, io({}, { veh: { U: 1 }, hp: { U: 12 }, d: [10] }));
    assert.deepStrictEqual(r.ppl[0], { s: 'U', who: 'all', die: 6, plus: 3, fall: 1, crash: 1, why: 'brutalne zderzenie' });
  });
  await t('Rozbity spinner spada: K3 + strefy wysokości dla wszystkich', async () => {
    const s0 = st(2, 4, 'powietrzny', {}); s0.sides.S.dmg = 5; s0.sides.S.alt = 2;
    const r = await P.resolve(s0, { U: { m: 'pass' }, S: { m: 'pu' } }, io({}, { veh: { U: 1, S: 1 }, hp: { S: 6 }, d: 4 }));
    assert.ok(r.end && r.end.wreck === 'S'); assert.strictEqual(r.ppl[0].plus, 2); assert.strictEqual(r.ppl[0].die, 3);
  });
  await t('Poślizg: nieudane Prowadzenie zabiera następną turę', async () => {
    const r = await P.vehHit(st(2, 0, 'naziemny'), 'S', 2, 6, io({ Sdrive: [0] }, { veh: { S: 1 }, hp: { S: 12 }, d: [2] }));
    assert.strictEqual(r.cr.S.skip, 1);
    const i = io({ Smob: [3] }, { veh: { U: 1, S: 1 } });
    const r2 = await P.resolve({ ...st(2, 0, 'naziemny'), sides: { U: { dmg: 0 }, S: { dmg: 0, cr: r.cr.S } } }, { U: { m: 'pass' }, S: { m: 'pu' } }, i);
    assert.ok(!i.calls.some(c => c[1] === 'mob')); assert.ok(!r2.cr.S.skip);
  });
  await t('Pożar paliwa: co rundę Intensywność C razi pojazd i wszystkich na pokładzie', async () => {
    const r = await P.resolve({ ...st(2, 0, 'naziemny'), sides: { U: { dmg: 0, cr: { fire: 1 } }, S: { dmg: 0 } } }, { U: { m: 'pass' }, S: { m: 'pass' } }, io({}, { veh: { U: 1, S: 1 }, hp: { U: 9 }, pool: 2 }));
    assert.strictEqual(r.dmg.U, 2); assert.strictEqual(r.ppl[0].pool, 'C');
  });
  await t('Uszkodzenie silnika: pojazd staje, koniec pościgu dla tej strony', async () => {
    const r = await P.vehHit(st(2, 0, 'naziemny'), 'U', 2, 12, io({}, { veh: { U: 1 }, hp: { U: 9 }, d: [11] }));
    assert.strictEqual(r.end.stall, 'U');
  });
  await t('Piorun: trafiony traci manewr; porażka Techniki to katastrofa', async () => {
    const r = await P.resolve(st(2, 12, 'powietrzny'), { U: { m: 'pu' }, S: { m: 'pu' } }, io({ Utech: [0] }, { veh: { U: 1, S: 1 }, d: [2] }));
    assert.ok(r.end && r.end.wreck === 'U');
  });
  await t('Każda przeszkoda ma nazwę i opis, tabele mają po 12 pól, tabela uszkodzeń 12', async () => {
    for (const k of Object.keys(P.OBST)) { assert.strictEqual(P.OBST[k].length, 12, k); P.OBST[k].forEach(o => assert.ok(o.n && o.d && P.obsTxt(o).length >= 0)); }
    assert.strictEqual(P.CRIT.length, 12);
    assert.deepStrictEqual([6, 7, 8, 9, 10, 11, 16].map(P.hullDie), [6, 8, 8, 10, 10, 12, 12]);
  });
  console.log(`poscig: ${n} testów OK`);
})().catch(e => { console.error(e); process.exit(1); });
