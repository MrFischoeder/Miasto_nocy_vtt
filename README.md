# Miasto Nocy – wirtualny stół

Prosty wirtualny stół (VTT) do domowej mechaniki cyberpunk opartej na puli kości k6–k12, dla zamkniętej grupy graczy.
Jeden proces Node.js, bez zewnętrznej bazy danych – dane trzymane w pliku `data/db.json`.

## Jak to działa

- **Konta.** Każdy gracz ma własne konto: zakłada je e-mailem i własnym hasłem albo kontem Google. Ekran wejścia ma
  osobne zakładki „Logowanie” i „Nowe konto”. Przy zakładaniu gracz wybiera też „nazwę gracza” widoczną przy stole.
  Hasła są haszowane (scrypt), sesja w ciasteczku HttpOnly. W lobby, w karcie „Konto”, można zmienić nazwę, e-mail
  i hasło, połączyć konto z Google (i odłączyć) albo dodać hasło do konta założonego przez Google.
  Potwierdzanie adresu i reset hasła e-mailem działają, gdy ustawisz SMTP (niżej).
- **Potwierdzanie adresu i reset hasła (gdy ustawisz SMTP).** Nowe konto zaczyna działać po kliknięciu linku
  z listu (ważny 48 h). Pod logowaniem jest „Nie pamiętasz hasła?” – link do ustawienia nowego hasła działa 30 minut
  i tylko raz, a po zmianie hasła wszystkie urządzenia zostają wylogowane. Zmiana e-maila w karcie „Konto” wchodzi
  w życie dopiero po kliknięciu linku wysłanego na nowy adres. Niepotwierdzone konta bez postaci i gier znikają po
  tygodniu. Bez SMTP konta działają od razu, a hasło resetuje administrator.
- **Przygoda – notatnik MG.** Zakładka widoczna tylko dla MG; serwer w ogóle nie wysyła jej treści graczom.
  *Drzewo przygody* jako graficzna mapa (kafelki połączone strzałkami, kolor i styl linii pokazują stan) albo lista:
  akty, sceny, wątki i tropy w punktach i podpunktach, ze stanem (planowane / w toku / rozegrane /
  pominięte), drużyną, dniem kampanii, lokacją, listą punktów do odhaczenia i rezultatem – co bohaterowie faktycznie
  zrobili. *NPC*: kartoteka głównych postaci niezależnych (rola, frakcja, sekrety) i ich stosunek do każdej drużyny
  i każdego bohatera w skali od −3 (wrogi) do +3 (oddany). Każda zmiana zapisuje powód, scenę i dzień, więc widać
  historię relacji, a przy scenie – jakie relacje w niej się zmieniły. *Relacje*: tabela wszystkich NPC wobec drużyn
  i postaci. **Kreator NPC** tworzy kartę według mechaniki: archetyp (np. ochroniarz, glina, fixer, netrunner),
  waga NPC (kluczowy – pełna karta ze śledzeniem obrażeń i stresu; typowy – cechy i kilka umiejętności; statysta –
  uproszczony), losowanie imienia i drobnych różnic w cechach. Z karty MG rzuca cechą, umiejętnością albo testem
  opanowania (wynik trafia do dziennika drużyny z imieniem NPC) i wystawia tokeny na mapę, także całą grupę statystów.
  **Propozycje NPC od graczy.** Na karcie postaci, w części „Znajomi z przeszłości (NPC)”, gracz proponuje kogoś
  z historii swojej postaci: kim jest dla niej (np. siostra, dawny wspólnik), czym się zajmuje, gdzie bywa, jak działa
  (co może zrobić, czego chce w zamian, jak się z nim kontaktować), stosunek do postaci i sekret znany tylko jemu i MG.
  MG widzi w górnym pasku licznik „propozycji NPC”, a w zakładce Przygoda → NPC listę propozycji: **Przyjmij do kartoteki**
  tworzy z niej zwykłego NPC (ze stosunkiem do tej postaci i wpisem w historii relacji), **Przyjmij i popraw** od razu
  otwiera edycję, **Odrzuć** prosi o komentarz. Gracz widzi decyzję i komentarz MG; odrzuconą propozycję może
  poprawić i wysłać ponownie. Propozycję widzi tylko jej autor i MG.
  Przycisk **👁 Pokaż graczom** zamienia NPC albo scenę we wpis w zakładce *Świat* (bez sekretów MG,
  z wyborem drużyn, które go zobaczą); kolejne kliknięcie aktualizuje ten sam wpis.
