/* Parser katalogu: zamienia luźny tekst (np. skopiowany z PDF z zasadami grupy) na pozycje katalogu.
   Rozpoznaje: NAGŁÓWKI WIELKIMI LITERAMI (kategoria), krótkie tytuły (rodzina wszczepu / przedmiotu),
   linie z ceną „… 1.000e$ …” (pozycje), „Dostępne typy:”, „Modyfikacje …”, punktory „•” i „-”.
   Z tekstu pozycji wyciąga: miejsce zakupu, punkty cyberpsychozy, zajmowane gniazda, gniazda na modyfikacje,
   wymagania, a dla broni: obrażenia, próg krytyczny, mod. pancerza, szybkostrzelność, magazynek i zasięg.
   Działa w przeglądarce (window.CatParse) i w Node (require). */
(function (root) {
  'use strict';
  const NUM = { jedno: 1, jeden: 1, jedna: 1, dwa: 2, dwie: 2, trzy: 3, cztery: 4, 'pięć': 5, 'sześć': 6, siedem: 7, osiem: 8, 'dziewięć': 9, 'dziesięć': 10 };
  const num = s => (s in NUM ? NUM[s] : +s) || 0;
  const PRICE = /(\d{1,3}(?:[.\s]\d{3})+|\d+)(?:,\d+)?\s*e\$(\s*\/\s*[a-ząćęłńóśźż]+)?/i;
  const price = s => +String(s).replace(/[.\s]/g, '') || 0;
  const isCaps = l => /[A-ZĄĆĘŁŃÓŚŹŻ]{3}/.test(l) && l === l.toUpperCase() && !/e\$|\d{2,}/.test(l);
  const UNIT = { d: 'dawka', t: 'tydzień', h: 'godzina', m: 'miesiąc', szt: 'szt.' };
  const cap = s => s ? s[0].toUpperCase() + s.slice(1) : s;

  // cechy z tekstu jednej pozycji
  function attrs(text) {
    const t = ' ' + text.replace(/\s+/g, ' ') + ' ', o = {}, used = [];
    const take = (re, fn) => { const m = t.match(re); if (m) { fn(m); used.push(m[0].trim()); } return m; };
    take(/\b(galeria|klinika|szpital|ulica|sklep|czarny rynek)\b/i, m => o.where = m[1].toLowerCase());
    take(/(\d+)\s*p\.?\s*(?:cbrps\w*|cyberpsych\w*)/i, m => o.cp = +m[1]);
    take(/zajmuje\s+(\S+)\s+gniazd\w*/i, m => o.slots = num(m[1].toLowerCase()));
    take(/(\S+)\s+gniazd\w*\s+na\s+(?:modyfikacje|opcje|chipy)/i, m => o.sl = num(m[1].toLowerCase()));
    const w = {};
    take(/(\d+)\s*obr\b\.?/i, m => w.d = +m[1]);
    take(/rana\s+kryt\.?\s*(\d+)/i, m => w.c = +m[1]);
    take(/([+-]?\d+)\s*arm\b/i, m => w.am = +m[1]);
    take(/(\d+)\s*rof\b/i, m => w.rof = +m[1]);
    take(/(\d+)\s*mag\b/i, m => w.mag = +m[1]);
    take(/(\d+)\s*rnge?\b/i, m => w.r = +m[1]);
    if (w.d) { w.k = w.rof || w.mag ? 'gun' : 'melee'; o.w = w; }
    take(/\bpancerz(?:a)?\s+(\d+)\b/i, m => { const n = +m[1]; o.ar = { h: n, t: n, a: n, l: n }; });
    // wymagania i efekt: reszta tekstu po przecinkach
    const req = [], eff = [];
    for (let seg of text.split(/,\s+|;\s+|\s[–-]\s/)) {
      seg = seg.trim().replace(/\.$/, ''); if (!seg) continue;
      if (used.some(u => seg.includes(u) && seg.length <= u.length + 4)) continue;
      if (/^(koszt\s*)?\d[\d.\s]*e\$/i.test(seg)) continue;
      if (/^wymag/i.test(seg)) req.push(seg.replace(/^wymag\w*\s*/i, '')); else eff.push(seg);
    }
    if (req.length) o.req = req.join(', ');
    if (eff.length) o.eff = eff.join(', ');
    return o;
  }

  function parse(text, def) {
    def = def || {};
    const lines = String(text || '').replace(/\r/g, '').split('\n');
    const out = [];
    let cat = def.cat || '', fam = '', famDesc = [], famReq = '', mode = 'desc', cur = null, blank = true, capsPrev = false, titleCont = false, subh = '';
    const close = () => {
      if (!cur) return;
      const a = attrs(cur.raw);
      if ((cur.raw.match(new RegExp(PRICE.source, 'gi')) || []).length > 1) { delete a.w; delete a.ar; }
      const e = { n: cur.n, cat: cur.cat || 'Inne', fam: cur.fam || '', price: cur.price, ...a };
      if (cur.unit) e.unit = cur.unit;
      if (cur.mid) e.eff = [cur.mid, e.eff].filter(Boolean).join(', ');
      if (cur.long) { e.desc = cur.raw.trim(); delete e.eff; }
      if (cur.famDesc) e.desc = [cur.famDesc, e.desc].filter(Boolean).join('\n');
      if (cur.famReq && !e.req) e.req = cur.famReq;
      e.kind = def.kind && def.kind !== 'auto' ? def.kind : /cyber|borg|neuro|konwers|wszczep|implant/i.test(e.cat + ' ' + e.fam) ? 'cyber'
        : e.w ? 'weapon' : e.ar ? 'armor' : /drag|narkot|stymul|farmac|toksyn|trucizn/i.test(e.cat) ? 'drug' : /usług|terapi|leczen/i.test(e.cat + ' ' + e.n) ? 'service' : 'item';
      if (e.kind === 'drug' && cur.long) { e.eff = ''; }
      out.push(e); cur = null;
    };
    const start = (n, rest, p, unit, mid, long) => {
      close();
      cur = { n: cap(n.trim().replace(/[:,–-]\s*$/, '').trim()), cat, fam: mode === 'desc' && !long ? '' : fam, price: p, unit, raw: rest, mid: (mid || '').trim().replace(/[\s–,:-]+$/, ''), long,
        famDesc: mode === 'types' ? famDesc.join(' ') : '', famReq: mode === 'types' ? famReq : '' };
      if (long) cur.fam = '';
      if (long && fam && cur.n === fam) cur.famDesc = '';
    };
    for (let raw of lines) {
      const l = raw.trim();
      if (!l) { if (cur && !cur.long) close(); blank = true; capsPrev = false; continue; }
      if (/^\d{1,3}$/.test(l) || /\.{4,}/.test(l) || /^spis treści$/i.test(l)) continue;
      if (titleCont) { fam += l; titleCont = false; continue; }
      if (isCaps(l) && !PRICE.test(l)) {
        close();
        const t = l.replace(/\s+/g, ' ').toLowerCase().replace(/(^|\s|\()(\p{L})/gu, (m, a, b) => a + b.toUpperCase());
        cat = capsPrev ? cat + ' ' + t : cap(t.toLowerCase()); capsPrev = true; fam = ''; mode = 'desc'; blank = true; continue;
      }
      capsPrev = false;
      if (/^dostępne typy/i.test(l)) { close(); mode = 'types'; blank = false; continue; }
      if (/^modyfikacje/i.test(l)) { close(); mode = /brak/i.test(l) ? 'none' : 'mods'; blank = false; continue; }
      const pm = l.match(PRICE), many = (l.match(new RegExp(PRICE.source, 'gi')) || []).length > 1;
      // wiersz zawinięty z poprzedniego akapitu albo kilka cen w jednym wierszu – dopisz do bieżącej pozycji / opisu
      if (pm && !blank && (many || pm.index === 0) && !/^[•\-–*]/.test(l)) {
        if (cur) { cur.raw += ' ' + l; continue; }
        if (mode === 'desc' && fam) { famDesc.push(l); continue; }
      }
      if (pm && mode === 'desc' && fam && !blank && !cur && famDesc.length && !/^[•\-–*]/.test(l)) { famDesc.push(l); continue; }
      // podtytuł zakończony dwukropkiem („Chip pasywny – np. …:”)
      if (!pm && /:$/.test(l) && l.length < 80) { close(); subh = l.replace(/:$/, '').replace(/\s[–-]\s.*$/, '').trim(); blank = false; continue; }
      const unit = pm && pm[2] ? (UNIT[pm[2].replace(/[\s/]/g, '').toLowerCase()] || pm[2].replace(/[\s/]/g, '')) : '';
      if (pm) {
        const before = l.slice(0, pm.index), after = l.slice(pm.index + pm[0].length).replace(/^[\s.,;:–-]+/, '');
        const bullet = /^[•\-–*]\s*/.test(before) || (/^[•\-–*]/.test(l));
        const b = before.replace(/^[•\-–*]\s*/, '');
        if (/^jest\b.*\btyp/i.test(b) || /^(koszt|cena)\s*$/i.test(b.trim())) { start(fam || 'Pozycja', after, price(pm[1]), unit, ''); blank = false; continue; }
        if (!b.trim()) {
          // cena na początku: „50e$/d. Efekt główny…” (rodzina = pozycja) albo „• 200e$/t podróby, …”
          if (bullet) { const sg = after.split(/,\s*|\.\s*/); const nm = (/^za\s/i.test(sg[0]) && sg[1] ? sg[1] : sg[0]).trim(); start(`${fam} – ${nm}`, after.replace(nm, ''), price(pm[1]), unit || (/za dawk/i.test(after) ? 'dawka' : ''), ''); }
          else start(fam || 'Pozycja', after, price(pm[1]), unit, '', true);
          blank = false; continue;
        }
        const sep = b.match(/^(.*?)(?::|,|\s[–-]\s)\s*(.*)$/);
        let name = sep ? sep[1] : b, mid = sep ? sep[2] : '';
        if (/^\[.*\]$/.test(mid.trim().replace(/,$/, ''))) mid = '';
        if (/^[+\d]/.test(name.trim()) && (subh || fam)) name = `${subh || fam} ${name.trim()}`;
        if (/^(type|typ)\s*\S+$/i.test(name.trim()) && fam) name = `${fam} ${name.trim()}`;
        else if (fam && name.trim().toLowerCase() === fam.toLowerCase() && mode === 'types') name = `${fam}${mid ? '' : ''}`;
        if (name.length > 80) { mid = name; name = fam || name.slice(0, 60); }
        start(name, after, price(pm[1]), unit, mid);
        blank = false; continue;
      }
      const titleLike = blank && l.length <= 60 && !/[.,;:]$/.test(l) && /^[„"A-ZĄĆĘŁŃÓŚŹŻ0-9]/.test(l);
      if (cur) {
        if ((cur.long && !titleLike) || !blank) { cur.raw += ' ' + l; blank = false; continue; }
      }
      // tytuł rodziny: krótka linia po pustej
      const dash = l.match(/^([A-ZĄĆĘŁŃÓŚŹŻ][^–]{2,40})\s[–-]\s/);
      if (blank && dash && l.length > 60) { close(); fam = dash[1].trim(); famDesc = [l.slice(dash[0].length)]; famReq = ''; subh = ''; mode = 'types'; blank = false; continue; }
      if (titleLike) {
        close(); fam = l.replace(/^["„]|["”]$/g, '').replace(/-$/, '-'); titleCont = /-$/.test(l); if (titleCont) fam = fam.slice(0, -1);
        famDesc = []; famReq = ''; subh = ''; mode = 'desc'; blank = false; continue;
      }
      if (mode === 'desc' && fam) { if (/^wymag/i.test(l)) famReq = l.replace(/^wymag\w*\s*/i, '').replace(/\.$/, ''); else famDesc.push(l); }
      blank = false;
    }
    close();
    // duplikaty nazw w obrębie rodziny – dopisz numer wariantu
    const seen = {};
    for (const e of out) { const k = e.fam + '|' + e.n; seen[k] = (seen[k] || 0) + 1; if (seen[k] > 1) e.n += ` (wariant ${seen[k]})`; }
    for (const e of out) for (const k of Object.keys(e)) if (e[k] === '' || e[k] === undefined) delete e[k];
    return out;
  }
  const api = { parse, attrs };
  if (typeof module === 'object' && module.exports) module.exports = api; else root.CatParse = api;
})(typeof window !== 'undefined' ? window : globalThis);
