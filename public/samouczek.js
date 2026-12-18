/* Samouczek Miasta Nocy – zastępuje instrukcję PDF.
   Dostępny z ekranu logowania, z lobby i w grze (pasek boczny, menu konta). W grze krok może
   „pokazać na ekranie”: przełącza zakładkę i podświetla właściwy element programu.
   Treść jest niżej w CH; obrazki to zrzuty z public/samouczek/ (npm run samouczek). */
(() => {
  'use strict';
  const IMG = '/samouczek/', LS = 'mn-tut';
  const q = s => document.querySelector(s), qa = s => [...document.querySelectorAll(s)];

  /* ---------- nowości ----------
     Każda zmiana, którą widać w programie albo która zmienia sposób obsługi, dostaje wpis NA GÓRZE tej listy
     (id: data-krótka-nazwa). Po aktualizacji serwera użytkownicy zobaczą powiadomienie „Co nowego”.
     who: all | gracz | mg; show jak w krokach samouczka. Test test/samouczek.js pilnuje formatu. */
  const NEWS = [
    { id: '2026-12-18-nowe-dokumenty-grupy', date: '2026-12-18', who: 'all', t: 'Nowe wersje dokumentów grupy: kości, forsowanie, dragi, zabezpieczenia', show: { sel: '#trayB' },
      h: `<p>Program przeliczyliśmy według poprawionych dokumentów grupy (zasady, broń, medycyna, systemy):</p>
        <ul><li><b>Kości:</b> każdy <b>fumbl</b> (jedynka) redukuje sukces. Brak sukcesów to porażka, a gdy fumble zostają – <b>krytyczna porażka</b>. Test handlu i inne liczą już sukcesy po odjęciu fumbli.</li>
        <li><b>Forsowanie:</b> fumbl przed forsowaniem albo po nim kosztuje tyle <b>ran</b> (test Ciała lub Refleksu) albo <b>stresu</b> (Umysłu lub Psyche), ile fumbli – program dopisze je w karcie postaci.</li>
        <li><b>Broń:</b> fumble przy forsowanym strzale obniżają niezawodność o tyle, ile ich było; przy 0 broń jest <b>zniszczona</b> (nie ma już zacięć). Nowe karabiny maszynowe w katalogu: <b>M249</b> i <b>M60</b>.</li>
        <li><b>Dragi, leki i trucizny (cpyze)</b> – nowy pakiet wiernie z dokumentu medycznego: stymulatory (Czarna Szpryca, Dopalacz, Berserker, Prime Time, Sixgun, Timewarp, NeuroDusk, IronMind, Frostbite, SynthGlow), rozrywkowe (Grzmot, Syntkoka, Błękitne Szkło, VibeX, Cyberdream, Chromatic Bliss), Sedative i Veritas, biotoksyny, mykotoksyny, komponenty, immunosupresanty i neurostymulatory. Wymyślony wcześniej pakiet „Dragi i leki” jest teraz w <b>pakietach opcjonalnych</b> – MG może go dodać ręcznie.</li>
        <li><b>🛡️ Zabezpieczenia baz:</b> nowe systemy sterujące (podstawowy 15%, zaawansowany 50%, konstrukt 200%, szczątkowa AI 400%) z listą tego, co rozpoznają; centralka nie ma już osobnego zabezpieczenia sprzętowego; <b>deszyfrator</b>; płatne funkcje kamer; kable mają Montaż; <b>wieżyczki strażnicze</b> z tabelą trafień.</li></ul>` },
    { id: '2026-12-15-nowa-bron-tryb-budowy', date: '2026-12-15', who: 'all', t: 'Nowa broń, tryb budowy i ręczna edycja zabezpieczeń', show: { tab: 'stash', sel: '#stL' },
      h: `<p><b>Katalog „Broń i wyposażenie (cpyze)”</b> ma nową broń z dokumentu grupy: 25 pistoletów (Beretty, Colty, Desert Eagle, Glocki, HK…), <b>pistolety maszynowe</b> (MP5, Uzi, PP-19 Bizon…), obrzyn, kolejne karabinki szturmowe i karabiny (AK, M16, G36, FN FAL…), <b>karabiny wyborowe i snajperskie</b> (PSG-1, Barret M95, Arasaka Sniper Mk1–Mk3) oraz <b>Modyfikację smart</b> (500 e$, 1 200 e$ dla broni snajperskiej). Glock 17, M4A1 (teraz 1 500 e$), Militech Tactical i FN SCAR mają poprawione parametry.</p>
        <p><b>🛡️ System zabezpieczeń</b> bazy ma teraz <b>tryb</b>: <b>🚧 w trakcie budowy</b> albo <b>✅ zbudowany</b>. System przechodzi w „zbudowany” sam, gdy test budowania zbierze cały Montaż; właściciel i MG mogą też przełączyć tryb przyciskiem.</p>
        <p>Nowy przycisk <b>✍ edycja ręczna</b> pozwala wpisać ręcznie wszystko: tryb, zebrany Montaż, zapłatę, cenę i Montaż całości, poziomy zabezpieczeń centralki oraz poziomy, cenę i Montaż każdego elementu. Puste pole = wartość z tabel. W projekcie systemu jest też <b>+ własny element</b> spoza tabel.</p>` },
    { id: '2026-12-15-zabezpieczenia-baz', date: '2026-12-15', who: 'all', t: 'Systemy zabezpieczeń w bazach', show: { tab: 'stash', sel: '#stL' },
      h: `<p>W miejscówce (zakładka <b>🚗 Pojazdy i bazy</b>) jest teraz sekcja <b>🛡️ System zabezpieczeń</b>. Ceny i Montaż są wiernie z dokumentu grupy:</p>
        <ul><li><b>centralka</b> Mod1 zdalna, Mod2 przewodowa albo Mod3 hybrydowa – cena za każdy punkt (kamerę albo czujnik); jej zabezpieczenie sprzętowe i systemowe podnosi cenę procentowo, a <b>system sterujący</b> (do Mini AI) dodaje poziomy;</li>
        <li><b>pamięć</b> (10 MEM za 200 e$; 1 MEM na punkt to dane z punktu przez 24 h), <b>monitory</b>, <b>kamery</b> i <b>czujniki</b> (ruchu, dymu, temperatury, nacisku, dźwięku) z własnymi zabezpieczeniami, <b>kable</b> za punkt;</li>
        <li>program liczy <b>cenę</b> i <b>Montaż</b>. <b>🔨 Test budowania</b>: każdy sukces to jeden Montaż i 1/2 h pracy. Gdy Montaż się zbierze, system <b>działa</b>;</li>
        <li><b>💰 zapłać</b> pobiera kasę z wybranej postaci.</li></ul>
        <p>Katalog „Broń i wyposażenie (cpyze)” ma nowe pozycje z dokumentu: centralki, pamięć, modyfikacje centralki, systemy sterujące, monitory, czujniki, kable i zabezpieczenia systemowe do +7. Granatnik M320 ma poprawiony opis.</p>` },
    { id: '2026-12-14-administracja', date: '2026-12-14', who: 'all', t: 'Właściciel serwera i administratorzy', show: { sel: '#acct' },
      h: `<p>Serwer ma teraz <b>właściciela</b> (konto z adresem ustalonym na serwerze) i <b>administratorów</b>, których właściciel może mianować.
        Oni widzą w lobby kartę <b>🛡️ Administracja</b> (i przycisk w menu ☰), a w niej panel:</p>
        <ul><li><b>Konta</b> – wszystkie konta z datą założenia, ostatnią wizytą, postaciami i grami; wylogowanie, link do nowego hasła, usuwanie nieużywanych kont;</li>
        <li><b>Gry</b> – rozmiar, pliki, ostatnia zmiana; przekazanie gry innemu MG, usuwanie porzuconych gier;</li>
        <li><b>Zmiany w bazie</b> – dziennik: kto, co i kiedy zmienił, z podsumowaniem;</li>
        <li><b>Porządki i kopie</b> – sprzątanie wygasłych sesji, osieroconych wpisów i plików; kopia bazy przed każdym usuwaniem;</li>
        <li><b>Ustawienia serwera</b> – rejestracja (otwarta, z kodem, zamknięta), limity plików, gier i postaci, pokaz, <b>ogłoszenie dla wszystkich</b>.</li></ul>
        <p>Zwykłych graczy i MG to nie zmienia – zobaczą najwyżej ogłoszenie na ekranie logowania i w lobby.</p>` },
    { id: '2026-12-12-poscig-zasady', date: '2026-12-12', who: 'all', t: 'Pościg przerobiony według zasad z podręcznika grupy', show: { tab: 'chase', sel: '#chBody' },
      h: `<p>Pościg działa teraz dokładnie według stron przysłanych przez MG grupy:</p>
        <ul><li><b>dystans</b>: Obok, Bliski, Średni, Daleki, Bardzo daleki; gdy po obu manewrach ścigany jest dalej niż Bardzo daleki, ucieka;</li>
        <li><b>manewry</b>: Goń / Uciekaj, Kryj się, Blokuj drogę, Przetnij drogę, Strzelaj, Inne i nowy <b>Zatrzymaj się i walcz</b> (kończy pościg, zaczyna się walka);</li>
        <li>po manewrze można <b>forsować</b> rzut (zaznacz przy wyborze), a ułatwienie i utrudnienie się znoszą;</li>
        <li><b>przeszkody</b> – trzy tabele po 12 pól z testami, skutkami porażki i patrolem (glina może go „odwołać” Kontaktami);</li>
        <li>pojazdy mają <b>Zwrotność</b> (zastępuje atrybut w testach Prowadzenia) i <b>Pancerz pojazdu</b> (2 kości, każdy sukces −1 obrażenie);</li>
        <li><b>taran</b>: połowa Wytrzymałości taranującego + nadmiarowe sukcesy − Pancerz; gdy coś przejdzie, uszkodzenie z <b>tabeli K12</b> rzucane kością zależną od Wytrzymałości;</li>
        <li><b>Rozbity</b> pojazd w powietrzu spada (K3 + strefy wysokości dla każdego na pokładzie); MG ustawia wysokość ▲▼ i „otwarty teren”.</li></ul>` },
    { id: '2026-12-12-bron-pancerze-opcjonalne', date: '2026-12-12', who: 'all', t: 'Katalog: wymyślona „Broń i pancerze” do dodania ręcznie, czytelniejsze przyciski', show: { tab: 'ks', sel: '[data-go=cat]' },
      h: `<p>Pakiet <b>„Broń i pancerze”</b> (wymyślone modele) zniknął z katalogów wszystkich kampanii. Podstawowa broń to teraz pakiet z dokumentu grupy. Pozycje zestawu startowego zostały, a postacie zachowują to, co już mają.</p>
        <p>MG może go dalej <b>przejrzeć i dodać</b>: Katalog → <b>📚 pakiety</b> → „➕ do dodania: Broń i pancerze” → przejrzyj pozycje.</p>
        <p>Przyciski <b>kup / dodaj / edytuj</b> w Księdze już na siebie nie nachodzą. W katalogu przyciski MG (edytuj, rozdaj, ukryj, usuń) są oddzielone od kupowania.</p>` },
    { id: '2026-12-12-bron-cpyze', date: '2026-12-12', who: 'all', t: 'Nowy pakiet: broń i wyposażenie z dokumentu grupy', show: { tab: 'ks', sel: '[data-go=cat]' },
      h: `<p>Katalog w każdej kampanii dostał pakiet <b>„Broń i wyposażenie (cpyze)”</b>, przepisany wiernie z dokumentu grupy:</p>
        <ul><li><b>broń biała</b> – maczeta, monokatana Kendachi, pałka policyjna, siekierka;</li>
        <li><b>broń palna</b> – Glock 17, shotgun (pompka), M4A1, Militech Tactical, FN SCAR, granatniki M203 i M320;</li>
        <li><b>systemy zabezpieczeń</b> – kamery (przemysłowa, jedno- i wielokanałowa, każda w dwóch wersjach) i modyfikacje zabezpieczeń.</li></ul>
        <p>Parametry broni są z tabeli: obrażenia, próg krytyczny, mod. pancerza, zasięg, szybkostrzelność, magazynek i niezawodność. Kaliber i wagę (w jednostkach z tabeli) widać w opisie pozycji. Maczeta ma teraz parametry z dokumentu.</p>` },
    { id: '2026-12-12-mapa-pakiet-serwer', date: '2026-12-12', who: 'mg', t: 'Wymiana mapy miasta na nowy pakiet', show: { tab: 'city', sel: '#t-city' },
      h: `<p>W <b>Miasto → 📦 importuj pakiet</b> jest przycisk <b>📥 użyj pakietu z serwera</b>: wymienia mapę tej gry na pakiet wgrany przez administratora.</p>
        <p>Przy wymianie (z serwera albo z plików) możesz <b>usunąć dzielnice i lokacje poprzedniego pakietu</b>, których nie ma w nowym. Twoje własne lokacje i lokacje drużyn zostają, a dzielnice i lokacje o tych samych oznaczeniach zachowują odkrycia i kronikę.</p>
        <p>Bez zaznaczenia „gracze widzą nowe lokacje” nowe miejsca są nieodkryte – odkrywasz je drużynom jak zwykle.</p>` },
    { id: '2026-12-11-miasto-odkrycia', date: '2026-12-11', who: 'all', t: 'Mapa miasta: odkrywanie lokacji, lokacje graczy, kopia mapy', show: { tab: 'city', sel: '#t-city' },
      h: `<p>Na wspólnej mapie miasta każda drużyna widzi tylko to, co <b>odkryła</b>. MG zaznacza odkrycia jednym kliknięciem w panelu lokacji.</p>
        <p>Gracze dodają <b>własne lokacje drużyny</b> (📍 dodaj lokację). Widzi je ich drużyna i MG. Jeśli w tym miejscu jest już lokacja, której drużyna nie odkryła, mapa pokazuje <b>❓</b> – „coś tu już jest”.</p>
        <p>MG może <b>skopiować mapę z innej swojej kampanii</b> (📋), uzupełniając albo zastępując tutejszą, i ustawić zasady (⚙): czy gracze dodają lokacje i kiedy pokazywać ❓.</p>` },
    { id: '2026-12-11-poscig-krytyki', date: '2026-12-11', who: 'all', t: 'Pościg: trafienia krytyczne pojazdów', show: { tab: 'chase', sel: '#chBody' },
      h: `<p>Pojazdy w pościgu mają <b>tabelę trafień krytycznych</b> (12 wyników: od rykoszetu, przez rozbitą szybę, uszkodzony napęd i pożar, po katastrofę i eksplozję). Skutki trwają, dopóki MG ich nie zdejmie – widać je jako znaczki przy pojeździe:</p>
        <ul><li><b>rozbita szyba</b> – −1 do testów przeszkód i strzelania z pojazdu; <b>uszkodzony napęd</b> – −1 do manewrów jazdy;</li>
        <li><b>pożar</b> – co rundę pojazd −1, a każdy w środku 1 obrażenie; <b>poślizg</b> – strona traci manewr w następnej rundzie;</li>
        <li><b>awaria silnika</b> kończy pościg, <b>katastrofa</b> i <b>eksplozja</b> rozbijają pojazd (K3+1 albo K6 obrażeń każdemu w środku, w powietrzu +2).</li></ul>
        <p>Krytyk wypada tylko wtedy, gdy uszkodzenie <b>przejdzie przez pancerz</b>: przeszkoda zadaje pojazdowi 3+ (kość K6–K12 zależnie od siły), taran z 2+ sukcesami (kość wg wytrzymałości taranującego), albo MG wpisuje <b>💥 trafienie</b> – np. ostrzał z broni. Mała kość daje łagodne skutki, K12 – także najgorsze. Obrażenia ludzi są w skali naszych postaci (1–3, rzadko więcej), a stary „wstrząs” za każde uszkodzenie zniknął.</p>` },
    { id: '2026-12-11-poscig-pasazerowie', date: '2026-12-11', who: 'all', t: 'Pościg: karty pojazdów NPC i obrażenia pasażerów', show: { tab: 'chase', sel: '#chBody' },
      h: `<p><b>Pojazd NPC</b> (albo każdy gotowy typ spoza „Pojazdy i bazy”) dostaje na czas pościgu <b>tymczasową kartę pojazdu</b> – MG widzi i poprawia jego uszkodzenia jak przy wozie drużyny. Przy zamykaniu pościgu MG usuwa ją albo zostawia (np. gdy drużyna przejmuje wóz).</p>
        <p>Przy każdej stronie zaznaczasz, <b>kto jedzie albo biegnie</b> – postacie i żetony NPC. Obrażenia trafiają do ich kart same:</p>
        <ul><li>trafienia krytyczne pojazdu – trafienie kierowcy, pasażera, pożar, katastrofa, eksplozja (zob. „Trafienia krytyczne pojazdów”);</li>
        <li>pojazd rozbity – każdy na pokładzie dostaje K3 obrażeń (w powietrzu K3+2);</li>
        <li>pieszo – obrażenia od przeszkody albo taranu dostaje prowadzący grupy.</li></ul>
        <p>Wszystko widać w wyniku rundy i w dzienniku, a <b>cofnięcie rozstrzygnięcia</b> zdejmuje też te obrażenia.</p>` },
    { id: '2026-12-11-poscig-karta-pojazdu', date: '2026-12-11', who: 'all', t: 'Pościg zapisuje uszkodzenia w karcie pojazdu', show: { tab: 'chase', sel: '#chBody' },
      h: `<p>Jeśli w pościgu jedzie <b>pojazd drużyny</b> z zakładki „Pojazdy i bazy”, pościg startuje z jego aktualnym stanem, a każde uszkodzenie – od przeszkody, taranu albo korekty MG – od razu zapisuje się w <b>karcie pojazdu</b> (z wpisem w dzienniku).</p>
        <p>Naprawa w karcie pojazdu w trakcie pościgu też się liczy, a cofnięcie rundy cofa uszkodzenia.</p>` },
    { id: '2026-12-11-poscigi', date: '2026-12-11', who: 'all', t: 'Pościgi: manewry, przeszkody K12, dystans', show: { tab: 'chase', sel: '#chBody' },
      h: `<p>Nowa zakładka <b>🏎️ Pościg</b> (w grupie Stół). Pościg pieszy, uliczny albo w powietrzu rozgrywa się w rundach:</p>
        <ol><li>obie strony <b>w tajemnicy</b> wybierają manewr – pościg/ucieczka, ukrycie, blokowanie, odcięcie drogi, strzał albo inny;</li>
        <li>MG losuje <b>przeszkodę K12</b> – ślepa uliczka, patrol NCPD, autonomiczna ciężarówka, wielki neon…;</li>
        <li>po odkryciu przeszkody można już tylko zrezygnować z manewru;</li>
        <li>MG klika <b>Rozstrzygnij</b> – aplikacja rzuca wszystkie testy, przesuwa dystans i opisuje skutki.</li></ol>
        <p>Wynik i dystans widzą wszyscy, rzuty trafiają do dziennika, a stan pościgu zostaje zapisany między sesjami.</p>` },
    { id: '2026-12-10-gadzety', date: '2026-12-10', who: 'all', t: 'Nowy pakiet: 74 gadżety nowej generacji', show: { tab: 'ks', sel: '[data-go=cat]' },
      h: `<p>W katalogu każdej gry jest nowa kategoria <b>Gadżety</b>: media i nagrywanie, łączność i dane, optyka i detekcja, narzędzia, medycyna, życie codzienne, drony, AI, sprzęt terenowy.</p>
        <p>Parametry są przeliczone na nasze zasady: premie to <b>+1</b> (jeden poziom kości), zawsze tylko w opisanej sytuacji, i nie sumują się z innymi gadżetami do tego samego testu. Ceny pasują do reszty katalogu.</p>` },
    { id: '2026-12-10-strzal-z-karty', date: '2026-12-10', who: 'all', t: 'Strzał prosto z karty postaci', show: { tab: 'sheet', sel: '#sheet' },
      h: `<p>Przy każdej broni w karcie jest przycisk <b>⚔</b>. Wybierasz cel i <b>rodzaj strzału</b> – pojedynczy, krótka seria, pełna seria albo ogień zaporowy – zaznaczasz okoliczności i klikasz <b>🎲 Strzelaj</b>.</p>
        <p>Rzut od razu idzie w zakładce Walka ze wszystkimi modyfikatorami (zasięg, osłona, światło, wszczepy). Tam go zastosujesz albo sforsujesz.</p>` },
    { id: '2026-12-10-baza-wspolna', date: '2026-12-10', who: 'mg', t: 'Jedna baza sprzętu dla wszystkich twoich kampanii', show: { tab: 'ks', sel: '[data-go=cat]' },
      h: `<p>Katalog jest teraz <b>wspólny dla wszystkich kampanii, które prowadzisz</b>:</p>
        <ul><li>dodajesz, poprawiasz albo usuwasz pozycję w jednej grze – to samo dzieje się we wszystkich twoich grach;</li>
        <li>nowa kampania startuje z całą bazą;</li>
        <li>wyjątek: pozycja z zaznaczonym <b>„tylko ta kampania”</b> (w edycji) – nietypowa rzecz, która zostaje w swojej grze;</li>
        <li>ukrycie przed graczami ustawiasz osobno w każdej kampanii.</li></ul>
        <p>Katalogi twoich dotychczasowych kampanii zostały połączone w jedną bazę – brakujące pozycje doszły wszędzie.</p>` },
    { id: '2026-12-10-zestawy', date: '2026-12-10', who: 'mg', t: 'Zestawy startowe dla drużyny', show: { tab: 'ks', sel: '[data-go=cat]' },
      h: `<p>W katalogu zaznaczasz kilka pozycji i <b>rozdajesz je razem</b> albo <b>zapisujesz jako zestaw</b> (np. „Start drużyny – ulica”) z liczbą sztuk i ceną.</p>
        <p>Zestaw rozdajesz kilku postaciom jednym kliknięciem – broń od razu w walce, pancerz na lokacjach, reszta w ekwipunku.</p>` },
    { id: '2026-12-10-katalog-rozdaj', date: '2026-12-10', who: 'mg', t: 'Broń raz wpisana zostaje w bazie', show: { tab: 'ks', sel: '[data-go=cat]' },
      h: `<p>Mniej klikania przy broni i sprzęcie:</p>
        <ul><li><b>rozdaj</b> w katalogu – jedna pozycja dla kilku postaci naraz;</li>
        <li><b>⧉ na bazie tej</b> – wariant istniejącej broni, zmieniasz tylko nazwę i różnice;</li>
        <li><b>📥</b> w edytorze broni na karcie – broń z karty trafia do katalogu gry, <b>⧉</b> robi jej kopię w karcie;</li>
      </ul>` },
    { id: '2026-12-10-generator-npc', date: '2026-12-10', who: 'mg', t: 'Generator NPC: imiona, wygląd, wszczepy', show: { tab: 'adv', sel: '#nGen' },
      h: `<p>Kreator NPC ma <b>generator</b>. Wybierz frakcję (Yakuza, Triada, Bractwo, kartel, korporacja…) albo pochodzenie i styl, a potem kliknij <b>🎲 Wszystko</b>. Generator dobierze:</p>
        <ul><li>imię pasujące do pochodzenia, czasem z ksywą albo mieszane;</li>
        <li>wygląd: ubiór, buty, fryzurę, tatuaże, znak szczególny i zachowanie;</li>
        <li>wszczepy, najczęściej kosmetyczne;</li>
        <li>archetyp z cechami.</li></ul>
        <p>Wszystko możesz poprawić przed zapisem.</p>` },
    { id: '2026-12-09-cechy-dwie-kosci', date: '2026-12-09', who: 'all', t: 'Cechy na dwie kości – legendy i bossowie', show: { tab: 'sheet', sel: '#newC' },
      h: `<p>Cecha może mieć teraz <b>dwie kości</b> – np. <b>AA</b> (k12 + k12) albo <b>AB</b>. Rzut to obie kości cechy plus umiejętność, np. Refleks AA + Strzelanie A = A+A+A.</p>
        <ul><li>W kreatorze: pod przyciskami A–D wybierz <b>druga kość</b>.</li>
        <li>W edycji karty postaci i w kreatorze NPC: poziomy AA…DD są na dole listy cech („dwie kości – postacie wyjątkowe”).</li>
        <li>Maksymalne obrażenia i stres liczą się z obu kości, więc taka postać jest też twardsza.</li>
        <li><b>Wszczepy podnoszą cechę ponad A</b>: kolejne poziomy to AD → AC → AB → AA. Np. Ciało A i dwa razy „Ciało +1 poziom” (syntetyczne mięśnie) to Ciało <b>AC</b> – karta pokazuje „z wszczepami AC”, a rzuty i maks. obrażenia liczą się z tego same.</li>
        <li>Dragi i inne chwilowe modyfikatory przesuwają cechę po tej samej drabinie.</li></ul>` },
    { id: '2026-12-09-kreator-swobodny', date: '2026-12-09', who: 'all', t: 'Kreator bez sztywnych limitów', show: { tab: 'sheet', sel: '#newC' },
      h: `<p>Kreator postaci tylko <b>podpowiada</b> standardowe zasady – niczego nie blokuje, więc zrobisz i słabą postać, i weterana albo bossa:</p>
        <ul><li><b>Cechy</b>: każda na A, B, C albo D (standard to A, B, B, C).</li>
        <li><b>Umiejętności</b>: możesz wydać więcej albo mniej niż 16 punktów – licznik pokaże różnicę.</li>
        <li><b>Specjalności</b>: dowolna liczba (standard to 2 zawodowe i 2 ogólne).</li></ul>
        <p>Przy odstępstwach kreator przypomina tylko, żeby uzgodnić je z MG. Dodatkowe obrażenia i stres (±) oraz resztę dopiszesz w edycji karty.</p>` },
    { id: '2026-12-09-postacie-mg', date: '2026-12-09', who: 'mg', t: 'MG tworzy postacie i oddaje je graczom', show: { tab: 'camp', sel: '#asgL' },
      h: `<p>W <b>Kampania → Przydział postaci do drużyn</b> jest nowa kolumna <b>Gracz</b>. MG może przygotować postać sam (+ nowa postać), przydzielić ją do drużyny i wybrać, który gracz nią gra. Gracz od razu dostaje kartę i może ją edytować.</p>` },
    { id: '2026-12-09-demo-link', date: '2026-12-09', who: 'all', t: 'Link do pokazu: /demo',
      h: `<p>Pokaz strzelaniny ma stały adres: <b>https://miastonocy.terminalzero.uk/demo</b>. Wyślij go znajomym – pokaz włącza się od razu, bez logowania i zakładania konta.</p>` },
    { id: '2026-12-09-pokaz', date: '2026-12-09', who: 'all', t: 'Pokaz strzelaniny oczami MG i graczy', show: { sel: '[data-demo]' },
      h: `<p>Nowy przycisk <b>▶ Pokaz strzelaniny</b> (na ekranie logowania, w lobby i w menu ☰) uruchamia pokazową walkę – bez zakładania konta.</p>
        <ul><li>Program sam rozgrywa zasadzkę w dokach: Kira i Vex kontra trzej Szczurzy gangsterzy i snajper ukryty we mgle. Każdy krok ma krótki opis, co się dzieje i dlaczego.</li>
        <li>Widok przełącza się między <b>Mistrzem Gry</b> a <b>graczami</b> (Ola gra Kirą, Bartek – Vexem). Widać, że gracze nie widzą snajpera, a MG – tak.</li>
        <li>Kości są prawdziwe, więc każdy pokaz kończy się trochę inaczej. <b>Dalej ▶</b> idzie krok po kroku, <b>Odtwarzaj sam</b> puszcza całość. W każdej chwili możesz też klikać sam.</li>
        <li>Gra pokazowa jest jednorazowa i znika sama po dwóch godzinach.</li></ul>` },
    { id: '2026-12-09-pojazdy', date: '2026-12-09', who: 'all', t: 'Pojazdy, kryjówki i bazy ze schowkami', show: { tab: 'stash', sel: '#stL' },
      h: `<ul><li>Nowa zakładka <b>🚗 Pojazdy i bazy</b>: wozy z wytrzymałością, pancerzem (przód, boki, tył), prędkością i ładownością oraz miejscówki – kryjówka, mieszkanie, baza drużyny.</li>
        <li>Każde miejsce ma <b>schowki</b> (bagażnik, zbrojownia, szafki). Rzeczy i broń przenosisz między kartą postaci a schowkiem – „⬅ weź” i „odłóż ➡”; ze wspólnego składziku stan ubywa sam.</li>
        <li><b>Dostęp</b>: prywatne (tylko ty), cała drużyna albo wybrani gracze. <b>Zamknięta szafka</b> – zawartość widzi tylko jej właściciel (i MG).</li></ul>` },
    { id: '2026-12-09-wyglad', date: '2026-12-09', who: 'all', t: 'Wyglądy bez efektów: Prosty i MS-DOS', show: { sel: '#themeSel' },
      h: `<p>W menu <b>☰ → Wygląd</b> są dwa nowe, maksymalnie proste wyglądy, <b>bez animacji, poświat, linii ekranu i innych efektów</b>:</p>
        <ul><li><b>🗔 Prosty</b> – jasne, zwykłe okna i przyciski, jak w Windows czy macOS.</li>
        <li><b>💾 MS-DOS</b> – niebieskie okna z podwójną ramką, szare przyciski i czcionka o stałej szerokości.</li></ul>
        <p>Wybór zapamiętuje twoja przeglądarka – każdy gracz ustawia go sobie sam.</p>` },
    { id: '2026-12-09-bron', date: '2026-12-09', who: 'all', t: 'Broń w karcie, niezawodność, wszczepy i bilans walki', show: { tab: 'sheet', sel: '#sheet' },
      h: `<ul><li>Karta postaci ma tabelę <b>Broń</b>: obrażenia, próg krytyczny, zasięg, szybkostrzelność, amunicja, <b>niezawodność</b> i waga – oraz ile dźwigasz. Kliknij broń, żeby zobaczyć pulę ataku i przyciski: weź do ręki, ⚔ atakuj, przeładuj, napraw.</li>
        <li>Jak w Twilight 2000: każda <b>jedynka po forsowaniu</b> strzału zabiera broni punkt niezawodności, przy 0 broń nie strzela do naprawy (Umysł + Technika). Dwie jedynki – zacięcie.</li>
        <li><b>Wszczepy liczą się same</b> – celowniki, sprzęg broni smart, oczy na ciemność, podniesione cechy. Wyłączony wszczep odznaczasz w karcie.</li>
        <li>W zakładce Walka jest <b>📊 Bilans walki</b>: trafienia, zadane i przyjęte obrażenia, amunicja. Po „Zakończ walkę” podsumowanie trafia do dziennika.</li>
        <li>Katalog ma nowe modele broni wojskowej, a każda broń – niezawodność i wagę.</li></ul>` },
    { id: '2026-12-09-adres', date: '2026-12-09', who: 'all', t: 'Nowy adres: miastonocy.terminalzero.uk',
      h: `<p>Gra ma nowy adres: <b>https://miastonocy.terminalzero.uk</b>. Stary adres przekierowuje na nowy, ale zapisz sobie nowy w zakładkach. Po zmianie adresu trzeba zalogować się raz jeszcze.</p>` },
    { id: '2026-12-09-nowosci', date: '2026-12-09', who: 'all', t: 'Samouczek i „Co nowego”', show: { sel: '#tabs [data-tut]' },
      h: `<p>Instrukcja jest teraz w programie: <b>🎓 Samouczek</b> w pasku bocznym, w menu ☰ i na ekranie logowania. W grze krok może <b>pokazać na ekranie</b>, gdzie co jest.</p>
        <p>Po każdej aktualizacji programu zobaczysz tu, co się zmieniło.</p>` },
    { id: '2026-12-09-zaproszenia', date: '2026-12-09', who: 'all', t: 'Dołączanie do gry przez zaproszenia', show: { tab: 'camp', sel: '#invL' },
      h: `<p>MG widzi listę kont na serwerze (same nazwy) i wysyła zaproszenia w zakładce <b>Kampania</b>. Gracz przyjmuje albo odrzuca je w lobby, na górze „Moje gry”.</p>` },
    { id: '2026-12-09-walka', date: '2026-12-09', who: 'all', t: 'Prostsza Walka i Inicjatywa', show: { tab: 'fight', sel: '#fGo' },
      h: `<p><b>Inicjatywa</b>: duża karta „teraz działa”, przyciski <b>Następny ▶</b> i <b>⚔ Atak</b>, korekty pod ⚙.</p>
        <p><b>Walka</b>: trzy kroki (kto, cel, broń), przełączniki okoliczności, duży przycisk <b>Atakuj</b>. ⌖ przełącza na mapę i wraca do walki.</p>` },
    { id: '2026-12-09-uklad', date: '2026-12-09', who: 'all', t: 'Nowy układ ekranu i kreator postaci', show: { sel: '#tabs' },
      h: `<ul><li>Zakładki są w <b>pasku bocznym</b>, kości w wysuwanym panelu <b>🎲 Kości</b> (klawisz R), konto i wygląd w menu <b>☰</b>.</li>
        <li><b>+ nowa postać</b> uruchamia kreator w 5 krokach; karta otwiera się w czytelnym podglądzie, a kliknięcie umiejki od razu rzuca.</li>
        <li>Katalog jest w <b>Księdze</b> (🛒 lista i sklep), Kronika w <b>Świecie</b>, narzędzia MG zwinięte pod mapą.</li>
        <li>Cztery palety kolorów do wyboru w menu ☰ → Wygląd.</li></ul>` },
    { id: '2026-12-08-ksiega', date: '2026-12-08', who: 'all', t: 'Księga i pełny katalog', show: { tab: 'ks', sel: '#t-ks' },
      h: `<p>Broń, pancerze, wszczepy, dragi i leki wczytują się do każdej gry same. <b>Księga</b> pokazuje je jak podręcznik – ze spisem treści, wyszukiwarką i przyciskiem <b>kup</b>.</p>` },
  ];

  /* ---------- treść ----------
     who: all | gracz | mg; krok: t (tytuł), h (HTML), img (plik albo lista), show {tab, open, sel, click} */
  const CH = [
    { id: 'nowosci', ico: '🆕', title: 'Co nowego', who: 'all', news: true, steps: [] },
    { id: 'start', ico: '👋', title: 'Pierwsze kroki', who: 'all', steps: [
      { t: 'Witaj w Mieście Nocy', img: 'login', h: `<p>To wirtualny stół do naszej cyberpunkowej kampanii, zrobiony pod domowe zasady grupy. Program pilnuje kart postaci, losuje kości, liczy walkę, odmierza działanie dragów i trzyma całą wiedzę o świecie – a wy skupiacie się na grze.</p>
        <p>Samouczek ma dwie ścieżki: <b>Gracz</b> (postać, kości, walka) i <b>Mistrz Gry</b> (prowadzenie gry). Wybierzesz je u góry spisu treści. Każdy krok możesz pominąć – samouczek otworzysz zawsze ponownie przyciskiem 🎓.</p>` },
      { t: 'Konto', img: 'login', h: `<ul><li>Kliknij <b>Nowe konto</b>, podaj e-mail, <b>nazwę gracza</b> (widzą ją inni przy stole) i hasło.</li>
        <li>Na e-mail przyjdzie link potwierdzający – kliknij go, żeby dokończyć rejestrację. Sprawdź też folder spam.</li>
        <li>Zapomniane hasło? Na ekranie logowania jest <b>Nie pamiętasz hasła?</b> – dostaniesz link do ustawienia nowego.</li></ul>` },
      { t: 'Pokaz strzelaniny', img: 'pokaz', h: `<p>Chcesz najpierw zobaczyć, jak wygląda walka? Kliknij <b>▶ Pokaz strzelaniny</b> na ekranie logowania (albo w lobby, albo w menu ☰).</p>
        <ul><li>Program zakłada jednorazową grę pokazową i sam rozgrywa zasadzkę: inicjatywa, strzały, test CUF, granat z bagażnika furgonetki, bilans walki.</li>
        <li>Na dole jest pasek pokazu: <b>Dalej ▶</b> wykonuje następny krok, <b>Odtwarzaj sam</b> puszcza całość, a <b>Patrz jako</b> przełącza widok między MG i graczami.</li>
        <li>Rzuty są prawdziwe, więc wynik za każdym razem jest inny. Gra pokazowa znika sama po dwóch godzinach.</li></ul>` },
      { t: 'Lobby i zaproszenia', img: 'zaproszenie', h: `<p>Po zalogowaniu trafiasz do lobby. Są tu <b>Moje gry</b>, <b>Moje postacie</b> i ustawienia konta.</p>
        <ul><li>Do gry dołączasz przez zaproszenie od MG. Pojawi się na górze „Moje gry” – kliknij <b>Dołącz</b>.</li>
        <li><b>Wejdź</b> otwiera grę. Kto sam założy grę, zostaje jej Mistrzem Gry.</li>
        <li>Postać możesz stworzyć już w lobby, zanim MG cię zaprosi – potem przydzieli ją do drużyny.</li></ul>` },
      { t: 'Administracja serwera', h: `<p>Ten krok dotyczy tylko <b>właściciela serwera</b> i <b>administratorów</b> – inni nie widzą tych przycisków.</p>
        <ul><li>Panel otwierasz kartą <b>🛡️ Administracja</b> w lobby albo przyciskiem <b>🛡️ Panel administratora</b> w menu ☰.</li>
        <li><b>Konta</b>: filtry „bez postaci i gier”, „niepotwierdzone”, „nieaktywne ponad N dni” pomagają znaleźć martwe konta. Zaznacz je i kliknij <b>🗑 Usuń zaznaczone konta</b>. Postacie grające w cudzych grach możesz przekazać MG tych gier.</li>
        <li><b>Gry</b>: przekaż grę innemu MG albo usuń porzucone gry. 🔍 pokazuje cały wpis w bazie, 📜 jego historię zmian.</li>
        <li><b>Zmiany w bazie</b>: dziennik wszystkich zmian (kto, co, w której grze, kiedy) z filtrami i podsumowaniem.</li>
        <li><b>Porządki i kopie</b>: najpierw <b>🔎 Sprawdź</b>, potem <b>🧹 Wyczyść</b>. Przed każdym usuwaniem serwer robi kopię bazy. Właściciel może kopię pobrać albo przywrócić.</li>
        <li><b>Ustawienia serwera</b>: rejestracja, limity, pokaz i ogłoszenie dla wszystkich.</li>
        <li><b>Administratorzy</b>: tylko właściciel mianuje administratorów i odbiera im uprawnienia. Administrator nie usunie konta właściciela ani innego administratora.</li></ul>` },
    ] },
    { id: 'postac', ico: '👤', title: 'Tworzenie postaci', who: 'gracz', steps: [
      { t: 'Kreator: kim jesteś', img: 'kreator-1', show: { tab: 'sheet', sel: '#newC' }, h: `<p>Kliknij <b>+ nowa postać</b>. Kreator prowadzi przez 5 kroków i sam pilnuje zasad – nie trzeba nic liczyć.</p>
        <p>Najpierw imię (albo ksywa), kolor tokenu i <b>rola</b>: Solo, Netrunner, Fixer, Medtechnik… Rola podpowiada, która cecha jest dla niej najważniejsza, i daje specjalności zawodowe.</p>` },
      { t: 'Kreator: cechy', img: 'kreator-2', h: `<p>Cztery cechy – <b>Ciało, Refleks, Umysł, Psyche</b> – standardowo dostają poziomy <b>A, B, B i C</b>. Poziom to kość: A = k12, B = k10, C = k8, D = k6.</p>
        <p>Możesz jednak ustawić każdą cechę dowolnie (np. B, C, C, A) – kreator tylko przypomni, że rozkład różni się od standardowego i warto mieć na to zgodę MG.</p>
        <p>Postać wyjątkowa – legenda, cyborg-boss w stylu Adama Smashera – może mieć cechę na <b>dwie kości</b>: pod przyciskami wybierz <b>druga kość</b> (np. AA albo AB). Rzut to wtedy obie kości cechy plus umiejętność, a cecha na dwie kości daje też więcej obrażeń albo stresu do zniesienia. W edycji karty takie poziomy są na dole listy cech.</p>
        <p>Wszczepy, które podnoszą cechę (np. „Ciało +1 poziom”), też mogą wynieść ją ponad A: A → AD → AC → AB → AA. Karta pokaże wtedy „z wszczepami …”.</p>
        <p>Przycisk <b>ustaw wg roli</b> rozdaje je od razu sensownie: A dla cechy wiodącej roli. Możesz to zmienić.</p>` },
      { t: 'Kreator: umiejętności', img: 'kreator-3', h: `<p>Standardowo masz <b>16 punktów</b> na umiejętności. Poziom kosztuje: D – 1, C – 2, B – 3, A – 4 punkty. Licznik u góry pokazuje, ile zostało.</p>
        <p>Limit nie jest sztywny: doświadczonej postaci albo bossowi możesz dać więcej, słabszej mniej – licznik tylko pokaże, o ile odbiegasz od standardu.</p>
        <p>Kliknij <b>+</b> / <b>−</b> przy umiejce. Umiejki bez poziomu też można rzucać – liczy się wtedy sama cecha.</p>` },
      { t: 'Kreator: specjalności', img: 'kreator-4', h: `<p>Specjalność to <b>+1 do rzutu</b> na swoją umiejkę w pasującej sytuacji (np. „Rewolwerowiec” przy Strzelaniu z pistoletu).</p>
        <p>Standardowo wybierasz <b>2 zawodowe</b> (z listy twojej roli) i <b>2 ogólne</b> (z całej listy, pogrupowanej według umiejek). Możesz wybrać więcej albo mniej – kreator niczego nie blokuje.</p>` },
      { t: 'Kreator: gotowe', img: 'kreator-5', h: `<p>Ostatni krok to podsumowanie. <b>Utwórz postać</b> zapisuje kartę – obrażenia, stres i CUF program wyliczy sam z cech.</p>
        <p>Kasę startową, sprzęt i wszczepy dopiszesz potem albo kupisz w Księdze.</p>` },
      { t: 'Karta postaci', img: 'karta-podglad', show: { tab: 'sheet', sel: '#editC' }, h: `<p>Karta otwiera się w trybie <b>podglądu</b> – czytelnie i bez pustych pól.</p>
        <ul><li><b>Kliknij umiejkę</b> (albo 🎲 obok), żeby od razu rzucić cecha + umiejka.</li>
        <li><b>✏ edytuj kartę</b> pozwala zmieniać wartości, dopisywać ekwipunek i notatki.</li>
        <li>Menu <b>⋯</b>: postaw token na mapie, pusta karta bez kreatora, usuń postać.</li></ul>` },
      { t: 'Karta w trakcie gry', img: 'karta', show: { tab: 'sheet', sel: '#sheet' }, h: `<ul><li><b>Obrażenia i stres</b> – klikasz kwadraciki. Maksimum liczy się z cech (i wszczepów).</li>
        <li><b>CUF</b> (opanowanie pod ostrzałem) spada po przygwożdżeniu; przyciski −1 / +1 / odnów.</li>
        <li><b>Cybernetyka</b> sumuje punkty cyberpsychozy, <b>Dragi i leki</b> pokazują, co teraz działa na rzuty – program dolicza to sam.</li>
        <li><b>Znajomi z przeszłości</b>: zaproponuj MG postać z twojej historii (siostra, dawny wspólnik, ripperdoc).</li></ul>` },
      { t: 'Pojazdy i bazy', img: 'pojazdy', show: { tab: 'stash', sel: '#stL' }, h: `<p>Zakładka <b>🚗 Pojazdy i bazy</b> trzyma wozy i miejscówki – twoje, drużyny albo te, do których ktoś dał ci dostęp.</p>
        <ul><li><b>🚗 + pojazd</b>: wybierz wzorzec (motocykl, osobówka, furgonetka, SUV, AV…) i popraw liczby: wytrzymałość, pancerz z przodu, z boków i z tyłu, prędkość, miejsca, ładowność. <b>🏠 + miejscówka</b>: kryjówka, mieszkanie, baza.</li>
        <li><b>Dostęp</b> (✏ ustawienia i dostęp): <b>prywatne</b> – tylko ty, <b>cała drużyna</b> – np. baza grupy, <b>wybrani gracze</b> – komu dajesz klucze.</li>
        <li><b>Schowki</b>: bagażnik, zbrojownia, szafka. Otwarty – każdy z dostępem bierze, co chce, a stan sam spada. <b>Zamknięty</b> 🔒 – tylko właściciel; inni widzą samą nazwę.</li>
        <li>U góry wybierz postać. <b>⬅ weź</b> przenosi rzecz do jej karty (broń od razu do walki), <b>odłóż ➡</b> – z karty do schowka. Ruchy trafiają do dziennika drużyny.</li>
        <li><b>💥 trafienie</b> odejmuje pancerz trafionej strony; przy zerze wóz jest unieruchomiony. <b>🔧 naprawa</b> – Umysł + Technika, sukces oddaje punkt.</li></ul>` },
      { t: 'System zabezpieczeń bazy', img: ['zabezpieczenia-projekt', 'zabezpieczenia', 'zabezpieczenia-reczna'], show: { tab: 'stash', sel: '#stL' }, h: `<p>Każda miejscówka może mieć <b>🛡️ system zabezpieczeń</b>, który utrudnia włamanie. Właściciel klika <b>🛡️ zaprojektuj system</b> (potem <b>✏ projekt systemu</b>):</p>
        <ul><li>wybierz <b>centralkę</b> – zdalną (Mod1), przewodową (Mod2) albo hybrydową (Mod3). Płacisz za każdy <b>punkt</b>, czyli każdą kamerę i czujnik;</li>
        <li>dobierz zabezpieczenie systemowe centralki (podnosi jej cenę o procent) i <b>system sterujący</b>: podstawowy, zaawansowany, konstrukt albo szczątkowa AI (dwa ostatnie dają zabezpieczenie sprzętowe; każdy rozpoznaje inne zagrożenia). Opcjonalnie <b>deszyfrator</b> (100 e$ za punkt);</li>
        <li>dodaj <b>pamięć</b> (1 MEM na punkt = dane z punktu przez 24 h), <b>monitory</b>, <b>kamery</b> i <b>czujniki</b>. Każdy element ma tryb (zdalny/przewodowy) i własne zabezpieczenia, a kamery – płatne funkcje (szyfrator, detekcja ruchu, identyfikacja, automatyczne śledzenie…). Bazę mogą bronić <b>wieżyczki strażnicze</b> (przewodowa albo zdalna, z wybranym karabinem M249 lub M60); przy wieżyczce jest <b>💥 trafienie</b> – rzut k10 na lokację trafienia i spadek niezawodności drona. Do tego <b>kable</b>, liczone za punkt. Coś spoza tabel dodasz jako <b>+ własny element</b> (nazwa, cena, Montaż, czy jest punktem);</li>
        <li>na dole okna widać cenę, <b>Montaż</b> i ostrzeżenia (np. za mało pamięci, centralka nie obsługuje punktów przewodowych).</li></ul>
        <p>Potem <b>🔨 test budowania</b> – rzuca postać wybrana u góry zakładki (domyślnie Umysł + Technika, możesz zmienić). Każdy sukces to jeden Montaż i 1/2 h pracy. System ma tryb <b>🚧 w trakcie budowy</b> albo <b>✅ zbudowany</b> – gdy Montaż się zbierze, sam przechodzi w „zbudowany”. Właściciel i MG przełączają tryb przyciskiem (np. przy rozbudowie). <b>💰 zapłać</b> pobiera kasę z postaci, a <b>⏻</b> wyłącza i włącza system.</p>
        <p><b>✍ edycja ręczna</b> (właściciel i MG): tryb, zebrany Montaż, zapłata, cena i Montaż całości, zabezpieczenie centralki oraz poziomy sprzętowe i systemowe, cena i Montaż każdego elementu. Puste pole = wartość z tabel (widać ją szarą podpowiedzią), a wpisane ręcznie wartości są oznaczone <b>✍ ręcznie</b>.</p>` },
      { t: 'Broń, którą nosisz', img: 'bron', show: { tab: 'sheet', sel: '#sheet' }, h: `<p>Tabela <b>Broń</b> pokazuje wszystko, co postać ma przy sobie, i ile to waży („dźwigasz…”). Broń kupiona w Księdze trafia tu sama.</p>
        <ul><li>Kolumny: <b>obr.</b> (obrażenia), <b>kryt.</b> (próg rany krytycznej), zasięg w polach, szybkostrzelność (ile kości amunicji), amunicja w magazynku i zapasowe magazynki, <b>niezawodność</b> (kwadraciki) i waga.</li>
        <li>Kliknij wiersz: zobaczysz <b>pulę ataku</b> z premiami wszczepów, opis broni i przyciski <b>✋ weź do ręki</b>, <b>⚔ atakuj</b>, <b>↻ przeładuj</b>, <b>🔧 napraw</b>, <b>✏ zmień</b>.</li>
        <li><b>Niezawodność</b> (broń palna): fumble przy forsowanym strzale obniżają ją o tyle, ile ich było. Przy 0 broń jest <b>zniszczona</b>. Uszkodzoną broń naprawia test kumulatywny Umysł + Technika – każdy sukces oddaje punkt, do maksimum.</li>
        <li><b>Wszczepy</b> w tabeli Cybernetyka pokazują, co dają w walce (np. „+1 strzelanie bronią smart”, „usuwa karę za półmrok”). Program dolicza to sam; odznacz wszczep, który jest wyłączony albo uszkodzony.</li></ul>` },
      { t: 'Strzał prosto z karty', img: ['strzal', 'strzal-wynik'], show: { tab: 'sheet', sel: '#sheet' }, h: `<p>Przy każdej broni w tabeli jest przycisk <b>⚔</b>. Kliknij go, a otworzy się okno strzału:</p>
        <ul><li><b>Cel</b> – najpierw wrogowie, najbliżsi na górze (z odległością w polach).</li>
        <li><b>Rodzaj strzału</b> (broń palna): <b>pojedynczy</b> (bez kości amunicji, 1 nabój), <b>krótka seria</b> (połowa szybkostrzelności w k6 amunicji), <b>pełna seria</b> (cała szybkostrzelność) i <b>ogień zaporowy</b> (pełna seria, a szóstki amunicji trafiają też innych w polu celu). Przy każdym widać, ile mniej więcej naboi zejdzie.</li>
        <li><b>Okoliczności</b>: celował, cel w ruchu, cel zaskoczony.</li></ul>
        <p><b>🎲 Strzelaj</b> od razu rzuca w zakładce Walka. Zasięg, osłonę, światło, wszczepy i stan postaci program dolicza sam. Wynik <b>Zastosuj</b>, <b>Forsuj</b> albo <b>Odrzuć</b> jak zwykle. Przy pustym magazynku przycisk zmienia się w <b>↻ Przeładuj</b>. Potrzebny jest token postaci na mapie.</p>` },
    ] },
    { id: 'stol', ico: '🎲', title: 'Przy stole', who: 'all', steps: [
      { t: 'Układ ekranu', img: 'ekran-mg', show: { sel: '#tabs' }, h: `<p>Po lewej jest <b>pasek zakładek</b> w grupach: Postać, Stół, Świat, Zasady (i Mistrz Gry dla MG). Na telefonie pasek zamienia się w same ikony.</p>
        <p>Na górze: <b>drużyna</b>, <b>dzień kampanii</b>, 📁 <b>Teczka</b> i 💬 <b>Czat</b> (licznik = nowe), a w menu <b>☰</b> powrót do lobby, „Gram jako” (którą postacią rzucasz) i <b>paleta kolorów</b> całego programu.</p>` },
      { t: 'Kości', img: 'kosci', show: { sel: '#trayB' }, h: `<p>Przycisk <b>🎲 Kości</b> w prawym dolnym rogu (albo klawisz <b>R</b>) wysuwa tackę. Wybierz cechę i umiejkę – albo kliknij umiejkę na karcie – i <b>Rzuć</b>.</p>
        <ul><li>Wynik <b>6–9</b> = 1 sukces, <b>10 i więcej</b> = 2 sukcesy, <b>1</b> = fumbl. Każdy fumbl <b>redukuje sukces</b>; gdy fumble zostają – <b>krytyczna porażka</b>.</li>
        <li>Modyfikator przesuwa kość o poziom (+1: k8 → k10).</li>
        <li>Nie wyszło? <b>Forsuj</b> – przerzut kości bez sukcesu i bez fumbla. Jeśli był fumbl (przed forsowaniem albo po nim), postać dostaje tyle <b>ran</b> (test Ciała lub Refleksu) albo <b>stresu</b> (Umysłu lub Psyche), ile fumbli – program zapisze to w karcie.</li>
        <li>Kości losuje serwer. Rzuty w dzienniku mają znaczek ✓ – nikt nie „poprawi” wyniku.</li></ul>` },
      { t: 'Scena i mapa', img: 'linijka-ping', show: { tab: 'scene', sel: '#map' }, h: `<ul><li>Swój token stawiasz z karty (menu <b>⋯ → postaw token</b>) i przesuwasz, przeciągając po mapie.</li>
        <li><b>Dwuklik</b> w puste pole = ping „tu patrzcie!” u całej drużyny (na telefonie: przytrzymaj palec).</li>
        <li><b>📏 linijka</b> liczy pola i metry i ostrzega o ścianie na linii. Zasięg broni liczy się w tych samych polach.</li>
        <li>Mgła wojny: widzisz tylko to, co MG odsłonił.</li></ul>` },
      { t: 'Miasto', show: { tab: 'city', sel: '#t-city' }, h: `<p>Zakładka <b>Miasto</b> to duża mapa Miasta Nocy z dzielnicami i miejscami z kampanii. Przybliżasz kółkiem myszy albo dwoma palcami, przesuwasz przeciągając.</p>
        <p>Każda drużyna widzi tylko miejsca, które już <b>odkryła</b> (albo które MG pokazał wszystkim). Przyciskiem <b>📍 dodaj lokację</b> wstawiasz własne miejsce drużyny – kryjówkę, kontakt, bar. Widzi je wasza drużyna i MG, dopóki MG nie pokaże go innym.</p>
        <p>Jeśli w tym miejscu stoi już lokacja, której jeszcze nie odkryliście, mapa jej nie zdradzi, ale pokaże tam <b>❓ nieodkrytą lokację</b> – coś tu jest, zapytajcie MG albo sprawdźcie to w grze.</p>` },
      { t: 'Inicjatywa', img: 'inicjatywa', show: { tab: 'init', sel: '#iniNow' }, h: `<p>W walce każdy token dostaje kartę <b>1–10</b>; działa się od najniższej. Duża karta u góry pokazuje, <b>kto teraz działa</b> i kto będzie następny.</p>
        <p><b>Następny ▶</b> przekazuje turę (obezwładnionych pomija), <b>⚔ Atak</b> prowadzi prosto do zakładki Walka. Korekty („2 karty”, zamiana kolejności) są pod <b>⚙</b>.</p>` },
      { t: 'Walka', img: 'walka', show: { tab: 'fight', sel: '#fGo' }, h: `<ol><li><b>Kto atakuje</b>, <b>cel</b> i <b>broń</b> – z listy albo ⌖, żeby wskazać token na mapie.</li>
        <li>Zaznacz okoliczności: 🎯 celował, 🏃 cel w ruchu, 😶 zaskoczony, ✛ strzał mierzony. Rzadsze są pod „więcej modyfikatorów”. Przy broni palnej wybierz kości amunicji.</li>
        <li><b>⚔ Atakuj</b> – program składa pulę (z zasięgiem, osłoną, dragami) i pokazuje wynik.</li>
        <li><b>Zastosuj</b> rozlicza lokację, pancerz, rany, krytyki i amunicję. Możesz też <b>Forsuj</b> albo <b>Odrzuć</b>.</li></ol>
        <p>Trafiony ogniem testuje <b>CUF</b> – przycisk testu pojawi się właścicielowi postaci.</p>
        <p>Pula sama dolicza <b>wszczepy</b> atakującego. Po forsowaniu każdy fumbl obniża <b>niezawodność</b> broni palnej (przy 0 broń jest zniszczona), a atakujący dostaje tyle ran, ile fumbli.</p>` },
      { t: 'Pościg', img: ['poscig-wybor', 'poscig-wynik'], show: { tab: 'chase', sel: '#chBody' }, h: `<p>Gdy MG zacznie pościg, zakładka <b>🏎️ Pościg</b> dostaje znaczek <b>wybierz</b>. Jeśli prowadzisz swoją stronę, wybierasz manewr – kartę z opisem:</p>
        <ul><li><b>Goń / Uciekaj</b> – każdy sukces to jedna kategoria dystansu; gdy dojdziesz do Obok, wybierasz atak, trzymanie się albo wyprzedzenie;</li>
        <li><b>Kryj się</b> (ścigany, od Średniego), <b>Blokuj drogę</b> (ścigany), <b>Przetnij drogę</b> (ścigający);</li>
        <li><b>Strzelaj</b> albo <b>Inne</b> – dystans się nie zmienia; <b>Zatrzymaj się i walcz</b> kończy pościg.</li></ul>
        <p>Zaznacz <b>forsuj</b>, jeśli przy nieudanym teście chcesz przerzucić kości (kosztem stresu).</p>
        <p>Twojego wyboru nikt nie widzi – druga strona widzi tylko „✓ wybrano”. Po odkryciu przeszkody możesz już tylko zrezygnować. Wynik rundy, dystans i przebieg widać na dole, a każdy rzut w dzienniku.</p>` },
      { t: 'Bilans walki', img: 'bilans', show: { tab: 'fight', sel: '#fTally' }, h: `<p>Pod wynikiem ataku jest <b>📊 Bilans walki</b>. Każde „Zastosuj” dopisuje: ile razy kto atakował i trafił, <b>ile obrażeń zadał</b> (już po pancerzu), ile przyjął, kogo wyłączył z walki i ile zużył amunicji.</p>
        <p>Wynik każdego ataku w dzienniku też kończy się linijką „Zadane obrażenia”. <b>Zakończ walkę</b> w Inicjatywie zapisuje podsumowanie bilansu w dzienniku i czyści tabelę.</p>` },
      { t: 'Testy specjalne', img: 'testy', show: { tab: 'tools', sel: '#t-tools' }, h: `<p>Gotowe testy z zasad grupy: przygwożdżenie (CUF), cyberpsychoza, netrunning, dostępność towaru, rzut przeciwstawny, reputacja. Program sam dobiera kości i opisuje wynik.</p>` },
      { t: 'Księga i sklep', img: 'ksiega', show: { tab: 'ks', sel: '#t-ks' }, h: `<p><b>Księga</b> to cały katalog gry – broń, pancerze, wszczepy, dragi i leki – ułożony jak podręcznik, ze spisem treści i wyszukiwarką.</p>
        <ul><li>Wybierz „Kupuję dla postaci” i kliknij <b>kup</b> – kasa schodzi sama, wpis trafia do dziennika.</li>
        <li>Wszczep ląduje w Cybernetyce, broń i pancerz od razu w Walce.</li>
        <li><b>🛒 lista i sklep</b> to ta sama oferta jako tabela z filtrami i testem dostępności u dilera.</li></ul>` },
      { t: 'Teczka', img: 'teczka', show: { sel: '#hFolder' }, h: `<p>Handouty od MG – e-maile, wiadomości hakerów, newsy, raporty – trafiają do <b>📁 Teczki</b>. Licznik pokazuje nowe.</p>
        <p>Okno handoutu można przesuwać i powiększać, otworzyć kilka naraz, a <b>↗</b> przenosi je do osobnego okna (np. na drugi monitor). <b>Esc</b> zamyka górne okno.</p>` },
      { t: 'Czat i szepty', img: 'czat', show: { sel: '#chatB' }, h: `<ul><li>Zwykły tekst – do całej drużyny i MG.</li>
        <li><b>/w Ola tekst</b> – szept do gracza, <b>/mg tekst</b> – szept do Mistrza Gry.</li>
        <li><b>/me przykuca za skrzynią</b> – akcja postaci.</li>
        <li><b>Enter</b> wysyła, <b>Shift+Enter</b> to nowa linia.</li></ul>
        <p>Szept widzą tylko nadawca i adresat – MG nie czyta cudzych szeptów.</p>` },
      { t: 'Świat', img: 'swiat', show: { tab: 'world', sel: '#t-world' }, h: `<p><b>Świat</b> to wspólna wiedza: lokacje, frakcje, ludzie, wydarzenia. Gracze mogą zgłaszać zmiany („spaliliśmy Neon Pit”), MG je zatwierdza – historia jest w <b>📜 kronice zmian</b>.</p>` },
      { t: 'Notatki', img: 'notatki', show: { tab: 'notes', sel: '#t-notes' }, h: `<p><b>Księga drużyny</b> to wspólne notatki z sesji – przy fragmencie widać autora, a gdy dwie osoby piszą naraz, nikt nie traci tekstu.</p>
        <p><b>Prywatne notatki</b> widzi tylko gracz i MG (MG tylko czyta). Można wczytać plik .txt i pobrać całość.</p>` },
      { t: 'Ściąga zasad i telefon', img: 'telefon', show: { tab: 'rules', sel: '#t-rules' }, h: `<p><b>Ściąga zasad</b> to skrót mechaniki grupy – zawsze pod ręką.</p>
        <p>Program działa też na telefonie bez instalowania czegokolwiek: karta, kości, mapa, teczka i czat dopasowują się do ekranu.</p>
        <p>Wygląd zmienisz w menu <b>☰ → Wygląd</b>: Neon, Terminal, Krwawy chrom, Lód albo – bez żadnych efektów i animacji – Prosty (zwykłe okna) i MS-DOS.</p>` },
    ] },
    { id: 'mg', ico: '🎭', title: 'Mistrz Gry', who: 'mg', steps: [
      { t: 'Załóż grę', img: 'lobby', h: `<p>W lobby wpisz nazwę i kliknij <b>Załóż grę</b> – zostajesz jej Mistrzem Gry. Mapa miasta i katalog (broń, wszczepy, dragi) wczytują się do nowej gry same.</p>` },
      { t: 'Zaproś graczy', img: 'zapros', show: { tab: 'camp', sel: '#invL' }, h: `<p>Zakładka <b>Kampania → Zaproś graczy z serwera</b>. Widzisz konta wszystkich, którzy zarejestrowali się na serwerze (same nazwy; zielona kropka = online). Tę listę widzi tylko MG.</p>
        <p><b>Zaproś</b> wysyła zaproszenie do lobby gracza; dostaniesz powiadomienie, gdy je przyjmie albo odrzuci. <b>Cofnij</b> wycofuje zaproszenie.</p>` },
      { t: 'Drużyny i przydział postaci', img: 'kampania', show: { tab: 'camp', sel: '#campL' }, h: `<p>Gra może mieć kilka drużyn – każda ma własną mapę, tokeny, inicjatywę, dziennik i czat. Świat i kronika są wspólne.</p>
        <ul><li><b>+ drużyna</b> dodaje drużynę, „Dzień kampanii” trzyma oś czasu.</li>
        <li>W „Przydział postaci do drużyn” wybierasz drużynę każdej postaci – gracz widzi tylko swoją drużynę.</li>
        <li>Drużynę, którą oglądasz, zmieniasz w górnym pasku 👥.</li></ul>` },
      { t: 'Postacie przygotowane przez MG', img: 'kampania', show: { tab: 'camp', sel: '#asgL' }, h: `<p>Możesz sam przygotować postacie dla graczy – na przykład gotową drużynę na jednostrzał albo postać dla kogoś, kto dopiero dołącza.</p>
        <ol><li>W zakładce <b>Karta postaci</b> kliknij <b>+ nowa postać</b> i wypełnij kartę (kreator albo pusta karta).</li>
        <li>W <b>Kampania → Przydział postaci do drużyn</b> wybierz jej <b>drużynę</b>.</li>
        <li>W kolumnie <b>Gracz</b> wybierz, kto nią gra, i potwierdź. Od tej chwili gracz widzi ją u siebie i sam edytuje kartę – ty jako MG dalej możesz ją zmieniać w swojej grze.</li></ol>
        <p>Tak samo przeniesiesz postać z tej gry na innego gracza, np. gdy ktoś przejmuje postać kolegi.</p>` },
      { t: 'Mapa sceny', img: 'mapa-mg', show: { tab: 'scene', open: 'details.mgtools', sel: '#mapBg' }, h: `<p>Narzędzia MG są pod mapą, w „🛠 Narzędzia MG”.</p>
        <ul><li><b>🖼 tło i siatka</b> – własny obrazek (do 10 MB), liczba pól, metry na pole.</li>
        <li>Pędzle: <b>osłona częściowa</b>, <b>pełna</b>, <b>ściana</b>, <b>zagrożenie</b> – walka sama liczy z nich osłonę i linię strzału.</li>
        <li><b>+ token NPC</b> albo tokeny z kartoteki NPC; <b>biblioteka map</b> zapisuje mapę do ponownego użycia.</li>
        <li>Nazwę sceny i zegar gry (+10 min, +1 h, sen) ustawiasz nad mapą.</li></ul>` },
      { t: 'Mgła wojny', img: ['mgla-mg', 'mgla-gracz'], show: { tab: 'scene', open: 'details.mgtools', sel: '#fogT' }, h: `<p>Lewy obrazek – widok MG, prawy – ta sama chwila u gracza. NPC stojących we mgle serwer w ogóle nie wysyła graczom.</p>
        <ul><li><b>🌫 mgła</b> włącza i wyłącza mgłę u graczy (odsłonięte pola są pamiętane).</li>
        <li>Pędzle <b>odsłoń / zasłoń</b> w rozmiarze 1×1–5×5; <b>Shift + przeciągnięcie</b> zaznacza prostokąt.</li>
        <li><b>odsłoń wokół postaci</b>, <b>odsłoń / zasłoń wszystko</b>.</li>
        <li><b>Shift + dwuklik</b> – ping, który przewija widok wszystkich graczy w to miejsce.</li></ul>` },
      { t: 'Walka z NPC', img: 'walka-mapa', show: { tab: 'fight', sel: '#fList' }, h: `<p>Walka działa tak samo jak u graczy – jako MG atakujesz każdym tokenem NPC. Strzałki na mapie pokazują, kto w kogo celuje (czerwone – wrogowie).</p>
        <p>W „Uczestnicy” ustawiasz stronę (pc / sojusznik / wróg), leżenie, przygwożdżenie i <b>🛡</b> broń i pancerz NPC (są gotowe wzorce). Inicjatywę rozdajesz w zakładce Inicjatywa.</p>` },
      { t: 'Prowadzenie pościgu', img: ['poscig-nowy', 'poscig-mg'], show: { tab: 'chase', sel: '#chNew' }, h: `<p>W zakładce <b>🏎️ Pościg</b> kliknij <b>🏁 Nowy pościg</b>:</p>
        <ul><li><b>rodzaj</b> – pieszy, naziemny albo powietrzny (od tego zależy tabela przeszkód) i <b>dystans na start</b>;</li>
        <li>dla każdej strony <b>prowadzącego</b> – postać gracza (jej pule idą do testów, a gracz sam wybiera manewr) albo NPC z czterema pulami: ruch, zmysły, gadka, walka;</li>
        <li><b>pojazd</b> – gotowy typ albo wóz drużyny z „Pojazdy i bazy”: Wytrzymałość, <b>Zwrotność</b> i <b>Pancerz pojazdu</b>; w powietrzu także wysokość, do tego „zamontowana broń”. Uszkodzenia wozu drużyny zapisują się od razu w jego karcie, a gotowy typ dostaje <b>tymczasową kartę</b>, którą przy zamykaniu pościgu usuwasz albo zostawiasz;</li>
        <li><b>kto jedzie z tą stroną</b> – postacie i żetony NPC; obrażenia z pościgu (trafienia krytyczne, rozbicie, przeszkody pieszo) zapisują się w ich kartach.</li></ul>
        <p>Runda: wybierasz manewr za NPC, klikasz <b>🃏 Losuj przeszkodę</b> (albo ustawiasz ją ręcznie), potem <b>▶ Odkryj manewry i rozstrzygnij</b>. Aplikacja rzuca testy przeszkody i manewrów, liczy ułatwienia i utrudnienia, taran (połowa Wytrzymałości + nadmiarowe sukcesy − Pancerz), <b>uszkodzenia z tabeli K12</b> (gdy obrażenia przejdą przez pancerz), Rozbity i koniec pościgu. Przy wielu osobach na stronę liczy się najwolniejsza. Trafienie spoza pościgu – np. ostrzał – wpisujesz przyciskiem <b>💥 trafienie</b> przy pojeździe (rzut Pancerzem pojazdu i Kość Ran), a znaczki skutków (pożar, szyba, napęd) zdejmujesz ×. Możesz <b>cofnąć rozstrzygnięcie</b>, poprawić dystans i uszkodzenia albo zakończyć pościg w każdej chwili.</p>` },
      { t: 'Mapa miasta dla kilku drużyn i kampanii', show: { tab: 'city', sel: '#cRules' }, h: `<p>Wszystkie drużyny kampanii grają na <b>jednej mapie miasta</b>, ale każda widzi swoje. W edycji lokacji (i dzielnicy) wybierasz <b>Kto widzi</b>:</p>
        <ul><li><b>wszystkie drużyny</b>; <b>tylko drużyny, które ją odkryły</b> – a nic nie zaznaczone znaczy „jeszcze nikt”; <b>🔒 tylko MG</b>.</li>
        <li>W panelu lokacji klikasz <b>＋ nazwa drużyny</b> przy „Odkryte przez”, gdy drużyna trafi na miejsce w grze. Na liście 🌫 to lokacja jeszcze nieodkryta, 👥 – odkryta przez część drużyn.</li></ul>
        <p>Gracze mogą dodawać lokacje swojej drużyny. Gdy chcą postawić je tam, gdzie jest już lokacja, której nie odkryli, zapis się nie uda, a drużyna widzi tam <b>❓</b>. W panelu widzisz, kto wie o miejscu i kto je dodał. Pod <b>⚙ zasady</b> ustawiasz, czy gracze mogą dodawać lokacje, kiedy pokazywać ❓ (przy kolizji, zawsze albo nigdy) i jak duży jest promień „tego samego miejsca”.</p>
        <p><b>📋 z innej kampanii</b> kopiuje mapę z innej kampanii, którą prowadzisz: obrazek z kafelkami, dzielnice i lokacje. Możesz <b>uzupełnić</b> mapę (nowe dochodzą, wspólne się aktualizują, a tutejsze odkrycia i kronika zostają) albo ją <b>zastąpić</b>. Wybierasz też, co drużyny tej kampanii zobaczą na start, i czy skopiować kronikę miejsc oraz lokacje dodane przez tamte drużyny.</p>` },
      { t: 'Przygoda – notatnik MG', img: ['przygoda', 'npc'], show: { tab: 'adv', sel: '#advTabs' }, h: `<p>Zakładka <b>Przygoda (MG)</b> jest tylko dla ciebie:</p>
        <ul><li><b>Drzewo przygody</b> – akty, sceny i wątki z punktami do odhaczenia i rezultatem.</li>
        <li><b>NPC</b> – kartoteka z sekretami i kreatorem (archetyp, waga, losowe imię); z karty rzucasz za NPC i wystawiasz tokeny, także całe grupy.</li>
        <li><b>Relacje</b> od −3 do +3 z historią zmian (krok po generatorze).</li>
        <li><b>👁 Pokaż graczom</b> zamienia NPC albo scenę we wpis w Świecie – bez twoich sekretów.</li></ul>` },
      { t: 'Generator NPC – imię, wygląd, wszczepy', img: 'npcgen', show: { tab: 'adv', sel: '#nGen' }, h: `<p>W zakładce NPC kliknij <b>Nowy NPC z kreatora</b>. Na górze okna jest <b>Generator</b>:</p>
        <ul><li><b>Frakcja / środowisko</b> – Yakuza, Triada, Bractwo, kartel, korporacje, nomadzi, policja, punki… Dobiera pochodzenie imion, styl ubioru, archetyp i ilość chromu.</li>
        <li><b>Pochodzenie imienia</b> – japońskie, chińskie, koreańskie, rosyjskie, wschodnioeuropejskie, anglojęzyczne, afroamerykańskie, hiszpańskojęzyczne, francuskie, niemieckie, włoskie, arabskie, hinduskie albo mieszane. Czasem wypada mieszanka, np. imię z jednego świata, a nazwisko z drugiego.</li>
        <li><b>Styl wyglądu</b> – punk, korpo, gangster, yakuza, najemnik, netrunner, glina, rocker… Generator wybiera ubiór, buty, dodatki, fryzurę, tatuaże, znak szczególny, zachowanie i ciekawostkę.</li>
        <li><b>Wszczepy</b> – najczęściej kosmetyczne (świecące tatuaże, chromowane paznokcie), rzadziej użytkowe (cyberoko, neuroport), a u chromowanych psycholi bojowe. Część nazw bierze z katalogu gry.</li></ul>
        <p><b>🎲 Wszystko</b> losuje całość. Przyciski <b>🎲 Imię / Wygląd / Wszczepy</b> losują tylko jedną część. Puste pola znaczą „losowo”. Opis trafia do kartoteki NPC, a wszczepy do sprzętu na jego karcie.</p>` },
      { t: 'Relacje z NPC', img: 'relacje', show: { tab: 'adv', sel: '#advTabs' }, h: `<p>W zakładce <b>Relacje</b> widać, jak każdy NPC odnosi się do drużyn i bohaterów: od −3 (wrogi) do +3 (oddany), z powodem, sceną i dniem zmiany.</p>
        <p>Propozycje NPC od graczy (znajomi z przeszłości) czekają pod licznikiem w górnym pasku: <b>Przyjmij do kartoteki</b> albo <b>Odrzuć</b> z komentarzem.</p>` },
      { t: 'Handouty', img: ['handout-form', 'handout-okno'], show: { tab: 'hand', sel: '#hTpl' }, h: `<p>W zakładce <b>Handouty</b> wybierz jeden z 12 szablonów (korpo-mail, haker, brukowiec, raport policji, list gończy…), wpisz tekst – podgląd jest na żywo.</p>
        <ul><li><b>**ważne**</b>, <b>_kursywa_</b>, <b># śródtytuł</b>, <b>[[tajne]]</b> = zaczerniony fragment.</li>
        <li>Odbiorcy: wszyscy albo wybrani gracze. <b>Wyślij</b> – do teczki; <b>wyślij i pokaż</b> – od razu na ekranie.</li></ul>` },
      { t: 'Katalog i Księga', img: 'katalog', show: { tab: 'ks', sel: '[data-go=cat]' }, h: `<p>Katalog wypełnia się sam pakietami z serwera. W <b>🛒 lista i sklep</b> możesz dodawać i edytować pozycje, robić warianty, ukrywać je przed graczami (serwer ich nie wysyła), importować z tekstu i eksportować do innej gry. <b>📚 pakiety</b> pokazuje gotowe listy – także te „➕ do dodania”, które nie trafiają do kampanii same: możesz je przejrzeć i dodać.</p>` },
      { t: 'Broń raz wpisana – rozdawana wiele razy', img: 'rozdaj', show: { tab: 'ks', sel: '[data-go=cat]' }, h: `<p>Raz wpisaną broń (i każdą inną pozycję) masz w katalogu gry i rozdajesz ją kliknięciem:</p>
        <ul><li><b>rozdaj</b> przy pozycji katalogu – zaznaczasz kilka postaci naraz, za darmo albo z odjęciem ceny z kasy.</li>
        <li><b>⧉ na bazie tej</b> – nowa pozycja jako kopia istniejącej; od razu wpisujesz nową nazwę i zmieniasz tylko to, czym się różni.</li>
        <li>W karcie postaci (<b>🛡 broń i pancerz</b>) przy każdej broni jest <b>⧉</b> (kopia w karcie) i dla MG <b>📥</b> – zapis do katalogu. Broń zrobiona „na szybko” u jednego gracza trafia do bazy i potem tylko ją rozdajesz.</li>
      </ul>` },
      { t: 'Wspólna baza sprzętu – jedna dla wszystkich kampanii', img: 'baza', show: { tab: 'ks', sel: '[data-go=cat]' }, h: `<p>Katalog jest <b>jeden dla wszystkich kampanii, które prowadzisz</b>. Dodanie, zmiana i usunięcie pozycji w jednej grze (także 📥 z karty, zestawy i importy) dzieje się we wszystkich twoich grach. Nowa kampania startuje z całą bazą.</p>
        <ul><li><b>Tylko ta kampania</b> – zaznacz w edycji pozycji, jeśli to coś nietypowego dla jednej kampanii. Taka pozycja ma znaczek w katalogu i nigdzie nie wychodzi.</li>
        <li><b>Ukryj przed graczami</b> działa osobno w każdej kampanii – w jednej broń może być już dostępna, w innej jeszcze tajna.</li>
        <li>Przycisk <b>wspólna baza</b> pokazuje całą bazę: możesz dociągnąć do tej gry brakujące pozycje (✚) albo usunąć coś z samej bazy.</li></ul>` },
      { t: 'Zestawy – start drużyny jednym kliknięciem', img: 'zestaw', show: { tab: 'ks', sel: '[data-go=cat]' }, h: `<p>Zaznacz w katalogu kilka pozycji (kwadracik przy nazwie). Nad listą pojawi się pasek:</p>
        <ul><li><b>rozdaj zaznaczone</b> – wszystko naraz dla wybranych postaci;</li>
        <li><b>zapisz jako zestaw</b> – nazwany zestaw, np. „Start drużyny – ulica” albo „Wyposażenie Solo”. Ustalasz liczbę sztuk każdej pozycji i cenę (domyślnie suma).</li></ul>
        <p>Zestaw leży w katalogu w kategorii <b>Zestawy</b>. Rozdajesz go jak każdą pozycję (<b>rozdaj</b>), a gracz może go kupić. Broń trafia od razu do walki, pancerz do lokacji, reszta do ekwipunku. <b>⧉ na bazie tej</b> robi wariant zestawu. Zestaw, jak wszystko w katalogu, jest we wszystkich twoich kampaniach.</p>` },
      { t: 'Świat, zgłoszenia, efekty', show: { tab: 'camp', sel: '#t-camp' }, h: `<ul><li>Wpis w <b>Świecie</b> możesz ukryć przed wybranymi drużynami.</li>
        <li>Zgłoszenia zmian od graczy czekają pod przyciskiem <b>„do zatwierdzenia”</b> w górnym pasku.</li>
        <li>W <b>Kampania → Efekty ekranu</b> ustawiasz zakłócenia, paski CRT i iskry; <b>Wyślij zakłócenie teraz</b> – np. gdy netrunner wpada w lód.</li></ul>` },
      { t: 'Pierwsza sesja – lista', h: `<p><b>Przed sesją (ok. 30 minut)</b></p>
        <ol><li>Załóż grę, zaproś graczy, utwórz drużynę i przydziel postacie.</li>
        <li>W Przygodzie rozpisz akt i 3–4 sceny; kreatorem zrób NPC do pierwszej sceny.</li>
        <li>Wgraj mapę lokacji, namaluj osłony i ściany, wystaw NPC, zasłoń mapę mgłą (jeszcze wyłączoną).</li>
        <li>Przygotuj 2–3 handouty jako szkice.</li></ol>
        <p><b>W trakcie</b>: nazwa sceny nad mapą, handout „wyślij i pokaż”, mgła włączona przy wejściu do lokacji, Shift + dwuklik na ważne miejsce, walka: Rozdaj karty → Walka → Atakuj → Zastosuj.</p>
        <p><b>Po sesji</b>: wpis w Księdze drużyny, zatwierdzenie zmian w świecie, nowy dzień kampanii i PD na kartach.</p>` },
    ] },
  ];

  CH[0].steps = NEWS.map(n => ({ t: n.t, d: n.date, who: n.who, show: n.show, h: n.h }));

  /* ---------- stan ---------- */
  let st = {}; try { st = JSON.parse(localStorage.getItem(LS) || '{}') || {}; } catch (e) { st = {}; }
  st.done = st.done || {};
  const keep = () => { try { localStorage.setItem(LS, JSON.stringify(st)); } catch (e) {} };
  const inGame = () => !!q('#game') && !q('#game').classList.contains('hide');
  const isGM = () => inGame() && !!q('#tabs [data-t=adv]') && !q('#tabs [data-t=adv]').classList.contains('hide');
  let path = 'gracz', ci = 0, si = 0;
  const fits = w => !w || w === 'all' || w === path;
  const chapters = () => CH.filter(c => fits(c.who)).map(c => c.news ? { ...c, steps: c.steps.filter(x => fits(x.who)) } : c).filter(c => c.steps.length);
  const fmtD = d => d ? new Date(d + 'T12:00:00').toLocaleDateString('pl-PL', { day: 'numeric', month: 'long', year: 'numeric' }) : '';
  const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);

  /* ---------- okno ---------- */
  let root;
  function build() {
    if (root) return;
    root = document.createElement('div'); root.id = 'tut'; root.className = 'hide'; root.setAttribute('role', 'dialog'); root.setAttribute('aria-label', 'Samouczek');
    root.innerHTML = `<div class="tutp">
      <aside class="tutnav"><div class="tuth">🎓 Samouczek</div>
        <div class="tutpath" role="tablist"><button data-path="gracz">Gracz</button><button data-path="mg">Mistrz Gry</button></div>
        <ol id="tutCh"></ol></aside>
      <main class="tutm"><div class="tutbar"><span id="tutCrumb" class="mut"></span><button class="sm" id="tutX" title="Zamknij (Esc)">✕</button></div>
        <h2 id="tutT"></h2><div id="tutBody"></div><div id="tutFig"></div>
        <div class="tutfoot"><button id="tutPrev">← Wstecz</button><span id="tutDots"></span><span class="f1"></span>
          <button id="tutShow" title="Przełącza zakładkę i podświetla ten element">👁 Pokaż na ekranie</button><button class="pri" id="tutNext">Dalej →</button></div>
      </main></div>
      <div id="tutSpot" class="hide"></div>
      <div id="tutCoach" class="hide"><b></b><p></p><div class="tools"><button class="sm" data-c="back">← samouczek</button><button class="sm pri" data-c="next">Dalej →</button><button class="sm" data-c="x">✕</button></div></div>`;
    document.body.append(root);
    root.addEventListener('click', e => {
      const b = e.target.closest('button'); if (!b) { if (e.target === root) close(); return; }
      if (b.dataset.path) { path = b.dataset.path; ci = 0; si = 0; render(); }
      else if (b.dataset.ch !== undefined) { ci = +b.dataset.ch; si = 0; render(); }
      else if (b.dataset.dot !== undefined) { si = +b.dataset.dot; render(); }
      else if (b.id === 'tutX') close();
      else if (b.id === 'tutPrev') move(-1);
      else if (b.id === 'tutNext') move(1);
      else if (b.id === 'tutShow') show();
      else if (b.dataset.c === 'back') { unspot(); root.classList.remove('spot'); render(); }
      else if (b.dataset.c === 'next') { unspot(); root.classList.remove('spot'); move(1); }
      else if (b.dataset.c === 'x') close();
    });
  }
  function move(d) {
    const ch = chapters(); si += d;
    if (si >= ch[ci].steps.length) { st.done[ch[ci].id] = 1; keep(); if (ci < ch.length - 1) { ci++; si = 0; } else { si = ch[ci].steps.length - 1; return finish(); } }
    if (si < 0) { if (ci > 0) { ci--; si = ch[ci].steps.length - 1; } else si = 0; }
    st.last = { path, ci, si }; keep(); render();
  }
  function finish() {
    q('#tutT').textContent = 'Gotowe!';
    q('#tutBody').innerHTML = `<p>To wszystko, czego potrzebujesz na start. Samouczek otworzysz zawsze przyciskiem <b>🎓</b> – w pasku bocznym, w menu ☰ albo na ekranie logowania.</p>
      ${path === 'gracz' ? '<p>Prowadzisz własną grę? Zajrzyj też do ścieżki <b>Mistrz Gry</b>.</p>' : ''}`;
    q('#tutFig').innerHTML = ''; q('#tutShow').hidden = true; q('#tutNext').textContent = 'Zamknij'; q('#tutNext').onclick = () => { q('#tutNext').onclick = null; close(); };
  }
  function render() {
    if (!root) return; q('#tutNext').onclick = null;
    const ch = chapters(); ci = Math.min(ci, ch.length - 1); const c = ch[ci]; si = Math.min(si, c.steps.length - 1); const s = c.steps[si];
    qa('#tut [data-path]').forEach(b => { b.classList.toggle('on', b.dataset.path === path); b.setAttribute('aria-selected', b.dataset.path === path); });
    q('#tutCh').innerHTML = ch.map((x, i) => `<li><button data-ch="${i}" class="${i === ci ? 'on' : ''}"><i>${x.ico}</i><span>${esc(x.title)}</span>${st.done[x.id] ? '<em title="przerobione">✓</em>' : ''}</button></li>`).join('');
    q('#tutCrumb').textContent = `${c.title} · krok ${si + 1} z ${c.steps.length}`;
    q('#tutT').textContent = s.t;
    if (c.news) { q('#tutCrumb').textContent = `Co nowego · ${fmtD(s.d)} · ${si + 1} z ${c.steps.length}`; st.news = NEWS[0].id; keep(); }
    q('#tutBody').innerHTML = s.h;
    const im = [].concat(s.img || []);
    q('#tutFig').innerHTML = im.length ? `<div class="tutimgs n${im.length}">${im.map(n => `<a href="${IMG + n}.jpg" target="_blank" rel="noopener" title="Otwórz w pełnym rozmiarze"><img src="${IMG + n}.jpg" alt="" loading="lazy"></a>`).join('')}</div>` : '';
    q('#tutDots').innerHTML = c.steps.map((_, i) => `<button data-dot="${i}" class="${i === si ? 'on' : ''}" aria-label="krok ${i + 1}"></button>`).join('');
    q('#tutPrev').disabled = ci === 0 && si === 0;
    const last = ci === ch.length - 1 && si === c.steps.length - 1;
    q('#tutNext').textContent = last ? 'Zakończ ✓' : si === c.steps.length - 1 ? 'Następny rozdział →' : 'Dalej →';
    q('#tutShow').hidden = !(s.show && inGame());
    q('.tutm').scrollTop = 0;
  }
  function open(chId) {
    build(); unspot(); root.classList.remove('spot');
    path = isGM() ? 'mg' : (st.last?.path || 'gracz');
    if (chId) { path = CH.find(c => c.id === chId)?.who === 'mg' ? 'mg' : path; ci = Math.max(0, chapters().findIndex(c => c.id === chId)); si = 0; }
    else if (st.last && st.last.path === path) { ci = st.last.ci || 0; si = st.last.si || 0; }
    else { ci = Math.max(0, chapters().findIndex(c => c.id === 'start')); si = 0; }
    if (!st.seen) st.news = NEWS[0].id; st.seen = 1; keep(); hideHint();
    root.classList.remove('hide'); document.body.classList.add('tutopen'); render(); setTimeout(() => q('#tutNext')?.focus(), 50);
  }
  function close() { if (!root) return; unspot(); root.classList.remove('spot'); root.classList.add('hide'); document.body.classList.remove('tutopen'); }

  /* ---------- „pokaż na ekranie” ---------- */
  let spotEl = null;
  function show() {
    const s = chapters()[ci].steps[si], sh = s.show; if (!sh) return;
    root.classList.add('spot');
    if (sh.tab) q(`#tabs [data-t="${sh.tab}"]`)?.click();
    setTimeout(() => {
      if (sh.open) qa(sh.open).forEach(d => { d.open = true; });
      const e = q(sh.sel), vis = e && e.getClientRects().length && getComputedStyle(e).visibility !== 'hidden';
      coach(s.t, vis ? 'Podświetlone miejsce jest prawdziwe – możesz go od razu użyć.' : 'Tego elementu teraz nie widać – np. jest tylko dla MG albo potrzebny jest token na mapie.');
      if (!vis) return unspot(true);
      spotEl = e; e.scrollIntoView({ block: 'center', behavior: 'smooth' }); setTimeout(place, 380);
    }, 200);
  }
  function place() {
    if (!spotEl) return; const r = spotEl.getBoundingClientRect(), p = 6, sp = q('#tutSpot'), co = q('#tutCoach');
    Object.assign(sp.style, { left: r.left - p + 'px', top: r.top - p + 'px', width: r.width + 2 * p + 'px', height: Math.min(r.height, innerHeight - 20) + 2 * p + 'px' });
    sp.classList.remove('hide');
    const ch = co.offsetHeight || 120, below = r.bottom + 14 + ch < innerHeight;
    co.style.top = (below ? Math.min(r.bottom + 14, innerHeight - ch - 10) : Math.max(10, r.top - ch - 14)) + 'px';
    co.style.left = Math.max(10, Math.min(r.left, innerWidth - co.offsetWidth - 10)) + 'px';
  }
  function coach(t, msg) { const co = q('#tutCoach'); co.querySelector('b').textContent = '🎓 ' + t; co.querySelector('p').textContent = msg; co.classList.remove('hide'); co.style.top = ''; co.style.left = ''; }
  function unspot(keepCoach) { spotEl = null; q('#tutSpot')?.classList.add('hide'); if (!keepCoach) q('#tutCoach')?.classList.add('hide'); }
  addEventListener('scroll', () => spotEl && place(), true); addEventListener('resize', () => spotEl && place());
  addEventListener('keydown', e => { if (e.key === 'Escape' && root && !root.classList.contains('hide')) { e.stopPropagation(); close(); } }, true);

  /* ---------- podpowiedź dla nowych ---------- */
  let hintEl;
  function hint() {
    if (hintEl) return;
    if (st.seen) {
      if (st.news === NEWS[0].id) return;
      const fresh = NEWS.slice(0, Math.max(1, NEWS.findIndex(n => n.id === st.news))).filter(n => fits(n.who) || isGM());
      hintEl = document.createElement('div'); hintEl.id = 'tutHint';
      hintEl.innerHTML = `<b>🆕 Nowości w programie</b><ul>${fresh.slice(0, 4).map(n => `<li>${esc(n.t)}</li>`).join('')}</ul><div class="tools"><button class="sm pri" data-tut="nowosci">Zobacz, co się zmieniło</button><button class="sm" id="tutNo">Później</button></div>`;
      document.body.append(hintEl);
      q('#tutNo').onclick = () => { st.news = NEWS[0].id; keep(); hideHint(); };
      return;
    }
    hintEl = document.createElement('div'); hintEl.id = 'tutHint';
    hintEl.innerHTML = `<b>🎓 Pierwszy raz w Mieście Nocy?</b><p>Samouczek krok po kroku pokaże, jak zrobić postać, rzucać kośćmi i walczyć${isGM() ? ' – i jak prowadzić grę' : ''}.</p><div class="tools"><button class="sm pri" data-tut="">Otwórz samouczek</button><button class="sm" id="tutNo">Nie teraz</button></div>`;
    document.body.append(hintEl);
    q('#tutNo').onclick = () => { st.seen = 1; keep(); hideHint(); };
  }
  function hideHint() { hintEl?.remove(); hintEl = null; }

  document.addEventListener('click', e => { const b = e.target.closest('[data-tut]'); if (!b) return; e.preventDefault(); open(b.dataset.tut || ''); });
  window.Samouczek = { open, close, hint, CH, NEWS };
})();
