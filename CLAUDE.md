# Miasto Nocy VTT – zasady pracy w repozytorium

- Z użytkownikiem rozmawiamy po polsku; teksty w programie też są po polsku.
- Klient: `public/app.js` (cały kod w jednym bloku `{…}` – `$`/`$$` są lokalne), serwer: `server.js`.
- Testy: `npm test` (najpierw `test/samouczek.js`, potem `test/smoke.js` i `test/mail.js`). Muszą przechodzić przed commitem.

## Samouczek musi nadążać za programem

Samouczek (`public/samouczek.js`, zrzuty w `public/samouczek/`) jest jedyną instrukcją programu.
Przy KAŻDEJ zmianie, którą widzi użytkownik albo która zmienia sposób obsługi (nowa funkcja, inny przycisk,
inny przepływ, zmiana zasad liczonych przez program), w tym samym commicie:

1. Popraw albo dopisz kroki w tablicy `CH` (tekst, `show` dla „pokaż na ekranie”, obrazek).
2. Dopisz wpis NA GÓRZE tablicy `NEWS` (`id: 'RRRR-MM-DD-krotka-nazwa'`, `date`, `who`, `t`, `h`, opcjonalnie `show`).
   Użytkownicy zobaczą go po aktualizacji jako „🆕 Nowości w programie”.
3. Gdy zmienił się wygląd, odśwież zrzuty: `npm run samouczek` (Playwright + Python/Pillow). Zrzuty robi pokazowa
   kampania na tymczasowej bazie – nie mogą zawierać prywatnych pakietów (mapa Night City, cybernetyka kolegi).
4. Zapisz podpis interfejsu: `node test/samouczek.js --podpisz` (zmiana niewidoczna dla użytkownika: `--drobna`).

`test/samouczek.js` zatrzymuje `npm test`, gdy zmienią się zakładki, sekcje albo przyciski, a samouczek nie został
zaktualizowany; sprawdza też, czy „pokaż na ekranie” wskazuje istniejące elementy i czy każda zakładka ma swój krok.
