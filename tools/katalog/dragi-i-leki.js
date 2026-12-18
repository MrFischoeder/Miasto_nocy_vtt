// Dragi i leki do katalogu – źródło pakietu public/katalog/dragi-i-leki.katalog.json i opisu docs/katalog/dragi-i-leki.md.
// Uruchom: node tools/katalog/dragi-i-leki.js
// Pole fx czyta aplikacja (karta postaci → „Dragi i leki”): czasy w sekundach gry, modyfikatory w poziomach kości.
'use strict';
const fs = require('fs'), path = require('path');
const ROOT = path.join(__dirname, '..', '..');
const R = 3, M = 60, H = 3600, D = 86400;
const WW = 'Walka Wręcz', SW = 'Siła Woli';

// [nazwa, rodzina, cena, za, gdzie, krótko, opis, fx]
const DRAGI = [
  // ---- bojowe
  ['Rdza', 'Bojowe', 40, 'dawka', 'ulica', 'Tani stymulant do bijatyk – mocny kop, długi i ciężki zjazd.',
    'Rdzawy proszek wcierany w dziąsła. Ulubiony drag gangów z dolnych poziomów: przez kilka minut nie czujesz bólu i masz ochotę komuś przyłożyć. Potem przez pół nocy trzęsą ci się ręce.',
    { t: 10 * M, m: { [WW]: 1, Impet: 1 }, note: 'nie czujesz bólu – ignorujesz kary z ran krytycznych; jesteś agresywny i trudno ci się wycofać',
      dt: 8 * H, dm: { Refleks: -1, Opanowanie: -1 }, ds: 1, dn: 'drżenie rąk, rozdrażnienie', ad: 2, wm: { [SW]: -1 }, wn: 'drażliwość, szukasz zaczepki' }],
  ['Szkarłat M-9', 'Bojowe', 900, 'dawka', 'czarny rynek', 'Wojskowy stymulant bojowy – czyste skupienie i krótki zjazd.',
    'Autostrzykawka z oznaczeniami korporacyjnej armii prywatnej. Daje chłodny spokój pod ostrzałem; zjazd to głównie zmęczenie.',
    { t: 10 * M, m: { Refleks: 1, CUF: 1 }, note: 'chłodne skupienie, łatwiej znosisz ostrzał', dt: 1 * H, dm: { Refleks: -1 }, dn: 'zmęczenie', ad: 1, wm: { Refleks: -1 } }],
  ['Nitro', 'Bojowe', 60, 'dawka', 'ulica', 'Uliczny przyspieszacz refleksu – minuta przewagi, potem godziny ociężałości.',
    'Mały inhalator. Na kilkanaście sekund świat zwalnia – potem płacisz za to z nawiązką.',
    { t: 1 * M, m: { INI: 1, 'Szybkość': 1 }, note: 'świat zwalnia, mówisz za szybko', dt: 4 * H, dm: { INI: -1, Refleks: -1 }, ds: 1, dn: 'ociężałość, spóźnione reakcje',
      ad: 2, wm: { INI: -1 }, wn: 'nerwowość, opóźnione reakcje' }],
  ['Tachion', 'Bojowe', 1500, 'dawka', 'czarny rynek', 'Drogi przyspieszacz refleksu dla zawodowców – precyzja bez dużego zjazdu.',
    'Syntetyk projektowany pod wszczepy refleksowe. Działa krótko, czysto i kosztuje majątek.',
    { t: 1 * M, m: { INI: 1, Strzelanie: 1 }, note: 'precyzyjne, wyostrzone ruchy', dt: 10 * M, dm: { 'Szybkość': -1 }, ad: 1, wm: { Strzelanie: -1 } }],
  ['Żelazo', 'Bojowe', 150, 'dawka', 'czarny rynek', 'Analgetyk bojowy – walczysz mimo ran, ale ból wraca naraz.',
    'Plaster z mieszanką opioidów i blokerów nerwowych używany przez najemników.',
    { t: 1 * H, m: { 'Wytrzymałość': 1 }, note: 'ignorujesz kary z ran krytycznych; nie czujesz nowych ran – MG może ci o nich powiedzieć dopiero po walce',
      dt: 4 * H, dm: { 'Sprawność': -1, Percepcja: -1 }, dn: 'ból wraca naraz', ad: 1, wm: { 'Wytrzymałość': -1 } }],
  // ---- wydolność
  ['Czuwak', 'Wydolność', 20, 'dawka', 'ulica', 'Tabletki na czuwanie – noc bez snu, a potem dzień jak z waty.',
    'Najpopularniejsze tabletki kierowców, ochroniarzy i studentów. Sprzedawane wszędzie, w paczkach po dziesięć.',
    { t: 12 * H, m: { Percepcja: 1 }, note: 'nie potrzebujesz snu', dt: 12 * H, dm: { Umysl: -1 }, ds: 1, dn: 'musisz się przespać – bez snu zjazd trwa dalej (MG)',
      ad: 1, wm: { Percepcja: -1 } }],
  ['Doba', 'Wydolność', 450, 'dawka', 'apteka korporacyjna', 'Korporacyjny środek na czuwanie – doba pracy z jasną głową.',
    'Legalny w strefach korporacyjnych, „na receptę” dla kadry zarządzającej. Na ulicy kosztuje podwójnie.',
    { t: 24 * H, m: { Wiedza: 1 }, note: 'nie potrzebujesz snu, jasny umysł', dt: 2 * H, dm: { Percepcja: -1 }, ad: 1, wm: { Wiedza: -1 } }],
  // ---- społeczne
  ['Miód', 'Społeczne', 40, 'dawka', 'ulica', 'Gadane w sprayu – jesteś duszą towarzystwa, a potem ci wstyd.',
    'Słodki spray do ust. Rozwiązuje język i odbiera hamulce – również te, które przydają się w negocjacjach.',
    { t: 2 * H, m: { Charyzma: 1, Empatia: -1 }, note: 'gadane bez hamulców – mówisz więcej, niż słuchasz', dt: 6 * H, dm: { Charyzma: -1, [SW]: -1 }, ds: 1, dn: 'wstyd, przygnębienie',
      ad: 2, wm: { Charyzma: -1 }, wn: 'bez dawki czujesz się nudny i nikomu niepotrzebny' }],
  ['Aksamit', 'Społeczne', 1200, 'dawka', 'klub, dealer korporacyjny', 'Elitarny drag towarzyski – urok i wyczucie ludzi, prawie bez kaca.',
    'Kapsułki w złotych blistrach, popularne na przyjęciach korporacyjnych i w drogich klubach.',
    { t: 4 * H, m: { Charyzma: 1, Empatia: 1 }, note: 'ciepło i pewność siebie, ludzie do ciebie lgną', dt: 1 * H, dm: { Empatia: -1 }, ad: 1, wm: { Empatia: -1 } }],
  ['Lód', 'Społeczne', 120, 'dawka', 'czarny rynek', 'Tłumik emocji – kamienna twarz i stalowe nerwy na kilka godzin.',
    'Bezbarwne krople do oczu. Używają ich negocjatorzy, gracze i zabójcy.',
    { t: 4 * H, m: { CUF: 1, Opanowanie: 1, Empatia: -1 }, note: 'emocje stłumione, mówisz płasko i bez wyrazu', dt: 4 * H, dm: { CUF: -1 }, dn: 'wszystko wraca naraz – niepokój',
      ad: 2, wm: { Opanowanie: -1 } }],
  // ---- umysłowe
  ['Pryzmat', 'Umysłowe', 30, 'dawka', 'ulica', 'Tani dopalacz myślenia – godziny geniuszu, potem pół doby pustki.',
    'Kolorowe tabletki z garażowych laboratoriów. Myśli biegną szybko – i coraz bardziej podejrzliwie.',
    { t: 4 * H, m: { Umysl: 1 }, note: 'myśli biegną szybko, ale robisz się podejrzliwy (paranoja – odgrywaj)', dt: 12 * H, dm: { Umysl: -1, Psyche: -1 }, ds: 1,
      dn: 'pustka w głowie, trudno się skupić', ad: 2, wm: { Umysl: -1 } }],
  ['Kod', 'Umysłowe', 600, 'dawka', 'czarny rynek', 'Drag netrunnerów i techników – tunelowe skupienie na maszynie.',
    'Krople pod język projektowane dla programistów. Świat dookoła znika, zostaje tylko maszyna.',
    { t: 2 * H, m: { Technika: 1, Wiedza: 1, Percepcja: -1 }, note: 'świat dookoła znika – nie zauważasz, co się dzieje obok', dt: 2 * H, dm: { Technika: -1 }, dn: 'ból głowy',
      ad: 1, wm: { Technika: -1 } }],
  // ---- rozrywkowe
  ['Neon', 'Rozrywkowe', 15, 'dawka', 'ulica', 'Imprezowy drag – euforia, taniec i mniej stresu; rano smutno.',
    'Świecące w ciemności tabletki sprzedawane pod każdym klubem.',
    { t: 4 * H, m: { Charyzma: 1, Percepcja: -1, Opanowanie: -1 }, hs: 1, note: 'euforia, chcesz się bawić', dt: 8 * H, dm: { [SW]: -1 }, dn: 'smutek po imprezie',
      ad: 2, wm: { Empatia: -1 }, wn: 'nic nie cieszy' }],
  ['Cisza', 'Rozrywkowe', 30, 'dawka', 'ulica', 'Uliczny środek na nerwy – otępiały spokój, łatwo wpaść.',
    'Syrop w małych fiolkach. Wszystko robi się dalekie i nieważne – dopóki działa.',
    { t: 4 * H, m: { Opanowanie: 1, Refleks: -1 }, hs: 1, note: 'otępiały spokój, wszystko jest daleko', ad: 2, wm: { Opanowanie: -1 }, wn: 'lęk i bezsenność' }],
];

