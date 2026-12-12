// Pakiet „Broń i wyposażenie (cpyze)” – przepisany wiernie z dokumentu grupy „cpyze_broń.pdf”: nazwy, opisy, ceny
// i parametry 1:1, bez dopisków. Pola tabeli: ROF → szybkostrzelność, DAM → obrażenia, CRIT → próg krytyczny,
// PANC → modyfikator pancerza, ZAS → zasięg, MAG → magazynek, REL → niezawodność. Kaliber, WYB i WAGA (w jednostkach
// z tabeli, nie w kg) program nie liczy, więc są w opisie razem z pełną linią parametrów.
// Wynik: public/katalog/bron-cpyze.katalog.json. Uruchom: node tools/katalog/bron-cpyze.js
'use strict';
const fs = require('fs'), path = require('path');
const OUT = path.join(__dirname, '..', '..', 'public', 'katalog', 'bron-cpyze.katalog.json');
const items = [];
const num = v => v === '-' ? 0 : +String(v).replace('+', '');
// broń: [rodzina, nazwa, opis, linia parametrów z dokumentu]
const W = [
 ['Broń biała – miecze', 'Maczeta', 'Zwykła maczeta.', '100e$ / ROF - / DAM 3 / CRIT 4 / PANC +1 / ZAS - / MAG - / REL 4 / WYB - / WAGA 1/2'],
 ['Broń biała – miecze', 'Monokatana Kendachi', 'Stylizowane na miecz samurajski monokrystaliczne ostrze.', '1.250e$ / ROF - / DAM 3 / CRIT 3 / PANC -1 / ZAS - / MAG - / REL 5 / WYB - / WAGA 1/2'],
 ['Broń biała – inne', 'Pałka policyjna', 'Standardowa przydziałowa pałka policyjna typu tonfa.', '100e$ / ROF - / DAM 2 / CRIT 4 / PANC +2 / ZAS - / MAG - / REL 5 / WYB - / WAGA 1/2'],
 ['Broń biała – inne', 'Siekierka', 'Zwykła siekierka.', '150e$ / ROF - / DAM 3 / CRIT 3 / PANC +1 / ZAS - / MAG - / REL 5 / WYB - / WAGA 1'],
 ['Pistolety', 'Glock 17', 'Standardowy pistolet.', '250e$ / 9mm / ROF 2 / DAM 1 / CRIT 2 / PANC +1 / ZAS 2 / MAG 17 / REL 5 / WYB - / WAGA 1/2'],
 ['Strzelby', 'Shotgun – pompka', 'Standardowa strzelba przeładowywana suwadłem umieszczonym pod lufą.', '200e$ / 12GA / ROF 1 / DAM 3 / CRIT 4 / PANC +1 / ZAS 2 / MAG 5 / REL 4 / WYB - / WAGA 1'],
 ['Karabinki szturmowe', 'M4A1', 'Najpowszechniejszy na ulicy karabinek szturmowy zaliczany do klasy subkarabinków wywodzący się od prehistorycznego M16 i AR15.', '1.750e$ / 5.56 / ROF 6 / DAM 2 / CRIT 3 / PANC 0 / ZAS 5 / MAG 30 / REL 5 / WYB - / WAGA 3/4'],
 ['Karabinki szturmowe', 'Militech Tactical', 'Standardowy karabinek szturmowy będący na wyposażeniu sił zbrojnych i ochrony Militechu.', '1.950e$ / 5.56 / ROF 8 / DAM 2 / CRIT 3 / PANC 0 / ZAS 4 / MAG 30 / REL 5 / WYB - / WAGA 3/4'],
 ['Karabiny', 'FN SCAR', 'Ciężki karabin bojowy, rzadko spotykany, zasilany pełnym nabojem karabinowym w starym dobrym stylu. Opracowany dla sił specjalnych.', '3.200e$ / 7.62 / ROF 4 / DAM 3 / CRIT 4 / PANC 0 / ZAS 8 / MAG 20 / REL 5 / WYB - / WAGA 1'],
 ['Dodatki do broni palnej', 'M203', 'Montowany pod lufą karabinu lub karabinku granatnik.', '1.500e$ / 40mm / ROF 1 / DAM 3 / CRIT 3 / PANC 0 / ZAS 4 / MAG 1 / REL 5 / WYB D / WAGA 1/2'],
 ['Broń ciężka – granatniki', 'M320', 'Montowany pod lufą karabinu lub karabinku granatnik.', '3.500e$ / 40mm / ROF 1 / DAM 3 / CRIT 3 / PANC 0 / ZAS 4 / MAG 1 / REL 5 / WYB D / WAGA 1'],
];
// pozycje o tej samej nazwie we wcześniejszym pakiecie „Broń i pancerze” – zastąpione wersją z dokumentu, jeśli MG ich nie zmienił
const OLD = { 'Maczeta': { price: 120, w: { k: 'melee', d: 2, c: 2 } } };
for (const [fam, n, opis, line] of W) {
  const p = line.split(' / '), price = +p[0].replace(/[.e$]/g, ''), cal = /^[A-Z]{3,4} /.test(p[1]) ? '' : p[1], kv = {};
  for (const s of p) { const m = s.match(/^([A-Z]+) (.+)$/); if (m) kv[m[1]] = m[2]; }
  const melee = kv.ZAS === '-';
  const w = { k: melee ? 'melee' : 'gun', d: num(kv.DAM), c: num(kv.CRIT), r: num(kv.ZAS), rof: num(kv.ROF), mag: num(kv.MAG), am: num(kv.PANC), light: 0, sg: 0, rel: num(kv.REL), wt: 0 };
  const eff = [cal && `kaliber ${cal}`, kv.WYB !== '-' && `WYB ${kv.WYB}`, `waga ${kv.WAGA}`, melee && `REL ${kv.REL}`].filter(Boolean).join(', ');
  items.push({ n, cat: 'Broń', fam, kind: 'weapon', price, w, eff, desc: `${opis}\nParametry: ${line}`, ...(OLD[n] ? { old: OLD[n] } : {}) });
}
// systemy zabezpieczeń – kamery: [nazwa, opis, [[wariant, cena, linia]]]
const K = [
 ['Kamera przemysłowa', 'Podstawowy, najprostszy model kamery. Bez bajerów, gwarancja niskiej ceny i kiepskiej jakości. Coś za coś.', [['Mod1', 100, 'Montaż 1 / Zdalna / AV / 2+D'], ['Mod2', 80, 'Montaż 1 / Przewodowa / AV / 2+D']]],
 ['Kamera jednokanałowa', 'Prosty model kamery, najczęściej działa w spektrum podczerwieni (IR) lub noktowizji (NV), lub termowizji (TH).', [['Mod1', 200, 'Montaż 1 / Zdalna / AV / 2+D'], ['Mod2', 160, 'Montaż 1 / Przewodowa / AV / 2+D']]],
 ['Kamera wielokanałowa', 'Zaawansowany model kamery, zwykle działa w kilku spektrach: podczerwieni (IR), noktowizji (NV), termowizji (TH).', [['Mod1', 500, 'Montaż 1 / Zdalna / AV / 2+D'], ['Mod2', 450, 'Montaż 1 / Przewodowa / AV / 2+D']]],
];
for (const [n, opis, mods] of K) for (const [m, price, line] of mods)
  items.push({ n: `${n} – ${m}`, cat: 'Systemy zabezpieczeń', fam: 'Kamery', kind: 'item', price, eff: line, desc: opis });
