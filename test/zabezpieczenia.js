'use strict';
/* Systemy zabezpieczeń baz: ceny i Montaż zgodne z dokumentem grupy (public/zabezpieczenia.js). */
const assert = require('assert');
const Z = require('../public/zabezpieczenia.js');

// pusta baza
assert.deepStrictEqual([Z.calc({}).price, Z.calc({}).montaz], [0, 0]);

// centralka Mod3 hybrydowa: 220 za punkt zdalny, 160 za przewodowy, Montaż 10
const cam = (m, t = 'prz', x = {}) => ({ id: 'c' + Math.random(), k: 'cam', t, m, ...x });
let z = Z.calc({ cen: 3, els: [cam(1), cam(2), { id: 's1', k: 'sen', t: 'ruch', m: 2 }] });
assert.strictEqual(z.rows[0].price, 220 + 160 + 160, 'centralka: iloczyn kwoty za punkt');
assert.strictEqual(z.price, 540 + 100 + 80 + 160, 'centralka + kamera Mod1 100 + Mod2 80 + detektor Mod2 160');
assert.strictEqual(z.montaz, 10 + 3, 'Montaż: centralka 10 + po 1 za element');
assert.strictEqual(z.hours, 6.5, 'jeden Montaż = 1/2 h');
assert.ok(z.warn.some(w => /MEM/.test(w)), 'ostrzeżenie: brak pamięci');

// modyfikacje centralki: procent wyliczonej bazowej ceny; system sterujący daje poziomy i Montaż
z = Z.calc({ cen: 1, hw: 2, sw: 3, ctl: 4, mem: 1, els: [cam(1), cam(1)] });
const base = 2 * 200, pct = 60 + 20 + 120;
assert.strictEqual(z.rows[0].price + z.rows[1].price, Math.round(base * (1 + pct / 100)), 'sprz. +2 (60%) + sys. +3 (20%) + Mini AI (120%)');
assert.deepStrictEqual([z.cenHw, z.cenSw], [5, 6], 'Mini AI: +3 zab. sprz. +3 zab. sys.');
assert.strictEqual(z.montaz, 10 + 25 + 2 + 2, 'centralka 10 + Mini AI 25 + pamięć 2 + 2 kamery');
assert.strictEqual(z.memU, 10);
assert.ok(!z.warn.length, 'Mod1 zdalna z kamerami zdalnymi i pamięcią – bez ostrzeżeń');

// modyfikacje kamer i czujników; monitory; kable za punkt
z = Z.calc({ cen: 2, els: [cam(2, 'wie', { hw: 3, sw: 7 })], mon: { g: 1, d9: 1 }, cab: { hyb: 1 } });
assert.strictEqual(z.price, 150 + (450 + 500 + 4000) + 500 + 400 + 400, 'wielokanałowa Mod2 + sprz. +3 + sys. +7, monitory, kabel hybrydowy');
assert.strictEqual(z.montaz, 10 + 1 + 8, 'monitory po Montaż 4, kable bez Montażu');
assert.ok(Z.calc({ cen: 1, els: [cam(2)] }).warn.some(w => /zdalna/.test(w)), 'zdalna centralka z punktem przewodowym – ostrzeżenie');

// stan budowy i porządkowanie złych danych
assert.ok(Z.calc({ cen: 1, els: [cam(1)], done: 11 }).built && !Z.calc({ cen: 1, els: [cam(1)], done: 10 }).built);
const c = Z.clean({ cen: 9, hw: 99, els: [{ k: 'cam', t: 'x', m: 5, hw: -2, f: ['szyfr', 'zle'] }] });
assert.deepStrictEqual([c.cen, c.hw, c.els[0].t, c.els[0].m, c.els[0].hw, c.els[0].f], [0, 6, 'prz', 1, 0, ['szyfr']]);
// tryb: w trakcie budowy / zbudowany; starsze zapisy bez trybu
assert.strictEqual(Z.clean({ cen: 1, els: [cam(1)], done: 11 }).st, 'gotowy', 'stary zapis z pełnym Montażem – zbudowany');
assert.strictEqual(Z.clean({ cen: 1, els: [cam(1)], done: 3 }).st, 'bud');
z = Z.calc({ cen: 1, els: [cam(1)], done: 11, st: 'bud' });
assert.ok(z.ready && !z.built, 'tryb ustawiony ręcznie wygrywa z Montażem');
assert.ok(Z.calc({ cen: 1, els: [cam(1)], st: 'gotowy' }).built, 'można oznaczyć jako zbudowany bez Montażu');
// ręczna edycja całości
z = Z.calc({ cen: 1, els: [cam(1)], ovr: { price: 12345, montaz: 3, hw: 9, sw: '' } });
assert.deepStrictEqual([z.price, z.priceT, z.montaz, z.montazT, z.cenHw, z.cenSw, z.hand], [12345, 300, 3, 11, 9, 0, ['price', 'montaz', 'hw']]);
// ręczna cena i Montaż elementu, poziom spoza tabeli
z = Z.calc({ cen: 1, els: [cam(1, 'prz', { hw: 5 })] });
assert.ok(z.warn.some(w => /spoza tabeli/.test(w)), 'poziom spoza tabeli bez ceny – ostrzeżenie');
z = Z.calc({ cen: 1, els: [cam(1, 'prz', { hw: 5, p: 2000, mm: 4 })] });
assert.ok(!z.warn.some(w => /spoza tabeli/.test(w)) && z.priceT === 200 + 2000 && z.montazT === 10 + 4, 'ręczna cena i Montaż elementu');
// własne elementy
z = Z.calc({ cen: 1, els: [cam(1), { k: 'own', nm: 'Wieżyczka', p: 5000, mm: 6, sw: 2 }, { k: 'own', nm: 'Zamek', pt: false, p: 100 }] });
assert.deepStrictEqual([z.pts, z.ownN, z.priceT, z.montazT], [2, 2, 2 * 200 + 100 + 5000 + 100, 10 + 1 + 6], 'własny element liczy się jako punkt (chyba że odznaczony)');
console.log('zabezpieczenia: OK');