const LEKI = [
  // ---- pierwsza pomoc i urazy
  ['Opatrunek hemostatyczny', 'Pierwsza pomoc i urazy', 60, 'szt.', 'apteka', 'Zatrzymuje krwawienie na godzinę.',
    'Gąbka z żelem krzepnącym, wciskana w ranę. Standard każdej apteczki.',
    { t: 1 * H, note: 'rana nie krwawi: obrażenia nie narastają, a ranny nie traci przytomności z upływu krwi' }],
  ['Żel regeneracyjny', 'Pierwsza pomoc i urazy', 250, 'tubka', 'apteka', 'Leczy 1 obrażenie (raz na dobę na tę samą osobę).',
    'Żel z czynnikami wzrostu i nanowłóknem – przyspiesza gojenie drobnych ran.', { heal: 1 }],
  ['Autostrzykawka urazowa', 'Pierwsza pomoc i urazy', 1200, 'szt.', 'klinika', 'Pierwsza pomoc pola walki: leczy 2 obrażenia i stawia na nogi.',
    'Wojskowy zestaw: koagulant, środek przeciwwstrząsowy i lekki stymulant w jednej strzykawce.',
    { heal: 2, t: 10 * M, m: { 'Wytrzymałość': 1 }, note: 'stymulant pola walki', dt: 1 * H, dm: { Refleks: -1 }, dn: 'osłabienie' }],
  ['Morfina syntetyczna', 'Pierwsza pomoc i urazy', 80, 'dawka', 'apteka (recepta)', 'Silny lek przeciwbólowy – ból znika, refleks też.',
    'Klasyczny opioid w autostrzykawce. Na receptę – w praktyce u każdego ulicznego lekarza.',
    { t: 4 * H, m: { Refleks: -1, Percepcja: -1 }, note: 'ignorujesz kary z ran krytycznych', ad: 1, wm: { Opanowanie: -1 } }],
  ['Antybiotyk szerokiego spektrum', 'Pierwsza pomoc i urazy', 150, 'kuracja 5 dni', 'apteka', 'Chroni przed zakażeniem ran i chorobą przez 5 dni.',
    'Pięciodniowa kuracja. Podróbki z ulicy kosztują połowę i działają albo nie.',
    { t: 5 * D, note: '+1 poziom do testów Ciało + Wytrzymałość przeciw chorobie i zakażeniu ran (MG dolicza); leczenie chorób trwa krócej' }],
  ['Antidotum uniwersalne', 'Pierwsza pomoc i urazy', 700, 'dawka', 'klinika', 'Na trucizny i toksyny: +2 poziomy do obrony przez godzinę.',
    'Mieszanka chelatorów i przeciwciał. Nie zastępuje leczenia biotoksyn, ale daje czas.',
    { t: 1 * H, note: '+2 poziomy do testów przeciw truciznom i toksynom (MG dolicza); przy biotoksynach nie zastępuje leczenia' }],
  ['Płukanka', 'Pierwsza pomoc i urazy', 400, 'dawka', 'klinika', 'Detoks: natychmiast przerywa działanie dragów i zjazdy (+1 stres).',
    'Szpitalny środek odtruwający. Wypłukuje z organizmu wszystko – przyjemne i nieprzyjemne.', { purge: 1 }],
  ['Spokój', 'Pierwsza pomoc i urazy', 100, 'dawka', 'apteka', 'Lek przeciwlękowy: zdejmuje 1 punkt stresu, ale usypia.',
    'Popularna tabletka uspokajająca. Łatwo się przyzwyczaić.',
    { hs: 1, t: 8 * H, m: { Refleks: -1 }, note: 'senność', ad: 1, wm: { Opanowanie: -1 } }],
  // ---- psychiatria i cyberpsychoza
  ['Neuroleptyk ratunkowy', 'Psychiatria i cyberpsychoza', 800, 'dawka', 'klinika', 'Gasi epizod cyberpsychozy: −1 stres, +1 CUF i testy cyberpsychozy na godzinę.',
    'Zastrzyk podawany przez ekipy ratunkowe przy atakach cyberpsychozy. Otępia na resztę dnia.',
    { hs: 1, t: 1 * H, m: { CUF: 1, CYB: 1 }, note: 'gasi epizod cyberpsychozy', dt: 8 * H, dm: { Umysl: -1 }, dn: 'otępienie', ad: 1, wm: { CUF: -1 } }],
  ['Kuracja odwykowa', 'Psychiatria i cyberpsychoza', 1500, 'tydzień', 'klinika', 'Tydzień bez głodu i codzienny test, który zmniejsza uzależnienie.',
    'Leki substytucyjne i stabilizatory nastroju pod opieką kliniki.',
    { t: 7 * D, m: { TER: 1 }, nw: 1, ther: 1, note: 'głód nie działa; test dnia: sukces zmniejsza uzależnienie albo przywraca punkt' }],
  ...[['podróby', 200, 0], ['profesjonalne', 500, 1], ['wojskowe', 2000, 2], ['eksperymentalne', 5000, 3]].map(([n, p, v]) =>
    [`Immunosupresanty – ${n}`, 'Psychiatria i cyberpsychoza', p, 'tydzień', n === 'podróby' ? 'ulica' : 'klinika',
      `Brane stale przy wszczepach: ${v ? `+${v} do testów cyberpsychozy` : 'bez premii'}. Odstawienie: −2 do testów cyberpsychozy.`,
      'Tłumią odrzucanie wszczepów. Kto je raz zacznie brać, musi brać, dopóki ma cybernetykę.',
      { t: 7 * D, ...(v ? { m: { CYB: v } } : {}), g: 'Immunosupresanty', dep: 1, wm: { CYB: -2 }, wn: 'organizm odrzuca wszczepy – kup kolejny tydzień',
        note: 'premia do testów cyberpsychozy przy wszczepach' }]),
  ...[['podróby', 1200, 0], ['profesjonalne', 2500, 1], ['wojskowe', 6000, 2], ['eksperymentalne', 15000, 3]].map(([n, p, v]) =>
    [`Neurostymulatory – ${n}`, 'Psychiatria i cyberpsychoza', p, 'kuracja 7 dni', n === 'podróby' ? 'ulica' : 'klinika',
      `Tydzień po psychorekonstrukcji: test dnia${v ? ` z premią +${v}` : ''} odzyskuje punkt stresu, cechę albo zmniejsza fobię lub uzależnienie.`,
      'Odbudowują połączenia nerwowe uszkodzone przez cyberpsychozę. Działają tylko po terapii u psychorekonstruktora.',
      { t: 7 * D, ...(v ? { m: { TER: v } } : {}), g: 'Neurostymulatory', ther: 1,
        note: 'test dnia: CUF + premia kuracji + immunosupresanty; sukces odzyskuje punkt' }]),
];

