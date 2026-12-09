/* Pilnuje, żeby samouczek (public/samouczek.js) nadążał za programem:
   – obrazki kroków istnieją, a w public/samouczek/ nie ma nieużywanych,
   – „pokaż na ekranie” wskazuje istniejące zakładki i elementy,
   – każda zakładka paska bocznego jest opisana w samouczku,
   – lista „Co nowego” ma poprawny format, najnowsze wpisy na górze,
   – podpis interfejsu (zakładki, przyciski, sekcje) zgadza się z zapisanym w test/samouczek-podpis.txt.
     Gdy zmienisz interfejs, test zatrzyma się: zaktualizuj samouczek, dopisz wpis NA GÓRZE listy NEWS i zapisz
     nowy podpis: node test/samouczek.js --podpisz (zmiana niewidoczna dla użytkownika: dodaj --drobna). */
const fs = require('fs'), path = require('path'), vm = require('vm'), crypto = require('crypto');
const ROOT = path.join(__dirname, '..'), PUB = path.join(ROOT, 'public');
const html = fs.readFileSync(path.join(PUB, 'index.html'), 'utf8'), app = fs.readFileSync(path.join(PUB, 'app.js'), 'utf8');
const SIG_FILE = path.join(__dirname, 'samouczek-podpis.txt');
const errs = [], fail = m => errs.push(m);

// wczytaj samouczek bez przeglądarki
const noop = () => {}, el = { addEventListener: noop, classList: { add: noop, remove: noop, contains: () => false } };
const win = { addEventListener: noop, localStorage: { getItem: () => null, setItem: noop }, getComputedStyle: () => ({}) };
const ctx = { window: win, document: { addEventListener: noop, querySelector: () => null, querySelectorAll: () => [], createElement: () => el, body: el }, localStorage: win.localStorage, addEventListener: noop, setTimeout, console };
vm.createContext(ctx); vm.runInContext(fs.readFileSync(path.join(PUB, 'samouczek.js'), 'utf8'), ctx);
const { CH, NEWS } = win.Samouczek;

// 1. obrazki
const used = new Set();
for (const c of CH) for (const s of c.steps) for (const n of [].concat(s.img || [])) {
  used.add(n + '.jpg'); if (!fs.existsSync(path.join(PUB, 'samouczek', n + '.jpg'))) fail(`brak obrazka public/samouczek/${n}.jpg (krok „${s.t}”)`);
}
for (const f of fs.readdirSync(path.join(PUB, 'samouczek'))) if (!used.has(f)) fail(`nieużywany obrazek public/samouczek/${f}`);

// 2. „pokaż na ekranie”
const has = sel => {
  for (const part of sel.split(/[\s>]+/)) {
    for (const id of part.match(/#[\w-]+/g) || []) if (!html.includes(`id="${id.slice(1)}"`) && !app.includes(`id="${id.slice(1)}"`) && !app.includes(`id=\\"${id.slice(1)}\\"`)) return false;
    for (const cl of part.match(/\.[\w-]+/g) || []) if (!new RegExp(`class="[^"]*\\b${cl.slice(1)}\\b`).test(html)) return false;
    for (const [, k, v] of part.matchAll(/\[([\w-]+)(?:=["']?([^\]"']*)["']?)?\]/g)) if (!html.includes(v === undefined ? k : `${k}="${v}"`)) return false;
  }
  return true;
};
const steps = CH.flatMap(c => c.steps.map(s => ({ c, s })));
for (const { c, s } of steps) {
  if (!s.t || !s.h) fail(`krok bez tytułu albo treści w rozdziale „${c.title}”`);
  const sh = s.show; if (!sh) continue;
  if (sh.tab && !html.includes(`data-t="${sh.tab}"`)) fail(`krok „${s.t}”: nie ma zakładki ${sh.tab}`);
  if (!sh.sel) fail(`krok „${s.t}”: show bez sel`); else if (!has(sh.sel)) fail(`krok „${s.t}”: nie ma elementu ${sh.sel}`);
  if (sh.open && !has(sh.open)) fail(`krok „${s.t}”: nie ma elementu ${sh.open}`);
}

// 3. każda zakładka paska bocznego opisana
const nav = html.slice(html.indexOf('id="tabs"'), html.indexOf('</nav>', html.indexOf('id="tabs"')));
const tabs = [...nav.matchAll(/data-t="(\w+)"/g)].map(m => m[1]);
const shown = new Set(steps.map(x => x.s.show?.tab).filter(Boolean));
const SUB = { cat: 'ks', chron: 'world' }; // ukryte zakładki otwierane z innych
for (const t of tabs) if (!shown.has(t) && !shown.has(SUB[t])) fail(`zakładka „${t}” nie ma kroku w samouczku`);

// 4. nowości
const ids = new Set();
NEWS.forEach((n, i) => {
  if (!/^\d{4}-\d{2}-\d{2}-[\w-]+$/.test(n.id) || !n.id.startsWith(n.date)) fail(`zły id wpisu nowości: ${n.id}`);
  if (ids.has(n.id)) fail(`powtórzony wpis nowości: ${n.id}`); ids.add(n.id);
  if (!n.t || !n.h) fail(`wpis nowości ${n.id} bez tytułu albo treści`);
  if (i && n.date > NEWS[i - 1].date) fail(`nowości nie są od najnowszej: ${n.id}`);
  if (n.show && n.show.sel && !has(n.show.sel)) fail(`nowość ${n.id}: nie ma elementu ${n.show.sel}`);
});

// 5. podpis interfejsu
const sig = crypto.createHash('sha256').update(JSON.stringify({
  tabs: [...nav.matchAll(/data-t="(\w+)"[^>]*>(?:<i>[^<]*<\/i>)?<span class="lb">([^<]*)/g)].map(m => m[1] + ':' + m[2]),
  sections: [...html.matchAll(/<section[^>]*id="([\w-]+)"/g)].map(m => m[1]),
  buttons: [...html.matchAll(/<button[^>]*id="([\w-]+)"[^>]*>([^<]*)/g)].map(m => m[1] + ':' + m[2].trim()).sort(),
})).digest('hex').slice(0, 16);
const [oldSig, oldNews] = (fs.existsSync(SIG_FILE) ? fs.readFileSync(SIG_FILE, 'utf8').trim() : '').split(/\s+/);
if (process.argv.includes('--podpisz')) {
  if (oldSig && oldSig !== sig && oldNews === NEWS[0].id && !process.argv.includes('--drobna'))
    fail('interfejs się zmienił, a lista NEWS nie ma nowego wpisu. Dopisz go albo – dla zmiany niewidocznej dla użytkownika – dodaj --drobna.');
  else if (!errs.length) { fs.writeFileSync(SIG_FILE, sig + ' ' + NEWS[0].id + '\n'); console.log('Zapisano podpis interfejsu:', sig, NEWS[0].id); }
} else if (oldSig !== sig) fail(`interfejs zmienił się od ostatniej aktualizacji samouczka (podpis ${oldSig || 'brak'} → ${sig}).
    Zaktualizuj kroki w public/samouczek.js, dopisz wpis NA GÓRZE listy NEWS, przy zmianach wyglądu odśwież zrzuty
    (npm run samouczek), a potem zapisz podpis: node test/samouczek.js --podpisz`);

if (errs.length) { console.error('SAMOUCZEK – do poprawy:\n- ' + errs.join('\n- ')); process.exit(1); }
console.log(`OK – samouczek: ${CH.length} rozdziałów, ${steps.length} kroków, ${NEWS.length} nowości, podpis ${sig}.`);