- **Notatki.** *Księga drużyny*: wspólne notatki z sesji, które dopisują i poprawiają wszyscy w drużynie oraz MG.
  Przy każdym fragmencie widać, kto go wpisał i kto edytował (podpisy nadaje serwer). Gdy dwie osoby poprawiają
  ten sam fragment naraz, druga dostaje obie wersje do połączenia zamiast cichego nadpisania. *Prywatne notatki*:
  osobny notatnik każdego gracza, widoczny tylko dla niego i MG (MG może je czytać, nie zmieniać). W obu miejscach
  można wkleić długi tekst albo wczytać plik .txt (do ok. 150 tys. znaków na fragment) i pobrać całość jako .txt.
- **Efekty ekranu.** Co kilka minut wszyscy przy stole widzą w tej samej chwili krótkie cyfrowe zakłócenie
  (wysyła je serwer). Po krawędziach okien przebiegają iskry, a przy zmianie widoku pojawia się cyfrowe „ładowanie”.
  MG w zakładce **Kampania → Efekty ekranu** włącza i wyłącza każdy efekt, ustawia, jak często pojawiają się
  zakłócenia, i reguluje siłę pasków CRT (0% = ostry, czysty obraz). Może też wysłać zakłócenie od razu.
  Każdy gracz może u siebie wyłączyć animacje, a przy systemowym „ogranicz ruch” są wyłączone automatycznie.
- **Postacie należą do konta.** Gracz może mieć kilka postaci i edytuje je w lobby.
- **Gry zakłada Mistrz Gry.** Kto założy grę, jest jej MG. MG widzi listę graczy z kontem na serwerze (tylko nazwy; zwykli gracze tej listy nie widzą) i wysyła im zaproszenia. Gracz przyjmuje albo odrzuca zaproszenie w lobby („Moje gry”).
- **Drużyny (grupy).** Gra może mieć kilka drużyn. Każda ma własną mapę, tokeny, inicjatywę i dziennik rzutów.
- **Przydział postaci.** MG przydziela postacie graczy do drużyn w swojej grze. Postać gra naraz w jednej grze.
  Gracz widzi tylko drużyny, do których przydzielono jego postać.
- **Wspólny świat i kronika.** Wpisy świata (lokacje, frakcje, NPC, wątki) są wspólne dla gry; MG może je ukryć
  przed wybranymi drużynami – serwer wtedy w ogóle ich tym drużynom nie wysyła. Gracze zgłaszają zmiany w świecie,
  MG je zatwierdza lub odrzuca, a historia wpisu pokazuje, która drużyna co zmieniła i w którym dniu kampanii.
- **Katalog: sprzęt, broń, pancerze, cyborgizacje, dragi i usługi.** Zakładka **Katalog** jest wspólna dla gry.
  Wyszukiwarka, filtry kategorii, rodzaju i ceny, sortowanie. Każda pozycja ma cenę, miejsce zakupu, punkty
  cyberpsychozy, zajmowane gniazda i gniazda na modyfikacje, wymagania, efekt i opis, a broń i pancerz także
  statystyki do walki. Gracz wybiera postać i klika **kup** (cena schodzi z kasy, wpis trafia do dziennika),
  **dodaj bez płacenia** albo **szukaj u dilera** (test dostępności z progiem wyliczonym z ceny). Cyborgizacja
  ląduje w karcie w „Cybernetyce” (z sumą punktów cyberpsychozy), reszta w „Ekwipunku”, a broń i pancerz od razu
  w zakładce Walka. W karcie postaci są przyciski „+ z katalogu”.
  MG dodaje i edytuje pozycje, robi kopie wariantów, ukrywa pozycje przed graczami (serwer ich nie wysyła),
  usuwa kategorie, wczytuje **zestaw startowy** (ogólna broń, pancerze, sprzęt, usługi) i **importuje** listy:
  wkleja tekst (np. skopiowany z PDF z cyborgizacjami lub dragami) albo wczytuje plik .txt / .json. Parser
  rozpoznaje kategorie (NAGŁÓWKI), rodziny wszczepów, warianty „Type1/Type2”, modyfikacje i linie z ceną „1.000e$”.
  **Eksport JSON** przenosi katalog do innej gry. Z wiersza poleceń: `node tools/import-catalog.js plik.txt`
  zamienia tekst (np. z `pdftotext -layout`) na plik do importu. Przycisk **pakiety** wczytuje gotowe listy
  z repozytorium (`public/katalog/`): **Dragi i leki** (14 dragów, 18 leków) oraz **Nowe wszczepy** (90 pozycji
  przeliczonych na zasady grupy). Opisy i tabele przeliczeń są w `docs/katalog/`.
  **Pakiety wczytują się same:** każda gra (istniejąca i nowa) dostaje raz wszystkie pakiety z `public/katalog/`
  (Broń i wyposażenie (cpyze), Dragi i leki, Nowe wszczepy, Gadżety) oraz prywatne pakiety z serwera (`/var/lib/miasto-nocy/pakiet-katalog`,
  wgrywane przez `deploy/pakiet.sh`). Dopisuje tylko pozycje, których w katalogu jeszcze nie ma; usunięte przez MG nie wracają.
  Pakiety z `public/katalog/opcjonalne/` (np. wymyślone „Broń i pancerze”) nie wczytują się same: MG przegląda je
  i dodaje w **Katalog → 📚 pakiety**.
