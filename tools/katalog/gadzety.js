// Katalog gadżetów (autorski dodatek „Technologia nowej generacji”, homebrew do CP RED) przeliczony na zasady grupy
// (Twilight 2000 / YZE – Miasto Nocy). Wynik: pakiet public/katalog/gadzety.katalog.json i raport docs/katalog/gadzety.md.
// Uruchom: node tools/katalog/gadzety.js
'use strict';
const fs = require('fs');
const path = require('path'), ROOT = path.join(__dirname, '..', '..');

// cena RED (eb) → nasza skala (jak zestaw startowy: latarka 20, apteczka 100, zestaw narzędzi 250, lornetka z noktowizją 800, dron 3000);
// sprzęt, który daje +1 do umiejętności, kosztuje u nas co najmniej 500 e$
const PRICE = { 20: 20, 50: 50, 100: 150, 500: 800, 1000: 1500, 5000: 6000 };
const price = (red, bonus) => Math.max(PRICE[red] ?? red, bonus ? 500 : 0);

// [nazwa, wzorowane na, rodzina, cena RED, gdzie, efekt w grze (nasze zasady), opis techniczny]
const R = [
 // ---- A / 01 obraz, dźwięk i media
 ['VisionCore 8K – aparat', 'Digital Camera (CP2020)', 'Obraz, dźwięk i media', 100, 'sklep', '+1 do Techniki przy fotografowaniu w trudnym świetle; dokumentacja miejsca zdarzenia.', 'Kieszonkowy aparat 8K HDR, 512 GB, stabilizacja i zapis RAW; 12 h pracy.'],
 ['SceneRec Pro – rejestrator wideo', 'VideoCam / Video Tape (CP2020)', 'Obraz, dźwięk i media', 500, 'sklep', '+1 do Techniki przy profesjonalnym nagraniu (reportaż, dowody). Widzi tylko to, co przed obiektywem.', 'Rejestrator 8K/60 kl./s, 2 TB pamięci, znaczniki czasu, 6 h nagrania na ogniwie.'],
 ['AudioSlate – rejestrator dźwięku', 'Digital Recorder (CP2020)', 'Obraz, dźwięk i media', 100, 'sklep', '+1 do Wiedzy przy analizie nagranych rozmów (transkrypcja, indeks). Słaba jakość nagrania ogranicza rozpoznawanie.', 'Rejestrator 256 GB, 48 h pracy, lokalna transkrypcja i indeks nagrań.'],
 ['MediaStream – odtwarzacz', 'Video/Audio Player, Pocket CD, Music Chip (CP2020)', 'Obraz, dźwięk i media', 50, 'sklep', 'Rozrywka i odtwarzanie danych. Bez premii – to samo potrafi zwykły telefon (agent).', 'Kieszonkowy odtwarzacz audio-wideo, 1 TB biblioteki offline, bezprzewodowy dźwięk.'],
 ['FlexDisplay – zwijany ekran', 'Pocket TV / Video Board (CP2020)', 'Obraz, dźwięk i media', 100, 'sklep', 'Pokazuje materiały całej drużynie naraz. Bez premii do testów.', 'Zwijany ekran OLED / e-papier z pamięcią, zasilaniem na 24 h i dostępem do sieci miejskiej.'],
 ['HoloStage – projektor holo', 'Holo Generator (CP2020)', 'Obraz, dźwięk i media', 500, 'sklep', '+1 do Charyzmy przy pokazach i występach z projekcją. Hologram nie ma masy – nie zasłania przed kulami.', 'Projektor obrazu przestrzennego z korekcją otoczenia; projekcja do 2 m, 2 h pracy.'],
 ['SoundSkin – instrument cyfrowy', 'Electric Guitar / Synthesizer / Amplifier (CP2020)', 'Obraz, dźwięk i media', 500, 'sklep muzyczny', '+1 do Charyzmy przy występie z przygotowanym zestawem brzmień.', 'Instrument z modelowaniem brzmień, bezprzewodowym modułem audio i pamięcią setów.'],
 ['StageKeys – kontroler muzyczny', 'Electronic Keyboard / Drum Synthesizer (CP2020)', 'Obraz, dźwięk i media', 500, 'sklep muzyczny', '+1 do Charyzmy przy produkcji muzyki i występie. Nie zastępuje umiejętności gry.', 'Składany kontroler dotykowo-haptyczny, lokalna synteza i samplowanie.'],
 ['InfoGlass – tablica informacyjna', 'Video Board / DataChip (CP2020)', 'Obraz, dźwięk i media', 100, 'sklep', 'Wspólny podgląd planów i zdjęć dla drużyny. Bez premii w walce.', 'Lekka tablica synchronizowana lokalnie, 256 GB archiwum dokumentów.'],
 // ---- A / 02 komunikacja i dane
 ['Agent X – osobisty terminal', 'Cellular Phone / Pocket Computer (CP2020)', 'Komunikacja i dane', 100, 'sklep', 'Telefon, aparat, mapa i notatki w jednym. Nie daje dostępu do zamkniętych sieci.', 'Kompaktowy terminal z lokalnym AI, aparatem, komunikacją i 512 GB danych.'],
 ['FieldLink – komunikator drużyny', 'Pocket Commo / Mastoid Commo (CP2020)', 'Komunikacja i dane', 100, 'sklep', 'Łączność drużyny bez sieci miejskiej, jeśli każdy ma swój zestaw. Budynki i podziemia tłumią sygnał.', 'Słuchawki z przewodnictwem kostnym i lokalny komunikator zespołowy, 24 h pracy.'],
 ['DataKey – szyfrowany nośnik', 'DataChip (CP2020)', 'Komunikacja i dane', 50, 'sklep', 'Przenoszenie danych offline. Bez klucza dane są nie do odczytania.', 'Szyfrowany moduł 2 TB z blokadą dostępu i podpisami plików.'],
 ['Wayfinder – nawigator', 'LogCompass (CP2020)', 'Komunikacja i dane', 100, 'sklep', '+1 do Przetrwania przy nawigacji po terenie, którego mapę masz w pamięci.', 'Lokalne mapy, kompas, pozycjonowanie i zapamiętywanie trasy; działa offline.'],
 ['FieldStation – komputer polowy', 'Laptop Computer / Terminal (CP2020)', 'Komunikacja i dane', 500, 'sklep', '+1 do Wiedzy przy przeszukiwaniu i analizie pobranych baz danych. To nie jest deck netrunnera.', 'Odporny, składany komputer z 8 TB SSD, interfejsem AR i wymiennymi ogniwami.'],
 ['NetBridge – obudowa decku', 'Cybermodem / Cellular Cybermodem (CP2020)', 'Komunikacja i dane', 500, 'sklep specjalistyczny', 'Kompaktowa obudowa decku i łącza do lokalnych architektur. Działa jak deck z waszych zasad – nie daje dodatkowych akcji w sieci.', 'Obudowa cyberdecka z adapterami do zgodnych lokalnych architektur.'],
 ['LinkDock – zestaw złączy', 'Interface Cables / Low Impedance Cables (CP2020)', 'Komunikacja i dane', 50, 'sklep', 'Umożliwia podłączenie się do zgodnych urządzeń. Bez premii.', 'Uniwersalny zestaw złączy i bezpiecznych adapterów serwisowych.'],
 ['FieldPatch – sterowanie gestami', 'Trode Set (CP2020)', 'Komunikacja i dane', 100, 'sklep', 'Steruje zgodnym terminalem bez wszczepu. Nie zastępuje złącza neuralnego ani gniazd interfejsu.', 'Zewnętrzny zestaw czujników gestów i sygnałów mięśniowych.'],
 ['Archive Vault – archiwum danych', 'DataChip / Pocket Computer (CP2020)', 'Komunikacja i dane', 500, 'sklep', 'Mieści duże biblioteki i materiał dowodowy, z kopią zapasową.', 'Przenośne archiwum 16 TB z kopią zapasową i kontrolą integralności.'],
 // ---- A / 03 optyka i detekcja
 ['SmartVisor – okulary AR', 'Smartgoggles (CP2020)', 'Optyka i detekcja', 500, 'sklep', 'Wyświetlacz HUD: mapy, wiadomości, odczyty urządzeń. Bez premii do testów (dodatkowe moduły jak inne okulary AR).', 'Modułowe okulary AR z HUD, filtrem światła i nakładkami danych.'],
 ['RangeGlass – lornetka cyfrowa', 'Binoculars (CP2020)', 'Optyka i detekcja', 100, 'sklep', '+1 do Percepcji przy obserwacji odległych, widocznych celów.', 'Cyfrowa lornetka z zoomem, stabilizacją obrazu i dalmierzem.'],
 ['SpectraNight – gogle noktowizyjne i termowizyjne', 'Low Light Booster / IR Goggles (CP2020)', 'Optyka i detekcja', 500, 'sklep specjalistyczny', 'Znoszą karę za ciemność (do −2) przy obserwacji i strzelaniu. Nie widzą przez ściany. 8 h pracy.', 'Hybrydowe gogle noktowizyjne i termowizyjne.'],
 ['ThermoSpot – sensor termiczny', 'IR Flash (CP2020)', 'Optyka i detekcja', 100, 'sklep', '+1 do Percepcji przy szukaniu widocznych źródeł ciepła (ludzie, silniki, ukryte urządzenia).', 'Ręczny sensor termiczny i doświetlacz IR, obraz na telefonie.'],
 ['SiteScan – czujniki pomieszczenia', 'Scanner Plate / Remote Sensors (CP2020)', 'Optyka i detekcja', 500, 'sklep specjalistyczny', '+1 do Techniki przy diagnostyce własnego systemu zabezpieczeń; lokalny panel alarmów.', 'Przenośny zestaw czujników stanu pomieszczenia z panelem alarmów.'],
 ['LockHub – zamek cyfrowy', 'Keylock / Cardlock / Vocolock (CP2020)', 'Optyka i detekcja', 100, 'sklep', 'Zamek z cyfrowym kluczem i dziennikiem wejść. Trudność złamania ustala MG – nie jest nie do przejścia.', 'Moduł kontroli dostępu z cyfrowym kluczem, lokalnymi logami i zasilaniem awaryjnym.'],
 ['BioPass – czytnik biometryczny', 'Palm / Retinal Scan (CP2020)', 'Optyka i detekcja', 500, 'sklep specjalistyczny', 'Chroni wejście odciskiem dłoni lub siatkówki; trudność obejścia ustala MG.', 'Czytnik biometryczny z kontrolą uprawnień i autoryzacją wieloskładnikową.'],
 ['SignalCheck – wykrywacz podsłuchów', 'Bug Detector (CP2020)', 'Optyka i detekcja', 100, 'sklep', '+1 do Techniki przy szukaniu podsłuchów i nieautoryzowanych nadajników we własnym lokalu.', 'Profesjonalny tester zakłóceń i urządzeń radiowych.'],
 ['Restraint Flex – opaski obezwładniające', 'Handcuffs / Stripwire Binders (CP2020)', 'Optyka i detekcja', 50, 'sklep', 'Wielorazowe kajdanki. Zakłada się je jak zwykle – na obezwładnionego albo po wygranym chwycie.', 'Lekkie, wielorazowe opaski z czujnikiem zapięcia.'],
 // ---- A / 04 narzędzia i odzież
 ['TechBench Mobile – skaner elektroniki', 'Techscanner (CP2020)', 'Narzędzia i odzież', 500, 'sklep specjalistyczny', '+1 do Techniki przy diagnozie usterki. Sam niczego nie naprawia.', 'Kieszonkowa diagnostyka elektroniki z termiczną mapą płytek i odczytem kodów błędów.'],
 ['FusionCut – palnik warsztatowy', 'Cutting Torch (CP2020)', 'Narzędzia i odzież', 500, 'sklep', 'Umożliwia cięcie i spawanie (prace warsztatowe, przecięcie kraty). Zużywa energię i materiał.', 'Akumulatorowe narzędzie do obróbki materiałów z kontrolą temperatury.'],
 ['ModKit – walizka narzędziowa', 'Tech Toolkit (CP2020)', 'Narzędzia i odzież', 100, 'sklep', 'Podstawowe narzędzia do napraw (bez nich naprawa bywa niemożliwa). Bez dodatkowej premii.', 'Kompaktowa walizka z modułowymi narzędziami i instrukcjami serwisowymi offline.'],
 ['MicroService – stacja serwisowa', 'Electronics Toolkit (CP2020)', 'Narzędzia i odzież', 500, 'sklep specjalistyczny', '+1 do Techniki przy naprawie elektroniki na stanowisku (nie w biegu).', 'Precyzyjna stacja z mikroskopem cyfrowym i miernikami.'],
 ['OpenFit – zestaw włamywacza', 'B&E Tools (CP2020)', 'Narzędzia i odzież', 100, 'czarny rynek', 'Umożliwia test otwierania mechanicznych zamków i uszkodzonych mechanizmów. Nie otwiera niczego automatycznie.', 'Zestaw narzędzi do mechanizmów drzwi, zamków i paneli.'],
 ['LumaFlex – latarka i znaczniki', 'Flashlight / Glowstick / Flash Tape (CP2020)', 'Narzędzia i odzież', 20, 'sklep', 'Oświetla i znaczy teren (do 24 h). Bez premii w walce.', 'Ładowalna latarka i elastyczne znaczniki świetlne.'],
 ['ClimbLine – lina wspinaczkowa', 'Rope (CP2020)', 'Narzędzia i odzież', 50, 'sklep', 'Umożliwia wspinaczkę i zjazd (test Atletyki). 30 m.', 'Lekka lina z kompozytu z czujnikiem zużycia.'],
 ['ShieldWear – gogle i maska ochronna', 'Protective Goggles / Breathing Mask (CP2020)', 'Narzędzia i odzież', 100, 'sklep', 'Chroni przed pyłem, odpryskami i dymem. Przed silnymi toksynami chroni tylko częściowo (+1 do Wytrzymałości).', 'Okulary ochronne i maska z alarmem zużycia filtra.'],
 ['GripFrame – rękawice wspomagane', 'Battlegloves (CP2020)', 'Narzędzia i odzież', 500, 'sklep specjalistyczny', '+1 do Impetu przy kontrolowanym użyciu siły (dźwiganie, wyważanie, praca). Nie w walce.', 'Rękawice z wymiennymi siłownikami i czujnikami obciążenia.'],
 ['GripFrame Exo – egzoszkielet', 'Linear Frames (CP2020)', 'Narzędzia i odzież', 5000, 'sklep specjalistyczny', 'Zewnętrzna rama: +1 do Impetu i Atletyki przy dźwiganiu i wysiłku. W walce i przy skradaniu MG może dać −1 (głośny, sztywny).', 'Zewnętrzny egzoszkielet na całe ciało z wymiennymi siłownikami.'],
 // ---- A / 05 medycyna i przetrwanie
 ['SealPatch – opatrunki z czujnikiem', 'Dermal Stapler / Spray Skin (CP2020)', 'Medycyna i przetrwanie', 50, 'apteka', 'Umożliwia test pierwszej pomocy. Sam nie leczy obrażeń.', 'Jednorazowe opatrunki z czujnikiem stanu rany.'],
 ['TraumaCase – walizka ratownicza', 'First Aid Kit / Medkit (CP2020)', 'Medycyna i przetrwanie', 100, 'apteka', '+1 do testu pierwszej pomocy przy stabilizacji rannego, póki są materiały.', 'Walizka z materiałami opatrunkowymi, monitorem parametrów i instrukcjami offline.'],
 ['SurgiStation – zestaw chirurgiczny', 'Surgical Kit (CP2020)', 'Medycyna i przetrwanie', 500, 'sklep medyczny', 'Umożliwia zabiegi i leczenie ran krytycznych w terenie. Wymaga przeszkolonej osoby.', 'Przenośny sterylny zestaw, instrumenty i ekran procedur.'],
 ['MedScan Pro – skaner medyczny', 'Mediscanner (CP2020)', 'Medycyna i przetrwanie', 500, 'sklep medyczny', '+1 do testu leczenia przy diagnozie (rozpoznanie ran krytycznych, zatruć). Wynik trzeba umieć odczytać.', 'Ręczny skaner parametrów życiowych z obrazowaniem i historią pacjenta.'],
 ['ToxID – analizator substancji', 'Drug Analyser (CP2020)', 'Medycyna i przetrwanie', 100, 'sklep medyczny', '+1 do Wiedzy przy identyfikacji dragu, trucizny albo leku z próbki, jeśli jest w bibliotece.', 'Analizator próbek ze zbiorem wzorców i oceną pewności wyniku.'],
 ['DoseSafe – aplikator leków', 'Slap Patch / Airhypo (CP2020)', 'Medycyna i przetrwanie', 100, 'apteka', 'Podaje lek szybką akcją (zamiast wolnej). Działanie według zasad danego leku; wkłady kupuje się osobno.', 'Medyczny aplikator z kontrolą autoryzacji i rejestrem podania.'],
 ['CryoTransit – kapsuła transportowa', 'Cryotank (CP2020)', 'Medycyna i przetrwanie', 5000, 'szpital', 'Utrzymuje umierającego przy życiu podczas transportu (rany nie pogarszają się). Wymaga zasilania i obsługi.', 'Profesjonalny moduł stabilizacji termicznej i monitoringu pacjenta.'],
 ['BioAlert – opaska zdrowia', 'Mediscanner – wariant (CP2020)', 'Medycyna i przetrwanie', 50, 'apteka', 'Ostrzega drużynę (na telefon), gdy noszący jest ciężko ranny albo nieprzytomny. Nie diagnozuje i nie leczy.', 'Opaska mierząca puls, temperaturę i ruch.'],
 ['AirReserve – aparat oddechowy', 'Breathing Mask – wariant (CP2020)', 'Medycyna i przetrwanie', 500, 'sklep specjalistyczny', 'Do 30 minut powietrza (dym, gaz, woda). Wymaga pełnego zasobnika.', 'Ratunkowy aparat oddechowy z wymiennym zasobnikiem i wskaźnikiem zapasu.'],
 // ---- A / 06 życie codzienne i mobilność
 ['CarryShell – torba kompozytowa', 'Nylon Carrybag (CP2020)', 'Życie codzienne i mobilność', 50, 'sklep', 'Chroni sprzęt przed deszczem; lokalizator. To nie pancerz.', 'Lekka, wodoodporna torba z modułami organizacji i znacznikiem lokalizacji.'],
 ['ThermoRest – zestaw do spania', 'Sleeping Bag / Inflatable Bed (CP2020)', 'Życie codzienne i mobilność', 100, 'sklep', 'Pozwala normalnie odpocząć w terenie i w zimnie. Bez dodatkowego leczenia.', 'Pakowny zestaw do snu z regulacją temperatury i izolacją od podłoża.'],
 ['Habitat Pod – moduł mieszkalny', 'Apartment Cube / Furniture (CP2020)', 'Życie codzienne i mobilność', 5000, 'sklep', 'Podstawowe wyposażenie mieszkania. Lokal i czynsz osobno.', 'Moduł mieszkalny ze składanymi meblami, odzyskiem energii i automatyką.'],
 ['FoodPrint – kuchnia na racje', 'GoodPrepak (CP2020)', 'Życie codzienne i mobilność', 100, 'sklep', 'Przygotowuje kupione racje. Nie robi jedzenia z niczego.', 'Kompaktowy system przygotowania racji z regulacją temperatury.'],
 ['CleanBot – robot sprzątający', 'Cleaning Bot (CP2020)', 'Życie codzienne i mobilność', 100, 'sklep', 'Utrzymuje porządek w mieszkaniu. Nie usuwa śladów kryminalistycznych sam z siebie.', 'Mały autonomiczny robot z mapą mieszkania i wymiennym filtrem.'],
 ['HomeVoice – asystent domu', 'Vocal Switching System (CP2020)', 'Życie codzienne i mobilność', 100, 'sklep', 'Steruje urządzeniami własnego mieszkania głosem. Nie przejmuje cudzych systemów.', 'Lokalny asystent automatyki budynkowej z uprawnieniami użytkowników.'],
 ['UrbanGlide – hulajnoga elektryczna', 'Scooter (CP2020)', 'Życie codzienne i mobilność', 1000, 'sklep', 'Transport jednej osoby, ok. 60 km zasięgu. To pojazd (Kierowanie), nie dodatkowy ruch postaci w walce.', 'Składany pojazd miejski z wymiennym ogniwem i diagnostyką.'],
 ['TransitPass – portfel cyfrowy', 'CreditChip / MagLev Chit (CP2020)', 'Życie codzienne i mobilność', 20, 'sklep', 'Bilety i płatności – tam, gdzie go akceptują, i do wysokości stanu konta.', 'Portfel cyfrowy z lokalnym poświadczeniem biletów i płatności.'],
 ['FlexWardrobe – inteligentna odzież', 'Top / Jacket / Mirrorshades (CP2020)', 'Życie codzienne i mobilność', 100, 'butik', '+1 do Charyzmy przy wrażeniu robionym wyglądem (impreza, korpo, klub). To nie aktywny kamuflaż.', 'Odzież z regulowaną wentylacją, dopasowaniem, barwą i cyfrową metką.'],
 // ---- B / 07 AI, robotyka i sensory
 ['EdgeMind – asystent AI offline', 'lokalne modele AI', 'AI, robotyka i sensory', 500, 'sklep', '+1 do Wiedzy przy przeszukiwaniu biblioteki zapisanej w urządzeniu. Czasem zmyśla; nie zna danych, których nie pobrano.', 'Osobisty asystent offline z modułem danych 4 TB; streszcza dokumenty i podpowiada procedury.'],
 ['LinguaLive – tłumacz', 'okulary i tłumaczenie AI', 'AI, robotyka i sensory', 100, 'sklep', 'Umożliwia prostą rozmowę w obcym języku. Slang, dialekt i niuanse wymagają znajomości języka – przy negocjacjach −1 do Charyzmy.', 'Słuchawka z lokalnym tłumaczeniem i napisami w HUD; pakiety językowe offline.'],
 ['AR Workshop – nakładka serwisowa', 'okulary AR', 'AI, robotyka i sensory', 500, 'sklep specjalistyczny', '+1 do Techniki przy naprawie sprzętu, do którego masz dokumentację.', 'Nakładki instrukcji, schematów i kontroli części na stanowisku serwisowym.'],
 ['MapFly – dron pomiarowy', 'drony z czujnikami', 'AI, robotyka i sensory', 1000, 'sklep specjalistyczny', '+1 do Percepcji przy rozpoznaniu i mapowaniu terenu z powietrza; 30 min lotu. Utrata łączności przerywa zadanie.', 'Cywilny dron z kamerą i mapowaniem 3D.'],
 ['PocketLidar – skaner 3D', 'LiDAR', 'AI, robotyka i sensory', 500, 'sklep specjalistyczny', '+1 do Techniki przy pomiarach i planowaniu (plan budynku, kanały). Nie widzi przez przeszkody.', 'Ręczny skaner geometrii wnętrz, 256 GB; chmura punktów na telefonie.'],
 ['ScoutCrawler – robot inspekcyjny', 'robotyka inspekcyjna', 'AI, robotyka i sensory', 500, 'sklep specjalistyczny', 'Zdalny podgląd szybów, kanałów i ciasnych przejść. Przeszkody fizyczne nadal go blokują.', 'Mały robot na kołach z oświetleniem i kamerą.'],
 ['FabCase – drukarka 3D', 'wielomateriałowy druk 3D', 'AI, robotyka i sensory', 1000, 'sklep specjalistyczny', 'Drukuje drobne części i uszczelki według projektów. Czas, materiał i test Techniki ustala MG. Nie drukuje broni ani amunicji.', 'Przenośna drukarka części polimerowych i elastycznych.'],
 ['MaterialID – spektrometr', 'spektroskopia', 'AI, robotyka i sensory', 500, 'sklep specjalistyczny', '+1 do Wiedzy albo Techniki przy identyfikacji materiału. Nieznane mieszanki dają niepewny wynik.', 'Ręczny identyfikator stopów i tworzyw porównujący pomiar ze wzorcami.'],
 ['EvidenceSeal – pieczęć cyfrowa', 'podpisy cyfrowe', 'AI, robotyka i sensory', 100, 'sklep', 'Potwierdza, że nagranie nie było zmieniane. Nie dowodzi, że to, co nagrano, jest prawdą.', 'Moduł podpisujący nagrania i rejestrujący historię zmian plików.'],
 // ---- B / 08 teren, zdrowie i prywatność
 ['SatPulse – terminal satelitarny', 'łączność satelitarna', 'Teren, zdrowie i prywatność', 500, 'sklep specjalistyczny', 'SOS i krótkie wiadomości poza siecią miejską, jeśli działa przekaźnik. Bez pełnego internetu.', 'Terminal SOS i krótkich wiadomości przez ograniczoną usługę satelitarną.'],
 ['MeshNode – węzeł łączności', 'sieci mesh', 'Teren, zdrowie i prywatność', 100, 'sklep', 'Przedłuża zasięg łączności drużyny, jeśli węzły się „widzą”. Nie daje dostępu do sieci globalnej.', 'Przenośny węzeł komunikacji synchronizujący lokalne dane.'],
 ['PowerBrick – ogniwo 500 Wh', 'powerbanki i ogniwa', 'Teren, zdrowie i prywatność', 100, 'sklep', 'Zasilanie w terenie: dwa pełne cykle dużego gadżetu albo wiele ładowań małych.', 'Wymienne źródło energii z zestawem adapterów.'],
 ['SolarSkin – mata solarna', 'elastyczna fotowoltaika', 'Teren, zdrowie i prywatność', 100, 'sklep', 'Ładuje sprzęt w terenie w dobrym świetle. Nie zasila ciężkiego sprzętu bezpośrednio.', 'Zwijana mata 200 W.'],
 ['HeatSense – kamera termowizyjna', 'termowizja', 'Teren, zdrowie i prywatność', 100, 'sklep', '+1 do Techniki przy diagnostyce termicznej (przegrzane elementy, przebicia instalacji). Zależy od widoczności i materiału.', 'Kieszonkowa kamera do przeglądu instalacji.'],
 ['SonoPocket – przenośne USG', 'przenośne USG', 'Teren, zdrowie i prywatność', 500, 'sklep medyczny', '+1 do testu leczenia przy badaniu rannego (krwotok wewnętrzny, złamania), jeśli użytkownik jest przeszkolony. Nie leczy.', 'Bezprzewodowa głowica medyczna, obraz na telefonie, asystent jakości badania.'],
 ['Recovery Sleeve – rękaw rehabilitacyjny', 'urządzenia rehabilitacyjne', 'Teren, zdrowie i prywatność', 100, 'apteka', '+1 do testu przy dochodzeniu do siebie po ranie krytycznej (rehabilitacja), jeśli MG stosuje taki test. Nie leczy obrażeń.', 'Elastyczny rękaw z kontrolą ucisku i monitoringiem ćwiczeń.'],
 ['WaterGuard – butelka filtrująca', 'filtry i czujniki wody', 'Teren, zdrowie i prywatność', 100, 'sklep', 'Woda pitna z rozsądnego źródła. Nie usuwa wszystkich skażeń (chemia, promieniowanie).', 'Butelka filtracyjna z wymiennym wkładem i wskaźnikiem stanu.'],
 ['PrivacyKey – klucz sprzętowy', 'klucze sprzętowe', 'Teren, zdrowie i prywatność', 50, 'sklep', 'Bez tokena nikt nie zaloguje się na twoje konto. Nie chroni przed każdym atakiem.', 'Fizyczny token autoryzacji z lokalnym potwierdzeniem dostępu.'],
 ['CleanAir Tag – miernik powietrza', 'czujniki jakości powietrza', 'Teren, zdrowie i prywatność', 50, 'sklep', 'Ostrzega o pyle, dymie, CO₂ i części gazów (zanim zaczniesz się dusić). Nie rozpoznaje każdej toksyny. 24 h pracy.', 'Osobisty miernik jakości powietrza.'],
];

