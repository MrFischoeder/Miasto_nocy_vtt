# Dragi i leki

Pakiet katalogu `public/katalog/dragi-i-leki.katalog.json` (w aplikacji: Katalog → „pakiety”). Ten plik generuje `node tools/katalog/dragi-i-leki.js`.

## Jak to działa w grze

- **Zażycie:** przycisk „zażyj” przy pozycji w Ekwipunku. Efekt trafia do karty (sekcja „Dragi i leki”) i sam dolicza się do rzutów: tacka, walka, CUF, testy cyberpsychozy, karty inicjatywy. Token dostaje znaczek ⚗ (zielony – działa, fioletowy – zjazd).
- **Czas:** zegar przy scenie. MG przesuwa go ręcznie (+10 min, +1 h, sen…), a każda nowa runda walki dodaje 3 s (20 rund = minuta). Gdy działanie się kończy, zaczyna się zjazd – dziennik i powiadomienie przypominają o tym wszystkim.
- **Modyfikatory** przesuwają kości o poziom, jak w reszcie zasad: +1 Refleks to kość cechy o poziom wyżej, +1 Charyzma to kość umiejki o poziom wyżej.
- **Uzależnienie:** przy dragu uzależniającym test CUF z karą −1 za każdy poziom uzależnienia od tego dragu. Mniej sukcesów niż próg – uzależnienie rośnie o 1. Kiedy dragu nie ma w organizmie, działa głód: kary razy poziom uzależnienia.
- **Kolejna dawka** w trakcie działania albo zjazdu: premie się nie sumują, zjazd się wydłuża, test CUF ma dodatkowe −1 za każdą dawkę w organizmie. Porażka oznacza przedawkowanie – obrażenia (próg + liczba dawek).
- **Tanie i drogie:** dragi uliczne dają podobny kop co drogie, ale mają długi zjazd, często dodatkowy stres i wymagają 2 sukcesów, żeby się nie uzależnić. Drogie mają krótki, łagodny zjazd i próg 1.
- **Leczenie uzależnień i cyberpsychozy:** kuracja odwykowa i neurostymulatory mają w karcie przycisk „test dnia” (CUF + premia kuracji + premia immunosupresantów, raz na dzień gry). Sukces pozwala wybrać: +1 do maks. stresu, −1 poziom uzależnienia albo cecha/fobia (ręcznie). Immunosupresanty dają premię do testów cyberpsychozy, a po odstawieniu −2 do tych testów, dopóki postać nie weźmie kolejnej dawki.

## Dragi

