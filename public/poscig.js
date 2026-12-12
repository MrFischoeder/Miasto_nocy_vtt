'use strict';
/* ---------- Pościgi i starcia pojazdów: silnik zasad (bez interfejsu) ----------
   Zasady 1:1 z materiału grupy („Starcie pojazdów”, „Pościgi”, „Uszkodzenia pojazdu”, „Przeszkody w pościgu”),
   opisane własnymi słowami. Umiejętności przełożone na Miasto Nocy:
   SPRAWNOŚĆ i DYSKRECJA → Refleks + Sprawność, PROWADZENIE → Kierowanie (w pojeździe zamiast cechy – ZWROTNOŚĆ pojazdu),
   IMPET → Ciało + Impet, OBSERWACJA → Umysł + Percepcja, KONTAKTY i PERSWAZJA → Psyche + Charyzma,
   TECHNIKA → Umysł + Technika, CELNOŚĆ → Refleks + Strzelanie, walka wręcz → Refleks + Walka Wręcz.
   Rzuty robi aplikacja (io) – tu jest tylko logika, dzięki temu da się ją testować w Node. */
(function (root) {
  /* kategorie dystansu; start najwyżej DALEKI, po obu manewrach dalej niż BARDZO DALEKI – koniec pościgu */
  const DIST = [['Obok', ''], ['Bliski', ''], ['Średni', ''], ['Daleki', ''], ['Bardzo daleki', '']];
  const distName = d => d > 4 ? 'Poza zasięgiem' : d < 0 ? DIST[0][0] : DIST[d][0];

  const MAN = {
    pu: { n: 'Goń / Uciekaj', ic: '🏃', who: 'US', d: 'SPRAWNOŚĆ [PROWADZENIE]. Każdy sukces: dystans o jedną kategorię mniej (gonisz) albo więcej (uciekasz). Po obu manewrach: dalej niż Bardzo daleki – koniec pościgu; Obok albo bliżej – ścigający może od razu zaatakować wręcz [albo taranować] testem prostym; poniżej Obok bez ataku – ścigający wyprzedza i sam staje się ściganym (każdy nadmiarowy sukces to kategoria dystansu).' },
    hide: { n: 'Kryj się', ic: '🫥', who: 'U', min: 2, d: 'Tylko ścigany, gdy dystans jest większy niż Bliski. DYSKRECJA [PROWADZENIE] przeciw OBSERWACJI ścigającego; przy Średnim utrudnienie, przy Bardzo dalekim ułatwienie. Wygrana: koniec pościgu albo atak z zaskoczenia na wybranym dystansie.' },
    block: { n: 'Blokuj drogę', ic: '🚧', who: 'U', d: 'Tylko ścigany. IMPET [PROWADZENIE]. Sukces: dystans o kategorię większy, a ścigający przed swoim manewrem testuje IMPET [PROWADZENIE] – porażka: jego manewr się nie udaje.' },
    cut: { n: 'Przetnij drogę', ic: '↪️', who: 'S', d: 'Tylko ścigający. SPRAWNOŚĆ [PROWADZENIE] przeciw SPRAWNOŚCI [PROWADZENIU] ściganego; przy Dalekim i Bardzo dalekim utrudnienie. Wygrana: od razu Obok i możesz zaatakować wręcz albo taranować. Porażka albo remis: dystans Bardzo daleki, a gdy już był – koniec pościgu.' },
    shoot: { n: 'Strzelaj', ic: '🔫', who: 'US', d: 'Zatrzymujesz się i strzelasz – zwykły atak bronią strzelecką (CELNOŚĆ). Dystans się nie zmienia.' },
    other: { n: 'Inne', ic: '✳️', who: 'US', d: 'Coś innego, co zwykle nie zmienia dystansu w tej rundzie – test i skutek ustala MG.' },
    stop: { n: 'Zatrzymaj się i walcz', ic: '🛑', who: 'U', d: 'Na początku rundy ścigany przerywa pościg: staje i się broni. Ciągniecie inicjatywę i zaczyna się zwykła walka.' },
    pass: { n: 'Bez manewru', ic: '⏸', who: 'US', d: 'Strona odwołuje manewr – w tej rundzie nie robi nic szczególnego (nie wybiera nic w zamian).' }
  };
  const PO = { atak: 'gdy będę Obok: atakuję wręcz / taranuję', trzymaj: 'gdy będę Obok: tylko trzymam się celu', 'wyprzedź': 'poniżej Obok: wyprzedzam (zamiana ról)' };

  /* testy: f – pieszo [cecha, umiejętność]; v – w pojeździe ZWROTNOŚĆ + Kierowanie (PROWADZENIE) */
  const TEST = {
    mob: { n: 'Sprawność [Prowadzenie]', f: ['Refleks', 'Sprawność'], v: 1 },
    force: { n: 'Impet [Prowadzenie]', f: ['Cialo', 'Impet'], v: 1 },
    stealth: { n: 'Dyskrecja [Prowadzenie]', f: ['Refleks', 'Sprawność'], v: 1 },
    obs: { n: 'Obserwacja', f: ['Umysl', 'Percepcja'], v: 0 },
    conn: { n: 'Kontakty', f: ['Psyche', 'Charyzma'], v: 0 },
    pers: { n: 'Perswazja', f: ['Psyche', 'Charyzma'], v: 0 },
    tech: { n: 'Technika', f: ['Umysl', 'Technika'], v: 0 },
    shoot: { n: 'Celność', f: ['Refleks', 'Strzelanie'], v: 0 },
    melee: { n: 'atak wręcz [taran: Prowadzenie]', f: ['Refleks', 'Walka Wręcz'], v: 1 },
    drive: { n: 'Prowadzenie', f: ['Refleks', 'Kierowanie'], v: 1 }
  };

  /* przeszkody K12. m – ułatwienie (+1) / utrudnienie (−1) dla: flee (Uciekaj), pursue (Goń), hide, block, cut, shoot;
     auto – manewry ściganego, które automatycznie się nie udają; pre – testy przed manewrami (nie wymagają akcji);
     puFail – skutek nieudanego testu Goń/Uciekaj; anyFail – skutek nieudanego testu dowolnego manewru;
     civ – manewry, których porażka krzywdzi postronnych; police – patrol (strzela do strzelających, Glina może go odesłać) */
  const PU = (v) => ({ flee: v, pursue: v });
  const OBST = {
    pieszy: [
      { n: 'Ślepy zaułek', d: 'Droga kończy się ścianą.', auto: ['flee', 'hide', 'block'] },
      { n: 'Czerwone światło', d: 'Światło zmienia się na czerwone, ulicą rusza sznur samochodów.', m: { hide: 1, ...PU(-1), shoot: -1 } },
      { n: 'Witryna sklepowa', d: 'Szyba wystawy zagradza drogę – trzeba się przez nią przebić.', pre: [{ who: 'U', t: 'force', when: ['flee', 'hide', 'block'], fail: { cancel: 1, hurt: 3 } }] },
      { n: 'Taksówka', d: 'Parkująca taksówka blokuje drogę.', m: { ...PU(-1), shoot: -1, cut: 1 } },
      { n: 'Morze parasoli', d: 'Neonowe parasole nad zalanym deszczem chodnikiem zasłaniają uciekiniera.', m: { hide: 1 }, pre: [{ who: 'S', t: 'obs', fail: { cancel: 1, stray: 1 } }] },
      { n: 'Śpiewający mnisi', d: 'Grupa rozśpiewanych mnichów zagradza drogę.', pre: [{ who: 'U', t: 'pers', ok: { hide: 1 }, fail: { cancel: 1 } }] },
      { n: 'Patrol policji', d: 'Dwóch uzbrojonych krawężników próbuje zatrzymać pogoń.', m: { ...PU(-1), hide: -1, shoot: -1 }, police: 1 },
      { n: 'Żebrak', d: 'Zapuszczony dziad łapie ścigającego za rękaw i prosi o wsparcie.', pre: [{ who: 'S', t: ['conn', 'force'], fail: { cancel: 1 } }] },
      { n: 'Chłam na ulicy', d: 'Ulicę zawala chłam, o który łatwo się potknąć.', m: { ...PU(-1), block: 1 } },
      { n: 'Otwarta przestrzeń', d: 'Tłum rzednie, pogoń wybiega na otwarty teren.', m: { shoot: 1, hide: -1 } },
      { n: 'Zbiry', d: 'Drogę przecina K6 zbirów szukających guza.', gang: 1, pre: [{ who: 'U', t: 'conn', fail: { cancel: 1, gang: 1 } }] },
      { n: 'Protest', d: 'Protestujący biorą ściganego za kogoś, kogo nienawidzą, odcinają mu drogę, a ścigającemu pomagają.', m: { flee: -1, hide: -1, pursue: 1, cut: 1 } }],
    naziemny: [
      { n: 'Ślepy zaułek', d: 'Droga kończy się ścianą.', auto: ['flee', 'hide', 'block'] },
      { n: 'Holograficzna reklama', d: 'Ogromna holoreklama pochyla się nad jezdnią i zasłania widok.', pre: [{ who: 'drv', t: 'obs', fail: { cancel: 1 } }] },
      { n: 'Ulewa', d: 'Nagła ulewa: mało widać, jezdnia jest śliska.', m: { ...PU(-1), hide: 1 } },
      { n: 'Taksówka', d: 'Parkująca taksówka zajeżdża drogę.', m: { block: 1, ...PU(-1) }, anyFail: { dmg: 3 } },
      { n: 'Przejście dla pieszych', d: 'Zmienia się światło, na jezdnię wchodzi tłum przechodniów.', m: { cut: 1, ...PU(-1), shoot: -1 }, civ: ['cut', 'flee', 'pursue', 'shoot'] },
      { n: 'Radiowóz na sygnale', d: 'Do pościgu dołącza latający radiowóz policji.', m: { ...PU(-1), hide: -1, shoot: -1 }, police: 1 },
      { n: 'Autostrada', d: 'Szeroka, wielopasmowa droga – ruch się przerzedza.', m: { ...PU(1), shoot: 1, hide: -1, block: -1 } },
      { n: 'Dzieci ulicy', d: 'K6 dzieciaków obskakuje wóz ściganego i próbuje urwać części.', kids: 1, pre: [{ who: 'U', t: 'conn', fail: { cancel: 1, dmg: 1 } }] },
      { n: 'Roboty drogowe', d: 'Przed wami roboty drogowe.', m: { hide: 1, block: 1, cut: 1, ...PU(-1), shoot: -1 }, puFail: { dmg: 3 } },
      { n: 'Rowerzyści', d: 'Głośne, rozdzwonione stado rowerzystów – bariera nie do pokonania.', m: { block: 1, ...PU(-1), shoot: -1 }, civ: ['block', 'flee', 'pursue', 'shoot'] },
      { n: 'Automatyczna ciężarówka', d: 'Ogromna automatyczna ciężarówka blokuje ulicę.', m: { cut: 1, ...PU(-1) }, puFail: { dmg: 6 } },
      { n: 'Bardzo wąska uliczka', d: 'Żeby przejechać bez szwanku, trzeba zdać test przed manewrem. Kto odwoła manewr, wyjeżdża powoli i spokojnie, bez testów.', pre: [{ who: 'drv', t: 'drive', careful: 1, fail: { wreck: 1 } }] }],
    powietrzny: [
      { n: 'Sterowiec reklamowy', d: 'Światło i głos ze sterowca reklamowego rozpraszają obu kierowców.', pre: [{ who: 'drv', t: 'obs', fail: { cancel: 1 } }] },
      { n: 'Wyrzut ognia z komina', d: 'Z komina fabryki poniżej bucha w górę ogromny słup ognia.', pre: [{ who: 'drv', t: 'drive', fail: { cancel: 1, dmg: 6 } }] },
      { n: 'Chmura smogu', d: 'Gęstnieje smog – łatwo zgubić przeciwnika z oczu.', m: { hide: 1 }, pre: [{ who: 'S', t: 'obs', fail: { cancel: 1 } }] },
      { n: 'Lot nisko między budynkami', d: 'Z zawrotną prędkością gnacie nisko przez wąskie uliczki.', m: { hide: 1, block: 1, cut: 1, ...PU(-1), shoot: -1 }, puFail: { dmg: 3 } },
      { n: 'Kanion wieżowców', d: 'Kanion między dwoma budynkami, skąpany w neonach reklam.', m: { hide: -1 } },
      { n: 'Radiowóz na sygnale', d: 'Do pościgu dołącza latający radiowóz policji.', m: { ...PU(-1), hide: -1, shoot: -1 }, police: 1 },
      { n: 'Otwarta przestrzeń', d: 'Otwarta przestrzeń między wieżowcami – ruch dużo mniejszy.', m: { ...PU(1), shoot: 1, hide: -1, block: -1 } },
      { n: 'Neonowy billboard', d: 'Drogę zagradza wielka neonowa plansza. Kto zrezygnuje z manewru, omija ją ostrożnie bez testów.', puFail: { crash: 1 } },
      { n: 'Wieżowiec w budowie', d: 'Przed wami szkielet wieżowca w budowie.', m: { hide: 1, block: 1, cut: 1, ...PU(-1), shoot: -1 }, puFail: { dmg: 3 } },
      { n: 'Holograficzna reklama', d: 'Ogromna holoreklama zalewa pole widzenia.', pre: [{ who: 'drv', t: 'obs', fail: { cancel: 1 } }] },
      { n: 'Nagła ulewa', d: 'Ulewa ogranicza widoczność.', m: { hide: 1 } },
      { n: 'Piorun', d: 'Piorun trafia ścigającego albo ściganego (równa szansa) – pojazd traci zasilanie.', bolt: 1 }]
  };

  /* USZKODZENIA POJAZDU (K12) – odpowiednik rany: losuje się po ataku, który przebił pancerz, Kością Ran
     (taran – wg Wytrzymałości taranującego, atak wręcz – zawsze K6, broń – jej kość) */
  const CRIT = [
    { n: 'Rykoszet', f: 'rico', d: 'Atak odbija się od karoserii i trafia inny losowy cel w tej strefie z takimi samymi obrażeniami.' },
    { n: 'Poślizg', f: 'skid', d: 'Kierowca od razu testuje PROWADZENIE (to nie akcja); porażka – traci następną turę: żadnych ruchów, akcji ani manewrów.' },
    { n: 'Rozbita szyba', f: 'glass', d: 'Przednia szyba zniszczona: ZWROTNOŚĆ spada o jeden poziom (najniżej D).' },
    { n: 'Kierowca trafiony', f: 'driver', d: 'Atak trafia kierowcę: tyle obrażeń, ile dostał pojazd, i rana.' },
    { n: 'Pasażer trafiony', f: 'pass', d: 'Atak trafia losowego pasażera: tyle obrażeń, ile dostał pojazd, i rana. Bez pasażerów – przerzut.' },
    { n: 'Zniszczona opona / dysza', f: 'tire', d: 'Wszystkie testy PROWADZENIA są utrudnione.' },
    { n: 'Utrata kontroli', f: 'spin', d: 'Kierowca od razu testuje PROWADZENIE (to nie akcja); porażka – kraksa: pojazd Rozbity, każdy na pokładzie K3 obrażeń + 1 za każdą strefę wysokości upadku (zmniejsza Pancerz i test SPRAWNOŚCI).' },
    { n: 'Pożar paliwa', f: 'fire', d: 'Pojazd płonie: ogień o Intensywności C razi wehikuł i wszystkich na pokładzie (co rundę, aż ogień zgaśnie).' },
    { n: 'Uszkodzenie broni', f: 'arms', d: 'Losowa zamontowana broń przestaje działać. Pojazd nieuzbrojony – przerzut.' },
    { n: 'Brutalne zderzenie', f: 'crash', d: 'Pojazd o coś uderza: automatycznie Rozbity, każdy na pokładzie K6 obrażeń + 1 za każdą strefę wysokości upadku (zmniejsza Pancerz i test SPRAWNOŚCI).' },
    { n: 'Uszkodzenie silnika', f: 'stall', d: 'Silnik gaśnie, pojazd staje. Spinnerem da się wylądować, schodząc o jedną strefę wysokości na rundę.' },
    { n: 'Eksplozja', f: 'boom', d: 'Kula ognia: wybuch o Sile Rażenia B obejmuje wszystkich na pokładzie, pojazd zniszczony – nie da się go naprawić.' }];
  const CRITST = { glass: '🪟 rozbita szyba (Zwrotność −1)', tire: '🛞 opona / dysza (Prowadzenie utrudnione)', fire: '🔥 pożar (Intensywność C)', arms: '🔇 broń nie działa', stall: '🛑 silnik zgasł', skip: '🌀 poślizg – traci turę', boom: '💀 zniszczony' };
  /* Kość Ran taranu: Wytrzymałość zaokrąglona w górę do najbliższej kości, najwyżej K12 */
  const hullDie = hp => hp <= 6 ? 6 : hp <= 8 ? 8 : hp <= 10 ? 10 : 12;
  const critDie = hullDie;

  async function critCore(s, die, base, why, c) {
    let v = 0, k = null;
    for (let i = 0; i < 20; i++) {
      v = Math.max(1, Math.min(die, await c.io.d(die))); k = CRIT[v - 1];
      if (k.f === 'pass' && !(c.io.pas && c.io.pas(s) > 1)) { c.line(`${SN[s]}: K${die} = ${v} – pasażer trafiony, ale w pojeździe nie ma pasażerów – przerzut.`, '', s); continue; }
      if (k.f === 'arms' && !(c.io.armed && c.io.armed(s))) { c.line(`${SN[s]}: K${die} = ${v} – uszkodzenie broni, ale pojazd jest nieuzbrojony – przerzut.`, '', s); continue; }
      break;
    }
    c.line(`💥 Uszkodzenie – ${SN[s].toLowerCase()} (${why}, K${die} = ${v}): ${k.n}. ${k.d}`, 'bad', s);
    const alt = c.alt(s);
    const wreck = (w, extra) => ({ why: `${SN[s]}: ${w}`, win: other(s), wreck: s, ...(extra || {}) });
    switch (k.f) {
      case 'rico': c.line(`Rykoszet: MG wskazuje inny losowy cel w tej strefie – dostaje ${base} obrażeń.`, '', s); break;
      case 'skid': { const r = await c.io.roll(s, 'drive', 0, 'Poślizg'); if (r.s) c.line(`${SN[s]}: kierowca opanowuje poślizg (${r.s} s.).`, 'ok', s); else { c.cr[s].skip = 1; c.line(`${SN[s]}: poślizg – traci następną turę.`, 'bad', s); } break; }
      case 'glass': c.cr[s].glass = 1; break;
      case 'driver': c.ppl.push({ s, who: 'driver', n: base, wound: 1, why: 'kierowca trafiony' }); break;
      case 'pass': c.ppl.push({ s, who: 'one', n: base, wound: 1, why: 'pasażer trafiony' }); break;
      case 'tire': c.cr[s].tire = 1; break;
      case 'spin': { const r = await c.io.roll(s, 'drive', 0, 'Utrata kontroli'); if (r.s) { c.line(`${SN[s]}: kierowca odzyskuje panowanie (${r.s} s.).`, 'ok', s); break; }
        c.ppl.push({ s, who: 'all', die: 3, plus: alt, fall: 1, crash: 1, why: 'kraksa' }); return wreck('utrata kontroli – kraksa, pojazd Rozbity'); }
      case 'fire': c.cr[s].fire = 1; break;
      case 'arms': c.cr[s].arms = 1; break;
      case 'crash': c.ppl.push({ s, who: 'all', die: 6, plus: alt, fall: 1, crash: 1, why: 'brutalne zderzenie' }); return wreck('brutalne zderzenie – pojazd Rozbity');
      case 'stall': c.cr[s].stall = 1; return { why: `${SN[s]}: uszkodzenie silnika – pojazd staje${c.air ? ' (spinner ląduje, schodząc o jedną strefę na rundę)' : ''}`, win: other(s), stall: s };
      case 'boom': c.cr[s].boom = 1; c.ppl.push({ s, who: 'all', pool: 'B', crash: 1, why: 'eksplozja (Siła Rażenia B)' }); return wreck('eksplozja – pojazd zniszczony', { boom: 1 });
    }
    return null;
  }
  const crOf = st => ({ U: { ...((st.sides && st.sides.U && st.sides.U.cr) || {}) }, S: { ...((st.sides && st.sides.S && st.sides.S.cr) || {}) } });
  const altOf = st => s => st.kind === 'powietrzny' ? Math.max(0, +((st.sides && st.sides[s] && st.sides[s].alt) || 0)) : 0;
  const KINDS = { pieszy: 'Pieszy', naziemny: 'Pojazdy naziemne', powietrzny: 'Powietrzny (spinnery, AV)' };
  const KEY = { pu: { U: 'flee', S: 'pursue' } };
  const mk = (s, m) => m === 'pu' ? KEY.pu[s] : m;
  const other = s => s === 'U' ? 'S' : 'U';
  const SN = { U: 'Ścigany', S: 'Ścigający' };

  /* rozstrzygnięcie rundy. st – stan pościgu, picks – {U:{m,po,pass,push}, S:{...}},
     io – {roll(side,test,mod,label,opt), d(n), pool(level), veh(side), cop(side), hp(side), armorRoll(side), pas(side), armed(side)} */
  async function resolve0(st, picks, io) {
    const ob = st.obs ? OBST[st.kind]?.[st.obs - 1] : null;
    const L = [], line = (t, c, s) => L.push({ t, c: c || '', s: s || '' });
    let d = st.dist, end = null, swap = false, ambush = false;
    const dmg = { U: 0, S: 0 }, hurt = { U: 0, S: 0 };
    const man = {}, cancel = {}, extra = { U: {}, S: {} };
    let copOff = false;
    const ppl = [], cr = crOf(st), air = st.kind === 'powietrzny', alt = altOf(st);
    const out = () => ({ dist: d, lines: L, end, dmg, hurt, swap, man, ambush, ppl, cr });
    for (const s of ['U', 'S']) {
      const p = picks[s] || {};
      man[s] = p.pass ? 'pass' : (MAN[p.m] && MAN[p.m].who.includes(s) ? p.m : 'pass');
      cancel[s] = man[s] === 'pass' || man[s] === 'stop';
      line(`${SN[s]}: ${MAN[man[s]].ic} ${MAN[man[s]].n}${s === 'S' && man[s] === 'pu' ? ' (' + PO[picks.S?.po || 'atak'] + ')' : ''}${p.pass ? ' – odwołany' : !picks[s] ? ' – brak wyboru' : ''}${p.push && !p.pass ? ' · forsuje' : ''}`, 'pick', s);
      if (cr[s].skip) { cr[s].skip = 0; if (!cancel[s]) { cancel[s] = true; line(`${SN[s]}: po poślizgu traci tę turę.`, 'bad', s); } }
      if (cr[s].stall && io.veh(s) && !cancel[s] && man[s] !== 'shoot' && man[s] !== 'other') { cancel[s] = true; line(`${SN[s]}: silnik zgasł – pojazd się nie porusza.`, 'bad', s); }
    }
    /* na początku rundy ścigany może przerwać pościg i się bronić */
    if (man.U === 'stop') { line('Ścigany staje i się broni – koniec pościgu, ciągniecie inicjatywę i zaczyna się walka.', 'ok', 'U'); end = { why: 'Ścigany zatrzymał się i broni – zaczyna się walka', fight: 1 }; return out(); }
    const critHit = async (s, die, base, why) => { const e = await critCore(s, die, base, why, { io, line, ppl, cr, air, alt }); if (e && !end) end = e; };
    if (man.U === 'hide' && d < 2) { cancel.U = true; line('Kryj się – tylko gdy dystans jest większy niż Bliski. Manewr przepada.', 'bad', 'U'); }
    const R = async (s, t, mod, label, opt) => io.roll(s, t, mod, label, opt);

    if (ob) {
      if (ob.police) for (const s of ['U', 'S']) if (!copOff && io.cop(s)) {
        const r = await R(s, 'conn', 0, 'Odesłanie policji (Kontakty)');
        if (r.s) { copOff = true; line(`${SN[s]}: glina odsyła policję (${r.s} s.) – przeszkoda nie działa.`, 'ok', s); }
        else line(`${SN[s]}: policja nie słucha (0 s.).`, 'bad', s);
      }
      if (ob.gang) line(`Zbiry: ${await io.d(6)}.`, '', '');
      if (ob.kids) line(`Dzieciaki na wozie ściganego: ${await io.d(6)}.`, '', '');
      if (ob.bolt) {
        const s = (await io.d(6)) <= 3 ? 'U' : 'S';
        cancel[s] = true;
        const r = await R(s, 'tech', 0, 'Piorun – uruchomienie systemu (Technika)');
        if (r.s) line(`Piorun trafia: ${SN[s].toLowerCase()}. System rusza (${r.s} s.), ale manewr kończy się fiaskiem.`, 'bad', s);
        else { line(`Piorun trafia: ${SN[s].toLowerCase()}. System nie rusza – katastrofa!`, 'bad', s); end = { why: `${SN[s]}: piorun – katastrofa, pojazd Rozbity`, win: other(s), wreck: s }; }
      }
      for (const a of ob.auto || []) if (mk('U', man.U) === a && !cancel.U) { cancel.U = true; line(`${ob.n}: manewr ściganego automatycznie się nie udaje.`, 'bad', 'U'); }
      for (const p of ob.pre || []) {
        if (end) break;
        const sides = p.who === 'drv' ? ['U', 'S'].filter(s => io.veh(s)) : [p.who];
        for (const s of sides) {
          if (p.when && !p.when.includes(mk(s, man[s]))) continue;
          if (p.careful && cancel[s]) { line(`${SN[s]}: bez manewru – wyjeżdża powoli i spokojnie, bez testu.`, '', s); continue; }
          if (cancel[s] && !(p.fail.dmg || p.fail.hurt || p.fail.wreck)) continue;
          const r = await R(s, p.t, 0, ob.n + ' (nie wymaga akcji)');
          if (r.s) {
            if (p.ok?.hide) extra[s].hide = 1;
            line(`${SN[s]}: ${ob.n} – udany test (${r.s} s.)${p.ok?.hide ? ', Kryj się ułatwione' : ''}${ob.gang ? ' – zbiry biorą na cel ścigającego' : ''}${ob.kids ? ' – dzieciaki biorą się za ścigającego' : ''}.`, 'ok', s);
          } else {
            const f = p.fail, bits = [];
            if (f.cancel) { if (!cancel[s]) { cancel[s] = true; bits.push('manewr automatycznie się nie udaje'); } }
            if (f.stray && man[s] === 'shoot') bits.push('strzał trafia osobę postronną');
            if (f.gang) bits.push('jeden zbir atakuje ściganego wręcz (MG)');
            if (f.hurt) { const n = Math.ceil((await io.d(6)) / 2); hurt[s] += n; bits.push(`K3 = ${n} obrażeń`); }
            if (f.dmg) { const n = f.dmg === 1 ? 1 : f.dmg === 3 ? Math.ceil((await io.d(6)) / 2) : await io.d(6); dmg[s] += n; bits.push(`pojazd −${n}`); }
            if (f.wreck) { bits.push('pojazd Rozbity, koniec pościgu'); end = end || { why: `${SN[s]}: ${ob.n.toLowerCase()} – pojazd Rozbity`, win: other(s), wreck: s }; }
            line(`${SN[s]}: ${ob.n} – porażka: ${bits.join(', ') || 'bez skutku'}.`, 'bad', s);
          }
          if (end) break;
        }
      }
    }
    if (end) return out();

    /* modyfikator testu: przeszkoda + dystans + teren; ułatwienie i utrudnienie się znoszą, nie sumują */
    const modOf = (s, key) => {
      let up = 0, dn = 0;
      const om = (!copOff && ob && ob.m && ob.m[key]) || 0;
      if (om > 0) up = 1; if (om < 0) dn = 1;
      if (extra[s][key]) up = 1;
      if (key === 'hide') { if (d === 2) dn = 1; if (d >= 4) up = 1; }
      if (key === 'cut' && d >= 3) dn = 1;
      if (key === 'pursue' && st.open && io.veh('S') && !io.veh('U')) up = 1;
      return up - dn;
    };
    const tag = v => v > 0 ? ' (ułatwienie)' : v < 0 ? ' (utrudnienie)' : '';
    const failed = async (s, key, r) => {
      if (!ob || r.s || copOff) return;
      if (ob.civ && ob.civ.includes(key)) line(`${SN[s]}: porażka manewru – szkody wśród postronnych.`, 'bad', s);
      if (ob.anyFail && io.veh(s)) { const n = Math.ceil((await io.d(6)) / 2); dmg[s] += n; line(`${SN[s]}: ${ob.n} – porażka manewru, K3 = ${n} obrażeń dla pojazdu.`, 'bad', s); }
      if (ob.puFail && (key === 'flee' || key === 'pursue')) {
        if (ob.puFail.crash) { end = { why: `${SN[s]}: uderza w ${ob.n.toLowerCase()} – koniec pościgu`, win: other(s), crash: s }; line(`${SN[s]}: ${ob.n} – nieudany test Goń/Uciekaj, uderzenie i koniec pościgu.`, 'bad', s); }
        else if (io.veh(s)) { const x = await io.d(6), n = ob.puFail.dmg === 3 ? Math.ceil(x / 2) : x; dmg[s] += n; line(`${SN[s]}: ${ob.n} – nieudany test Goń/Uciekaj, ${ob.puFail.dmg === 3 ? 'K3' : 'K6'} = ${n} obrażeń dla pojazdu.`, 'bad', s); }
      }
    };
    const police = s => { if (ob && ob.police && !copOff) line(`Policja ostrzeliwuje ${s === 'U' ? 'ściganego' : 'ścigającego'}!`, 'bad', s); };
    const ram = async () => {
      const veh = io.veh('S'), r = await R('S', 'melee', 0, veh ? 'Taranowanie (test prosty)' : 'Atak wręcz (test prosty)');
      if (!r.s) return line(`Ścigający jest Obok, ale ${veh ? 'taran chybia' : 'atak chybia'}.`, 'bad', 'S');
      if (!veh) return line(`Atak wręcz trafia (${r.s} s.) – obrażenia według broni${io.veh('U') ? '; uszkodzenie pojazdu losuje się K6 (💥 trafienie)' : ''}.`, 'ok', 'S');
      const hp = io.hp('S') || 6, base = Math.ceil(hp / 2), n = base + (r.s - 1), die = hullDie(hp);
      if (io.veh('U')) {
        const ar = io.armorRoll ? await io.armorRoll('U') : 0, dd = Math.max(0, n - ar);
        dmg.U += dd; line(`Taran trafia (${r.s} s.): ${n} obrażeń (połowa Wytrzymałości ${base}${r.s > 1 ? ` + ${r.s - 1}` : ''}) − Pancerz ${ar} = pojazd ściganego −${dd}.`, 'ok', 'S');
        if (dd > 0) await critHit('U', die, dd, 'taran');
      } else { hurt.U += n; line(`Taran trafia pieszego (${r.s} s.): ${n} obrażeń tłuczonych, Kość Ran K${die} (rana – MG).`, 'ok', 'S'); }
    };

    /* 1. manewr ściganego */
    let blockOn = false;
    const P = s => ({ push: !!(picks[s] && picks[s].push) });
    if (cancel.U) { if (man.U !== 'pass') line('Ścigany: manewr się nie udaje.', 'bad', 'U'); }
    else if (man.U === 'pu') {
      const v = modOf('U', 'flee'), r = await R('U', 'mob', v, 'Uciekaj', P('U'));
      d += r.s; line(`Ścigany: Uciekaj${tag(v)} – ${r.s} s., dystans ${r.s ? '+' + r.s : 'bez zmian'}.`, r.s ? 'ok' : 'bad', 'U');
      await failed('U', 'flee', r);
    } else if (man.U === 'hide') {
      const v = modOf('U', 'hide'), r = await R('U', 'stealth', v, 'Kryj się', P('U')), o = await R('S', 'obs', 0, 'Obserwacja przeciw Kryj się');
      if (r.s > o.s) { ambush = true; end = { why: 'Ścigany się ukrył', win: 'U', hide: 1 }; line(`Ścigany: Kryj się${tag(v)} ${r.s} s. przeciw ${o.s} s. – wygrywa: koniec pościgu albo atak z zaskoczenia na wybranym dystansie.`, 'ok', 'U'); }
      else line(`Ścigany: Kryj się${tag(v)} ${r.s} s. przeciw ${o.s} s. – ścigający go widzi.`, 'bad', 'U');
      await failed('U', 'hide', r);
    } else if (man.U === 'block') {
      const v = modOf('U', 'block'), r = await R('U', 'force', v, 'Blokuj drogę', P('U'));
      if (r.s) { d += 1; blockOn = true; line(`Ścigany: Blokuj drogę${tag(v)} – sukces, dystans +1; ścigający musi zdać Impet [Prowadzenie].`, 'ok', 'U'); }
      else line(`Ścigany: Blokuj drogę${tag(v)} – porażka.`, 'bad', 'U');
      await failed('U', 'block', r);
    } else if (man.U === 'shoot') {
      const v = modOf('U', 'shoot'), r = await R('U', 'shoot', v, 'Strzelaj', P('U'));
      line(`Ścigany strzela${tag(v)}: ${r.s ? r.s + ' s. – trafienie, obrażenia według broni' : 'pudło'}.`, r.s ? 'ok' : 'bad', 'U');
      police('U'); await failed('U', 'shoot', r);
    } else if (man.U === 'other') line('Ścigany: inne – test i skutek ustala MG.', '', 'U');
    if (end) return out();

    /* 2. manewr ścigającego */
    if (blockOn && !cancel.S) {
      const r = await R('S', 'force', 0, 'Impet [Prowadzenie] przeciw blokadzie');
      if (!r.s) { cancel.S = true; line('Ścigający nie zdaje testu – jego manewr się nie udaje.', 'bad', 'S'); }
      else line(`Ścigający przebija się (${r.s} s.).`, 'ok', 'S');
    }
    let cutWin = false;
    if (cancel.S) { if (man.S !== 'pass' && !blockOn) line('Ścigający: manewr się nie udaje.', 'bad', 'S'); }
    else if (man.S === 'pu') {
      const v = modOf('S', 'pursue'), r = await R('S', 'mob', v, 'Goń', P('S'));
      d -= r.s; line(`Ścigający: Goń${tag(v)} – ${r.s} s., dystans ${r.s ? '−' + r.s : 'bez zmian'}.`, r.s ? 'ok' : 'bad', 'S');
      await failed('S', 'pursue', r);
    } else if (man.S === 'cut') {
      const v = modOf('S', 'cut'), r = await R('S', 'mob', v, 'Przetnij drogę', P('S')), o = await R('U', 'mob', 0, 'Sprawność [Prowadzenie] przeciw Przetnij drogę');
      if (r.s > o.s) { d = 0; cutWin = true; line(`Ścigający: Przetnij drogę${tag(v)} ${r.s} s. przeciw ${o.s} s. – jest Obok.`, 'ok', 'S'); }
      else if (d >= 4) { end = { why: 'Przetnij drogę przy Bardzo dalekim się nie udało – koniec pościgu', win: 'U' }; line(`Ścigający: Przetnij drogę${tag(v)} ${r.s} s. przeciw ${o.s} s. – dystans już był Bardzo daleki, pościg się kończy.`, 'bad', 'S'); }
      else { d = 4; line(`Ścigający: Przetnij drogę${tag(v)} ${r.s} s. przeciw ${o.s} s. – dystans rośnie do Bardzo dalekiego.`, 'bad', 'S'); }
      await failed('S', 'cut', r);
    } else if (man.S === 'shoot') {
      const v = modOf('S', 'shoot'), r = await R('S', 'shoot', v, 'Strzelaj', P('S'));
      line(`Ścigający strzela${tag(v)}: ${r.s ? r.s + ' s. – trafienie, obrażenia według broni' : 'pudło'}.`, r.s ? 'ok' : 'bad', 'S');
      police('S'); await failed('S', 'shoot', r);
    } else if (man.S === 'other') line('Ścigający: inne – test i skutek ustala MG.', '', 'S');
    if (end) return out();

    /* 3. po obu manewrach */
    if (d > 4) { end = { why: 'Po obu manewrach dystans przekroczył Bardzo daleki – ścigany ucieka', win: 'U' }; return out(); }
    if (d <= 0) {
      const over = -d, po = picks.S?.po || 'atak';
      d = 0;
      if (po === 'atak') await ram();
      else if (po === 'wyprzedź' && over > 0) { swap = true; d = over; line(`Ścigający wyprzedza i sam staje się ściganym – nowy dystans: ${distName(over)}.`, 'ok', 'S'); }
      else line('Ścigający jest Obok i trzyma się celu.', 'ok', 'S');
    }
    /* strzelanie z pojazdów: pasażerowie strzelają zaraz po manewrze kierowcy */
    for (const s of ['U', 'S']) if (io.veh(s) && (io.pas ? io.pas(s) > 1 : false)) line(`${SN[s]}: pasażerowie mogą teraz strzelać (⚔ w karcie)${man[s] === 'shoot' ? ' bez utrudnień' : ' z utrudnieniem – kierowca nie wybrał Strzelaj'}. Obsługa broni pojazdu i system prowadzenia ognia strzelają bez utrudnień.`, '', s);
    return out();
  }

  /* upadek rozbitego spinnera: K3 + 1 za strefę wysokości (zmniejsza Pancerz i test SPRAWNOŚCI) */
  const fallOf = (st, s) => ({ s, who: 'all', die: 3, plus: altOf(st)(s), fall: 1, crash: 1, why: 'upadek rozbitego spinnera' });
  /* po rundzie: pożar, uszkodzenia sumują się z wcześniejszymi – tyle albo więcej niż Wytrzymałość to pojazd Rozbity */
  async function resolve(st, picks, io) {
    const r = await resolve0(st, picks, io), air = st.kind === 'powietrzny';
    for (const s of ['U', 'S']) if (r.cr[s].fire && io.veh(s) && !(r.end && r.end.wreck === s)) {
      const n = io.pool ? await io.pool('C') : 1;
      r.dmg[s] += n; r.ppl.push({ s, who: 'all', pool: 'C', why: 'pożar (Intensywność C)' });
      r.lines.push({ t: `${SN[s]}: pożar o Intensywności C – pojazd −${n}, każdy na pokładzie też obrywa.`, c: 'bad', s });
    }
    for (const s of ['U', 'S']) {
      const hp = io.veh(s) ? io.hp(s) : 0, tot = ((st.sides && st.sides[s] && st.sides[s].dmg) || 0) + r.dmg[s];
      if (hp && r.dmg[s] && tot >= hp && !(r.end && r.end.wreck === s)) {
        if (!r.end || !r.end.wreck) r.end = { why: `${SN[s]}: pojazd Rozbity (${tot}/${hp}) – pora wysiąść i iść pieszo`, win: other(s), wreck: s };
        r.lines.push({ t: `${SN[s]}: pojazd Rozbity – bezużyteczny wrak.`, c: 'bad', s });
        if (air && !r.ppl.some(e => e.s === s && e.crash)) r.ppl.push(fallOf(st, s));
      }
    }
    return r;
  }
  /* trafienie pojazdu atakiem (np. ostrzał z karty postaci): obrażenia przed pancerzem, Kość Ran (0 = bez) */
  async function vehHit(st, s, raw, die, io) {
    const L = [], line = (t, c, x) => L.push({ t, c: c || '', s: x || '' }), ppl = [], cr = crOf(st), dmg = { U: 0, S: 0 };
    const ar = io.armorRoll ? await io.armorRoll(s) : 0, n = Math.max(0, raw - ar);
    dmg[s] = n; line(`${SN[s]}: trafienie ${raw} − Pancerz ${ar} = pojazd −${n}.`, n ? 'bad' : 'ok', s);
    let end = die && n > 0 ? await critCore(s, die, n, 'trafienie', { io, line, ppl, cr, air: st.kind === 'powietrzny', alt: altOf(st) }) : null;
    const hp = io.hp(s), tot = ((st.sides && st.sides[s] && st.sides[s].dmg) || 0) + n;
    if (!end && hp && n && tot >= hp) {
      end = { why: `${SN[s]}: pojazd Rozbity (${tot}/${hp})`, win: other(s), wreck: s }; line(`${SN[s]}: pojazd Rozbity – bezużyteczny wrak.`, 'bad', s);
      if (st.kind === 'powietrzny') ppl.push(fallOf(st, s));
    }
    return { lines: L, ppl, cr, end, dmg, hurt: { U: 0, S: 0 }, n };
  }
  /* opis skutków przeszkody – generowany z danych, żeby tekst zawsze zgadzał się z tym, co liczy silnik */
  const MK = { flee: 'Uciekaj', pursue: 'Goń', hide: 'Kryj się', block: 'Blokuj drogę', cut: 'Przetnij drogę', shoot: 'Strzelaj' };
  const WHO = { U: 'ścigany', S: 'ścigający', drv: 'każdy kierowca' };
  const cap = t => t.charAt(0).toUpperCase() + t.slice(1);
  function obsTxt(o) {
    if (!o) return '';
    const b = [], m = o.m || {}, plus = [], minus = [];
    const pu = m.flee !== undefined && m.flee === m.pursue ? m.flee : null;
    for (const k of Object.keys(m)) { if (pu !== null && (k === 'flee' || k === 'pursue')) continue; (m[k] > 0 ? plus : minus).push(MK[k]); }
    if (pu !== null) (pu > 0 ? plus : minus).unshift('Goń/Uciekaj');
    if (plus.length) b.push('Ułatwione: ' + plus.join(', '));
    if (minus.length) b.push('Utrudnione: ' + minus.join(', '));
    if (o.auto) b.push('Jeśli ścigany wybrał Uciekaj, Kryj się albo Blokuj drogę – manewr automatycznie się nie udaje');
    for (const p of o.pre || []) {
      const t = (Array.isArray(p.t) ? p.t : [p.t]).map(x => TEST[x].n).join(' albo '), f = p.fail, fb = [];
      if (f.cancel) fb.push('manewr automatycznie się nie udaje');
      if (f.stray) fb.push('jeśli to było Strzelaj – trafiona osoba postronna');
      if (f.gang) fb.push('jeden zbir atakuje go wręcz');
      if (f.hurt) fb.push('K3 obrażeń');
      if (f.dmg) fb.push(f.dmg === 1 ? 'pojazd 1 obrażenie' : 'pojazd K' + f.dmg + ' obrażeń');
      if (f.wreck) fb.push('pojazd Rozbity i koniec pościgu');
      b.push(`${cap(WHO[p.who])}${p.when ? ' (gdy wybrał Uciekaj, Kryj się albo Blokuj drogę)' : ''} testuje ${t} (nie wymaga akcji); porażka: ${fb.join(', ')}${p.ok && p.ok.hide ? '; sukces: Kryj się ułatwione' : ''}${p.careful ? '. Kto odwoła manewr, wyjeżdża powoli bez testów' : ''}`);
    }
    if (o.puFail) b.push(o.puFail.crash ? 'Nieudany test Goń/Uciekaj: uderzenie w przeszkodę i koniec pościgu (kto zrezygnuje z manewru, omija ją bez testów)' : 'Nieudany test Goń/Uciekaj: K' + o.puFail.dmg + ' obrażeń dla pojazdu');
    if (o.anyFail) b.push('Porażka manewru: K3 obrażeń dla pojazdu');
    if (o.civ) b.push('Porażka w teście ' + o.civ.map(k => k === 'flee' || k === 'pursue' ? 'Goń/Uciekaj' : MK[k]).filter((x, i, a) => a.indexOf(x) === i).join(' / ') + ': krzywda osób postronnych');
    if (o.police) b.push('Kto strzela, tego ostrzeliwuje policja. Glina może odesłać patrol testem Kontaktów (nie wymaga akcji) – przeszkoda przestaje działać');
    if (o.gang) b.push('Ścigany testuje Kontakty, żeby ich minąć; sukces: banda bierze na cel ścigającego');
    if (o.kids) b.push('Sukces: ulicznicy biorą się za ścigającego');
    if (o.bolt) b.push('Kierowca trafionego pojazdu testuje Technikę: porażka – katastrofa (pojazd Rozbity); nawet przy sukcesie jego manewr kończy się fiaskiem');
    return b.join('. ') + (b.length ? '.' : '');
  }

  root.POSCIG = { DIST, distName, MAN, PO, TEST, OBST, KINDS, SN, resolve, obsTxt, CRIT, CRITST, critDie, hullDie, vehHit };
})(typeof window !== 'undefined' ? window : globalThis);
