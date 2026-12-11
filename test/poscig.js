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
    roll: async (s, t, mod) => { calls.push([s, t, mod]); const q = scr[s + t] || []; return { s: q.length ? q.shift() : 0, f: 0 }; },
    d: async () => Array.isArray(opt.d) ? (opt.d.length ? opt.d.shift() : 1) : (opt.d || 1),
    veh: s => !!(opt.veh && opt.veh[s]),
    cop: s => !!(opt.cop && opt.cop[s]),
    hp: s => (opt.hp && opt.hp[s]) || 6
  };
}
const st = (dist, obs, kind = 'pieszy', extra = {}) => ({ dist, obs, kind, sides: { U: { dmg: 0 }, S: { dmg: 0 } }, ...extra });
let n = 0;
async function t(name, fn) { await fn(); n++; }

(async () => {
  await t('Daleko: ucieczka +2, pościg −2 → nadal Daleko (chwilowo poza zasięgiem)', async () => {
    const r = await P.resolve(st(3, 0), { U: { m: 'pu' }, S: { m: 'pu' } }, io({ Umob: [2], Smob: [2] }));
    assert.strictEqual(r.dist, 3); assert.strictEqual(r.end, null);
  });
  await t('Średnio: udane blokowanie → Daleko, ścigający nie przebija blokady → traci manewr', async () => {
    const i = io({ Uforce: [3], Sforce: [0], Smob: [5] });
    const r = await P.resolve(st(2, 0), { U: { m: 'block' }, S: { m: 'pu' } }, i);
    assert.strictEqual(r.dist, 3, 'blokowanie daje dokładnie +1');
    assert.ok(!i.calls.some(c => c[0] === 'S' && c[1] === 'mob'), 'manewr ścigającego anulowany');
  });
  await t('Bardzo daleko: nieudane odcięcie drogi → koniec pościgu', async () => {
    const r = await P.resolve(st(4, 0), { U: { m: 'pass' }, S: { m: 'cut' } }, io({ Smob: [1], Umob: [1] }));
    assert.ok(r.end && r.end.win === 'U');
  });
  await t('Zwarcie: udany pościg ścigającego → atak, a nie koniec pościgu', async () => {
    const i = io({ Smob: [1], Smelee: [1] });
    const r = await P.resolve(st(1, 0), { U: { m: 'pass' }, S: { m: 'pu', po: 'atak' } }, i);
    assert.strictEqual(r.dist, 0); assert.strictEqual(r.end, null);
    assert.ok(i.calls.some(c => c[0] === 'S' && c[1] === 'melee'), 'jest atak po dogonieniu');
  });
  await t('Wyprzedzenie z nadmiarem sukcesów zamienia role', async () => {
    const r = await P.resolve(st(1, 0), { U: { m: 'pass' }, S: { m: 'pu', po: 'wyprzedź' } }, io({ Smob: [3] }));
    assert.ok(r.swap); assert.strictEqual(r.dist, 2);
  });
  await t('Ucieczka poza Bardzo daleko po obu manewrach → koniec', async () => {
    const r = await P.resolve(st(4, 0), { U: { m: 'pu' }, S: { m: 'pu' } }, io({ Umob: [2], Smob: [1] }));
    assert.strictEqual(r.dist, 5); assert.ok(r.end && r.end.win === 'U');
  });
  await t('Ślepa uliczka: ucieczka uciekającego zawodzi z miejsca', async () => {
    const i = io({ Umob: [3] });
    const r = await P.resolve(st(2, 1), { U: { m: 'pu' }, S: { m: 'pass' } }, i);
    assert.strictEqual(r.dist, 2); assert.ok(!i.calls.some(c => c[1] === 'mob'));
  });
  await t('Czerwone światło: utrudnienie do ucieczki i ułatwienie do ukrycia', async () => {
    const i = io({ Umob: [1] });
    await P.resolve(st(2, 2), { U: { m: 'pu' }, S: { m: 'pass' } }, i);
    assert.deepStrictEqual(i.calls[0], ['U', 'mob', -1]);
    const j = io({ Ustealth: [1], Sobs: [0] });
    const r = await P.resolve(st(3, 2), { U: { m: 'hide' }, S: { m: 'pu' } }, j);
    assert.deepStrictEqual(j.calls[0], ['U', 'stealth', 1]); assert.ok(r.end && r.end.hide);
  });
  await t('Ukrycie z bliska jest niemożliwe', async () => {
    const i = io({});
    await P.resolve(st(1, 0), { U: { m: 'hide' }, S: { m: 'pass' } }, i);
    assert.ok(!i.calls.some(c => c[1] === 'stealth'));
  });
  await t('Odcięcie drogi z daleka ma utrudnienie, wygrana daje zwarcie', async () => {
    const i = io({ Smob: [2], Umob: [1], Smelee: [0] });
    const r = await P.resolve(st(3, 0), { U: { m: 'pass' }, S: { m: 'cut' } }, i);
    assert.deepStrictEqual(i.calls[0], ['S', 'mob', -1]); assert.strictEqual(r.dist, 0);
  });
  await t('Wąska uliczka: kierowca bez manewru przejeżdża ostrożnie, nieudany test to wrak', async () => {
    const i = io({ Sdrive: [0] }, { veh: { U: 1, S: 1 } });
    const r = await P.resolve(st(2, 12, 'naziemny'), { U: { m: 'pass' }, S: { m: 'pu' } }, i);
    assert.ok(!i.calls.some(c => c[0] === 'U')); assert.ok(r.end && r.end.wreck === 'S');
  });
  await t('Ciężarówka: nieudany pościg uszkadza pojazd, wytrzymałość 0 to wrak', async () => {
    const r = await P.resolve({ ...st(2, 11, 'naziemny'), sides: { U: { dmg: 0 }, S: { dmg: 5 } } }, { U: { m: 'pass' }, S: { m: 'pu' } }, io({}, { veh: { U: 1, S: 1 }, d: 6, hp: { S: 6 } }));
    assert.strictEqual(r.dmg.S, 6); assert.ok(r.end && r.end.wreck === 'S');
  });
  await t('Patrol: glina z udanym testem ignoruje utrudnienia', async () => {
    const i = io({ Sconn: [1], Smob: [1] }, { cop: { S: 1 } });
    await P.resolve(st(2, 7), { U: { m: 'pass' }, S: { m: 'pu' } }, i);
    assert.deepStrictEqual(i.calls.find(c => c[1] === 'mob'), ['S', 'mob', 0]);
  });
  await t('Otwarty teren: pojazd ma ułatwienie przeciw pieszemu', async () => {
    const i = io({ Smob: [1] }, { veh: { S: 1 } });
    await P.resolve(st(3, 10), { U: { m: 'pass' }, S: { m: 'pu' } }, i);
    assert.deepStrictEqual(i.calls[0], ['S', 'mob', 1]);
  });
  await t('Taran z sukcesem krytycznym: krytyk wg wytrzymałości taranującego (trafienie kierowcy)', async () => {
    const r = await P.resolve(st(1, 0, 'naziemny'), { U: { m: 'pass' }, S: { m: 'pu', po: 'atak' } }, io({ Smob: [1], Smelee: [2] }, { veh: { U: 1, S: 1 }, hp: { U: 9, S: 6 }, d: [4] }));
    assert.strictEqual(r.dmg.U, 3); assert.deepStrictEqual(r.ppl[0], { s: 'U', who: 'driver', n: 2, stress: 1, why: 'trafienie kierowcy' });
  });
  await t('Taran z jednym sukcesem nie daje krytyka', async () => {
    const r = await P.resolve(st(1, 0, 'naziemny'), { U: { m: 'pass' }, S: { m: 'pu', po: 'atak' } }, io({ Smob: [1], Smelee: [1] }, { veh: { U: 1, S: 1 }, hp: { U: 9, S: 6 }, d: [4] }));
    assert.strictEqual(r.ppl.length, 0);
  });
  await t('Ciężarówka K6 = 6 → krytyk K12 = 12: eksplozja, wrak, K6 dla każdego w środku', async () => {
    const r = await P.resolve(st(2, 11, 'naziemny'), { U: { m: 'pass' }, S: { m: 'pu' } }, io({}, { veh: { U: 1, S: 1 }, hp: { S: 12 }, d: [6, 12] }));
    assert.ok(r.end && r.end.boom && r.end.wreck === 'S'); assert.ok(r.cr.S.boom); assert.strictEqual(r.ppl[0].k, 6);
  });
  await t('Poślizg: nieudany test kierowania zabiera manewr w następnej rundzie', async () => {
    const r = await P.resolve(st(2, 11, 'naziemny'), { U: { m: 'pass' }, S: { m: 'pu' } }, io({ Sdrive: [0] }, { veh: { U: 1, S: 1 }, hp: { S: 12 }, d: [3, 2] }));
    assert.strictEqual(r.cr.S.skip, 1);
    const i = io({ Smob: [3] }, { veh: { U: 1, S: 1 } });
    const r2 = await P.resolve({ ...st(2, 0, 'naziemny'), sides: { U: { dmg: 0 }, S: { dmg: 0, cr: r.cr.S } } }, { U: { m: 'pass' }, S: { m: 'pu' } }, i);
    assert.ok(!i.calls.some(c => c[1] === 'mob')); assert.ok(!r2.cr.S.skip);
  });
  await t('Pożar: pojazd −1 i 1 obrażenie dla każdego w środku na koniec rundy', async () => {
    const r = await P.resolve({ ...st(2, 0, 'naziemny'), sides: { U: { dmg: 0, cr: { fire: 1 } }, S: { dmg: 0 } } }, { U: { m: 'pass' }, S: { m: 'pass' } }, io({}, { veh: { U: 1, S: 1 }, hp: { U: 9 } }));
    assert.strictEqual(r.dmg.U, 1); assert.deepStrictEqual(r.ppl[0], { s: 'U', who: 'all', n: 1, why: 'pożar' });
  });
  await t('Trafienie poza rundą: krytyk K8 = 11 to awaria silnika i koniec pościgu', async () => {
    const r = await P.vehHit(st(2, 0, 'naziemny'), 'U', 2, 8, io({}, { veh: { U: 1 }, hp: { U: 9 }, d: [11] }));
    assert.ok(!r.end && r.cr.U.fire, 'K8 nie sięga wyniku 11 – najwyżej 8 (pożar)');
    const r2 = await P.vehHit(st(2, 0, 'naziemny'), 'U', 2, 12, io({}, { veh: { U: 1 }, hp: { U: 9 }, d: [11] }));
    assert.strictEqual(r2.end.stall, 'U');
  });
  await t('Każda przeszkoda ma nazwę i opis, tabele mają po 12 pól', async () => {
    for (const k of Object.keys(P.OBST)) { assert.strictEqual(P.OBST[k].length, 12, k); P.OBST[k].forEach(o => assert.ok(o.n && o.d)); }
  });
  console.log(`poscig: ${n} testów OK`);
})().catch(e => { console.error(e); process.exit(1); });