- **Układ.** Boczne menu z ikonami w grupach Postać, Stół, Świat, Zasady i MG (na telefonie dolny pasek).
  Gra otwiera się na karcie postaci. Kości są w panelu wysuwanym z prawej (przycisk 🎲 albo klawisz R),
  a rzadkie opcje rzutu leżą pod „więcej opcji”. Lobby, „gram jako”, paleta i wylogowanie są w menu konta (☰).
  Katalog otwiera się z Księgi (🛒 lista i sklep), Kronika zmian ze Świata, a narzędzia MG pod mapą są zwinięte.
- **Kreator postaci.** „+ nowa postać” prowadzi przez 5 kroków: imię i rola, cechy (A/B/B/C, przycisk „wg roli”),
  umiejętności z licznikiem 16 podniesień, specjalności zawodowe i ogólne oraz podsumowanie. Karta otwiera się
  w trybie podglądu (kliknięcie umiejki rzuca kośćmi), a „✏ edytuj kartę” włącza edycję.
- **Palety kolorów.** W nagłówku jest wybór palety całego systemu: **Neon** (domyślna), **Terminal** (zielony
  fosfor i bursztyn), **Krwawy chrom** (czerwień i złoto) i **Lód** (chłodny błękit). Każdy gracz wybiera ją u siebie,
  przeglądarka ją zapamiętuje.
- **Księga.** Zakładka **Księga** pokazuje katalog gry jak podręcznik: spis treści z numerami stron, rozdziały
  (kategorie) z czerwonymi nagłówkami, strony rodzin z ilustracją, opisem i listą „Dostępne typy” z ceną, miejscem,
  cyberpsychozą, gniazdami i statystykami. Wyszukiwarka, przyciski **kup** / **dodaj** dla wybranej postaci
  i **drukuj / PDF**. Ilustrację rodziny MG ustawia w edycji pozycji katalogu (pole „Ilustracja w Księdze”).
- **Własne mapy.** MG klika pod mapą **🖼 tło i siatka**: wgrywa obrazek (PNG, JPG, WEBP, GIF do 10 MB; duże
  zdjęcia przeglądarka sama zmniejsza), ustawia liczbę kolumn i wierszy (8–60 × 6–40, przycisk dopasowuje wiersze
  do proporcji obrazka), dopasowanie i widoczność siatki. Osłony i ściany maluje się na tle jak dotąd.
  **Biblioteka map** zapisuje mapę jako projekt (tło, siatka, osłony, nazwa sceny) i wczytuje ją później
  dowolnej drużynie. Gracze widzą tło tylko na mapie swojej drużyny.
