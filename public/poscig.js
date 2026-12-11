'use strict';
/* ---------- Pościgi: silnik zasad (bez interfejsu) ----------
   Mechanika na wzór pościgów z Blade Runner RPG (Free League), opracowana własnymi słowami
   i przeniesiona do Miasta Nocy: dwie strony (uciekający U, ścigający S), dystans jako liczba,
   tajny wybór manewru, przeszkoda K12 z tabeli pieszej / naziemnej / powietrznej.
   Rzuty robi aplikacja (io.roll) – tu jest tylko logika, dzięki temu da się ją testować w Node. */
(function (root) {
  const DIST = [
    ['Zwarcie', 'bezpośredni kontakt'],
    ['Blisko', 'kilka metrów'],
    ['Średnio', 'do 25 m'],
    ['Daleko', 'do ok. 100 m'],
    ['Bardzo daleko', 'do ok. 1 km']];
  const distName = d => d > 4 ? 'Poza zasięgiem' : d < 0 ? DIST[0][0] : DIST[d][0];

  const MAN = {
    pu: { n: 'Pościg / ucieczka', ic: '🏃', who: 'US', d: 'Każdy sukces zmienia dystans o 1 – uciekający oddala się, ścigający dogania. Dogonienie (zwarcie) daje od razu atak wręcz albo taran.' },
    hide: { n: 'Ukrycie', ic: '🫥', who: 'U', min: 2, d: 'Od dystansu „Średnio”. Skradanie (w pojeździe – Kierowanie) przeciw Percepcji ścigającego. Wygrana kończy pościg.' },
    block: { n: 'Blokowanie', ic: '🚧', who: 'U', d: 'Rzucasz coś pod nogi / zajeżdżasz drogę. Sukces: dystans +1, a ścigający musi zdać test, żeby w ogóle wykonać swój manewr.' },
    cut: { n: 'Odcięcie drogi', ic: '↪️', who: 'S', d: 'Skrót. Test przeciwstawny ruchu. Wygrana: zwarcie i atak. Remis albo porażka: dystans „Bardzo daleko”, a gdy już był – cel ucieka.' },
    shoot: { n: 'Zatrzymaj się i strzelaj', ic: '🔫', who: 'US', d: 'Zwykły strzał (Refleks + Strzelanie). Dystans się nie zmienia.' },
    other: { n: 'Inny manewr', ic: '✳️', who: 'US', d: 'Coś innego: telefon, przeładowanie, hakowanie, rzut granatem… Test i skutek ustala MG. Dystans się nie zmienia.' },
    pass: { n: 'Bez manewru', ic: '⏸', who: 'US', d: 'Strona rezygnuje z manewru w tej rundzie.' }
  };
  const PO = { atak: 'po dogonieniu atakuję', trzymaj: 'po dogonieniu trzymam się celu', 'wyprzedź': 'po dogonieniu wyprzedzam (zamiana ról)' };

  /* testy: [cecha, umiejętność] pieszo / w pojeździe */
  const TEST = {
    mob: { n: 'ruch', f: ['Cialo', 'Szybkość'], v: ['Refleks', 'Kierowanie'] },
    force: { n: 'siła', f: ['Cialo', 'Impet'], v: ['Refleks', 'Kierowanie'] },
    stealth: { n: 'skradanie', f: ['Refleks', 'Sprawność'], v: ['Refleks', 'Kierowanie'] },
    obs: { n: 'spostrzegawczość', f: ['Umysl', 'Percepcja'], v: ['Umysl', 'Percepcja'] },
    conn: { n: 'gadka / kontakty', f: ['Psyche', 'Charyzma'], v: ['Psyche', 'Charyzma'] },
    tech: { n: 'technika', f: ['Umysl', 'Technika'], v: ['Umysl', 'Technika'] },
    shoot: { n: 'strzelanie', f: ['Refleks', 'Strzelanie'], v: ['Refleks', 'Strzelanie'] },
    melee: { n: 'atak wręcz', f: ['Refleks', 'Walka Wręcz'], v: ['Refleks', 'Kierowanie'] },
    drive: { n: 'kierowanie', f: ['Refleks', 'Kierowanie'], v: ['Refleks', 'Kierowanie'] }
  };

  /* przeszkody: m = modyfikatory (+1 ułatwienie, −1 utrudnienie) dla: flee (ucieczka), pursue (pościg), hide, block, cut, shoot.
     auto – manewry uciekającego, które z miejsca zawodzą; pre – testy przed manewrami (nie kosztują manewru);
     puFail – skutek nieudanego (0 sukcesów) pościgu/ucieczki; police – patrol; open – otwarty teren (pojazd szybszy od pieszego). */
  const PU = (v) => ({ flee: v, pursue: v });
  const OBST = {
    pieszy: [
      { n: 'Ślepa uliczka', d: 'Zaułek kończy się ścianą z klimatyzatorami.', auto: ['flee', 'hide', 'block'] },
      { n: 'Czerwone światło', d: 'Sznur aut i tłum na przejściu.', m: { ...PU(-1), hide: 1, shoot: -1 } },
      { n: 'Witryna', d: 'Szyba sklepu z holoreklamą stoi na drodze.', pre: [{ who: 'U', t: 'force', when: ['flee', 'hide', 'block'], fail: { cancel: 1, hurt: 3 } }] },
      { n: 'Taksówka', d: 'Automatyczna taksówka hamuje w poprzek chodnika.', m: { cut: 1, ...PU(-1), shoot: -1 } },
      { n: 'Parasole', d: 'Ulewa, las parasoli i neonów.', m: { hide: 1 }, pre: [{ who: 'S', t: 'obs', fail: { cancel: 1 } }], miss: 1 },
      { n: 'Procesja', d: 'Mnisi z Japantown idą środkiem ulicy.', pre: [{ who: 'U', t: 'conn', ok: { hide: 1 }, fail: { cancel: 1 } }] },
      { n: 'Patrol NCPD', d: 'Dwóch krawężników przy wózku z ramenem.', m: { ...PU(-1), hide: -1, shoot: -1 }, police: 1 },
      { n: 'Żebrak', d: 'Ktoś łapie ścigającego za rękaw i nie puszcza.', pre: [{ who: 'S', t: ['conn', 'force'], fail: { cancel: 1 } }] },
      { n: 'Śmieci i gruz', d: 'Sterty worków, kartony, rozbity dron dostawczy.', m: { ...PU(-1), block: 1 } },
      { n: 'Otwarty teren', d: 'Pusty plac pod estakadą.', m: { shoot: 1, hide: -1 }, open: 1 },
      { n: 'Gang', d: 'Grupka z lokalnego gangu blokuje przejście.', gang: 1, pre: [{ who: 'U', t: 'conn', fail: { cancel: 1 } }] },
      { n: 'Demonstracja', d: 'Protest przeciw wszczepom – tłum, transparenty, megafony.', m: { flee: -1, hide: -1, pursue: 1, cut: 1 } }],
    naziemny: [
      { n: 'Ślepa uliczka', d: 'Brama zamknięta, za nią tylko kontenery.', auto: ['flee', 'hide', 'block'] },
      { n: 'Holoreklama', d: 'Wielki hologram wyskakuje nad jezdnią.', pre: [{ who: 'drv', t: 'obs', fail: { cancel: 1 } }] },
      { n: 'Ulewa', d: 'Kwaśny deszcz, wycieraczki nie nadążają.', m: { ...PU(-1), hide: 1 } },
      { n: 'Taksówka', d: 'Autonomiczna taksówka zmienia pas bez kierunkowskazu.', m: { block: 1, ...PU(-1) }, puFail: { dmg: 3 } },
      { n: 'Przejście dla pieszych', d: 'Zielone światło, tłum wchodzi na pasy.', m: { cut: 1, ...PU(-1), shoot: -1 }, coll: 1 },
      { n: 'Patrol NCPD (AV)', d: 'Policyjny AV wisi nad skrzyżowaniem.', m: { ...PU(-1), hide: -1, shoot: -1 }, police: 1 },
      { n: 'Autostrada', d: 'Szeroka, pusta jezdnia – gaz do dechy.', m: { ...PU(1), shoot: 1, hide: -1, block: -1 }, open: 1 },
      { n: 'Uliczne dzieciaki', d: 'Dzieciaki wskakują na pojazd uciekającego.', kids: 1, pre: [{ who: 'U', t: 'conn', fail: { cancel: 1, dmg: 1 } }] },
      { n: 'Roboty drogowe', d: 'Rozkopana jezdnia, maszyny, pachołki.', m: { hide: 1, block: 1, cut: 1, ...PU(-1), shoot: -1 }, puFail: { dmg: 3 } },
      { n: 'Rowerzyści', d: 'Peleton kurierów na rowerach elektrycznych.', m: { block: 1, ...PU(-1), shoot: -1 }, coll: 1 },
      { n: 'Autonomiczna ciężarówka', d: 'Kilkadziesiąt ton bez kierowcy, nie zwalnia.', m: { cut: 1, ...PU(-1) }, puFail: { dmg: 6 } },
      { n: 'Wąska uliczka', d: 'Ściany na szerokość lusterek.', pre: [{ who: 'drv', t: 'drive', careful: 1, fail: { wreck: 1 } }] }],
    powietrzny: [
      { n: 'Sterowiec reklamowy', d: 'Ogromny ekran sunie między wieżowcami.', pre: [{ who: 'all', t: 'obs', fail: { cancel: 1 } }] },
      { n: 'Eksplozja przemysłowa', d: 'Ognista kula nad kominami fabryki.', pre: [{ who: 'drv', t: 'drive', fail: { cancel: 1, dmg: 6 } }] },
      { n: 'Gęsty smog', d: 'Żółta mgła, widać na kilka metrów.', m: { hide: 1 }, pre: [{ who: 'S', t: 'obs', fail: { cancel: 1 } }] },
      { n: 'Niski lot między budynkami', d: 'Kładki, kable, balkony.', m: { hide: 1, block: 1, cut: 1, ...PU(-1), shoot: -1 }, puFail: { dmg: 3 } },
      { n: 'Podświetlone wieżowce', d: 'Fasady jak ekrany – sylwetka widać z daleka.', m: { hide: -1 } },
      { n: 'Patrol NCPD (AV)', d: 'Policyjny AV z reflektorem.', m: { ...PU(-1), hide: -1, shoot: -1 }, police: 1 },
      { n: 'Otwarta przestrzeń', d: 'Nad zatoką – nic nie zasłania.', m: { ...PU(1), shoot: 1, hide: -1, block: -1 }, open: 1 },
      { n: 'Wielki neon', d: 'Litera wielkości autobusu wprost na kursie. Kto zrezygnuje z manewru, omija go bez testu.', puFail: { crash: 1 } },
      { n: 'Plac budowy', d: 'Żurawie, liny, szkielet wieżowca.', m: { hide: 1, block: 1, cut: 1, ...PU(-1), shoot: -1 }, puFail: { dmg: 3 } },
      { n: 'Holoreklama', d: 'Hologram zalewa kabinę światłem.', pre: [{ who: 'drv', t: 'obs', fail: { cancel: 1 } }] },
      { n: 'Nagła ulewa', d: 'Ściana deszczu.', m: { hide: 1 } },
      { n: 'Piorun', d: 'Wyładowanie trafia w jeden z pojazdów.', bolt: 1 }]
  };
  /* trafienia krytyczne pojazdów (K6–K12): im większa kość, tym groźniejsze wyniki. Wartości przeliczone na skalę Miasta Nocy:
     wytrzymałość pojazdów 3–16, postacie wytrzymują ok. 4–7 obrażeń, więc obrażenia ludzi są małe i ograniczone. */
  const CRIT = [
    { n: 'Rykoszet', d: 'Odłamki i rykoszet – poza uszkodzeniem kadłuba bez dodatkowych skutków.' },
    { n: 'Poślizg', f: 'skid', d: 'Kierowca od razu robi test kierowania; porażka: strona traci następny manewr.' },
    { n: 'Rozbita szyba', f: 'glass', d: 'Do naprawy: −1 poziom do spostrzegawczości i strzelania z pojazdu.' },
    { n: 'Trafienie kierowcy', f: 'driver', d: 'Kierowca dostaje połowę obrażeń trafienia (w górę, 1–3) i 1 stres.' },
    { n: 'Trafienie pasażera', f: 'pass', d: 'Losowy pasażer dostaje połowę obrażeń trafienia (w górę, 1–3) i 1 stres; bez pasażerów obrywa kierowca.' },
    { n: 'Uszkodzony napęd', f: 'drive', d: 'Do naprawy: −1 poziom do wszystkich testów ruchu pojazdem.' },
    { n: 'Utrata kontroli', f: 'spin', d: 'Kierowca od razu robi test kierowania; porażka: wypadek – wrak, każdy w środku K3 obrażeń (w powietrzu +2).' },
    { n: 'Pożar', f: 'fire', d: 'Dopóki się pali: na koniec każdej rundy pojazd −1 i każdy w środku 1 obrażenie. Gaszenie: inny manewr i udany test techniki – MG zdejmuje status.' },
    { n: 'Awaria uzbrojenia', f: 'arms', d: 'Zamontowana broń milknie do naprawy (bez broni na pojeździe – bez skutku).' },
    { n: 'Poważna katastrofa', f: 'crash', d: 'Wrak – każdy w środku K3+1 obrażeń (w powietrzu +2).' },
    { n: 'Awaria silnika', f: 'stall', d: 'Pojazd staje (AV ląduje awaryjnie) – ta strona wypada z pościgu. Do naprawy wystarczy jedna zmiana.' },
    { n: 'Eksplozja', f: 'boom', d: 'Pojazd zniszczony bez możliwości naprawy – każdy w środku K6 obrażeń.' }];
  const CRITST = { glass: '🪟 rozbita szyba', drive: '⚙️ uszkodzony napęd', fire: '🔥 pożar', arms: '🔇 broń nie działa', skip: '🌀 poślizg – traci manewr', boom: '💀 zniszczony' };
  const critDie = n => n >= 6 ? 12 : n >= 5 ? 10 : n >= 4 ? 8 : 6;            // kość krytyka wg siły uszkodzenia
  const hullDie = hp => hp >= 11 ? 12 : hp >= 9 ? 10 : hp >= 7 ? 8 : 6;        // taran: wg wytrzymałości taranującego
  async function critCore(s, die, base, why, c) {
    const v = Math.max(1, Math.min(die, await c.io.d(die))), k = CRIT[v - 1], n = Math.min(3, Math.max(1, Math.ceil(base / 2)));
    c.line(`💥 Krytyk – ${SN[s].toLowerCase()} (${why}, K${die} = ${v}): ${k.n}. ${k.d}`, 'bad', s);
    const wreck = (w, extra) => ({ why: `${SN[s]}: ${w}`, win: other(s), wreck: s, ...(extra || {}) });
    switch (k.f) {
      case 'skid': { const r = await c.io.roll(s, 'drive', 0, 'Poślizg'); if (r.s) c.line(`${SN[s]}: kierowca opanowuje poślizg (${r.s} s.).`, 'ok', s); else { c.cr[s].skip = 1; c.line(`${SN[s]}: poślizg – traci następny manewr.`, 'bad', s); } break; }
      case 'glass': c.cr[s].glass = 1; break;
      case 'driver': c.ppl.push({ s, who: 'driver', n, stress: 1, why: 'trafienie kierowcy' }); break;
      case 'pass': c.ppl.push({ s, who: 'one', n, stress: 1, why: 'trafienie pasażera' }); break;
      case 'drive': c.cr[s].drive = 1; break;
      case 'spin': { const r = await c.io.roll(s, 'drive', 0, 'Utrata kontroli'); if (r.s) { c.line(`${SN[s]}: kierowca odzyskuje panowanie (${r.s} s.).`, 'ok', s); break; }
        c.ppl.push({ s, who: 'all', k: 3, plus: c.air ? 2 : 0, why: 'wypadek', crash: 1 }); return wreck('utrata kontroli i wypadek'); }
      case 'fire': c.cr[s].fire = 1; break;
      case 'arms': c.cr[s].arms = 1; break;
      case 'crash': c.ppl.push({ s, who: 'all', k: 3, plus: 1 + (c.air ? 2 : 0), why: 'poważna katastrofa', crash: 1 }); return wreck('poważna katastrofa');
      case 'stall': return { why: `${SN[s]}: awaria silnika – pojazd staje`, win: other(s), stall: s };
      case 'boom': c.cr[s].boom = 1; c.ppl.push({ s, who: 'all', k: 6, plus: 0, why: 'eksplozja', crash: 1 }); return wreck('pojazd eksploduje', { boom: 1 });
    }
    return null;
  }
  const crOf = st => ({ U: { ...((st.sides && st.sides.U && st.sides.U.cr) || {}) }, S: { ...((st.sides && st.sides.S && st.sides.S.cr) || {}) } });
  const KINDS = { pieszy: 'Pieszy', naziemny: 'Naziemny (pojazdy)', powietrzny: 'Powietrzny (AV)' };
  const KEY = { pu: { U: 'flee', S: 'pursue' } };
  const mk = (s, m) => m === 'pu' ? KEY.pu[s] : m;
  const other = s => s === 'U' ? 'S' : 'U';
  const SN = { U: 'Uciekający', S: 'Ścigający' };

  /* rozstrzygnięcie rundy. st – stan pościgu, picks – {U:{m,po,pass}, S:{...}}, io – {roll(side,test,mod,label), d(n), veh(side), cop(side), hp(side)} */
  async function resolve0(st, picks, io) {
    const ob = st.obs ? OBST[st.kind]?.[st.obs - 1] : null;
    const L = [], line = (t, c, s) => L.push({ t, c: c || '', s: s || '' });
    let d = st.dist, end = null, swap = false, ambush = false;
    const dmg = { U: 0, S: 0 }, hurt = { U: 0, S: 0 };
    const man = {}, cancel = {}, extra = { U: {}, S: {} }, ignore = { U: false, S: false };
    const ppl = [], cr = crOf(st), air = st.kind === 'powietrzny';
    const out = () => ({ dist: d, lines: L, end, dmg, hurt, swap, man, ambush, ppl, cr });
    for (const s of ['U', 'S']) {
      const p = picks[s] || {};
      man[s] = p.pass ? 'pass' : (MAN[p.m] && MAN[p.m].who.includes(s) ? p.m : 'pass');
      cancel[s] = man[s] === 'pass';
      line(`${SN[s]}: ${MAN[man[s]].ic} ${MAN[man[s]].n}${s === 'S' && man[s] === 'pu' ? ' (' + PO[picks.S?.po || 'atak'] + ')' : ''}${p.pass ? ' – rezygnacja' : !picks[s] ? ' – brak wyboru' : ''}`, 'pick', s);
      if (cr[s].skip) { cr[s].skip = 0; if (!cancel[s]) { cancel[s] = true; line(`${SN[s]}: po poślizgu traci ten manewr.`, 'bad', s); } }
    }
    const critHit = async (s, die, base, why) => { const e = await critCore(s, die, base, why, { io, line, ppl, cr, air }); if (e && !end) end = e; };
    if (man.U === 'hide' && d < 2) { cancel.U = true; line('Ukrycie możliwe dopiero od dystansu „Średnio” – manewr przepada.', 'bad', 'U'); }
    const R = async (s, t, mod, label) => io.roll(s, t, mod, label);

    if (ob) {
      if (ob.police) for (const s of ['U', 'S']) if (io.cop(s)) {
        const r = await R(s, 'conn', 0, 'Odznaka przy patrolu');
        if (r.s) { ignore[s] = true; line(`${SN[s]}: odznaka działa – patrol nie przeszkadza (${r.s} s.)`, 'ok', s); }
        else line(`${SN[s]}: patrol nie słucha (0 s.)`, 'bad', s);
      }
      if (ob.gang) line(`Gang: ${await io.d(6)} osób.`, '', '');
      if (ob.kids) line(`Na pojeździe uciekającego: ${await io.d(6)} dzieciaków.`, '', '');
      if (ob.bolt) {
        const s = (await io.d(6)) <= 3 ? 'U' : 'S';
        cancel[s] = true;
        const r = await R(s, 'tech', 0, 'Piorun – awaryjny restart');
        if (r.s) line(`Piorun trafia: ${SN[s].toLowerCase()}. Awaryjny restart się udaje, ale manewr przepada.`, 'bad', s);
        else { line(`Piorun trafia: ${SN[s].toLowerCase()}. Zasilanie pada – katastrofa!`, 'bad', s); end = { why: `${SN[s]} rozbija się po uderzeniu pioruna`, win: other(s), wreck: s }; }
      }
      for (const a of ob.auto || []) if (mk('U', man.U) === a && !cancel.U) { cancel.U = true; line(`${ob.n}: ${MAN[man.U].n.toLowerCase()} uciekającego z miejsca zawodzi.`, 'bad', 'U'); }
      for (const p of ob.pre || []) {
        if (end) break;
        const sides = p.who === 'all' ? ['U', 'S'] : p.who === 'drv' ? ['U', 'S'].filter(s => io.veh(s)) : [p.who];
        for (const s of sides) {
          if (p.when && !p.when.includes(mk(s, man[s]))) continue;
          if (cancel[s] && !(p.fail.dmg || p.fail.hurt || p.fail.wreck)) continue;
          if (p.careful && cancel[s]) { line(`${SN[s]}: bez manewru – przejeżdża ostrożnie, bez testu.`, '', s); continue; }
          const r = await R(s, p.t, 0, ob.n);
          if (r.s) {
            if (p.ok?.hide) extra[s].hide = 1;
            line(`${SN[s]}: ${ob.n} – udany test (${r.s} s.)${p.ok?.hide ? ', ułatwienie do ukrycia' : ''}${ob.gang ? ' – gang rzuca się na ścigającego' : ''}${ob.kids ? ' – dzieciaki przeskakują na ścigającego' : ''}.`, 'ok', s);
          } else {
            const f = p.fail, bits = [];
            if (f.cancel && !cancel[s]) { cancel[s] = true; bits.push('manewr przepada'); }
            if (f.hurt) { const n = Math.ceil((await io.d(6)) / 2); hurt[s] += n; bits.push(`${n} obrażeń`); }
            let crit = 0;
            if (f.dmg) { const n = f.dmg === 1 ? 1 : f.dmg === 3 ? Math.ceil((await io.d(6)) / 2) : await io.d(6); dmg[s] += n; bits.push(`pojazd −${n}`); if (n >= 3) crit = n; }
            if (ob.gang) bits.push('jeden z gangu atakuje wręcz');
            if (f.wreck) { bits.push('rozbity pojazd'); end = end || { why: `${SN[s]} rozbija się (${ob.n.toLowerCase()})`, win: other(s), wreck: s }; }
            line(`${SN[s]}: ${ob.n} – porażka: ${bits.join(', ') || 'bez skutku'}.`, 'bad', s);
            if (crit && !end) await critHit(s, critDie(crit), crit, ob.n.toLowerCase());
          }
          if (end) break;
        }
      }
    }
    if (end) return out();

    /* modyfikator testu: przeszkoda + dystans + przewaga pojazdu; po zbilansowaniu najwyżej jedno ułatwienie albo utrudnienie */
    const modOf = (s, key) => {
      let v = 0;
      const om = (ob && ob.m && ob.m[key]) || 0;
      v += ignore[s] && om < 0 ? 0 : om;
      v += extra[s][key] || 0;
      if (key === 'hide') v += d <= 2 ? -1 : d >= 4 ? 1 : 0;
      if (key === 'cut' && d >= 3) v -= 1;
      if ((key === 'flee' || key === 'pursue') && ob && ob.open && io.veh(s) && !io.veh(other(s))) v += 1;
      return Math.max(-1, Math.min(1, v));
    };
    const tag = v => v > 0 ? ' (+)' : v < 0 ? ' (−)' : '';
    const failNote = (s, v, r) => { if (ob && ob.coll && v < 0 && !r.s) line(`${SN[s]}: utrudniony manewr się nie udał – szkody uboczne wśród przechodniów.`, 'bad', s); };
    const puFail = async (s, r) => {
      if (!ob || !ob.puFail || r.s) return;
      if (ob.puFail.crash) { end = { why: `${SN[s]} wbija się w ${ob.n.toLowerCase()} – katastrofa`, win: other(s), wreck: s }; line(`${SN[s]}: ${ob.n} – nieudany manewr kończy się katastrofą!`, 'bad', s); }
      else { const x = await io.d(6), n = ob.puFail.dmg === 3 ? Math.ceil(x / 2) : x; dmg[s] += n; line(`${SN[s]}: ${ob.n} – nieudany manewr, pojazd −${n}.`, 'bad', s); if (n >= 3) await critHit(s, critDie(n), n, ob.n.toLowerCase()); }
    };
    const attack = async () => {
      const veh = io.veh('S'), r = await R('S', 'melee', 0, veh ? 'Taran po dogonieniu' : 'Atak po dogonieniu');
      if (!r.s) return line(`Ścigający dopada celu, ale ${veh ? 'taran chybia' : 'atak chybia'}.`, 'bad', 'S');
      if (veh) {
        const n = Math.ceil((io.hp('S') || 6) / 2);
        if (io.veh('U')) { const ar = (io.armor && io.armor('U')) || 0, dd = Math.max(0, n - ar); dmg.U += dd; line(`Taran trafia (${r.s} s.): ${n} − pancerz tyłu ${ar} = pojazd uciekającego −${dd}.`, 'ok', 'S');
          if (dd > 0 && r.s >= 2) await critHit('U', hullDie(io.hp('S') || 6), dd, 'taran'); }
        else { hurt.U += n; line(`Taran trafia pieszego (${r.s} s.): ${n} obrażeń miażdżących.`, 'ok', 'S'); }
      }
      else line(`Atak wręcz trafia (${r.s} s.) – obrażenia według broni / pięści.`, 'ok', 'S');
    };

    /* 1. manewr uciekającego */
    let blockOn = false;
    if (cancel.U) { if (man.U !== 'pass') line('Uciekający: manewr anulowany.', 'bad', 'U'); }
    else if (man.U === 'pu') {
      const v = modOf('U', 'flee'), r = await R('U', 'mob', v, 'Ucieczka');
      d += r.s; line(`Uciekający: ucieczka${tag(v)} – ${r.s} s., dystans ${r.s ? '+' + r.s : 'bez zmian'}.`, r.s ? 'ok' : 'bad', 'U');
      await puFail('U', r); failNote('U', v, r);
    } else if (man.U === 'hide') {
      const v = modOf('U', 'hide'), r = await R('U', 'stealth', v, 'Ukrycie'), o = await R('S', 'obs', 0, 'Wypatrywanie celu');
      if (r.s > o.s) { ambush = true; end = { why: 'Uciekający zgubił pościg (ukrycie)', win: 'U', hide: 1 }; line(`Uciekający: ukrycie${tag(v)} ${r.s} s. przeciw ${o.s} s. – znika! (MG może zamiast tego dać mu atak z zasadzki).`, 'ok', 'U'); }
      else line(`Uciekający: ukrycie${tag(v)} ${r.s} s. przeciw ${o.s} s. – ścigający go widzi.`, 'bad', 'U');
      failNote('U', v, r);
    } else if (man.U === 'block') {
      const v = modOf('U', 'block'), r = await R('U', 'force', v, 'Blokowanie');
      if (r.s) { d += 1; blockOn = true; line(`Uciekający: blokowanie${tag(v)} udane – dystans +1, ścigający musi przebić blokadę.`, 'ok', 'U'); }
      else line(`Uciekający: blokowanie${tag(v)} nieudane.`, 'bad', 'U');
      failNote('U', v, r);
    } else if (man.U === 'shoot') {
      const v = modOf('U', 'shoot'), r = await R('U', 'shoot', v, 'Strzał w biegu');
      line(`Uciekający strzela${tag(v)}: ${r.s ? r.s + ' s. – trafienie, obrażenia według broni' : 'pudło'}${!r.s && ob && ob.miss ? ' – kula trafia przechodnia' : ''}.`, r.s ? 'ok' : 'bad', 'U');
      if (ob && ob.police && !ignore.U) line('Patrol NCPD otwiera ogień do uciekającego!', 'bad', 'U');
      failNote('U', v, r);
    } else if (man.U === 'other') line('Uciekający: inny manewr – test i skutek ustala MG.', '', 'U');
    if (end) return out();

    /* 2. manewr ścigającego */
    if (blockOn && !cancel.S) {
      const r = await R('S', 'force', 0, 'Przebicie blokady');
      if (!r.s) { cancel.S = true; line('Ścigający nie przebija blokady – traci manewr.', 'bad', 'S'); }
      else line(`Ścigający przebija blokadę (${r.s} s.).`, 'ok', 'S');
    }
    if (cancel.S) { if (man.S !== 'pass' && !blockOn) line('Ścigający: manewr anulowany.', 'bad', 'S'); }
    else if (man.S === 'pu') {
      const v = modOf('S', 'pursue'), r = await R('S', 'mob', v, 'Pogoń');
      d -= r.s; line(`Ścigający: pościg${tag(v)} – ${r.s} s., dystans ${r.s ? '−' + r.s : 'bez zmian'}.`, r.s ? 'ok' : 'bad', 'S');
      await puFail('S', r); failNote('S', v, r);
      if (!end && d <= 0) {
        const over = -d; d = 0;
        const po = picks.S?.po || 'atak';
        if (po === 'wyprzedź' && over > 0) { swap = true; d = over; line(`Ścigający wyprzedza cel – role się odwracają, nowy dystans: ${distName(over)}.`, 'ok', 'S'); }
        else if (po === 'trzymaj') line('Ścigający dopada celu i trzyma się go – zwarcie.', 'ok', 'S');
        else await attack();
      }
    } else if (man.S === 'cut') {
      const v = modOf('S', 'cut'), r = await R('S', 'mob', v, 'Odcięcie drogi'), o = await R('U', 'mob', 0, 'Ucieczka przed odcięciem');
      if (r.s > o.s) { d = 0; line(`Ścigający: odcięcie drogi${tag(v)} ${r.s} s. przeciw ${o.s} s. – zastępuje drogę! Zwarcie.`, 'ok', 'S'); if ((picks.S?.po || 'atak') === 'atak') await attack(); }
      else if (d >= 4) { end = { why: 'Odcięcie drogi z bardzo daleka nie wyszło – cel ucieka', win: 'U' }; line(`Ścigający: odcięcie drogi${tag(v)} ${r.s} s. przeciw ${o.s} s. – nie wyszło, cel znika.`, 'bad', 'S'); }
      else { d = 4; line(`Ścigający: odcięcie drogi${tag(v)} ${r.s} s. przeciw ${o.s} s. – zły skrót, dystans: Bardzo daleko.`, 'bad', 'S'); }
      failNote('S', v, r);
    } else if (man.S === 'shoot') {
      const v = modOf('S', 'shoot'), r = await R('S', 'shoot', v, 'Strzał w pościgu');
      line(`Ścigający strzela${tag(v)}: ${r.s ? r.s + ' s. – trafienie, obrażenia według broni' : 'pudło'}${!r.s && ob && ob.miss ? ' – kula trafia przechodnia' : ''}.`, r.s ? 'ok' : 'bad', 'S');
      if (ob && ob.police && !ignore.S) line('Patrol NCPD otwiera ogień do ścigającego!', 'bad', 'S');
      failNote('S', v, r);
    } else if (man.S === 'other') line('Ścigający: inny manewr – test i skutek ustala MG.', '', 'S');

    if (!end && d > 4) end = { why: 'Uciekający odrywa się – dystans poza „Bardzo daleko”', win: 'U' };
    return out();
  }

  /* po rundzie: uszkodzenia pojazdów sumują się z wcześniejszymi – wyczerpana wytrzymałość to wrak i koniec pościgu */
  async function resolve(st, picks, io) {
    const r = await resolve0(st, picks, io);
    for (const s of ['U', 'S']) if (r.cr[s].fire && io.veh(s) && !(r.end && r.end.wreck === s)) {
      r.dmg[s] += 1; r.ppl.push({ s, who: 'all', n: 1, why: 'pożar' });
      r.lines.push({ t: `${SN[s]}: pożar – pojazd −1, każdy w środku 1 obrażenie.`, c: 'bad', s });
    }
    for (const s of ['U', 'S']) {
      const hp = io.veh(s) ? io.hp(s) : 0, tot = ((st.sides && st.sides[s] && st.sides[s].dmg) || 0) + r.dmg[s];
      if (hp && r.dmg[s] && tot >= hp && !r.end) {
        r.end = { why: `${SN[s]}: pojazd rozbity (${tot}/${hp} uszkodzeń)`, win: other(s), wreck: s };
        r.lines.push({ t: `${SN[s]}: pojazd nie wytrzymuje – wrak!`, c: 'bad', s });
      }
    }
    return r;
  }
  /* trafienie pojazdu poza rundą (np. ostrzał): n uszkodzeń po pancerzu, die – kość krytyka albo 0 */
  async function vehHit(st, s, n, die, io) {
    const L = [], line = (t, c, x) => L.push({ t, c: c || '', s: x || '' }), ppl = [], cr = crOf(st), dmg = { U: 0, S: 0 };
    dmg[s] = n; line(`${SN[s]}: trafienie – pojazd −${n}.`, 'bad', s);
    let end = die && n > 0 ? await critCore(s, die, n, 'trafienie', { io, line, ppl, cr, air: st.kind === 'powietrzny' }) : null;
    const hp = io.hp(s), tot = ((st.sides && st.sides[s] && st.sides[s].dmg) || 0) + n;
    if (!end && hp && n && tot >= hp) { end = { why: `${SN[s]}: pojazd rozbity (${tot}/${hp} uszkodzeń)`, win: other(s), wreck: s }; line(`${SN[s]}: pojazd nie wytrzymuje – wrak!`, 'bad', s); }
    return { lines: L, ppl, cr, end, dmg, hurt: { U: 0, S: 0 } };
  }
  /* opis skutków przeszkody dla graczy – generowany z danych, żeby tekst zawsze zgadzał się z tym, co liczy silnik */
  const MK = { flee: 'ucieczka', pursue: 'pościg', hide: 'ukrycie', block: 'blokowanie', cut: 'odcięcie drogi', shoot: 'strzelanie' };
  const WHO = { U: 'uciekający', S: 'ścigający', all: 'każdy', drv: 'każdy kierowca' };
  const cap = t => t.charAt(0).toUpperCase() + t.slice(1);
  function obsTxt(o) {
    if (!o) return '';
    const b = [], m = o.m || {}, plus = [], minus = [];
    const pu = m.flee !== undefined && m.flee === m.pursue ? m.flee : null;
    for (const k of Object.keys(m)) { if (pu !== null && (k === 'flee' || k === 'pursue')) continue; (m[k] > 0 ? plus : minus).push(MK[k]); }
    if (pu !== null) (pu > 0 ? plus : minus).unshift('pościg/ucieczka');
    if (plus.length) b.push('Ułatwienie: ' + plus.join(', '));
    if (minus.length) b.push('Utrudnienie: ' + minus.join(', '));
    if (o.auto) b.push('Ucieczka, ukrycie i blokowanie uciekającego z miejsca zawodzą');
    for (const p of o.pre || []) {
      const t = (Array.isArray(p.t) ? p.t : [p.t]).map(x => TEST[x].n).join(' albo '), f = p.fail, fb = [];
      if (f.cancel) fb.push('traci manewr');
      if (f.hurt) fb.push('K3 obrażeń');
      if (f.dmg) fb.push(f.dmg === 1 ? 'pojazd −1' : 'pojazd −K' + f.dmg);
      if (f.wreck) fb.push('rozbity pojazd i koniec pościgu');
      b.push(`${cap(WHO[p.who])}${p.when ? ' (przy ucieczce, ukryciu lub blokowaniu)' : ''} robi test (${t}); porażka: ${fb.join(', ')}${p.ok && p.ok.hide ? '; sukces: ułatwienie do ukrycia' : ''}${p.careful ? '. Kto zrezygnuje z manewru, przejeżdża ostrożnie bez testu' : ''}`);
    }
    if (o.puFail) b.push(o.puFail.crash ? 'Nieudany pościg/ucieczka: katastrofa i koniec pościgu (kto zrezygnuje z manewru, omija przeszkodę)' : 'Nieudany pościg/ucieczka: pojazd −K' + o.puFail.dmg);
    if (o.police) b.push('Patrol strzela do każdego, kto strzela. Glina może znieść utrudnienia testem gadki');
    if (o.open) b.push('Pojazd ma ułatwienie do pościgu/ucieczki przeciw pieszemu');
    if (o.miss) b.push('Chybiony strzał trafia przechodnia');
    if (o.coll) b.push('Nieudany utrudniony manewr: szkody uboczne');
    if (o.gang) b.push('K6 osób z gangu. Sukces: gang rzuca się na ścigającego; porażka: jeden atakuje uciekającego wręcz');
    if (o.kids) b.push('K6 dzieciaków. Sukces: przeskakują na pojazd ścigającego');
    if (o.bolt) b.push('Trafia losowo jedną ze stron (50/50): traci manewr, a test techniki chroni przed katastrofą');
    return b.join('. ') + (b.length ? '.' : '');
  }

  root.POSCIG = { DIST, distName, MAN, PO, TEST, OBST, KINDS, SN, resolve, obsTxt, CRIT, CRITST, critDie, hullDie, vehHit };
})(typeof window !== 'undefined' ? window : globalThis);
