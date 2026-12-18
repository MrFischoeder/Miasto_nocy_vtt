/* Systemy zabezpieczeń baz – tabele i obliczenia 1:1 z dokumentu grupy (cpyze_systemy.pdf, „Systemy zabezpieczeń” i „Drony”).
   Budowa systemu: dobór peryferiów (kamer i czujników), wielkości centralki i pamięci, wyliczenie Montażu całości
   (jeden Montaż = jeden sukces w teście budowania i 1/2 h pracy). Wspólne dla przeglądarki i testów. */
(function (root) {
  'use strict';
  // centralka: cena za punkt (z – punkt zdalny, p – przewodowy), Montaż 10
  const CEN = {
    1: { n: 'Mod1 – zdalna', z: 200, m: 10, typ: 'Zdalna', p2: '0+D' },
    2: { n: 'Mod2 – przewodowa', p: 150, m: 10, typ: 'Przewodowa', p2: '0+D' },
    3: { n: 'Mod3 – hybrydowa', z: 220, p: 160, m: 10, typ: 'Hybrydowa', p2: '0+D' }
  };
  // modyfikacje centralki: zabezpieczenie systemowe – procentowy wzrost wyliczonej bazowej ceny centralki
  // (zabezpieczenie sprzętowe centralki daje tylko system sterujący: Konstrukt +1, Szczątkowa AI +2)
  const CEN_SW = [0, 5, 10, 20, 40, 80, 160, 320, 740, 1480, 2960];
  // system sterujący / dozorujący: pule rozpoznawania (kości) i koszt jako procent ceny centralki
  const ROZ = { twarz: 'rozpoznawanie twarzy', syl: 'rozpoznawanie sylwetek', tab: 'rozpoznawanie tablic rejestracyjnych', poj: 'rozpoznawanie pojazdów', zag: 'rozpoznawanie zagrożenia', zdal: 'zdalna kontrola' };
  const CTL = [
    { n: 'Brak', pct: 0, m: 0, hw: 0, sw: 0, roz: {} },
    { n: 'Podstawowy, programowalny', pct: 15, m: 5, hw: 0, sw: 0, roz: { twarz: 'CD', syl: 'DD', tab: 'CD', poj: 'DD', zag: 'DD' } },
    { n: 'Zaawansowany, programowalny', pct: 50, m: 10, hw: 0, sw: 0, roz: { twarz: 'BC', syl: 'CC', tab: 'BC', poj: 'CC', zag: 'CC' } },
    { n: 'Konstrukt', pct: 200, m: 15, hw: 1, sw: 0, roz: { twarz: 'AB', syl: 'BB', tab: 'AB', poj: 'BB', zag: 'BB', zdal: 'BC' } },
    { n: 'Szczątkowa AI', pct: 400, m: 25, hw: 2, sw: 0, roz: { twarz: 'AA', syl: 'AA', tab: 'AA', poj: 'AA', zag: 'AA', zdal: 'AB' } }
  ];
  const DSZ = 100; // deszyfrator: 100 e$ za punkt
  const MEM = { per: 10, price: 200, m: 2 }; // 200 e$ za 10 MEM, Montaż 2; 1 MEM na punkt = dane z punktu przez 24 h
  const MON = {
    g: { n: 'Monitor główny', price: 500, m: 4 },
    d9: { n: 'Monitor dzielony (9 kamer)', price: 400, m: 4, cams: 9 },
    d12: { n: 'Monitor dzielony (12 kamer)', price: 600, m: 4, cams: 12 },
    s: { n: 'Monitor statusu', price: 300, m: 4 }
  };
  // peryferia: Mod1 – zdalne, Mod2 – przewodowe; Montaż 1, 2+D (kamery: AV)
  const CAM = {
    prz: { n: 'Kamera przemysłowa', 1: 100, 2: 80, d: 'Podstawowy, najprostszy model kamery. Bez bajerów, gwarancja niskiej ceny i kiepskiej jakości. Coś za coś.' },
    jed: { n: 'Kamera jednokanałowa', 1: 200, 2: 160, d: 'Prosty model kamery, najczęściej działa w spektrum podczerwieni (IR) lub noktowizji (NV), lub termowizji (TH).' },
    wie: { n: 'Kamera wielokanałowa', 1: 500, 2: 450, d: 'Zaawansowany model kamery, zwykle działa w kilku spektrach: podczerwieni (IR), noktowizji (NV), termowizji (TH).' }
  };
  const SEN = {
    ruch: { n: 'Detektor ruchu', 1: 200, 2: 160 }, dym: { n: 'Detektor dymu', 1: 200, 2: 160 }, temp: { n: 'Detektor temperatury', 1: 200, 2: 160 },
    nacisk: { n: 'Detektor nacisku', 1: 200, 2: 160 }, dzwiek: { n: 'Detektor dźwięku', 1: 200, 2: 160 }
  };
  // modyfikacje kamer i czujników: cena za element
  const EL_HW = [0, 300];   // wspomaganie konstruktem: +1 zab. sprz. 300 e$
  const EL_SW = [0, 30, 70, 160, 350, 800, 1800, 4000];
  // funkcje kamer z cenami; identyfikacja rodzaju (człowiek, zwierzęta, pojazdy) dokłada 50 e$ do wykrywania poruszających się obiektów
  const FEAT = { szyfr: 'Szyfrator', ruch: 'Detekcja ruchu', obj: 'Wykrywanie poruszających się obiektów', czlowiek: 'Identyfikacja: człowiek', zwierz: 'Identyfikacja: zwierzęta',
    pojazd: 'Identyfikacja: pojazdy', dzwiek: 'Wykrywanie dźwięku', sled: 'Automatyczne śledzenie' };
  const FEAT_P = { szyfr: 200, ruch: 100, obj: 150, czlowiek: 50, zwierz: 50, pojazd: 50, dzwiek: 100, sled: 200 };
  const FEAT_D = { szyfr: 'koduje transmisje kierowane do centralki', ruch: 'uruchamia się na ruch', obj: 'do namierzania i „prowadzenia celu” wymagane automatyczne śledzenie',
    dzwiek: 'uruchamia się na dźwięk', sled: 'automatycznie obraca kamerą, wymaga zasilania przewodem' };
  const CAB = { pw: { n: 'Kabel zasilający', price: 100, m: 1, d: 'Do zasilania elementów systemu.' }, opt: { n: 'Kabel światłowodowy', price: 200, m: 1, d: 'Do transmisji danych z elementów systemu.' },
    hyb: { n: 'Kabel hybrydowy', price: 400, m: 1, d: 'Spełniający obie powyższe funkcje, zasilającą i transmisji danych.' } };
  // drony: wieżyczki strażnicze (drony stacjonarne). Broń główna M249 albo M60 z katalogu broni. Dokument nie podaje Montażu wieżyczki.
  const TUR = {
    P: { n: 'Wieżyczka strażnicza P', m: 2, price: 8000, arm: 5, par: 'PRZEW / ARM 5 / 8.000e$',
      pen: ['SNS', 'PWR', 'SRV', 'SRV', 'MCH', 'MCH', 'ELE', 'CPU', 'SKO', 'AM'], bez: ['RKT', 'RKT', 'RKT', 'SNS', 'SNS', 'SKO', 'SRV', 'SRV', 'BG', 'AM'] },
    Z: { n: 'Wieżyczka strażnicza Z', m: 1, price: 10000, arm: 5, par: 'ZDAL / ARM 5 / BATT 50 / CON 0,5 / 10.000e$',
      pen: ['SNS', 'BAT', 'SRV', 'SRV', 'MCH', 'ELE', 'CPU', 'SKO', 'RD', 'AM'], bez: ['RKT', 'RKT', 'SNS', 'SNS', 'SKO', 'SRV', 'SRV', 'BG', 'ANT', 'AM'] }
  };
  const BG = { M249: { n: 'M249', price: 3000, par: '3.000e$ / 5.56x45 / ROF 6 / DAM 2 / CRIT 3 / PANC 0 / ZAS 6 / MAG 200 / REL 5 / WYB - / WAGA 2' },
    M60: { n: 'M60', price: 3750, par: '3.750e$ / 7.62x51 / ROF 4 / DAM 3 / CRIT 4 / PANC 0 / ZAS 8 / MAG 100 / REL 4 / WYB - / WAGA 3' } };
  const LOC = { RKT: 'Rykoszet – po prostu rykoszet', SNS: 'Sensory – dwukrotne trafienie niszczy je i czyni drona ślepym', PWR: 'Zasilanie', BAT: 'Bateria', SRV: 'Serwomotory', CPU: 'CPU',
    SKO: 'System kontroli ognia', AM: 'Amunicja', BG: 'Broń główna', BD: 'Broń dodatkowa', ENG: 'Silnik', CARGO: 'Cargo', RD: 'Radio', ANT: 'Antena', MCH: 'Mechanika', HDR: 'Hydraulika', ELE: 'Elektryka' };
  const DRON_REL = 5; // typowy dron: 5 p. niezawodności, każde uszkodzenie −1, przy 0 dron zniszczony
  // trafienie w drona: k10 w tabeli (z penetracją albo bez); rykoszet nic nie psuje; drugie trafienie w ten sam element niszczy go
  function hitTur(e, k10, pen) {
    const T = TUR[e.t], loc = (pen ? T.pen : T.bez)[Math.max(1, Math.min(10, k10)) - 1];
    if (loc === 'RKT') return { loc, rel: e.rel, broken: false, dead: e.rel <= 0, hit: e.hit };
    const broken = e.hit.includes(loc), rel = Math.max(0, e.rel - 1);
    return { loc, rel, broken, dead: rel <= 0, hit: [...e.hit, loc] };
  }
  const MOD_TXT = { 1: 'zdalny', 2: 'przewodowy' };

  const int = (v, lo, hi) => Math.max(lo, Math.min(hi, Math.round(+v || 0)));
  // wartość ręczna: puste = liczy program
  const opt = (v, lo, hi) => v === null || v === undefined || v === '' || !Number.isFinite(+v) ? null : int(v, lo, hi);
  const ST = { bud: 'w trakcie budowy', gotowy: 'zbudowany' };
  // porządkuje dane systemu (to samo robi serwer)
  function clean(s) {
    s = s && typeof s === 'object' ? s : {};
    const mon = s.mon && typeof s.mon === 'object' ? s.mon : {}, cab = s.cab && typeof s.cab === 'object' ? s.cab : {};
    // element: kamera, czujnik, wieżyczka (tur) albo własny (own – wpisany ręcznie: nazwa, cena, Montaż, poziomy, czy jest punktem)
    // p, mm – ręczna cena i Montaż elementu (puste = z tabeli); poziomy z ręcznej edycji mogą wyjść poza tabelę (do 20)
    const els = (Array.isArray(s.els) ? s.els : []).filter(e => e && typeof e === 'object').slice(0, 80).map(e => {
      const k = ['sen', 'own', 'tur'].includes(e.k) ? e.k : 'cam', T = k === 'cam' ? CAM : k === 'sen' ? SEN : k === 'tur' ? TUR : null;
      const o = { id: String(e.id || '').replace(/[^\w-]/g, '').slice(0, 20) || Math.random().toString(36).slice(2, 10), k, t: T ? (T[e.t] ? e.t : Object.keys(T)[0]) : '',
        m: +e.m === 2 ? 2 : 1, hw: int(e.hw, 0, 20), sw: int(e.sw, 0, 20), n: String(e.n ?? '').trim().slice(0, 60),
        f: k === 'cam' && Array.isArray(e.f) ? [...new Set(e.f.filter(x => FEAT[x]))] : [], p: opt(e.p, 0, 1e8), mm: opt(e.mm, 0, 999) };
      if (k === 'own') { o.nm = String(e.nm ?? '').trim().slice(0, 60) || 'Element'; o.pt = e.pt === undefined ? true : !!e.pt; }
      if (k === 'tur') { o.m = TUR[o.t].m; o.bg = BG[e.bg] ? e.bg : ''; o.rel = e.rel === undefined ? DRON_REL : int(e.rel, 0, 20);
        o.hit = (Array.isArray(e.hit) ? e.hit : []).filter(x => LOC[x]).slice(0, 40); }
      return o;
    });
    const ov = s.ovr && typeof s.ovr === 'object' ? s.ovr : {};
    const o = { cen: [0, 1, 2, 3].includes(+s.cen) ? +s.cen : 0, sw: int(s.sw, 0, 10), ctl: int(s.ctl, 0, 4), dsz: !!s.dsz, mem: int(s.mem, 0, 100),
      mon: { g: int(mon.g, 0, 20), d9: int(mon.d9, 0, 20), d12: int(mon.d12, 0, 20), s: int(mon.s, 0, 20) },
      cab: { pw: int(cab.pw, 0, 500), opt: int(cab.opt, 0, 500), hyb: int(cab.hyb, 0, 500) },
      els, done: int(s.done, 0, 99999), paid: int(s.paid, 0, 1e9), off: !!s.off,
      // ręczna edycja całości: cena, Montaż, poziomy zabezpieczeń centralki (puste = wyliczone)
      ovr: { price: opt(ov.price, 0, 1e9), montaz: opt(ov.montaz, 0, 99999), hw: opt(ov.hw, 0, 20), sw: opt(ov.sw, 0, 20) } };
    // tryb: w trakcie budowy albo zbudowany (starsze zapisy bez trybu: zbudowany, gdy Montaż się zebrał)
    o.st = ST[s.st] ? s.st : 'bud';
    if (!ST[s.st]) { const m = calcRaw(o).montaz; if (m > 0 && o.done >= m) o.st = 'gotowy'; }
    return o;
  }
  // ceny, Montaż i ostrzeżenia
  function calc(s0) { return calcRaw(clean(s0)); }
  function calcRaw(s) {
    const c = CEN[s.cen], ctl = CTL[s.ctl], rows = [], warn = [], ov = s.ovr || {};
    const P = s.els.filter(e => e.k !== 'own' || e.pt);
    const ptsZ = P.filter(e => e.m === 1).length, ptsP = P.length - ptsZ, pts = P.length;
    let cenBase = 0;
    if (c) {
      const rz = c.z ?? c.p, rp = c.p ?? c.z;
      cenBase = ptsZ * rz + ptsP * rp;
      if (ptsP && !c.p) warn.push(`Centralka ${c.n} jest zdalna, a ${ptsP} punktów jest przewodowych.`);
      if (ptsZ && !c.z) warn.push(`Centralka ${c.n} jest przewodowa, a ${ptsZ} punktów jest zdalnych.`);
    } else if (pts) warn.push('Brak centralki – kamery i czujniki nie mają czym sterować.');
    const pct = c ? CEN_SW[s.sw] + ctl.pct : 0, cenTot = Math.round(cenBase * (1 + pct / 100));
    if (c) rows.push({ n: `Centralka ${c.n} (${pts} pkt × cena za punkt)`, price: cenBase, m: c.m },
      ...(pct ? [{ n: `Modyfikacje centralki: +${pct}% ceny bazowej${s.sw ? ` (zab. sys. +${s.sw}: ${CEN_SW[s.sw]}%)` : ''}${s.ctl ? ` (${ctl.n}: ${ctl.pct}%)` : ''}`, price: cenTot - cenBase, m: 0 }] : []),
      ...(s.ctl ? [{ n: 'System sterujący / dozorujący: ' + ctl.n, price: 0, m: ctl.m }] : []),
      ...(s.dsz ? [{ n: `Deszyfrator (${pts} pkt × ${DSZ} e$)`, price: pts * DSZ, m: 0 }] : []));
    else if (s.dsz) warn.push('Deszyfrator jest modyfikacją centralki – wybierz centralkę.');
    if (s.mem) rows.push({ n: `Moduł pamięci ×${s.mem} (${s.mem * MEM.per} MEM)`, price: s.mem * MEM.price, m: s.mem * MEM.m });
    const memU = s.mem * MEM.per;
    if (pts && memU < pts) warn.push(`Pamięci ${memU} MEM – potrzeba 1 MEM na punkt (${pts}), żeby trzymać dane z każdego punktu przez 24 h.`);
    for (const [k, M] of Object.entries(MON)) if (s.mon[k]) rows.push({ n: `${M.n} ×${s.mon[k]}`, price: s.mon[k] * M.price, m: s.mon[k] * M.m });
    const camN = s.els.filter(e => e.k === 'cam').length, senN = s.els.filter(e => e.k === 'sen').length, turN = s.els.filter(e => e.k === 'tur').length, split = s.mon.d9 * 9 + s.mon.d12 * 12;
    if (split && camN > split) warn.push(`Monitory dzielone pokażą ${split} kamer, a kamer jest ${camN}.`);
    for (const e of s.els) {
      const lv = `${e.hw ? ` +${e.hw} zab. sprz.` : ''}${e.sw ? ` +${e.sw} zab. sys.` : ''}`;
      if (e.k === 'tur') { const T = TUR[e.t], B = BG[e.bg];
        if (!B) warn.push(`${T.n}${e.n ? ' – ' + e.n : ''}: wybierz broń główną (M249 albo M60).`);
        if (e.mm === null) warn.push(`${T.n}${e.n ? ' – ' + e.n : ''}: dokument nie podaje Montażu wieżyczki – wpisz go w edycji ręcznej.`);
        rows.push({ n: `${T.n} (${MOD_TXT[e.m]}${B ? ', BG ' + B.n : ''})${e.n ? ' – ' + e.n : ''}`, price: e.p ?? T.price + (B ? B.price : 0), m: e.mm ?? 0, el: e.id, hand: e.p !== null || e.mm !== null ? 1 : 0 }); continue; }
      if (e.k === 'own') { rows.push({ n: `${e.nm} (${MOD_TXT[e.m]}${e.pt ? ', punkt' : ''})${e.n ? ' – ' + e.n : ''}${lv}`, price: e.p ?? 0, m: e.mm ?? 0, el: e.id, hand: 1 }); continue; }
      const T = (e.k === 'cam' ? CAM : SEN)[e.t];
      const fp = e.f.reduce((n, f) => n + FEAT_P[f], 0);
      if (e.f.some(f => ['czlowiek', 'zwierz', 'pojazd'].includes(f)) && !e.f.includes('obj')) warn.push(`${T.n}${e.n ? ' – ' + e.n : ''}: identyfikacja rodzaju wymaga wykrywania poruszających się obiektów.`);
      if (e.f.includes('sled') && !s.cab.pw && !s.cab.hyb) warn.push(`${T.n}${e.n ? ' – ' + e.n : ''}: automatyczne śledzenie wymaga zasilania przewodem (kabel zasilający albo hybrydowy).`);
      if (e.p === null && (e.hw > 1 || e.sw > 7)) warn.push(`${T.n}${e.n ? ' – ' + e.n : ''}: poziom zabezpieczeń spoza tabeli – wpisz cenę ręcznie.`);
      rows.push({ n: `${T.n} Mod${e.m} (${MOD_TXT[e.m]})${e.n ? ' – ' + e.n : ''}${lv}`, price: e.p ?? T[e.m] + EL_HW[Math.min(1, e.hw)] + EL_SW[Math.min(7, e.sw)] + fp, m: e.mm ?? 1, el: e.id, hand: e.p !== null || e.mm !== null ? 1 : 0 });
    }
    for (const [k, C] of Object.entries(CAB)) if (s.cab[k]) rows.push({ n: `${C.n} ×${s.cab[k]} pkt`, price: s.cab[k] * C.price, m: s.cab[k] * C.m });
    const priceT = rows.reduce((n, r) => n + r.price, 0), montazT = rows.reduce((n, r) => n + r.m, 0);
    const price = ov.price ?? priceT, montaz = ov.montaz ?? montazT, hwT = c ? ctl.hw : 0, swT = c ? s.sw + ctl.sw : 0;
    return { s, rows, warn, pts, ptsZ, ptsP, camN, senN, turN, ownN: s.els.length - camN - senN - turN, memU, price, montaz, hours: montaz / 2, priceT, montazT, hwT, swT,
      cenHw: ov.hw ?? hwT, cenSw: ov.sw ?? swT, hand: ['price', 'montaz', 'hw', 'sw'].filter(k => ov[k] !== null && ov[k] !== undefined),
      ready: montaz > 0 && s.done >= montaz, built: s.st === 'gotowy', st: s.st };
  }
  const api = { ST, CEN, CEN_SW, CTL, ROZ, DSZ, MEM, MON, CAM, SEN, EL_HW, EL_SW, FEAT, FEAT_P, FEAT_D, CAB, TUR, BG, LOC, DRON_REL, MOD_TXT, hitTur, clean, calc };
  if (typeof module === 'object' && module.exports) module.exports = api;
  root.ZAB = api;
})(typeof globalThis !== 'undefined' ? globalThis : this);
