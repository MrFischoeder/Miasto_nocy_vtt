# Baza 3D – boczny projekt

Samodzielny edytor trójwymiarowej bazy drużyny. **Nie jest częścią programu Miasto Nocy VTT**: serwer
produkcyjny serwuje tylko `public/`, więc ten folder go nie dotyka, a program nie korzysta z tego kodu.

## Jak uruchomić

- najprościej: otwórz `baza3d/index.html` w przeglądarce (potrzebny internet – silnik three.js ładuje się z CDN);
- albo lokalny serwer: `npx serve baza3d` lub `python3 -m http.server -d baza3d 8080` i wejdź na http://localhost:8080.

## Co umie

- **bryła budynku** (obrys + poziomy od piwnic do pięter), potem piętra i pokoje w środku – albo od razu pokoje-klocki;
- **pokój** = prostokąt na siatce 1 m: podłoga, cztery ściany, rodzaj (garaż, magazyn, zbrojownia, kwatera…), właściciel, notatka;
- **rzeczy**: drzwi, drzwi pancerne, brama garażowa, okna, właz, schody, winda, kamery, czujniki, centralka, wieżyczka,
  kurtyna laserowa, sejf, szafa na broń, szafki, regały, skrzynie, sprzęt, meble, pojazdy, własny klocek;
  drzwi, okna, bramy i kamery same przyklejają się do najbliższej ściany;
- **właściciele** z kolorami – przypisanie pokoi i rzeczy, podświetlenie wszystkiego, co należy do jednej osoby;
- spis bazy z wyszukiwarką (np. „sejf”, „broń”, imię), widok z góry / 3D, cięcie pięter, niskie ściany;
- cofnij/ponów, zapis w przeglądarce, wiele baz, eksport/import JSON.

Sterowanie: narzędzie „obracaj” – przeciąganie obraca kamerę; w pozostałych narzędziach obrót prawym przyciskiem
albo dwoma palcami. Klawisze: strzałki (Shift – co pół metra), R – obrót, Delete, PageUp/PageDown – piętra, Ctrl+Z/Y.
