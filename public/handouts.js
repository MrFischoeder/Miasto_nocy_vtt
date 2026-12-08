/* Szablony handoutów: MG wpisuje tekst i kilka pól, szablon nadaje wygląd (e-mail, gazeta, raport…).
   Formatowanie tekstu: pusta linia = nowy akapit, „# ” na początku linii = śródtytuł, „- ” = punkt listy,
   **pogrubienie**, _kursywa_, [[zaczernione]] = tekst zamazany cenzurą. Nazwy firm i redakcji wpisuje MG. */
(function (root) {
  'use strict';
  const esc = v => String(v ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const inline = s => s.replace(/\[\[(.+?)\]\]/g, (_, x) => `<span class="tp-red" title="zaczernione">${'█'.repeat(Math.min(40, Math.max(3, x.length)))}</span>`)
    .replace(/\*\*(.+?)\*\*/g, '<b>$1</b>').replace(/(^|[\s(„])_(.+?)_(?=[\s).,!?:;”]|$)/g, '$1<i>$2</i>');
  function md(text) {
    const out = []; let para = [], list = [];
    const flush = () => { if (para.length) out.push(`<p>${para.map(inline).join('<br>')}</p>`); para = []; if (list.length) out.push(`<ul>${list.map(x => `<li>${inline(x)}</li>`).join('')}</ul>`); list = []; };
    for (const raw of esc(text || '').split(/\r?\n/)) {
      const l = raw.trimEnd();
      if (!l.trim()) { flush(); continue; }
      const h = l.match(/^#{1,3}\s+(.*)$/); if (h) { flush(); out.push(`<h4>${inline(h[1])}</h4>`); continue; }
      const li = l.match(/^\s*[-•]\s+(.*)$/); if (li) { if (para.length) { out.push(`<p>${para.map(inline).join('<br>')}</p>`); para = []; } list.push(li[1]); continue; }
      if (list.length) flush();
      para.push(l);
    }
    flush();
    return out.join('');
  }
  const F = {
    src: ['src', 'Firma / redakcja / jednostka'], from: ['from', 'Od (nadawca, autor)'], to: ['to', 'Do (adresat)'], subj: ['subj', 'Temat'],
    date: ['date', 'Data'], ref: ['ref', 'Numer / sygnatura'], extra: ['extra', 'Dodatkowe']
  };
  const fld = (k, label, ph) => [k, label || F[k][1], ph || ''];
  const red = s => s.replace(/\[\[(.+?)\]\]/g, (_, x) => `<span class="tp-red" title="zaczernione">${'█'.repeat(Math.min(40, Math.max(3, x.length)))}</span>`);
  const v = (m, k, d) => red(esc((m && m[k]) || d || ''));
  const img = (h, url, cls) => url ? `<figure class="tp-fig ${cls || ''}"><img src="${esc(url)}" alt=""></figure>` : '';

  const T = [
    { id: 'plain', name: 'Bez szablonu (zwykły tekst i obrazek)', fields: [],
      html: (h, m, b, u) => `<div class="tp tp-plain">${img(h, u)}${b}</div>` },
    { id: 'corp', name: 'E-mail korporacyjny', fields: [fld('src', 'Korporacja / dział', 'np. Helix Dynamics – Dział Bezpieczeństwa'), fld('from', 'Od', 'm.voss@helix.corp'), fld('to', 'Do'), fld('date'), fld('subj'), fld('ref', 'Sygnatura', 'HX-SEC-2291')],
      html: (h, m, b, u) => `<div class="tp tp-corp"><div class="tc-bar"><span class="tc-logo">◆ ${v(m, 'src', 'KORPORACJA')}</span><span class="tc-sec">poczta wewnętrzna · szyfrowanie klasy A</span></div>
        <table class="tc-head"><tr><th>Od</th><td>${v(m, 'from')}</td></tr><tr><th>Do</th><td>${v(m, 'to')}</td></tr><tr><th>Data</th><td>${v(m, 'date')}</td></tr><tr><th>Temat</th><td><b>${v(m, 'subj', h.title)}</b></td></tr></table>
        <div class="tc-body">${img(h, u)}${b}</div><div class="tc-foot">Wiadomość poufna, przeznaczona wyłącznie dla adresata. Przekazanie jej osobom trzecim narusza umowę o pracę i regulamin bezpieczeństwa informacji.${m.ref ? ' · ' + v(m, 'ref') : ''}</div></div>` },
    { id: 'priv', name: 'Prywatna wiadomość (komunikator)', fields: [fld('from', 'Od (imię / ksywa)'), fld('to', 'Do'), fld('date', 'Godzina / data')],
      html: (h, m, b, u) => `<div class="tp tp-priv"><div class="tv-head"><span class="tv-av">${esc(((m && m.from) || '?').trim().slice(0, 1).toUpperCase() || '?')}</span><div><b>${v(m, 'from', 'Nieznany numer')}</b><small>🔒 szyfrowane od końca do końca${m.to ? ' · do: ' + v(m, 'to') : ''}</small></div></div>
        <div class="tv-chat"><div class="tv-bub">${img(h, u)}${b}<span class="tv-time">${v(m, 'date')} ✓✓</span></div></div></div>` },
    { id: 'hack', name: 'Wiadomość hakera (groźba, przeciek)', fields: [fld('from', 'Ksywa hakera', 'np. ZER0_DAY'), fld('to', 'Cel'), fld('ref', 'Węzeł / adres', '0x7F:13:99'), fld('extra', 'Podpis na końcu', '// widzimy cię')],
      html: (h, m, b, u) => `<div class="tp tp-hack"><div class="th-top">&gt;&gt;&gt; PRZECHWYCONO TRANSMISJĘ · węzeł ${v(m, 'ref', '???')} · śledzenie: NIEUDANE</div>
        <h2 class="th-title" data-t="${esc(h.title)}">${esc(h.title)}</h2><div class="th-meta">od: <b>${v(m, 'from', 'anonim')}</b>${m.to ? ' &nbsp;→&nbsp; cel: <b>' + v(m, 'to') + '</b>' : ''}</div>
        <div class="th-body">${img(h, u, 'th-img')}${b}</div><div class="th-sig">${v(m, 'extra', '// ta wiadomość skasuje się sama. ty też możesz.')}</div></div>` },
    { id: 'news', name: 'Serwis informacyjny (portal)', fields: [fld('src', 'Nazwa serwisu', 'np. Puls Miasta 24/7'), fld('subj', 'Lead (pogrubiony wstęp)'), fld('from', 'Autor'), fld('date'), fld('ref', 'Etykieta', 'PILNE / KRYMINALNE / BIZNES')],
      html: (h, m, b, u) => `<div class="tp tp-news"><div class="tn-bar"><span class="tn-logo">${v(m, 'src', 'PULS MIASTA 24/7')}</span><span>na żywo · ${v(m, 'date')}</span></div>
        ${m.ref ? `<span class="tn-tag">${v(m, 'ref')}</span>` : ''}<h1 class="tn-h">${esc(h.title)}</h1>${m.subj ? `<p class="tn-lead">${v(m, 'subj')}</p>` : ''}
        <div class="tn-by">${m.from ? 'Autor: <b>' + v(m, 'from') + '</b> · ' : ''}${v(m, 'date')}</div>${img(h, u, 'tn-img')}<div class="tn-body">${b}</div>
        <div class="tn-foot">Udostępnij · Komentarze (2 341) · Czytaj też: Prognoza smogu na weekend</div></div>` },
    { id: 'tabloid', name: 'Brukowiec / tabloid', fields: [fld('src', 'Tytuł gazety', 'np. NEONOWY SKANDAL'), fld('subj', 'Podtytuł'), fld('ref', 'Naklejka', 'SZOK!'), fld('from', 'Autor'), fld('date')],
      html: (h, m, b, u) => `<div class="tp tp-tab"><div class="tt-mast">${v(m, 'src', 'NEONOWY SKANDAL')}<small>${v(m, 'date')}</small></div>
        ${m.ref ? `<span class="tt-star">${v(m, 'ref')}</span>` : ''}<h1 class="tt-h">${esc(h.title)}</h1>${m.subj ? `<p class="tt-sub">${v(m, 'subj')}</p>` : ''}
        ${img(h, u, 'tt-img')}<div class="tt-body">${b}</div>${m.from ? `<div class="tt-by">— ${v(m, 'from')}</div>` : ''}</div>` },
    { id: 'zine', name: 'Podziemny zin / wolne media', fields: [fld('src', 'Nazwa zinu / kanału', 'np. GŁOS Z DOŁU'), fld('from', 'Autor / kolektyw'), fld('date', 'Numer / data')],
      html: (h, m, b, u) => `<div class="tp tp-zine"><div class="tz-mast"><span>${v(m, 'src', 'GŁOS Z DOŁU')}</span><small>${v(m, 'date', 'nr 13')} · kopiuj i podawaj dalej</small></div>
        <h1 class="tz-h"><span>${esc(h.title)}</span></h1>${img(h, u, 'tz-img')}<div class="tz-body">${b}</div><div class="tz-foot">${m.from ? v(m, 'from') + ' · ' : ''}ONI KŁAMIĄ · MY PISZEMY</div></div>` },
    { id: 'police', name: 'Raport / komunikat policyjny', fields: [fld('src', 'Jednostka', 'np. Komenda Miejska – Wydział Zabójstw'), fld('ref', 'Nr sprawy', 'RSD-1127/77'), fld('date'), fld('from', 'Funkcjonariusz'), fld('subj', 'Dotyczy'), fld('extra', 'Klauzula', 'ZASTRZEŻONE')],
      html: (h, m, b, u) => `<div class="tp tp-pol"><div class="tp-band"><span class="tp-badge">★</span><div><b>${v(m, 'src', 'POLICJA MIEJSKA')}</b><small>${esc(h.title)}</small></div><span class="tp-cls">${v(m, 'extra', 'ZASTRZEŻONE')}</span></div>
        <table class="tp-grid"><tr><th>Nr sprawy</th><td>${v(m, 'ref')}</td><th>Data</th><td>${v(m, 'date')}</td></tr><tr><th>Funkcjonariusz</th><td>${v(m, 'from')}</td><th>Dotyczy</th><td>${v(m, 'subj')}</td></tr></table>
        <div class="tp-body">${img(h, u, 'tp-ev')}${b}</div><div class="tp-sign"><span>Podpis funkcjonariusza: ________________</span><span class="tp-stamp">${v(m, 'extra', 'ZASTRZEŻONE')}</span></div></div>` },
    { id: 'mil', name: 'Dokument wojskowy', fields: [fld('extra', 'Klauzula', 'ŚCIŚLE TAJNE'), fld('src', 'Jednostka', 'np. 4. Batalion Szybkiego Reagowania'), fld('ref', 'Nr dokumentu', 'OP/77/913'), fld('date'), fld('from', 'Nadawca'), fld('to', 'Adresat'), fld('subj', 'Operacja / temat')],
      html: (h, m, b, u) => `<div class="tp tp-mil"><div class="tm-cls">${v(m, 'extra', 'ŚCIŚLE TAJNE')}</div><div class="tm-head"><div><b>${v(m, 'src', 'DOWÓDZTWO OPERACYJNE')}</b><small>egz. nr 1 · ${v(m, 'ref')}</small></div><div>${v(m, 'date')}</div></div>
        <table class="tm-grid"><tr><th>OD:</th><td>${v(m, 'from')}</td></tr><tr><th>DO:</th><td>${v(m, 'to')}</td></tr><tr><th>DOT.:</th><td><b>${v(m, 'subj', h.title)}</b></td></tr></table>
        <h2 class="tm-t">${esc(h.title)}</h2><div class="tm-body">${img(h, u, 'tm-img')}${b}</div><div class="tm-stamp">${v(m, 'extra', 'ŚCIŚLE TAJNE')}</div><div class="tm-cls">${v(m, 'extra', 'ŚCIŚLE TAJNE')}</div></div>` },
    { id: 'fixer', name: 'Zlecenie od fixera', fields: [fld('from', 'Zleceniodawca', 'np. Pani Lin'), fld('subj', 'Cel / robota'), fld('extra', 'Zapłata', '15 000 e$ + premia'), fld('date', 'Termin'), fld('ref', 'Miejsce spotkania')],
      html: (h, m, b, u) => `<div class="tp tp-fix"><div class="tf-top"><span>ZLECENIE</span><span class="tf-blink">● połączenie bezpieczne</span></div><h2 class="tf-h">${esc(h.title)}</h2>
        <div class="tf-grid"><div><small>zleceniodawca</small><b>${v(m, 'from', '—')}</b></div><div><small>cel</small><b>${v(m, 'subj', '—')}</b></div><div><small>zapłata</small><b class="tf-pay">${v(m, 'extra', 'do negocjacji')}</b></div><div><small>termin</small><b>${v(m, 'date', '—')}</b></div>${m.ref ? `<div><small>spotkanie</small><b>${v(m, 'ref')}</b></div>` : ''}</div>
        <div class="tf-body">${img(h, u)}${b}</div><div class="tf-foot">bez pytań · bez nazwisk · spal po przeczytaniu</div></div>` },
    { id: 'med', name: 'Dokumentacja medyczna', fields: [fld('src', 'Klinika', 'np. Klinika Świętej Łucji – Oddział Urazowy'), fld('to', 'Pacjent'), fld('from', 'Lekarz'), fld('date'), fld('ref', 'Nr karty'), fld('subj', 'Rozpoznanie')],
      html: (h, m, b, u) => `<div class="tp tp-med"><div class="td-head"><span class="td-cross">✚</span><div><b>${v(m, 'src', 'KLINIKA MIEJSKA')}</b><small>${esc(h.title)}</small></div><span class="td-ref">${v(m, 'ref')}</span></div>
        <table class="td-grid"><tr><th>Pacjent</th><td>${v(m, 'to')}</td><th>Data</th><td>${v(m, 'date')}</td></tr><tr><th>Lekarz</th><td>${v(m, 'from')}</td><th>Rozpoznanie</th><td>${v(m, 'subj')}</td></tr></table>
        <div class="td-ekg"></div><div class="td-body">${img(h, u)}${b}</div><div class="td-foot">Dokumentacja objęta tajemnicą lekarską. Udostępnienie wymaga zgody pacjenta albo nakazu.</div></div>` },
    { id: 'wanted', name: 'List gończy / nagroda', fields: [fld('subj', 'Imię / ksywa poszukiwanego'), fld('extra', 'Nagroda', '50 000 e$'), fld('src', 'Wystawca', 'np. Komenda Miejska / Biuro Łowców Nagród'), fld('ref', 'Nr listu'), fld('date')],
      html: (h, m, b, u) => `<div class="tp tp-want"><div class="tw-h">${esc(h.title || 'POSZUKIWANY')}</div>${u ? img(h, u, 'tw-img') : '<div class="tw-noimg">brak zdjęcia</div>'}
        <div class="tw-name">${v(m, 'subj', 'NIEZNANY')}</div>${m.extra ? `<div class="tw-pay">NAGRODA<br><b>${v(m, 'extra')}</b></div>` : ''}<div class="tw-body">${b}</div>
        <div class="tw-foot">${v(m, 'src', 'Wystawca nieznany')}${m.ref ? ' · ' + v(m, 'ref') : ''}${m.date ? ' · ' + v(m, 'date') : ''}</div></div>` },
    { id: 'note', name: 'Odręczna notatka', fields: [fld('from', 'Podpis'), fld('date', 'Data (opcjonalnie)')],
      html: (h, m, b, u) => `<div class="tp tp-note"><div class="tk-pin"></div>${h.title ? `<div class="tk-t">${esc(h.title)}</div>` : ''}${img(h, u, 'tk-img')}<div class="tk-body">${b}</div>${m.from ? `<div class="tk-sig">— ${v(m, 'from')}</div>` : ''}${m.date ? `<div class="tk-date">${v(m, 'date')}</div>` : ''}</div>` },
  ];
  // przykłady do wstawienia jednym kliknięciem (MG podmienia treść)
  const EX = {
    plain: { title: 'Zdjęcie z monitoringu', text: 'Kadr z kamery na parkingu, godz. 02:14. Twarz kierowcy nieostra, tablice zdjęte.' },
    corp: { title: 'Przeniesienie zasobów – projekt KRUK', meta: { src: 'Helix Dynamics – Dział Bezpieczeństwa', from: 'm.voss@helix.corp', to: 'zespol-k7@helix.corp', date: '14.03, 23:41', subj: 'Przeniesienie zasobów – projekt KRUK', ref: 'HX-SEC-2291' },
      text: 'Zespół K7,\n\nw związku z wyciekiem z laboratorium w Dokach transport prototypu zostaje przyspieszony. Kontener opuści magazyn nr 4 **jutro o 03:00**.\n\n# Wytyczne\n- konwój bez oznaczeń, dwa pojazdy eskorty\n- łączność wyłącznie kanałem [[ZIELONY-9]]\n- świadkowie mają zostać „przekonani”\n\nPamiętajcie: oficjalnie ten projekt nie istnieje.\n\nM. Voss\nDyrektor ds. bezpieczeństwa' },
    priv: { title: 'Wiadomość od siostry', meta: { from: 'Siostra', date: '01:12' }, text: 'Nie wracaj dziś do mieszkania. Byli tu jacyś ludzie w szarych płaszczach i pytali o ciebie.\n\nPowiedziałam, że wyjechałeś. Chyba mi nie uwierzyli.\n\nZadzwoń z budki, nie z tego numeru. Kocham cię, idioto.' },
    hack: { title: 'Wiemy, co zrobiliście', meta: { from: 'ZER0_DAY', to: 'wasza drużyna', ref: '0x7F:13:99', extra: '// tik-tak. macie 48 godzin.' },
      text: 'Myśleliście, że nikt nie patrzy, kiedy wynosiliście dane z serwerowni?\n\nMamy nagrania z kamer, logi waszych decków i adres, pod którym śpi wasz netrunner.\n\nChcemy **połowę zapłaty** na portfel, który znajdziecie w załączniku. Albo te pliki trafią do waszego zleceniodawcy – razem z informacją, kto je sprzedał.' },
    news: { title: 'Pożar w Dokach: trzy ofiary, korporacja milczy', meta: { src: 'Puls Miasta 24/7', subj: 'Nad ranem ogień strawił magazyn nr 4 w Dokach. Służby nie wpuszczają dziennikarzy na teren.', from: 'Ewa Szram', date: '15.03, 06:20', ref: 'PILNE' },
      text: 'Pierwsze zgłoszenie wpłynęło o 3:07. Świadkowie mówią o serii wybuchów i o „ludziach w pancerzach”, którzy wynosili skrzynie, zanim przyjechała straż.\n\nMagazyn wynajmowała spółka zależna jednej z największych korporacji w mieście. Jej rzecznik odmówił komentarza.\n\n# Co wiemy\n- trzy osoby nie żyją, dwie są w stanie ciężkim\n- teren zabezpieczyła prywatna ochrona, nie policja\n- monitoring okolicy „uległ awarii”\n\nSprawę będziemy śledzić.' },
    tabloid: { title: 'Gwiazda neonowej sceny z NOWYM CIAŁEM!', meta: { src: 'NEONOWY SKANDAL', subj: 'Fani w szoku: „To już nie jest ona!”', ref: 'SZOK!', date: 'wydanie nocne' },
      text: 'Nasi informatorzy z kliniki potwierdzają: piosenkarka wymieniła **ponad 60%** ciała na chrom. Za operację zapłaciła podobno pół miliona eurodolców.\n\nCo na to jej były menedżer? „Ona sprzedała duszę. Dosłownie.”' },
    zine: { title: 'Kto naprawdę rządzi Dokami?', meta: { src: 'GŁOS Z DOŁU', from: 'Kolektyw Szczur', date: 'nr 13' },
      text: 'Policja nie przyjeżdża. Straż nie przyjeżdża. Przyjeżdżają ONI – w szarych furgonetkach bez tablic.\n\nW zeszłym tygodniu zniknęło sześcioro ludzi z bloku przy Kanałowej. Nikt nie zgłosił zaginięcia. Bo komu?\n\nPatrzcie, notujcie, nagrywajcie. Przekażcie ten zin dalej.' },
    police: { title: 'Raport z oględzin miejsca zdarzenia', meta: { src: 'Komenda Miejska – Wydział Zabójstw', ref: 'RSD-1127/77', date: '15.03, 04:50', from: 'sierż. T. Kowal', subj: 'zabójstwo, ul. Kanałowa 12', extra: 'ZASTRZEŻONE' },
      text: 'Na miejscu zastano zwłoki mężczyzny, ok. 40 lat, wszczepy w obu rękach (usunięte po śmierci – ślady narzędzia chirurgicznego).\n\nŁusek brak. Na ścianie namalowany symbol: trzy pionowe kreski przekreślone ukośnie.\n\nŚwiadek (ur. [[dane utajnione]]) widział dwie osoby oddalające się w kierunku nabrzeża.\n\nZalecenie: przekazać sprawę wyżej. **Nie nadawać rozgłosu.**' },
    mil: { title: 'Rozkaz operacyjny – KRUK', meta: { extra: 'ŚCIŚLE TAJNE', src: 'Dowództwo Sił Szybkiego Reagowania', ref: 'OP/77/913', date: '14.03', from: 'płk [[nazwisko usunięte]]', to: 'dowódca plutonu 2', subj: 'operacja KRUK' },
      text: '# 1. Sytuacja\nW strefie Doków działa uzbrojona grupa najemników. Grupa weszła w posiadanie [[obiekt usunięty]].\n\n# 2. Zadanie\nOdzyskać obiekt. Świadków nie pozostawiać.\n\n# 3. Wykonanie\n- wejście o 03:00 od strony nabrzeża\n- łączność na kanale [[usunięto]]\n- wsparcie powietrzne w gotowości\n\nPo wykonaniu zniszczyć niniejszy dokument.' },
    fixer: { title: 'Ciche wejście, cichy wynik', meta: { from: 'Pani Lin', subj: 'odzyskać skrzynkę z magazynu nr 4', extra: '15 000 e$ + premia', date: 'do świtu', ref: 'bar „Ostatni Peron”, boks 3' },
      text: 'Mam dla was robotę. Skrzynka, szara, z naklejką ostrzegawczą. Nie otwierać.\n\nOchrona: czterech ludzi, jeden z wszczepami bojowymi. Kamery mogę wam wyłączyć na **dziesięć minut**.\n\nJak coś pójdzie nie tak, nie znacie mnie.' },
    med: { title: 'Karta wypisowa', meta: { src: 'Klinika Świętej Łucji – Oddział Urazowy', to: 'NN, mężczyzna, ok. 30 lat', from: 'dr A. Wróbel', date: '15.03', ref: 'KŁ-55821', subj: 'odrzucenie wszczepu, zatrucie' },
      text: 'Pacjent przywieziony nieprzytomny. Wszczep w lewym przedramieniu **nieznanego producenta**, bez numeru seryjnego.\n\nWe krwi ślady syntetycznego stymulantu – skład nie pasuje do żadnej znanej substancji.\n\n# Zalecenia\n- immunosupresanty, profesjonalne\n- kontrola za tydzień\n\nPacjent opuścił klinikę na własne żądanie w nocy. Rachunek nieuregulowany.' },
    wanted: { title: 'POSZUKIWANY', meta: { subj: '„Kruk” – Adam Brzeski', extra: '50 000 e$', src: 'Komenda Miejska', ref: 'LG-0913', date: '15.03' },
      text: 'Poszukiwany w związku z napadem na transport w Dokach. Wzrost ok. 185 cm, cyberoko (czerwona tęczówka), tatuaż kruka na szyi.\n\n**Uzbrojony i niebezpieczny.** Informacje przekazuj pod numer alarmowy. Nagroda tylko za żywego.' },
    note: { title: 'Nie ufaj Lin', meta: { from: 'J.' }, text: 'Ona sprzedała już dwie ekipy.\n\nSkrzynka nie jest dla niej – jest dla tych, przed którymi uciekasz.\n\nSpotkajmy się przy starym moście, 4:00. Przyjdź sam.' },
  };
  const byId = Object.fromEntries(T.map(t => [t.id, t]));
  function render(h, url) { const t = byId[h.tpl] || byId.plain; return t.html(h, h.meta || {}, md(h.text), url || ''); }
  const api = { list: T, get: id => byId[id] || byId.plain, render, md, example: id => EX[id] || null };
  if (typeof module !== 'undefined' && module.exports) module.exports = api; else root.Handouts = api;
})(typeof window !== 'undefined' ? window : globalThis);
