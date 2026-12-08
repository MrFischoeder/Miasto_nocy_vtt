#!/usr/bin/env node
// Zamienia tekst (np. wyciągnięty z PDF: `pdftotext -layout plik.pdf plik.txt`) na plik JSON do importu w zakładce Katalog.
// Użycie: node tools/import-catalog.js plik.txt [wynik.json] [--kategoria "Dragi"] [--rodzaj cyber|weapon|armor|item|drug|service]
'use strict';
const fs = require('fs');
const { parse } = require('../public/catparse.js');
const a = process.argv.slice(2), opt = {};
for (let i = 0; i < a.length; i++) if (a[i] === '--kategoria') opt.cat = a[++i]; else if (a[i] === '--rodzaj') opt.kind = a[++i]; else (opt.in ? opt.out = a[i] : opt.in = a[i]);
if (!opt.in) { console.error('Użycie: node tools/import-catalog.js plik.txt [wynik.json] [--kategoria X] [--rodzaj cyber]'); process.exit(1); }
const items = parse(fs.readFileSync(opt.in, 'utf8'), { cat: opt.cat, kind: opt.kind || 'auto' });
const out = opt.out || opt.in.replace(/\.\w+$/, '') + '.katalog.json';
fs.writeFileSync(out, JSON.stringify({ format: 'miasto-nocy-katalog', v: 1, items }, null, 1));
const cats = {}; for (const e of items) cats[e.cat] = (cats[e.cat] || 0) + 1;
console.log(`${items.length} pozycji → ${out}`); for (const [c, n] of Object.entries(cats)) console.log(`  ${c}: ${n}`);