// modyfikacje kamer
for (const [n, price] of [['+1 zab. sprz.', 150], ['+2 zab. sprz.', 300], ['+3 zab. sprz.', 500]])
  items.push({ n: `Zabezpieczenie sprzętowe ${n.split(' ')[0]}`, cat: 'Systemy zabezpieczeń', fam: 'Modyfikacje', kind: 'item', price, eff: n });
for (const [n, price] of [['+1 zab. sys.', 30], ['+2 zab. sys.', 70], ['+3 zab. sys.', 160], ['+4 zab. sys.', 350]])
  items.push({ n: `Zabezpieczenie systemowe ${n.split(' ')[0]}`, cat: 'Systemy zabezpieczeń', fam: 'Modyfikacje', kind: 'item', price, eff: n });

fs.writeFileSync(OUT, JSON.stringify({ format: 'miasto-nocy-katalog', v: 1, name: 'Broń i wyposażenie (cpyze)', items }, null, 1));
const idx = path.join(path.dirname(OUT), 'index.json'), list = JSON.parse(fs.readFileSync(idx, 'utf8')).filter(x => x.file !== path.basename(OUT));
list.unshift({ file: path.basename(OUT), name: 'Broń i wyposażenie (cpyze) – wiernie z dokumentu grupy', n: items.length });
fs.writeFileSync(idx, '[\n' + list.map(x => ' ' + JSON.stringify(x)).join(',\n') + '\n]\n');
console.log(`${items.length} pozycji → ${OUT}`);