- **Handouty i teczka gracza.** Zakładka **Teczka** (u MG także formularz): MG pisze tytuł i tekst (można wkleić
  obrazek ze schowka), wybiera albo wgrywa obrazek, teczkę (folder, np. „Dowody”) i odbiorców – wszystkich graczy
  albo wybranych. **Wyślij** dodaje handout do teczki gracza (oznaczenie „nowy”, licznik na przycisku
  **📁 Teczka** w górnym pasku, dostępnym z każdej zakładki), **wyślij i pokaż na ekranie** od razu otwiera go
  u odbiorców w osobnym oknie, **schowaj** zamyka to okno u wszystkich. Okno handoutu nie blokuje gry: można je
  przesuwać, zmieniać rozmiar, otworzyć kilka naraz albo przyciskiem **↗ osobne okno** przenieść do osobnego okna
  przeglądarki (np. na drugi monitor). Teczka ma foldery, wyszukiwarkę i filtr „tylko nowe” – wszystko, co gracz
  dostał, zostaje w niej, dopóki MG tego nie zabierze.
  **Mgła wojny, ping, linijka, czat.** MG włącza i wyłącza mgłę przyciskiem „🌫 mgła” pod mapą i maluje ją
  pędzlami „odsłoń”/„zasłoń” (1×1, 3×3, 5×5; Shift – prostokąt), może też odsłonić pola wokół postaci albo całą mapę.
  Odsłonięte pola zostają zapamiętane także po wyłączeniu mgły. Żetonów NPC stojących we mgle serwer w ogóle nie wysyła
  graczom, więc nie da się ich podejrzeć w przeglądarce. Dwuklik w puste pole (na telefonie przytrzymanie) to ping widoczny
  dla drużyny; MG z Shiftem przyciąga do niego widok graczy. „📏 linijka” mierzy odległość w polach (jak zasięg broni),
  w metrach, jeśli MG poda „metry na pole” w „tło i siatka”, i ostrzega o ścianie na linii. Każda drużyna ma czat
  („💬 Czat” w górnym pasku): wiadomości do wszystkich, szepty (lista adresatów albo `/w nick`, `/mg`) i akcje `/me`.
  Szept widzi tylko nadawca i adresat, także MG nie czyta cudzych szeptów.
  **Mapa miasta** (zakładka „Miasto”). MG wgrywa obrazek mapy przyciskiem „🖼 mapa miasta” (np. mapę z podręcznika,
  który posiada). Plik zostaje tylko na serwerze gry i dostają go wyłącznie gracze tej gry; w repozytorium nie ma
  żadnej mapy ani obrysów dzielnic z cudzych materiałów. Na obrazku MG rysuje dzielnice (klikanie punktów, zamknięcie
  kliknięciem w pierwszy punkt albo Enter; kolor, frakcja, poziom zagrożenia, opis), stawia lokacje-pinezki i znacznik
  każdej drużyny. Dzielnice i lokacje mogą być widoczne dla wszystkich albo tylko dla wybranych drużyn, mogą też łączyć się
  z wpisem w „Świecie”. Gracz widzi tylko znacznik swojej drużyny i napis „Jesteście: <dzielnica>”.
  Każda lokacja i dzielnica ma **kronikę** (wpisy „kiedy – co się tu wydarzyło”, widoczne dla graczy), **link**
  (np. do notatek albo muzyki) i przełącznik **🔒 ukryj** (widzi tylko MG). Panel po prawej ma wyszukiwarkę.
  **📦 importuj pakiet** wczytuje gotową mapę naraz: plik `pakiet.json` i obrazki z jednego folderu. Pakiet to
  podgląd całej mapy, kafelki w pełnej rozdzielczości (program doczytuje je dopiero przy przybliżeniu, więc mapa
  zostaje ostra), dzielnice i lokacje. Ponowny import aktualizuje dzielnice i lokacje z pakietu, a kronikę, linki
  i powiązania ze Światem zostawia. Format `pakiet.json`:
  `{ "name", "ar": szerokość/wysokość, "tw": szerokość w px, "overview": "plik", "tiles": [{ "file", "x", "y", "w", "h" }],
  "zones": [{ "id", "name", "desc", "faction", "danger": 0–3, "color", "pts": [[x, y], …], "lp": [x, y] }],
  "pins": [{ "id", "code", "name", "desc", "x", "y", "icon": "" }] }` – współrzędne względne 0–1, `icon: ""` to
  niewidoczny punkt na znaczniku nadrukowanym na mapie. Pakiety z mapami z podręczników trzymaj prywatnie, nie w repozytorium.
  **Szablony handoutów** (`public/handouts.js`, wygląd w `public/handout.css`): MG wpisuje tylko tekst i kilka pól,
  a szablon nadaje oprawę. Jest 12 szablonów: e-mail korporacyjny, prywatna wiadomość z komunikatora, wiadomość
  hakera, portal informacyjny, brukowiec, podziemny zin, raport policyjny, dokument wojskowy, zlecenie od fixera,
  dokumentacja medyczna, list gończy i odręczna notatka. Do tego „bez szablonu”. Każdy ma przycisk
  „wstaw przykład” i podgląd na żywo. W tekście: pusta linia to akapit, `#` śródtytuł, `-` punkt listy,
  `**pogrubienie**`, `_kursywa_`, `[[tekst]]` zaczernia fragment jak cenzura (działa też w polach nagłówka). Szkice widzi tylko MG; **kopia** pozwala szybko dać
  podobny handout kolejnemu graczowi. Serwer wysyła handout i jego obrazek wyłącznie odbiorcom (adres pliku
  nic nie da komuś innemu). W „Plikach MG” są wszystkie wgrane obrazki z rozmiarem i przyciskiem usuwania.