const items = [
  ...DRAGI.map(([n, fam, price, unit, where, eff, desc, fx]) => ({ n, cat: 'Dragi', fam, price, unit, where, eff, desc, kind: 'drug', fx })),
  ...LEKI.map(([n, fam, price, unit, where, eff, desc, fx]) => ({ n, cat: 'Leki i farmaceutyki', fam, price, unit, where, eff, desc, kind: 'drug', fx })),
];
fs.mkdirSync(path.join(ROOT, 'public', 'katalog'), { recursive: true });
fs.writeFileSync(path.join(ROOT, 'public', 'katalog', 'opcjonalne', 'dragi-i-leki.katalog.json'), JSON.stringify({ format: 'miasto-nocy-katalog', v: 1, items }, null, 1) + '\n');

// opis do czytania
const ATTR = { Cialo: 'Ciało', Refleks: 'Refleks', Umysl: 'Umysł', Psyche: 'Psyche' }, MODL = { CUF: 'CUF', CYB: 'testy cyberpsychozy', TER: 'test terapii' };
const mt = m => Object.entries(m || {}).map(([k, v]) => k === 'INI' ? (v > 0 ? '2 karty inicjatywy, lepsza' : '2 karty inicjatywy, gorsza') : `${v > 0 ? '+' : '−'}${Math.abs(v)} ${ATTR[k] || MODL[k] || k}`).join(', ');
const dur = s => s < M ? s / R + ' rund' : s < H ? s / M + ' min' : s < D ? s / H + ' h' : s / D + ' d';
const cell = s => String(s || '–').replace(/\|/g, '/');
let md = `# Dragi i leki\n\nPakiet katalogu \`public/katalog/dragi-i-leki.katalog.json\` (w aplikacji: Katalog → „pakiety”). Ten plik generuje \`node tools/katalog/dragi-i-leki.js\`.\n\n`;
md += `## Jak to działa w grze\n\n- **Zażycie:** przycisk „zażyj” przy pozycji w Ekwipunku. Efekt trafia do karty (sekcja „Dragi i leki”) i sam dolicza się do rzutów: tacka, walka, CUF, testy cyberpsychozy, karty inicjatywy. Token dostaje znaczek ⚗ (zielony – działa, fioletowy – zjazd).\n- **Czas:** zegar przy scenie. MG przesuwa go ręcznie (+10 min, +1 h, sen…), a każda nowa runda walki dodaje 3 s (20 rund = minuta). Gdy działanie się kończy, zaczyna się zjazd – dziennik i powiadomienie przypominają o tym wszystkim.\n- **Modyfikatory** przesuwają kości o poziom, jak w reszcie zasad: +1 Refleks to kość cechy o poziom wyżej, +1 Charyzma to kość umiejki o poziom wyżej.\n- **Uzależnienie:** przy dragu uzależniającym test CUF z karą −1 za każdy poziom uzależnienia od tego dragu. Mniej sukcesów niż próg – uzależnienie rośnie o 1. Kiedy dragu nie ma w organizmie, działa głód: kary razy poziom uzależnienia.\n- **Kolejna dawka** w trakcie działania albo zjazdu: premie się nie sumują, zjazd się wydłuża, test CUF ma dodatkowe −1 za każdą dawkę w organizmie. Porażka oznacza przedawkowanie – obrażenia (próg + liczba dawek).\n- **Tanie i drogie:** dragi uliczne dają podobny kop co drogie, ale mają długi zjazd, często dodatkowy stres i wymagają 2 sukcesów, żeby się nie uzależnić. Drogie mają krótki, łagodny zjazd i próg 1.\n- **Leczenie uzależnień i cyberpsychozy:** kuracja odwykowa i neurostymulatory mają w karcie przycisk „test dnia” (CUF + premia kuracji + premia immunosupresantów, raz na dzień gry). Sukces pozwala wybrać: +1 do maks. stresu, −1 poziom uzależnienia albo cecha/fobia (ręcznie). Immunosupresanty dają premię do testów cyberpsychozy, a po odstawieniu −2 do tych testów, dopóki postać nie weźmie kolejnej dawki.\n\n`;
for (const [title, list] of [['Dragi', DRAGI], ['Leki i farmaceutyki', LEKI]]) {
  md += `## ${title}\n\n| Nazwa | Rodzina | Cena | Działanie | Zjazd | Uzależnienie / głód |\n|---|---|---|---|---|---|\n`;
  for (const [n, fam, price, unit, where, eff, , F] of list) {
    const act = [F.t ? `${dur(F.t)}${mt(F.m) ? ': ' + mt(F.m) : ''}` : '', F.heal ? `leczy ${F.heal} obr.` : '', F.hs ? `−${F.hs} stres` : '', F.purge ? 'przerywa dragi i zjazdy, +1 stres' : '', F.note || ''].filter(Boolean).join('; ');
    const down = F.dt ? `${dur(F.dt)}: ${mt(F.dm)}${F.ds ? `, +${F.ds} stres` : ''}${F.dn ? '; ' + F.dn : ''}` : '–';
    const add = F.ad ? `CUF, próg ${F.ad}; głód: ${mt(F.wm)} na poziom${F.wn ? '; ' + F.wn : ''}` : F.dep ? `po odstawieniu ${mt(F.wm)}` : F.nw ? 'znosi głód' : '–';
    md += `| **${cell(n)}** | ${cell(fam)} | ${price.toLocaleString('pl')} e$ / ${cell(unit)} (${cell(where)}) | ${cell(act)} | ${cell(down)} | ${cell(add)} |\n`;
  }
  md += '\n';
}
fs.mkdirSync(path.join(ROOT, 'docs', 'katalog'), { recursive: true });
fs.writeFileSync(path.join(ROOT, 'docs', 'katalog', 'dragi-i-leki.md'), md);
console.log(items.length, 'pozycji');