| Nazwa | Rodzina | Cena | Działanie | Zjazd | Uzależnienie / głód |
|---|---|---|---|---|---|
| **Rdza** | Bojowe | 40 e$ / dawka (ulica) | 10 min: +1 Walka Wręcz, +1 Impet; nie czujesz bólu – ignorujesz kary z ran krytycznych; jesteś agresywny i trudno ci się wycofać | 8 h: −1 Refleks, −1 Opanowanie, +1 stres; drżenie rąk, rozdrażnienie | CUF, próg 2; głód: −1 Siła Woli na poziom; drażliwość, szukasz zaczepki |
| **Szkarłat M-9** | Bojowe | 900 e$ / dawka (czarny rynek) | 10 min: +1 Refleks, +1 CUF; chłodne skupienie, łatwiej znosisz ostrzał | 1 h: −1 Refleks; zmęczenie | CUF, próg 1; głód: −1 Refleks na poziom |
| **Nitro** | Bojowe | 60 e$ / dawka (ulica) | 1 min: 2 karty inicjatywy, lepsza, +1 Szybkość; świat zwalnia, mówisz za szybko | 4 h: 2 karty inicjatywy, gorsza, −1 Refleks, +1 stres; ociężałość, spóźnione reakcje | CUF, próg 2; głód: 2 karty inicjatywy, gorsza na poziom; nerwowość, opóźnione reakcje |
| **Tachion** | Bojowe | 1500 e$ / dawka (czarny rynek) | 1 min: 2 karty inicjatywy, lepsza, +1 Strzelanie; precyzyjne, wyostrzone ruchy | 10 min: −1 Szybkość | CUF, próg 1; głód: −1 Strzelanie na poziom |
| **Żelazo** | Bojowe | 150 e$ / dawka (czarny rynek) | 1 h: +1 Wytrzymałość; ignorujesz kary z ran krytycznych; nie czujesz nowych ran – MG może ci o nich powiedzieć dopiero po walce | 4 h: −1 Sprawność, −1 Percepcja; ból wraca naraz | CUF, próg 1; głód: −1 Wytrzymałość na poziom |
| **Czuwak** | Wydolność | 20 e$ / dawka (ulica) | 12 h: +1 Percepcja; nie potrzebujesz snu | 12 h: −1 Umysł, +1 stres; musisz się przespać – bez snu zjazd trwa dalej (MG) | CUF, próg 1; głód: −1 Percepcja na poziom |
| **Doba** | Wydolność | 450 e$ / dawka (apteka korporacyjna) | 1 d: +1 Wiedza; nie potrzebujesz snu, jasny umysł | 2 h: −1 Percepcja | CUF, próg 1; głód: −1 Wiedza na poziom |
| **Miód** | Społeczne | 40 e$ / dawka (ulica) | 2 h: +1 Charyzma, −1 Empatia; gadane bez hamulców – mówisz więcej, niż słuchasz | 6 h: −1 Charyzma, −1 Siła Woli, +1 stres; wstyd, przygnębienie | CUF, próg 2; głód: −1 Charyzma na poziom; bez dawki czujesz się nudny i nikomu niepotrzebny |
| **Aksamit** | Społeczne | 1200 e$ / dawka (klub, dealer korporacyjny) | 4 h: +1 Charyzma, +1 Empatia; ciepło i pewność siebie, ludzie do ciebie lgną | 1 h: −1 Empatia | CUF, próg 1; głód: −1 Empatia na poziom |
| **Lód** | Społeczne | 120 e$ / dawka (czarny rynek) | 4 h: +1 CUF, +1 Opanowanie, −1 Empatia; emocje stłumione, mówisz płasko i bez wyrazu | 4 h: −1 CUF; wszystko wraca naraz – niepokój | CUF, próg 2; głód: −1 Opanowanie na poziom |
| **Pryzmat** | Umysłowe | 30 e$ / dawka (ulica) | 4 h: +1 Umysł; myśli biegną szybko, ale robisz się podejrzliwy (paranoja – odgrywaj) | 12 h: −1 Umysł, −1 Psyche, +1 stres; pustka w głowie, trudno się skupić | CUF, próg 2; głód: −1 Umysł na poziom |
| **Kod** | Umysłowe | 600 e$ / dawka (czarny rynek) | 2 h: +1 Technika, +1 Wiedza, −1 Percepcja; świat dookoła znika – nie zauważasz, co się dzieje obok | 2 h: −1 Technika; ból głowy | CUF, próg 1; głód: −1 Technika na poziom |
| **Neon** | Rozrywkowe | 15 e$ / dawka (ulica) | 4 h: +1 Charyzma, −1 Percepcja, −1 Opanowanie; −1 stres; euforia, chcesz się bawić | 8 h: −1 Siła Woli; smutek po imprezie | CUF, próg 2; głód: −1 Empatia na poziom; nic nie cieszy |
| **Cisza** | Rozrywkowe | 30 e$ / dawka (ulica) | 4 h: +1 Opanowanie, −1 Refleks; −1 stres; otępiały spokój, wszystko jest daleko | – | CUF, próg 2; głód: −1 Opanowanie na poziom; lęk i bezsenność |

## Leki i farmaceutyki