- **Dragi i leki z działaniem w czasie.** Przycisk **zażyj** w Ekwipunku zapisuje efekt w karcie postaci
  („Dragi i leki”). Premie i kary same doliczają się do rzutów: tacka, walka, CUF, testy cyberpsychozy
  i karty inicjatywy. Token dostaje znaczek ⚗. Czas liczy **zegar gry** przy scenie: MG przesuwa go ręcznie
  (+10 min, +1 h, sen, doba), a każda nowa runda walki dodaje 3 s. Po końcu działania zaczyna się zjazd z karami,
  a dziennik o tym przypomina. Drag uzależniający wymaga testu CUF; porażka podnosi poziom uzależnienia, a bez
  dawki działa głód. Kolejna dawka wydłuża zjazd i grozi przedawkowaniem. Leki leczą obrażenia i stres, przerywają
  działanie dragów, a kuracje (odwyk, neurostymulatory) mają w karcie „test dnia”. Immunosupresanty dają premię
  do testów cyberpsychozy, a po odstawieniu karę. Działanie każdej pozycji MG ustawia w edycji katalogu.
- **Walka automatyczna.** Zakładka **Walka**: wybierasz atakującego i cel (z listy albo klikając token na mapie),
  a na mapie pojawia się strzałka „kto do kogo” (czerwona dla wrogów). Program sam liczy odległość w polach,
  zasięg broni, linię strzału (ściany ją blokują), osłonę z pól mapy, leżący cel, celowanie, strzał mierzony,
  światło i pomocników w grupie NPC, a potem pokazuje gotową pulę. Rzut idzie przez serwer razem z kośćmi amunicji.
  Najpierw jest podgląd wyniku: można forsować albo zablokować cios. Dopiero **Zastosuj** rozlicza trafienie:
  lokację, pancerz z osłoną, ubytek pancerza, ranę krytyczną, obrażenia na karcie postaci albo tokenie NPC,
  zużycie amunicji (suma kości + 1) i zacięcie broni po forsowaniu. Trafienie z broni palnej albo szóstka
  amunicji przy pudle wywołuje u celu test CUF z kością sojusznika, który go widzi. Porażka kładzie postać,
  dodaje stres i zabiera jej następną turę. Statyści padają uproszczonym trybem. Broń i pancerz edytuje się
  przy karcie albo tokenie; są gotowe wzorce (pistolet, PM, strzelba, karabin, ostrza, pancerze), wszystkie
  liczby da się zmienić. Tokeny NPC z kartoteki dostają cechy bojowe, broń i pancerz odczytane z opisu sprzętu.
  W inicjatywie obezwładnieni nie dostają kart, nowe tokeny dołączają same, „Następny” pomija leżących bez
  przytomności i zdejmuje przygwożdżenie po straconej turze. Wybuchy i rany krytyczne z tabel rozstrzyga MG
  (program podaje lokację i wynik k10).
- **Rzuty na serwerze.** Kości losuje serwer. Wpis w dzienniku ma znaczek ✓, gdy wynik pochodzi z serwera,
  a liczbę sukcesów przelicza serwer.

Uprawnienia pilnuje serwer, nie tylko interfejs: gracz nie zapisze świata, cudzej postaci ani danych drużyny, w której go nie ma.

## Samouczek (w programie)

Instrukcja jest wbudowana w program jako **🎓 Samouczek** – zamiast PDF. Otwiera się z ekranu logowania, z lobby,
z paska bocznego i z menu ☰; nowym użytkownikom program sam go proponuje. Ma dwie ścieżki: **Gracz** (konto, kreator
postaci, kości, mapa, inicjatywa, walka, Księga, teczka, czat) i **Mistrz Gry** (zaproszenia, drużyny, mapa i mgła,
walka z NPC, notatnik przygody, handouty, katalog, pierwsza sesja). W grze krok może **„pokazać na ekranie”** –
przełącza zakładkę i podświetla właściwy przycisk. Postęp (✓ przy rozdziałach) zapamiętuje przeglądarka.

Treść jest w `public/samouczek.js` (tablica `CH`), zrzuty w `public/samouczek/*.jpg`. Po zmianach w wyglądzie zrzuty
odtworzysz: `npm run samouczek` (`tools/samouczek/zrzuty.js` buduje pokazową kampanię „Doki” na tymczasowej bazie
i fotografuje program, `tools/samouczek/jpg.py` robi z tego lekkie JPG). Wymaga Playwright z Chromium i Pythona z Pillow.

