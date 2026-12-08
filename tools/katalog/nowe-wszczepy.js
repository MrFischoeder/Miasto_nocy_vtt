// Konwersja dodatkowych wszczepów (fanowski katalog CP2020→RED) na zasady grupy (YZE / Miasto Nocy).
// Wynik: pakiet public/katalog/nowe-wszczepy.katalog.json i raport docs/katalog/nowe-wszczepy.md. Uruchom: node tools/katalog/nowe-wszczepy.js
'use strict';
const fs = require('fs');
const path = require('path'), ROOT = path.join(__dirname, '..', '..');
const CAT = { fash: 'Cybermoda', neuro: 'Neurocybernetyka', int: 'Cybernetyka Wewnętrzna', bio: 'Bioware', bw: 'Broń wszczepiona', eye: 'Cyberoptyka', aud: 'Cyberaudio', limb: 'Cyberkończyny', ext: 'Cyborgizacje Zewnętrzne (7 Gniazd)', borg: 'Borgizacje' };
const NL = 'złącza neuralnego', EYE = 'cyberoka', AUD = 'modułu podstawowego cyberaudio', ARM = 'cyberręki', LEG = 'cybernogi';
// [nazwa, oryginał CP2020, kategoria, rodzina, cena RED (eb), HL RED, cena e$, gdzie, cbrps, gniazda, wymaga, efekt, dodatki]
const R = [
 // ---- cybermoda (0 gniazd, bez wpływu na walkę)
 ['BioSense – biomonitor', 'Biomonitor', 'fash', 'Cybermoda', 100, '0', 200, 'galeria', 0, 0, '', 'Monitoruje puls, temperaturę i funkcje życiowe; alarmuje ciebie albo wskazany odbiornik. Nie zastępuje diagnozy lekarza.'],
 ['Dermal Chrono – podskórny zegar', 'Skinwatch', 'fash', 'Cybermoda', 100, '0', 150, 'galeria', 0, 0, '', 'Zegar i mały ekran pod skórą, synchronizacja z agentem.'],
 ['LumaSkin – świecący tatuaż', 'Light Tattoo', 'fash', 'Cybermoda', 100, '0', 200, 'galeria', 0, 0, '', 'Programowalny, świecący wzór; zmiana poza walką.'],
 ['IrisShift – soczewki koloru', 'Shift-tacts', 'fash', 'Cybermoda', 100, '0', 150, 'galeria', 0, 0, '', 'Zmiana koloru tęczówki bez wpływu na wzrok.'],
 ['ChromaDerm – zmiana barwy skóry', 'Chemskins', 'fash', 'Cybermoda', 100, '0', 300, 'galeria', 0, 0, '', 'Zmiana odcienia i wzoru skóry. Efekt wizualny – nie jest kamuflażem i nie daje premii.'],
 ['MorphSkin – syntetyczna powłoka', 'Synthskins', 'fash', 'Cybermoda', 500, '3 / 1d6', 2500, 'klinika', 1, 0, '', '+1 do Charyzmy przy charakteryzacji i ukrywaniu tożsamości (przygotowanie trwa minutę). Nie zmienia rysów twarzy.'],
 ['FiberHair – techwłosy', 'Techhair', 'fash', 'Cybermoda', 100, '0', 150, 'galeria', 0, 0, '', 'Włosy zmieniają kolor, połysk i układ.'],
 // ---- neurocybernetyka (opcje złącza neuralnego)
 ['HyperTouch – wzmocniony dotyk', 'Tactile Boost', 'neuro', 'Złącze neuralne', 500, '3 / 1d6', 1500, 'klinika', 1, 1, NL, '+1 do Percepcji przy badaniu dotykiem faktury, drgań i mechanizmów (np. zamki, skrytki).'],
 ['ChemSense – wzmocniony węch', 'Olfactory Boost', 'neuro', 'Złącze neuralne', 500, '7 / 2d6', 2000, 'klinika', 1, 1, NL, '+1 do Przetrwania przy tropieniu po wyraźnym śladzie zapachowym; rozpoznaje znane związki. Nie przez szczelne bariery.'],
 ['Nociception Control – edytor bólu', 'Pain Editor', 'neuro', 'Złącze neuralne', 1000, '14 / 4d6', 12000, 'szpital', 3, 1, NL, 'Ignorujesz kary do umiejętności z ran krytycznych do końca walki. Rany i tak się pogarszają, rzuty śmierci działają normalnie, obezwładnienie też.'],
 ['Neural Data Interface – bezprzewodowy link do decku', 'Cybermodem Link', 'neuro', 'Złącze neuralne', 500, '7 / 2d6', 1500, 'klinika', 1, 1, NL + ', złącza interfaceu', 'Łączy cię z własnym deckiem bez kabla (do kilku metrów). Nie zwiększa Interface i nie omija zabezpieczeń.'],
 ['Neural Drive – sprzęg pojazdu', 'Vehicle Link', 'neuro', 'Złącze neuralne', 500, '3 / 1d6', 2500, 'klinika', 1, 1, NL + ', złącza interfaceu', '+1 do Kierowania pojazdem z kompatybilnym sterownikiem, gdy jesteś do niego podłączony.'],
 ['Smart Weapon Interface – sprzęg broni smart', 'Smartgun Link', 'neuro', 'Złącze neuralne', 500, '3 / 1d6', 2000, 'klinika', 1, 1, NL + ', złącza interfaceu', '+1 do Strzelania bronią smart (broń musi mieć własny moduł). Nie sumuje się z Celownikiem w cyberoku.'],
 ['Industrial Neural Link – sprzęg maszyn', 'Machine/Tech Link', 'neuro', 'Złącze neuralne', 500, '3 / 1d6', 2000, 'klinika', 1, 1, NL + ', złącza interfaceu', '+1 do Techniki przy diagnozowaniu podłączonej maszyny (nie przy naprawie bez interfejsu).'],
 ['DataSync – synchronizacja danych', 'DataTerm Link', 'neuro', 'Złącze neuralne', 100, '3 / 1d6', 500, 'klinika', 1, 1, NL, 'Przesyła pliki z lokalnego terminala i synchronizuje je z agentem; wymaga autoryzacji.'],
 ['Neural Archive – chip pamięci', 'Memory Chips', 'neuro', 'Gniazdo chipów', 100, '0', 300, 'galeria', 0, 1, 'gniazda chipów', 'Pamięć plików z wyszukiwaniem. Nie daje wiedzy ani premii do testów. Zajmuje jedno gniazdo na chipy.'],
 // ---- cybernetyka wewnętrzna
 ['RespiraFilter – filtry nosowe', 'Nasal Filters', 'int', 'Implanty wewnętrzne', 100, '3 / 1d6', 800, 'klinika', 1, 1, '', 'Chroni przed wdychanymi toksynami i gazami (zwykle bez testu; przy silnym stężeniu +1 do Wytrzymałości). Nie daje tlenu.'],
 ['AquaLung – skrzela', 'Gill Implant', 'int', 'Implanty wewnętrzne', 1000, '14 / 4d6', 6000, 'szpital', 2, 2, '', 'Oddychanie w natlenionej wodzie do 30 minut. Nie działa w wodzie skażonej, beztlenowej ani na dużej głębokości.'],
 ['OxyReserve – zapas powietrza', 'Independent Air Supply', 'int', 'Implanty wewnętrzne', 500, '7 / 2d6', 3000, 'szpital', 1, 1, '', 'Zapas oddechu na 30 minut; odnawia się po godzinie na powietrzu. Nie chroni przed ciśnieniem.'],
 ['Intimate BioInterface – implant intymny', 'Mr. Studd / Midnight Lady', 'int', 'Implanty wewnętrzne', 100, '7 / 2d6', 500, 'klinika', 1, 1, '', 'Implant funkcji intymnych. Bez premii mechanicznych.'],
 ['Adrenal Control – sterownik nadnerczy', 'Adrenal Booster', 'int', 'Implanty wewnętrzne', 1000, '14 / 4d6', 8000, 'szpital', 2, 2, '', 'Szybka akcja: +1 do Atletyki i Wytrzymałości przez 3 rundy, raz na godzinę. Potem −1 do tych umiejętności przez kwadrans. Nie podnosi Refleksu.'],
 ['MotionSense – czujnik ruchu', 'Motion Detector', 'int', 'Implanty wewnętrzne', 500, '7 / 2d6', 2000, 'klinika', 1, 1, '', '+1 do Percepcji przy wykrywaniu ruchu do 10 m (także za plecami). Nie widzi przez ściany.'],
 ['DataVault – rejestrator danych', 'Digital Recorder', 'int', 'Implanty wewnętrzne', 100, '3 / 1d6', 500, 'klinika', 1, 1, '', 'Zapisuje do 100 h danych z podłączonych czujników. Nie ma własnej kamery ani mikrofonu.'],
 ['Sensory Capture Hub – rejestrator zmysłów', 'Audio/Video Tape Recorder', 'int', 'Implanty wewnętrzne', 500, '3 / 1d6', 1500, 'klinika', 1, 1, '', 'Nagrywa obraz i dźwięk z twoich wszczepów (do 100 h), eksport do agenta.'],
 ['Proximity Radar – radar zbliżeniowy', 'Radar Sensor', 'int', 'Implanty wewnętrzne', 1000, '7 / 2d6', 5000, 'szpital', 2, 2, '', 'Wykrywa większe obiekty do 30 m, także w dymie i ciemności: +1 do Percepcji przy ich wykrywaniu. Emisję radaru da się namierzyć.'],
 ['EchoMap – sonar', 'Sonar Implant', 'int', 'Implanty wewnętrzne', 500, '7 / 2d6', 2500, 'klinika', 1, 1, '', 'Orientacja w ciemności i pod wodą do 20 m (bez kary za ciemność przy poruszaniu się). Nie rozróżnia kolorów ani pisma.'],
 ['RadSense – detektor promieniowania', 'Radiation Detector', 'int', 'Implanty wewnętrzne', 100, '3 / 1d6', 500, 'klinika', 1, 1, '', 'Alarmuje o promieniowaniu i wskazuje natężenie. Nie chroni przed dawką.'],
 ['ChemLab – analizator chemiczny', 'Chemical Analyser', 'int', 'Implanty wewnętrzne', 500, '7 / 2d6', 2500, 'klinika', 1, 1, '', '+1 do Wiedzy przy identyfikacji substancji z próbki (dragi, trucizny), o ile związek jest w bibliotece.'],
 ['VoiceMorph – syntezator głosu', 'Voice Synthesizer', 'int', 'Implanty wewnętrzne', 500, '7 / 2d6', 2500, 'klinika', 1, 1, '', '+1 do Charyzmy przy naśladowaniu cudzego głosu po odsłuchaniu próbki. Nie gwarantuje oszukania biometrii.'],
 ['Vocal Studio – modulator wokalu', 'AudioVox', 'int', 'Implanty wewnętrzne', 500, '7 / 2d6', 2000, 'klinika', 1, 1, '', '+1 do Charyzmy przy występach wokalnych.'],
 // ---- bioware
 ['Synthetic Myofibers – syntetyczne mięśnie', 'Grafted Muscle', 'bio', 'Bioware', 1000, '14 / 4d6', 12000, 'szpital', 2, 1, '', 'Ciało +1 poziom (przelicz obrażenia maks.). Nie łączy się z przeszczepem splotu mięśniowo-kostnego; ramownice wymagają przeszczepu, nie tego wszczepu.'],
 ['Dermal Mesh – splot podskórny', 'Skin Weave', 'bio', 'Bioware', 500, '7 / 2d6', 800, 'szpital', 1, 1, '', 'Pancerz 1 na wszystkich lokacjach. Nie sumuje się z pancerzem podskórnym; z noszonym pancerzem liczy się lepszy.', { ar: { h: 1, t: 1, a: 1, l: 1 } }],
 ['ImmunoBoost – wzmocnione przeciwciała', 'Enhanced Antibodies', 'bio', 'Bioware', 500, '7 / 2d6', 3000, 'klinika', 1, 1, '', 'Przy odpoczynku leczysz 1 dodatkowy punkt obrażeń na dobę; +1 do testów przeciw infekcji ran. Nie leczy ran krytycznych.'],
 ['BioDetox – wiązacze toksyn', 'Toxin Binders', 'bio', 'Bioware', 100, '3 / 1d6', 1500, 'klinika', 1, 1, '', '+1 do Wytrzymałości w testach przeciw truciznom, toksynom i dragom. Nie usuwa uzależnień.'],
 ['NanoRepair N7 – nanochirurdzy', 'Nanosurgeons', 'bio', 'Bioware', 5000, '14 / 4d6', 20000, 'szpital', 2, 2, '', 'Leczysz 1 punkt obrażeń na zmianę (także w ruchu); +1 do testów leczenia ran krytycznych prowadzonych na tobie. Nie łączy się z ImmunoBoost.'],
 // ---- broń wszczepiona
 ['Recessed Fangs – wszczepione kły', 'Implanted Fangs', 'bw', 'Broń wszczepiona', 500, '7 / 2d6', 1000, 'klinika', 1, 1, '', 'Broń biała, wymaga zwarcia (chwyt). Bez trucizny – tę dokupuje się osobno.', { w: { k: 'melee', d: 1, c: 3, am: 0 } }],
 ['MonoRippers – ostrza palców', 'Rippers', 'bw', 'Cyberręka', 500, '7 / 2d6', 1500, 'galeria', 1, 2, ARM, 'Wysuwane ostrza z palców.', { w: { k: 'melee', d: 2, c: 3, am: 0 } }],
 ['Impact Knuckles – wzmocnione knykcie', 'Big Knucks', 'bw', 'Cyberręka', 100, '3 / 1d6', 800, 'galeria', 0, 1, ARM, 'Chowane wzmocnienie knykci; broń obuchowa.', { w: { k: 'melee', d: 2, c: 4, am: 1 } }],
 ['CyberSerpent – cyberwąż', 'Cybersnake', 'bw', 'Broń wszczepiona', 1000, '14 / 4d6', 9000, 'szpital', 3, 2, '', 'Wysuwany z gardła manipulator bojowy; zasięg zwykłej walki wręcz, wymaga zaskoczenia albo zwarcia.', { w: { k: 'melee', d: 4, c: 3, am: 0 } }],
 // ---- cyberoptyka (opcje cyberoka, 1 gniazdo, chyba że podano)
 ['Adaptive Iris – zmiana tęczówki', 'Color Shift', 'eye', 'Cyberoko', 100, '3 / 1d6', 300, 'galeria', 1, 1, EYE, 'Dowolny kolor i wzór tęczówki.'],
 ['Neural AR – wyświetlacz HUD', 'Times Square Marquee', 'eye', 'Cyberoko', 100, '3 / 1d6', 500, 'klinika', 1, 1, EYE, 'Nakładka AR: mapy, wiadomości, powiadomienia, odczyty urządzeń. Spełnia wymóg „cyberoka z wyświetlaczem” (np. dla agenta wewnętrznego).'],
 ['NightVision – wzmacniacz światła', 'Low Lite', 'eye', 'Cyberoko', 500, '3 / 1d6', 800, 'klinika', 1, 1, EYE, 'Usuwa karę −1 za półmrok. W całkowitej ciemności nie działa.'],
 ['IR Vision – bliska podczerwień', 'Infrared', 'eye', 'Cyberoko', 500, '3 / 1d6', 1000, 'klinika', 1, 1, EYE, 'Z oświetlaczem IR usuwa karę za ciemność (−2). To nie termowizja.'],
 ['UV Spectrum – ultrafiolet', 'Ultraviolet', 'eye', 'Cyberoko', 100, '3 / 1d6', 500, 'klinika', 1, 1, EYE, '+1 do Percepcji przy szukaniu śladów widocznych w UV (krew, znaczniki, fluorescencja), gdy jest źródło UV.'],
 ['Neural Video Capture – rejestrator obrazu', 'MicroVideo Optic', 'eye', 'Cyberoko', 500, '3 / 1d6', 800, 'klinika', 1, 1, EYE, 'Nagrywa do 100 h tego, co widzisz (bez dźwięku, chyba że masz rejestrator audio).'],
 ['Ocular Capture – aparat w oku', 'Digital Camera', 'eye', 'Cyberoko', 100, '3 / 1d6', 400, 'klinika', 1, 1, EYE, 'Zdjęcia z metadanymi; udostępnianie przez agenta.'],
 ['Ocular Dart – strzałka w oku', 'Dartgun', 'eye', 'Cyberoko', 500, '7 / 2d6', 1500, 'klinika', 2, 3, EYE, 'Jeden pocisk, przeładowanie wolną akcją. Do strzałki można dodać truciznę (osobno).', { w: { k: 'gun', d: 1, c: 4, am: 0, rof: 0, mag: 1, r: 2, light: 1 } }],
 // ---- cyberaudio (opcje modułu podstawowego)
 ['Audio Focus – izolator dźwięku', 'Sound Editing', 'aud', 'Moduł podstawowy', 500, '3 / 1d6', 1500, 'galeria', 1, 1, AUD, '+1 do Percepcji przy wyłowieniu jednej rozmowy z hałasu. Nie przez dźwiękoszczelną ścianę.'],
 ['Extended Spectrum – szerokie pasmo', 'Enhanced Hearing Range', 'aud', 'Moduł podstawowy', 500, '3 / 1d6', 1500, 'galeria', 1, 1, AUD, 'Słyszysz ultra- i infradźwięki; +1 do Percepcji przy wykrywaniu pracujących urządzeń i dronów.'],
 ['Directional Comms – łącze kierunkowe', 'Tight Beam Radio Link', 'aud', 'Moduł podstawowy', 500, '3 / 1d6', 2000, 'galeria', 1, 1, AUD + ', radiokomunikatora', 'Wąska wiązka do odbiornika w linii wzroku, do 2 km; trudna do podsłuchania, gubi się przy zasłonięciu.'],
 ['Spectrum Analyser – skaner pasm', 'Wide Band Radio Scanner', 'aud', 'Moduł podstawowy', 500, '3 / 1d6', 1500, 'galeria', 1, 1, AUD, 'Wykrywa aktywność radiową i rozpoznaje typ emisji. Nie odszyfrowuje.'],
 ['Digital Audio Bridge – wyjście audio', 'Digital Recording Link', 'aud', 'Moduł podstawowy', 100, '3 / 1d6', 400, 'galeria', 1, 1, AUD, 'Przesyła to, co słyszysz, do zewnętrznego rejestratora. Bez własnej pamięci.'],
 // ---- cyberkończyny: moduły, dłonie, stopy, broń
 ['Electro-Actuator – siłowniki', 'Hydraulic Rams', 'limb', 'Cyberręka', 500, '7 / 2d6', 2500, 'galeria', 1, 2, ARM, '+1 do Impetu przy podnoszeniu, wyważaniu i forsowaniu siłą. Nie zwiększa obrażeń ani Ciała.'],
 ['High-Torque Myomer – wzmocnione miomery', 'Thickened Myomar', 'limb', 'Cyberręka / cybernoga', 500, '7 / 2d6', 2000, 'galeria', 1, 1, ARM + ' lub ' + LEG, '+1 do Atletyki przy wysiłku tą kończyną (przy skokach potrzebne obie nogi; jedna premia na parę).'],
 ['FlexGuard – wzmocnione stawy', 'Reinforced Joints', 'limb', 'Cyberręka / cybernoga', 500, '7 / 2d6', 1500, 'galeria', 0, 1, ARM + ' lub ' + LEG, '+1 do Atletyki przeciw wykręceniu lub unieruchomieniu tej kończyny. Bez pancerza.'],
 ['Shoulder Expansion – dodatkowe barki', 'Artificial Shoulder Mount', 'borg', 'Borgizacje', 1000, '14 / 4d6', 15000, 'szpital', 3, 0, '', 'Pozwala zamontować drugą parę cyberrąk (płatnych osobno, z własną cyberpsychozą). Nie daje dodatkowych akcji.'],
 ['PolyShell – plastikowa powłoka', 'Plastic Covering', 'limb', 'Powłoki kończyn', 100, '0', 200, 'galeria', 0, 0, ARM + ' lub ' + LEG, 'Matowa lub przezroczysta powłoka. Bez pancerza.'],
 ['BioSkin – naturalna skóra kończyny', 'RealSkinn', 'limb', 'Powłoki kończyn', 500, '0', 1000, 'galeria', 0, 0, ARM + ' lub ' + LEG, 'Kończyna wygląda naturalnie: +1 do Charyzmy, gdy ukrywasz, że jest sztuczna (wykrywa ją skaner).'],
 ['Adaptive Chrome – superchrom', 'Superchrome', 'limb', 'Powłoki kończyn', 500, '0', 800, 'galeria', 0, 0, ARM + ' lub ' + LEG, 'Metaliczna, ozdobna powłoka. Bez pancerza i bez premii.'],
 ['Claw Hand – dłoń szponiasta', 'Ripper Hand', 'limb', 'Cyberręka', 500, '7 / 2d6', 1500, 'galeria', 1, 2, ARM, 'Zintegrowane ostrza zamiast zwykłej dłoni.', { w: { k: 'melee', d: 2, c: 3, am: 0 } }],
 ['Impact Hand – dłoń-młot', 'HammerHand', 'limb', 'Cyberręka', 500, '7 / 2d6', 2000, 'galeria', 1, 2, ARM, 'Ciężka dłoń udarowa; broń obuchowa.', { w: { k: 'melee', d: 3, c: 4, am: 1 } }],
 ['Rotary Hand – dłoń-piła', 'BuzzHand', 'limb', 'Cyberręka', 500, '7 / 2d6', 2500, 'galeria', 1, 2, ARM, 'Wirujące ostrza; przecina materiały (test Techniki, decyzja MG).', { w: { k: 'melee', d: 3, c: 3, am: 0 } }],
 ['TechHand – dłoń narzędziowa', 'Tool Hand', 'limb', 'Cyberręka', 100, '3 / 1d6', 1500, 'galeria', 0, 1, ARM, 'Zawsze masz przy sobie podstawowy zestaw narzędzi (nie zastępuje warsztatu).'],
 ['GrappleLink – dłoń z linką', 'Grapple Hand', 'limb', 'Cyberręka', 500, '7 / 2d6', 3000, 'galeria', 1, 2, ARM, 'Wystrzeliwana dłoń na lince do 20 m; wciągnięcie się wymaga punktu zaczepienia i testu Atletyki. Nie zwiększa ruchu w walce.'],
 ['Reach Hand – dłoń teleskopowa', 'Extension Hand', 'limb', 'Cyberręka', 500, '3 / 1d6', 1500, 'galeria', 1, 1, ARM, 'Wysuwa się do 1 m: +1 do Sprawności przy manipulacji w trudno dostępnych miejscach. Nie zwiększa zasięgu walki.'],
 ['Palm Spike – kolec w dłoni', 'Spike Hand', 'limb', 'Cyberręka', 500, '7 / 2d6', 1200, 'galeria', 1, 1, ARM, 'Wysuwany kolec z wnętrza dłoni.', { w: { k: 'melee', d: 2, c: 3, am: -1 } }],
 ['Talon Foot – stopa ze szponem', 'Talon Foot', 'limb', 'Cybernoga', 500, '7 / 2d6', 1200, 'galeria', 1, 1, LEG, 'Szpon w stopie (kopnięcie).', { w: { k: 'melee', d: 2, c: 3, am: 0 } }],
 ['Service Foot – stopa narzędziowa', 'Tool Foot', 'limb', 'Cybernoga', 100, '3 / 1d6', 800, 'galeria', 0, 1, LEG, 'Podstawowe narzędzia w stopie, przydatne gdy ręce są zajęte.'],
 ['AquaFin – płetwa', 'Web Foot', 'limb', 'Cybernoga', 500, '3 / 1d6', 1000, 'galeria', 0, 1, LEG, 'Para podwaja prędkość pływania (nie na lądzie). Cena za jedną stopę.'],
 ['GeckoGrip – stopa przyczepna', 'Grip Foot', 'limb', 'Cybernoga', 500, '3 / 1d6', 2000, 'galeria', 1, 1, LEG, 'Para daje +1 do Atletyki przy wspinaczce po odpowiedniej powierzchni. Nie pozwala chodzić po suficie. Cena za stopę.'],
 ['Heel Spike – kolec w pięcie', 'Spike Heel Foot', 'limb', 'Cybernoga', 500, '7 / 2d6', 800, 'galeria', 1, 1, LEG, 'Wysuwany kolec w pięcie.', { w: { k: 'melee', d: 1, c: 3, am: -1 } }],
 ['Arm Capture – kamera w przedramieniu', 'AV Tape Recorder', 'limb', 'Cyberręka', 100, '3 / 1d6', 1000, 'galeria', 0, 1, ARM, 'Rejestrator obrazu i dźwięku z własną kamerą i mikrofonem, 100 h.'],
 ['ArmDeck – deck w ręce', 'Cybermodem', 'limb', 'Cyberręka', 1000, '7 / 2d6', 5000, 'galeria', 1, 3, ARM + ', złącza interfaceu', 'Wbudowany standardowy deck (zasady i programy jak zwykły deck). Deck nie da się zgubić ani łatwo odebrać.'],
 ['Arm DataVault – pamięć w ręce', 'Digital Recorder', 'limb', 'Cyberręka', 100, '3 / 1d6', 500, 'galeria', 0, 1, ARM, 'Pamięć 100 h z podłączonych źródeł; bez własnych czujników.'],
 ['Arm Storage – schowek w ręce', 'Storage Space', 'limb', 'Cyberręka', 100, '3 / 1d6', 400, 'galeria', 0, 1, ARM, 'Skrytka na drobiazgi (nie mieści pistoletu); znalezienie wymaga przeszukania albo skanera.'],
 ['Palm Camera – aparat w dłoni', 'MiniCam', 'limb', 'Cyberręka', 100, '3 / 1d6', 500, 'galeria', 0, 1, ARM, 'Zdjęcia z dłoni, podgląd na agencie – zajrzysz za róg.'],
 ['Palm Video – kamera w dłoni', 'MiniVid', 'limb', 'Cyberręka', 100, '3 / 1d6', 800, 'galeria', 0, 1, ARM, 'Kamera wideo w dłoni, zapis 100 h.'],
 ['Concealed Holster – ukryta kabura', 'Hidden Holster', 'limb', 'Cyberręka', 500, '7 / 2d6', 2500, 'galeria', 1, 2, ARM, 'Skrytka na broń wielkości pistoletu (broń osobno); dobycie normalne, znalezienie wymaga przeszukania lub skanera.'],
 ['Dermal Display – ekran na przedramieniu', 'LCD Screen Readout', 'limb', 'Cyberręka', 100, '3 / 1d6', 300, 'galeria', 0, 1, ARM, 'Ekran pod powłoką, wyświetla dane z podłączonej elektroniki.'],
 ['TechScan – skaner techniczny', 'Techscanner', 'limb', 'Cyberręka', 500, '7 / 2d6', 3000, 'galeria', 1, 2, ARM, '+1 do Techniki przy diagnozowaniu urządzeń i pojazdów. Nie zastępuje części ani narzędzi.'],
 ['MicroRocket Pod – wyrzutnia mikrorakiet', 'Micro-Missile Launcher', 'limb', 'Cyberręka', 1000, '14 / 4d6', 6000, 'galeria', 2, 3, ARM, 'Jedna mikrorakieta, przeładowanie wolną akcją. Wybuch o sile C w polu trafienia (rozstrzyga MG). Rakiety osobno.', { w: { k: 'gun', d: 4, c: 3, am: 0, rof: 0, mag: 1, r: 6 } }],
 ['Popup Firearm – wysuwana broń', 'Popup Gun', 'limb', 'Cyberręka', 500, '7 / 2d6', 2000, 'galeria', 1, 2, ARM, 'Mechanizm na broń jednoręczną (kupowaną osobno – zachowuje swoje statystyki). Broń ukryta w ręce, wysunięcie jak dobycie.'],
 ['Arm Thermal Projector – miotacz ognia', 'Flame Thrower', 'limb', 'Cyberręka', 1000, '14 / 4d6', 5000, 'galeria', 2, 3, ARM, 'Krótki zasięg, 4 strzały. Trafiony cel się zapala (obrażenia co rundę, decyzja MG). Paliwo osobno.', { w: { k: 'gun', d: 3, c: 3, am: 1, rof: 0, mag: 4, r: 2, sg: 1 } }],
 ['Smart Mount – mocowanie broni smart', 'Weapon Mount & Link', 'limb', 'Cyberręka', 500, '7 / 2d6', 1500, 'galeria', 1, 2, ARM, 'Mocowanie broni jednoręcznej (osobno) sprzężone z ręką; używasz jej statystyk. Z modułem smart działa jak broń smart.'],
 ['Pulse Laser – laser impulsowy', '2-shot Capacitor Laser', 'limb', 'Cyberręka', 1000, '14 / 4d6', 8000, 'galeria', 2, 3, ARM, 'Dwa strzały, potem godzina ładowania. Cichy, bez łusek.', { w: { k: 'gun', d: 3, c: 3, am: -1, rof: 0, mag: 2, r: 4, light: 1 } }],
 // ---- pancerze wszczepiane i borgware
 ['Cranial Shell – pancerz czaszki', 'Cowl', 'ext', 'Pancerze wszczepiane', 500, '7 / 2d6', 1500, 'szpital', 2, 1, '', 'Pancerz 2 na głowie (twarz odsłonięta). Nie łączy się z Facial Armor.', { ar: { h: 2 } }],
 ['Facial Armor – płyta twarzowa', 'Faceplate', 'ext', 'Pancerze wszczepiane', 500, '7 / 2d6', 1500, 'szpital', 2, 1, '', 'Pancerz 2 na głowie, wariant z płytą twarzy. Nie łączy się z Cranial Shell.', { ar: { h: 2 } }],
 ['Composite Torso Plate – płyta torsu', 'Torso Plate', 'ext', 'Pancerze wszczepiane', 1000, '14 / 4d6', 6000, 'szpital', 3, 2, '', 'Pancerz 3 na tułowiu; −1 do Sprawności i Szybkości. Z noszonym pancerzem liczy się lepszy.', { ar: { t: 3 } }],
 ['MultiOptic Array – mocowanie wielu oczu', 'Front Optic Mount', 'borg', 'Borgizacje', 1000, '14 / 4d6', 20000, 'szpital', 3, 0, NL, 'Do 5 dodatkowych cyberoczu (płatnych osobno, z własną cyberpsychozą). Te same premie się nie sumują.', { sl: 5 }],
 ['Sensor Crown – korona sensorów', 'Sense Extension (Rabbit Ears)', 'borg', 'Borgizacje', 1000, '14 / 4d6', 15000, 'szpital', 3, 0, AUD, '+5 gniazd na opcje cyberaudio.', { sl: 5 }],
];
// pozycje, które już są w konwersji grupy – nie dublujemy, tylko wskazujemy odpowiednik
const DUP = [
 ['Neural Link', 'Złącze neuralne Type1–6'], ['Kerenzikov', 'Keranzikov'], ['Sandevistan', 'Sandevistan Type1/2'], ['Neural Ports (Interface Plugs)', 'Złącze interfaceu'],
 ['Skill Module (Reflex Chips)', 'Chip pasywny / aktywny +1…+3'], ['Neural Cartridge (Chipware Socket)', 'Gniazdo chipów TypA–C'], ['ReproGuard', 'Implant antykoncepcyjny'],
 ['Dermal Vault (Subdermal Pocket)', 'Kieszeń podskórna'], ['Dermal Composite (Subdermal Armor)', 'Pancerz podskórny Type1–3'], ['Osteo-Myomer (Muscle & Bone Lace)', 'Przeszczep splotu mięśniowo-kostnego'],
 ['MicroClaws (Scratchers)', 'Pazurki'], ['Wolvers', 'Wolverin'], ['MonoFilament (Slice N\' Dice)', 'Mononić (palec cyberdłoni modularnej)'],
 ['Cybereye', 'Cyberoko'], ['Sentinel X4 (Image Enhancement)', 'Poprawa obrazu'], ['Tactical HUD (Targeting Scope)', 'Celownik'], ['Adaptive Zoom (Teleoptics)', 'Teleskop'],
 ['MicroVision (Micro-optics)', 'Mikrooptyka'], ['Adaptive Light Shield (Anti-Dazzle)', 'Antyoślepiacz'], ['Thermal Vision', 'Termowizja'],
 ['Cyberaudio Suite', 'Moduł podstawowy Type1–5'], ['HyperAudio (Amplified Hearing)', 'Ulepszony słuch'], ['Secure Comms (Radio Link)', 'Radiokomunikator'], ['Neural Messenger (Phone Splice)', 'Komórka / Agent wewnętrzny'],
 ['Comms Encryption (Scrambler)', 'Koder/dekoder'], ['Signal Scanner (Bug Detector)', 'Wykrywacz podsłuchu'], ['Voice Analytics (Voice Stress Analyser)', 'Analizator stresu'],
 ['Neural Media Player (Wearman)', 'Radio-odtwarzacz'], ['Emission Alert (Radar Detector)', 'Wykrywacz radaru'], ['Tracker Interface (Homing Tracer)', 'Odbiornik trakera'],
 ['Audio Memory (Audio Recorder)', 'Rejestrator dźwięku'], ['Acoustic Shield (Level Damper)', 'Wygłuszacz'],
 ['Modular Cyberarm', 'Cyberręka Type1–5'], ['Adaptive Cyberleg', 'Cybernoga Type1–3'], ['QuickLock (Quick Change Mount)', 'Slot montażowy'], ['EMP Shield', 'Pokrycie EMP / Borgware Hardened Shielding'],
 ['Limb Armor', 'Opancerzenie (cyberręka / cybernoga)'], ['Standard Hand / Standard Foot', 'Standardowa dłoń / stopa'], ['MultiGrip (Modular Hand)', 'Modularna / Cyberdłoń modularna'],
 ['Arm Launcher (Grenade Launcher)', 'Granatnik (cyberręka)'], ['Sigma / Beta / Omega Internal Frame', 'Implantowana ramownica linearna ALFA / BETA / GAMMA'],
];
const items = R.map(([n, orig, c, fam, red, hl, price, where, cp, slots, req, eff, x]) => ({
  n, cat: CAT[c], fam, price, where, cp, ...(slots ? { slots } : {}), ...(req ? { req } : {}), eff,
  desc: `Konwersja z CP2020 (${orig}).`, kind: 'cyber', ...(x || {}),
}));
fs.mkdirSync(path.join(ROOT, 'public', 'katalog'), { recursive: true });
fs.writeFileSync(path.join(ROOT, 'public', 'katalog', 'nowe-wszczepy.katalog.json'), JSON.stringify({ format: 'miasto-nocy-katalog', v: 1, items }, null, 1) + '\n');
// raport
const esc = s => String(s).replace(/\|/g, '/');
let md = `# Nowe wszczepy – przeliczenie na zasady grupy\n\n${items.length} nowych pozycji do zaimportowania (pakiet \`public/katalog/nowe-wszczepy.katalog.json\` – w aplikacji: Katalog → „pakiety”; generuje go \`node tools/katalog/nowe-wszczepy.js\`), ${DUP.length} pozycji pominiętych, bo już są w waszej konwersji.\n\n`;
md += `## Zasady przeliczenia\n\n- **Cena:** skala waszej cybernetyki, nie RED. Kosmetyka 150–300 e$, opcje użytkowe 300–1500 e$, premia +1 do umiejętności 1500–3000 e$, broń 800–9000 e$, wzmocnienia ciała i borgware 12 000–20 000 e$.\n- **Cyberpsychoza (cbrps):** HL 0 → 0; 1d6 → 1; 2d6 → 1 (opcje) albo 2 (broń, pancerz, większe moduły); 4d6 → 2 (bioware, implanty) albo 3 (broń ciężka, borgware, edytor bólu).\n- **Premie:** +2 z RED = +1 poziom u nas (zawsze tylko w opisanej sytuacji); +1 z RED = brak premii (MG może dać przewagę fabularną). Premie z różnych wszczepów do tego samego testu się nie sumują.\n- **Broń:** 1d6 → obr. 1, 2d6 → 2, 3d6 → 3, 4d6 → 4; próg krytyczny 3 dla ostrzy, 4 dla obuchów (obuch +1 do mod. pancerza, kolce −1).\n- **Pancerz:** SP7 → 1, SP11 → 2, SP13 → 3 (na lokacje, które chroni).\n- **Miejsce:** moduły kończyn – galeria (jak w waszej konwersji), reszta wg oryginału: M → galeria, K → klinika, S → szpital.\n- **Gniazda:** jak w oryginale (opcje złącza, oka, modułu audio, ręki, nogi).\n\n`;
const byCat = {}; for (const [i, r] of R.entries()) (byCat[CAT[r[2]]] ??= []).push([r, items[i]]);
for (const [c, l] of Object.entries(byCat)) {
  md += `## ${c}\n\n| Pozycja | CP2020 | RED: cena / HL | U nas: cena / cbrps / gniazda | Efekt |\n|---|---|---|---|---|\n`;
  for (const [r, e] of l) {
    const w = e.w ? ` **Broń:** obr. ${e.w.d}, kryt. ${e.w.c}${e.w.am ? `, mod. panc. ${e.w.am > 0 ? '+' : ''}${e.w.am}` : ''}${e.w.mag ? `, mag. ${e.w.mag}, zasięg ${e.w.r}` : ''}.` : '';
    const a = e.ar ? ` **Pancerz:** ${Object.entries(e.ar).map(([k, v]) => ({ h: 'głowa', t: 'tułów', a: 'ręce', l: 'nogi' })[k] + ' ' + v).join(', ')}.` : '';
    md += `| ${esc(e.n)} | ${esc(r[1])} | ${r[4]} eb / ${r[5]} | ${e.price.toLocaleString('pl')} e$ (${e.where}) / ${e.cp} / ${e.slots || 0} | ${esc(e.eff)}${w}${a}${e.req ? ` *Wymaga: ${esc(e.req)}.*` : ''} |\n`;
  }
  md += '\n';
}
md += `## Pominięte – już są w waszej konwersji\n\n| Pozycja z katalogu | Wasz odpowiednik |\n|---|---|\n` + DUP.map(([a, b]) => `| ${esc(a)} | ${esc(b)} |`).join('\n') + '\n';
fs.mkdirSync(path.join(ROOT, 'docs', 'katalog'), { recursive: true });
fs.writeFileSync(path.join(ROOT, 'docs', 'katalog', 'nowe-wszczepy.md'), md);
console.log(items.length, 'nowych,', DUP.length, 'pominiętych');
const cats = {}; for (const e of items) cats[e.cat] = (cats[e.cat] || 0) + 1; console.log(cats);