| Nazwa | Rodzina | Cena | Działanie | Zjazd | Uzależnienie / głód |
|---|---|---|---|---|---|
| **Opatrunek hemostatyczny** | Pierwsza pomoc i urazy | 60 e$ / szt. (apteka) | 1 h; rana nie krwawi: obrażenia nie narastają, a ranny nie traci przytomności z upływu krwi | – | – |
| **Żel regeneracyjny** | Pierwsza pomoc i urazy | 250 e$ / tubka (apteka) | leczy 1 obr. | – | – |
| **Autostrzykawka urazowa** | Pierwsza pomoc i urazy | 1200 e$ / szt. (klinika) | 10 min: +1 Wytrzymałość; leczy 2 obr.; stymulant pola walki | 1 h: −1 Refleks; osłabienie | – |
| **Morfina syntetyczna** | Pierwsza pomoc i urazy | 80 e$ / dawka (apteka (recepta)) | 4 h: −1 Refleks, −1 Percepcja; ignorujesz kary z ran krytycznych | – | CUF, próg 1; głód: −1 Opanowanie na poziom |
| **Antybiotyk szerokiego spektrum** | Pierwsza pomoc i urazy | 150 e$ / kuracja 5 dni (apteka) | 5 d; +1 poziom do testów Ciało + Wytrzymałość przeciw chorobie i zakażeniu ran (MG dolicza); leczenie chorób trwa krócej | – | – |
| **Antidotum uniwersalne** | Pierwsza pomoc i urazy | 700 e$ / dawka (klinika) | 1 h; +2 poziomy do testów przeciw truciznom i toksynom (MG dolicza); przy biotoksynach nie zastępuje leczenia | – | – |
| **Płukanka** | Pierwsza pomoc i urazy | 400 e$ / dawka (klinika) | przerywa dragi i zjazdy, +1 stres | – | – |
| **Spokój** | Pierwsza pomoc i urazy | 100 e$ / dawka (apteka) | 8 h: −1 Refleks; −1 stres; senność | – | CUF, próg 1; głód: −1 Opanowanie na poziom |
| **Neuroleptyk ratunkowy** | Psychiatria i cyberpsychoza | 800 e$ / dawka (klinika) | 1 h: +1 CUF, +1 testy cyberpsychozy; −1 stres; gasi epizod cyberpsychozy | 8 h: −1 Umysł; otępienie | CUF, próg 1; głód: −1 CUF na poziom |
| **Kuracja odwykowa** | Psychiatria i cyberpsychoza | 1500 e$ / tydzień (klinika) | 7 d: +1 test terapii; głód nie działa; test dnia: sukces zmniejsza uzależnienie albo przywraca punkt | – | znosi głód |
| **Immunosupresanty – podróby** | Psychiatria i cyberpsychoza | 200 e$ / tydzień (ulica) | 7 d; premia do testów cyberpsychozy przy wszczepach | – | po odstawieniu −2 testy cyberpsychozy |
| **Immunosupresanty – profesjonalne** | Psychiatria i cyberpsychoza | 500 e$ / tydzień (klinika) | 7 d: +1 testy cyberpsychozy; premia do testów cyberpsychozy przy wszczepach | – | po odstawieniu −2 testy cyberpsychozy |
| **Immunosupresanty – wojskowe** | Psychiatria i cyberpsychoza | 2000 e$ / tydzień (klinika) | 7 d: +2 testy cyberpsychozy; premia do testów cyberpsychozy przy wszczepach | – | po odstawieniu −2 testy cyberpsychozy |
| **Immunosupresanty – eksperymentalne** | Psychiatria i cyberpsychoza | 5000 e$ / tydzień (klinika) | 7 d: +3 testy cyberpsychozy; premia do testów cyberpsychozy przy wszczepach | – | po odstawieniu −2 testy cyberpsychozy |
| **Neurostymulatory – podróby** | Psychiatria i cyberpsychoza | 1200 e$ / kuracja 7 dni (ulica) | 7 d; test dnia: CUF + premia kuracji + immunosupresanty; sukces odzyskuje punkt | – | – |
| **Neurostymulatory – profesjonalne** | Psychiatria i cyberpsychoza | 2500 e$ / kuracja 7 dni (klinika) | 7 d: +1 test terapii; test dnia: CUF + premia kuracji + immunosupresanty; sukces odzyskuje punkt | – | – |
| **Neurostymulatory – wojskowe** | Psychiatria i cyberpsychoza | 6000 e$ / kuracja 7 dni (klinika) | 7 d: +2 test terapii; test dnia: CUF + premia kuracji + immunosupresanty; sukces odzyskuje punkt | – | – |
| **Neurostymulatory – eksperymentalne** | Psychiatria i cyberpsychoza | 15 000 e$ / kuracja 7 dni (klinika) | 7 d: +3 test terapii; test dnia: CUF + premia kuracji + immunosupresanty; sukces odzyskuje punkt | – | – |