**Samouczek nadąża za programem.** Rozdział **🆕 Co nowego** (tablica `NEWS` w `public/samouczek.js`) opisuje
zmiany; po aktualizacji serwera każdy, kto zna już samouczek, dostaje powiadomienie „Nowości w programie”.
`npm test` uruchamia najpierw `test/samouczek.js`, który zatrzymuje testy, gdy zmienią się zakładki, sekcje albo
przyciski, a samouczek nie został poprawiony (podpis interfejsu w `test/samouczek-podpis.txt`). Sprawdza też obrazki,
elementy wskazywane przez „pokaż na ekranie” i to, czy każda zakładka ma swój krok. Pełna procedura: `CLAUDE.md`.

Stara instrukcja PDF (`docs/Miasto_Nocy_instrukcja_MG.pdf`, `npm run instrukcja`) pokazuje poprzedni układ ekranu.

## Uruchomienie lokalne

Wymaga Node.js 20 lub nowszego (zalecane 22 LTS).

```bash
npm install
npm start            # http://127.0.0.1:3000
npm test             # test dymny: konta, Google (udawany), uprawnienia, rzuty
```

## Zmienne środowiskowe

| Zmienna | Domyślnie | Opis |
|---|---|---|
| `PORT` | `3000` | Port serwera |
| `HOST` | `127.0.0.1` | Adres nasłuchu (za nginx zostaw 127.0.0.1) |
| `DATA_DIR` | `./data` | Katalog z plikiem bazy `db.json` |
| `REGISTER_CODE` | puste | Jeśli ustawione, założenie konta wymaga tego kodu (domyślne – administrator może to zmienić w panelu) |
| `OWNER_EMAILS` | puste | Dodatkowe adresy właścicieli serwera (po przecinku). Jeden adres właściciela jest wbudowany w kod jako skrót SHA-256. Właściciel to konto z tym adresem potwierdzonym listem albo przez Google; ma panel administratora i mianuje administratorów |
| `COOKIE_SECURE` | puste | `1` = ciasteczko tylko po HTTPS (ustaw na produkcji) |
| `TRUST_PROXY` | puste | `1` = ufaj nagłówkowi `X-Forwarded-For` z nginx (limit prób logowania) |
| `PUBLIC_URL` | puste | Publiczny adres strony, np. `https://twoja-domena.pl` (potrzebny do Google) |
| `GOOGLE_CLIENT_ID` | puste | Identyfikator klienta OAuth z Google Cloud |
| `GOOGLE_CLIENT_SECRET` | puste | Sekret klienta OAuth (trzymaj tylko na serwerze) |
| `SMTP_HOST` | puste | Serwer poczty wychodzącej; włącza potwierdzanie e-maila i reset hasła |
| `SMTP_PORT` | `587` | `587` (STARTTLS) albo `465` (SSL) |
| `SMTP_USER`, `SMTP_PASS` | puste | Login i hasło do skrzynki nadawczej (trzymaj tylko na serwerze) |
| `MAIL_FROM` | puste | Nadawca, np. `Miasto Nocy <noreply@twoja-domena.pl>` |
| `UPLOAD_MAX_MB` | `10` | Największy obrazek, jaki MG może wgrać (mapa, handout) |
| `UPLOAD_GAME_MB` | `300` | Ile miejsca na obrazki ma jedna gra (pliki leżą w `DATA_DIR/uploads`) |
| `RATE_LIMIT` | `20` | Ile prób logowania, rejestracji i próśb o link z jednego IP na 10 minut |

Przycisk „Zaloguj się przez Google” pojawia się dopiero, gdy ustawione są wszystkie trzy: `PUBLIC_URL`, `GOOGLE_CLIENT_ID` i `GOOGLE_CLIENT_SECRET`.

## Wdrożenie na VPS (Ubuntu/Debian, nginx, systemd)

**Najprościej: skrypt instalacyjny.** Na świeżym VPS z Ubuntu albo Debianem, zalogowany jako root:

```bash
curl -fsSL https://raw.githubusercontent.com/MrFischoeder/Miasto_nocy_vtt/main/deploy/install.sh -o install.sh
bash install.sh
```