const bonus = eff => /^\+\d|: \+1|\(\+1/.test(eff) || /\+1 do /.test(eff);
const items = R.map(([n, orig, fam, red, where, eff, tech], i) => ({
  n, cat: 'Gadżety', fam, price: price(red, bonus(eff)), where, kind: 'item', eff,
  desc: `${tech} Wzorowane na: ${orig}.`, t: i,
}));
fs.mkdirSync(path.join(ROOT, 'public', 'katalog'), { recursive: true });
fs.writeFileSync(path.join(ROOT, 'public', 'katalog', 'gadzety.katalog.json'), JSON.stringify({ format: 'miasto-nocy-katalog', v: 1, items }, null, 1) + '\n');
// lista pakietów (Katalog → „pakiety”)
const ix = path.join(ROOT, 'public', 'katalog', 'index.json'), list = JSON.parse(fs.readFileSync(ix, 'utf8')).filter(p => p.file !== 'gadzety.katalog.json');
list.push({ file: 'gadzety.katalog.json', name: 'Gadżety nowej generacji (sprzęt użytkowy, media, medycyna, drony, AI)', n: items.length });
fs.writeFileSync(ix, '[\n' + list.map(p => ' ' + JSON.stringify(p)).join(',\n') + '\n]\n');
// raport
const esc = s => String(s).replace(/\|/g, '/');
let md = `# Gadżety nowej generacji – przeliczenie na zasady grupy\n\nPakiet \`public/katalog/gadzety.katalog.json\` (${items.length} pozycji, kategoria „Gadżety”). Generuje go \`node tools/katalog/gadzety.js\`. Pakiet trafia sam do katalogu każdej gry.\n\n`;
md += `## Zasady przeliczenia\n\n- **Premie:** +1 i +2 z RED to u nas **+1** (jeden poziom kości) – zawsze tylko w opisanej sytuacji. Premie z kilku gadżetów do tego samego testu się nie sumują.\n- **Umiejętności:** Photography/Film, Basic Tech, Electronics/Security Tech → Technika; Library Search, Science → Wiedza; Perception → Percepcja; Local Expert, Wilderness Survival → Przetrwanie; Acting, Play Instrument, Wardrobe & Style → Charyzma; First Aid, Paramedic → test pierwszej pomocy / leczenia (umiejętność według waszych zasad).\n- **Cena:** skala naszego katalogu: 20 → 20, 50 → 50, 100 → 150, 500 → 800, 1000 → 1500, 5000 → 6000 e$. Sprzęt z premią +1 kosztuje co najmniej 500 e$.\n- **„Umożliwia”** = bez sprzętu test jest niemożliwy albo trudniejszy, ale sprzęt nie daje automatycznego sukcesu.\n- **Noktowizja** zdejmuje karę za ciemność, jak wszczepy optyczne.\n\n`;
const byF = {}; for (const e of items) (byF[e.fam] ??= []).push(e);
for (const [f, l] of Object.entries(byF)) {
  md += `## ${f}\n\n| Pozycja | Cena | Gdzie | W grze |\n|---|---|---|---|\n`;
  for (const e of l) md += `| ${esc(e.n)} | ${e.price.toLocaleString('pl')} e$ | ${e.where} | ${esc(e.eff)} |\n`;
  md += '\n';
}
fs.mkdirSync(path.join(ROOT, 'docs', 'katalog'), { recursive: true });
fs.writeFileSync(path.join(ROOT, 'docs', 'katalog', 'gadzety.md'), md);
console.log(items.length, 'pozycji');