Skrypt pyta o domenę (rekord A domeny musi już wskazywać na IP serwera), e-mail do certyfikatu, kod rejestracji
i dane skrzynki SMTP. Instaluje Node.js, nginx, certyfikat HTTPS (Let's Encrypt), zaporę i codzienne kopie bazy
(`/var/backups/miasto-nocy`, 14 dni), a na końcu może wysłać list testowy. Ustawienia trafiają do
`/etc/miasto-nocy/env` (tylko root). Aktualizacja gry: `bash /opt/miasto-nocy/deploy/update.sh`. Zmiana adresu gry (Caddy; stary adres przekierowuje na nowy): `bash /opt/miasto-nocy/deploy/domena.sh nowy.adres.pl`. Automatyczne aktualizacje (co 5 minut z GitHuba, jednorazowo): `bash /opt/miasto-nocy/deploy/autoupdate-on.sh`; wyłączenie: `systemctl disable --now miasto-nocy-update.timer`. List testowy
później: `node /opt/miasto-nocy/deploy/test-mail.js adres@przyklad.pl`.

**Domyślna mapa miasta.** Prywatny pakiet mapy (ZIP z `pakiet.json` i obrazkami, ten sam format co przy imporcie
w zakładce Miasto) można położyć na serwerze: wgraj ZIP do `/root` (np. `scp pakiet.zip root@serwer:/root/`)
i uruchom `bash /opt/miasto-nocy/deploy/mapa.sh`. Pakiet ląduje w `/var/lib/miasto-nocy/pakiet-miasta`
(poza repozytorium, tylko na tym serwerze), a każda gra bez mapy – istniejąca i każda nowa – dostaje go
automatycznie, raz. Potem MG zmienia mapę po swojemu; gier, które już mają mapę, skrypt nie rusza.
Żeby wymienić mapę w grze, która już ją ma (np. po wgraniu nowego pakietu), MG wybiera w zakładce Miasto
**📦 importuj pakiet → 📥 użyj pakietu z serwera**. Lokacje poprzedniego pakietu, których nie ma w nowym, mogą
zostać usunięte; lokacje MG i drużyn oraz odkrycia i kronika wspólnych dzielnic i lokacji zostają.
Tak samo działa prywatny pakiet katalogu do Księgi (ZIP z plikiem `*.katalog.json` i ilustracjami, pole `img`
pozycji to nazwa pliku obrazka): `bash /opt/miasto-nocy/deploy/pakiet.sh plik.zip` (`mapa.sh` to ta sama komenda).

Ręcznie, krok po kroku:

```bash
# 1. Node.js (22 LTS) i nginx
sudo apt update && sudo apt install -y nginx
curl -fsSL https://deb.nodesource.com/setup_22.x | sudo -E bash - && sudo apt install -y nodejs

# 2. Użytkownik systemowy i kod
sudo useradd --system --home /opt/miasto-nocy --shell /usr/sbin/nologin miasto
sudo git clone https://github.com/MrFischoeder/Miasto_nocy_vtt.git /opt/miasto-nocy
cd /opt/miasto-nocy && sudo npm ci --omit=dev
sudo mkdir -p /var/lib/miasto-nocy && sudo chown miasto:miasto /var/lib/miasto-nocy

# 3. Usługa systemd
sudo cp deploy/miasto-nocy.service /etc/systemd/system/
sudo nano /etc/systemd/system/miasto-nocy.service   # ewentualnie REGISTER_CODE
sudo systemctl daemon-reload && sudo systemctl enable --now miasto-nocy
systemctl status miasto-nocy

# 4. nginx + HTTPS
sudo cp deploy/nginx.conf /etc/nginx/sites-available/miasto-nocy
sudo nano /etc/nginx/sites-available/miasto-nocy      # wpisz swoją domenę
sudo ln -s /etc/nginx/sites-available/miasto-nocy /etc/nginx/sites-enabled/
sudo nginx -t && sudo systemctl reload nginx
sudo apt install -y certbot python3-certbot-nginx && sudo certbot --nginx -d twoja-domena.pl
```

Bez HTTPS (np. test po samym IP) usuń `COOKIE_SECURE=1` z pliku usługi, inaczej logowanie nie zadziała.

### Logowanie przez Google

1. Wejdź na https://console.cloud.google.com/ i utwórz projekt (np. „Miasto Nocy”).
2. **APIs & Services → OAuth consent screen**: typ *External*, nazwa aplikacji, Twój e-mail; zakresy wystarczą domyślne
   (`openid`, `email`, `profile`). Dopóki aplikacja jest w trybie *Testing*, dopisz e-maile graczy w *Test users*
   (do 100 osób) – dla zamkniętej grupy to wystarczy i nie wymaga weryfikacji przez Google.
3. **APIs & Services → Credentials → Create credentials → OAuth client ID**, typ *Web application*.
   - *Authorized JavaScript origins*: `https://twoja-domena.pl`
   - *Authorized redirect URIs*: `https://twoja-domena.pl/auth/google/callback`
4. Skopiuj *Client ID* i *Client secret* do pliku usługi:
   ```bash
   sudo systemctl edit miasto-nocy
   ```
   ```ini
   [Service]
   Environment=PUBLIC_URL=https://twoja-domena.pl
   Environment=GOOGLE_CLIENT_ID=xxxx.apps.googleusercontent.com
   Environment=GOOGLE_CLIENT_SECRET=xxxx
   ```
   ```bash
   sudo systemctl restart miasto-nocy
   ```

Google wymaga HTTPS i domeny (nie działa na samym adresie IP). Przy pierwszym wejściu przez Google gracz wybiera nazwę
gracza; jeśli ustawiono `REGISTER_CODE`, podaje też kod. Jedno konto Google może być połączone tylko z jednym kontem
w grze. Jeśli ktoś ma już konto założone e-mailem na ten sam adres, Google go nie przejmie – trzeba zalogować się
hasłem i połączyć Google w karcie „Konto”.

### Poczta (SMTP)

Dopisz w `/etc/systemd/system/miasto-nocy.service` (albo w pliku `EnvironmentFile`) i zrestartuj usługę:

```ini
Environment=PUBLIC_URL=https://twoja-domena.pl
Environment=SMTP_HOST=smtp.twoj-dostawca.pl
Environment=SMTP_PORT=587
Environment=SMTP_USER=noreply@twoja-domena.pl
Environment=SMTP_PASS=haslo-skrzynki
Environment="MAIL_FROM=Miasto Nocy <noreply@twoja-domena.pl>"
```

W dzienniku (`journalctl -u miasto-nocy`) zobaczysz „SMTP: połączenie działa” albo powód błędu. Żeby listy nie
trafiały do spamu, domena nadawcy powinna mieć rekordy SPF i DKIM od dostawcy poczty. Linki w listach zawsze
prowadzą na `PUBLIC_URL`, nigdy na adres z nagłówka zapytania.

### Reset hasła przez administratora

Bez SMTP (albo gdy gracz nie ma dostępu do skrzynki) hasło resetuje administrator na VPS (zatrzymaj serwer, bo zapisuje bazę):

```bash
sudo systemctl stop miasto-nocy
sudo -u miasto DATA_DIR=/var/lib/miasto-nocy node /opt/miasto-nocy/tools/reset-password.js gracz@example.com
sudo systemctl start miasto-nocy
```

Skrypt wypisze hasło tymczasowe; gracz zmienia je potem w karcie „Konto”.

### Aktualizacja

```bash
cd /opt/miasto-nocy && sudo git pull && sudo npm ci --omit=dev && sudo systemctl restart miasto-nocy
```

### Kopia zapasowa

Cały stan to jeden plik: `/var/lib/miasto-nocy/db.json`. Wystarczy go kopiować, np. codziennie z crona:

```bash
0 4 * * * cp /var/lib/miasto-nocy/db.json /var/backups/miasto-nocy-$(date +\%F).json
```

## Pierwsze kroki przy stole

1. MG i gracze zakładają konta.
2. Gracze tworzą postacie w lobby („+ nowa postać”) i podają MG swój e-mail albo nazwę gracza.
3. MG zakłada grę, w zakładce **Kampania** zaprasza graczy z listy kont na serwerze (gracz przyjmuje zaproszenie w lobby), tworzy drużyny i przydziela postacie.
4. Gracze wchodzą do gry z lobby – widzą swoją drużynę, mapę, tackę z kośćmi i wspólny świat.

## Prawa autorskie

Strona zawiera wyłącznie mechanikę (zasady działania kości, progi, wzory) opisaną własnymi słowami,
na podstawie domowych zasad grupy. Nie zawiera tekstów, nazw, grafik ani układu żadnego podręcznika.
Pakiety w `public/katalog/` to praca grupy: własne opisy i przeliczenia na jej zasady. Pakiet wszczepów
podaje dla porządku nazwy pierwowzorów z Cyberpunka 2020, ale bez ich opisów i tabel.

## Struktura

```
server.js          serwer HTTP + WebSocket, konta, uprawnienia, zapis bazy
public/index.html  układ i wygląd
public/app.js      logika stołu w przeglądarce
public/fx.js       efekty ekranu (zakłócenia, iskry, ładowanie widoku)
public/catparse.js parser list do katalogu (przeglądarka i Node)
test/smoke.js      test dymny (npm test)
test/mail.js       test potwierdzania e-maila i resetu hasła
public/katalog/    pakiety katalogu (broń i pancerze, dragi i leki, nowe wszczepy) + index.json z ich listą
docs/katalog/      opisy pakietów i tabele przeliczeń
tools/             reset hasła z konsoli, import-catalog.js (tekst → JSON katalogu)
tools/katalog/     skrypty, które generują pakiety i ich opisy
deploy/            przykładowa usługa systemd i konfiguracja nginx
```
