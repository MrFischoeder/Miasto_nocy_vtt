// Pakiet „Broń i pancerze” – własne, fikcyjne modele (marki wymyślone dla Miasta Nocy), statystyki w skali zasad grupy:
// obr. 1–4, próg krytyczny (niżej = łatwiej o krytyk), zasięg w polach, szybkostrzelność, magazynek, mod. pancerza,
// niezawodność (rel – jak w Twilight 2000: każda „1” po forsowaniu ataku obniża ją o 1, przy 0 broń jest uszkodzona) i waga w kg.
// Wynik: public/katalog/bron-i-pancerze.katalog.json. Uruchom: node tools/katalog/bron.js
'use strict';
const fs = require('fs'), path = require('path');
const OUT = path.join(__dirname, '..', '..', 'public', 'katalog', 'bron-i-pancerze.katalog.json');
const items = [];
const W = (fam, n, price, where, w, eff, desc) => items.push({ n, cat: 'Broń', fam, kind: 'weapon', price, where,
  w: { k: 'gun', d: 1, c: 3, r: 0, rof: 0, mag: 0, am: 0, light: 0, sg: 0, ...w }, ...(eff ? { eff } : {}), ...(desc ? { desc } : {}) });
const A = (fam, n, price, where, ar, eff, desc) => items.push({ n, cat: 'Pancerz', fam, kind: 'armor', price, where, ar, ...(eff ? { eff } : {}), ...(desc ? { desc } : {}) });
const I = (cat, fam, n, price, where, eff, o = {}) => items.push({ n, cat, fam, kind: 'item', price, where, eff, ...o });

const D = {
  pist: 'Lekka broń krótka – łatwo ją ukryć pod kurtką, nie zwraca uwagi ochrony w lepszych dzielnicach. Podstawa ulicznego arsenału.',
  ciez: 'Duży kaliber w jednej ręce. Głośne, z mocnym odrzutem, ale jeden celny strzał potrafi zakończyć rozmowę.',
  smg: 'Krótka broń samoczynna do walki w budynkach i z samochodu. Dużo ołowiu na krótkim dystansie.',
  strz: 'Śrut albo ciężki pocisk. Na bliski dystans nic nie robi większego wrażenia; zasięg nie daje kar przy śrucie.',
  kar: 'Broń wojskowa i ochrony korporacyjnej. Celna na średni dystans, z ogniem ciągłym.',
  wyb: 'Broń dalekiego zasięgu z optyką. Wymaga przygotowania stanowiska; w ciasnych pomieszczeniach bezużyteczna.',
  wojsk: 'Broń z wojskowych magazynów – ciężka i pewna. Na ulicy rzadkość, w strefach walk korporacji codzienność.',
  ciezka: 'Sprzęt, za który w większości dzielnic przyjeżdża NCPD w pancernych wozach. Ciężki, głośny, nielegalny.',
  smart: 'Broń z modułem naprowadzania. Pełny efekt tylko z sprzęgiem broni smart (wszczep) albo rękawicą sterującą.',
  bial: 'Broń do walki wręcz. Nie zacina się, nie kończy się w niej amunicja i nie robi hałasu.',
  rzut: 'Broń miotana i ładunki. Rzut testuje Sprawność, zasięg zależy od siły ramienia.',
};
// ---- pistolety
W('Pistolety', 'Vesta P9 – pistolet kieszonkowy', 300, 'sklep', { d: 1, c: 3, r: 3, rof: 2, mag: 8, light: 1 }, 'bardzo łatwy do ukrycia (+1 przy ukrywaniu broni)', D.pist);
W('Pistolety', 'Kordon 10 – pistolet służbowy', 450, 'sklep', { d: 1, c: 3, r: 4, rof: 2, mag: 15, light: 1 }, 'standard ochrony i taksówkarzy', D.pist);
W('Pistolety', 'Sarna Twin – pistolet automatyczny', 700, 'czarny rynek', { d: 1, c: 3, r: 4, rof: 3, mag: 20, light: 1 }, 'tryb serii', D.pist);
// ---- ciężkie pistolety
W('Ciężkie pistolety', 'Grom .44 – rewolwer', 650, 'sklep', { d: 2, c: 3, r: 4, rof: 1, mag: 6, light: 1 }, 'nie zacina się; przeładowanie trwa dłużej (cała akcja)', D.ciez);
W('Ciężkie pistolety', 'Ferrum H12 – ciężki pistolet', 800, 'sklep', { d: 2, c: 3, r: 4, rof: 2, mag: 10, light: 1 }, '', D.ciez);
W('Ciężkie pistolety', 'Kowadło .50 – pistolet magnum', 1400, 'czarny rynek', { d: 2, c: 2, r: 5, rof: 1, mag: 7, light: 1, am: -1 }, 'przebija lekkie osłony; odrzut – bez Atletyki 2 nie strzelasz dwa razy w rundzie', D.ciez);
// ---- pistolety maszynowe
W('Pistolety maszynowe', 'Osa M5 – pistolet maszynowy', 1100, 'czarny rynek', { d: 1, c: 3, r: 5, rof: 5, mag: 30, light: 1 }, '', D.smg);
W('Pistolety maszynowe', 'Rój SMG-40 – kompaktowy', 1300, 'czarny rynek', { d: 1, c: 3, r: 4, rof: 6, mag: 40, light: 1 }, 'magazynek kończy się błyskawicznie', D.smg);
W('Pistolety maszynowe', 'Wilk PDW – osobista broń obronna', 1800, 'czarny rynek', { d: 2, c: 3, r: 6, rof: 4, mag: 30, am: -1 }, 'amunicja przeciwpancerna w standardzie', D.smg);
// ---- strzelby
W('Strzelby', 'Taran 12 – strzelba pompowa', 800, 'sklep', { d: 3, c: 2, r: 3, rof: 1, mag: 6, sg: 1 }, 'śrut', D.strz);
W('Strzelby', 'Burza AS-12 – strzelba automatyczna', 2400, 'czarny rynek', { d: 3, c: 2, r: 3, rof: 3, mag: 10, sg: 1 }, 'śrut; magazynek bębnowy', D.strz);
W('Strzelby', 'Obrzyn – skrócona dwururka', 350, 'czarny rynek', { d: 3, c: 2, r: 2, rof: 2, mag: 2, sg: 1, light: 1 }, 'da się ukryć pod płaszczem; dwa strzały i przeładowanie', D.strz);
// ---- karabiny
W('Karabiny', 'Stal K-5 – karabinek', 2200, 'czarny rynek', { d: 2, c: 3, r: 8, rof: 4, mag: 30 }, 'krótka lufa – dobry w budynkach', D.kar);
W('Karabiny', 'Bastion AR-7 – karabin szturmowy', 2800, 'czarny rynek', { d: 2, c: 3, r: 10, rof: 4, mag: 30 }, '', D.kar);
W('Karabiny', 'Huragan BR – karabin bojowy', 3600, 'czarny rynek', { d: 3, c: 3, r: 12, rof: 3, mag: 20, am: -1 }, 'cięższy nabój, przebija lekkie osłony', D.kar);
// ---- broń wyborowa
W('Broń wyborowa', 'Sokół L-308 – karabin wyborowy', 4200, 'czarny rynek', { d: 3, c: 2, r: 20, rof: 1, mag: 5 }, 'z lunetą', D.wyb);
W('Broń wyborowa', 'Kruk DMR – karabin strzelca wyborowego', 5200, 'czarny rynek', { d: 3, c: 2, r: 16, rof: 2, mag: 10 }, 'półautomat z lunetą', D.wyb);
W('Broń wyborowa', 'Igła .50 – karabin przeciwsprzętowy', 11000, 'czarny rynek', { d: 4, c: 2, r: 30, rof: 1, mag: 5, am: -2 }, 'przebija ściany i karoserie; tylko z dwójnogu albo podparcia', D.wyb);
// ---- broń ciężka
W('Broń ciężka', 'Młot LKM – lekki karabin maszynowy', 8000, 'czarny rynek', { d: 2, c: 3, r: 12, rof: 6, mag: 100 }, 'ciężki, zwykle z dwójnogiem', D.ciezka);
W('Broń ciężka', 'Grad GL – granatnik', 6000, 'czarny rynek', { d: 3, c: 3, r: 10, rof: 1, mag: 6 }, 'pocisk wybucha w polu trafienia i na sąsiednich (obr. −1 obok)', D.ciezka);
W('Broń ciężka', 'Pochodnia – miotacz ognia', 5500, 'czarny rynek', { d: 2, c: 2, r: 2, rof: 1, mag: 10 }, 'podpala: cel płonie (obr. 1 co rundę, aż ugasi akcją); zbiornik może wybuchnąć przy trafieniu krytycznym w plecy', D.ciezka);
W('Broń ciężka', 'Bazylika RPG – wyrzutnia rakiet', 15000, 'czarny rynek', { d: 4, c: 2, r: 15, rof: 1, mag: 1, am: -2 }, 'wybuch na polu trafienia i sąsiednich; skuteczna przeciw pojazdom', D.ciezka);
W('Broń ciężka', 'Kolos KMO – karabin maszynowy', 12000, 'czarny rynek', { d: 3, c: 3, r: 15, rof: 6, mag: 100, am: -1 }, 'karabin maszynowy ogólnego przeznaczenia; z dwójnogu albo podstawy, inaczej −2', D.wojsk);
W('Broń ciężka', 'Szerszeń – granatnik podwieszany', 2500, 'czarny rynek', { d: 3, c: 3, r: 8, rof: 1, mag: 1 }, 'montowany pod lufą karabinu; wybuch na polu trafienia i sąsiednich (obr. −1 obok)', D.wojsk);
// ---- karabiny wojskowe i myśliwskie
W('Karabiny', 'Żubr M – karabin myśliwski', 1500, 'sklep', { d: 3, c: 2, r: 15, rof: 1, mag: 5 }, 'legalny z licencją; powtarzalny – jeden strzał na rundę', D.kar);
W('Karabiny', 'Tarcza SR – karabin samopowtarzalny', 3200, 'czarny rynek', { d: 3, c: 3, r: 14, rof: 2, mag: 20, am: -1 }, 'nabój pełnej mocy – celny i ciężki', D.wojsk);
// ---- broń smart
W('Broń smart', 'Iskra SP – pistolet smart', 1600, 'czarny rynek', { d: 1, c: 3, r: 5, rof: 2, mag: 16, light: 1 }, 'z sprzęgiem broni smart pociski omijają osłony częściowe (cel nie ma premii z osłony)', D.smart);
W('Broń smart', 'Rój-S – pistolet maszynowy smart', 3200, 'czarny rynek', { d: 1, c: 3, r: 6, rof: 5, mag: 40, light: 1 }, 'z sprzęgiem broni smart pociski omijają osłony częściowe', D.smart);
W('Broń smart', 'Sowa SR – karabin smart', 7500, 'czarny rynek', { d: 2, c: 3, r: 14, rof: 3, mag: 20 }, 'z sprzęgiem broni smart pociski omijają osłony częściowe; namierza cel przez dym', D.smart);
// ---- broń biała
W('Broń biała', 'Nóż bojowy', 50, 'sklep', { k: 'melee', d: 1, c: 2 }, '', D.bial);
W('Broń biała', 'Pałka teleskopowa', 60, 'sklep', { k: 'melee', d: 1, c: 3, light: 1 }, 'składa się do kieszeni', D.bial);
W('Broń biała', 'Maczeta', 120, 'sklep', { k: 'melee', d: 2, c: 2 }, '', D.bial);
W('Broń biała', 'Kij bejsbolowy / łom', 40, 'sklep', { k: 'melee', d: 2, c: 4, am: 1 }, 'obuch', D.bial);
W('Broń biała', 'Katana z kompozytu', 900, 'sklep', { k: 'melee', d: 2, c: 2 }, '', D.bial);
W('Broń biała', 'Monoostrze', 4500, 'czarny rynek', { k: 'melee', d: 2, c: 2, am: -2 }, 'krawędź o grubości cząsteczki – tnie pancerz', D.bial);
W('Broń biała', 'Pałka paraliżująca', 500, 'sklep', { k: 'melee', d: 1, c: 4 }, 'trafienie: cel testuje Wytrzymałość albo traci następną akcję', D.bial);
W('Broń biała', 'Młot udarowy', 2500, 'czarny rynek', { k: 'melee', d: 3, c: 4, am: 1 }, 'ciężki – wymaga Impetu 2', D.bial);
// ---- broń miotana i granaty
W('Broń miotana i granaty', 'Noże do rzucania (3 szt.)', 60, 'sklep', { k: 'throw', d: 1, c: 2, r: 2, mag: 3 }, '', D.rzut);
W('Broń miotana i granaty', 'Granat odłamkowy', 250, 'czarny rynek', { k: 'throw', d: 3, c: 3, r: 3, mag: 1 }, 'wybuch na polu trafienia i sąsiednich (obr. −1 obok)', D.rzut);
W('Broń miotana i granaty', 'Granat błyskowo-hukowy', 150, 'czarny rynek', { k: 'throw', d: 0, c: 0, r: 3, mag: 1 }, 'oślepia i ogłusza: cele w polu i obok tracą następną akcję (test Wytrzymałości, by tego uniknąć)', D.rzut);
W('Broń miotana i granaty', 'Granat EMP', 600, 'czarny rynek', { k: 'throw', d: 0, c: 0, r: 3, mag: 1 }, 'wyłącza elektronikę na 1 rundę; wszczepy celów w zasięgu – test Techniki albo nie działają przez rundę', D.rzut);
I('Broń', 'Broń miotana i granaty', 'Granat dymny', 150, 'sklep', 'zasłania linię wzroku w polu wybuchu i obok przez kilka rund');
// ---- amunicja
for (const [n, price, eff] of [
  ['Magazynek do pistoletu', 50, ''], ['Magazynek do pistoletu maszynowego', 80, ''], ['Magazynek do karabinu', 100, ''], ['Naboje do strzelby (6 szt.)', 40, ''],
  ['Amunicja przeciwpancerna (magazynek)', 300, 'mod. pancerza −1 (nie sumuje się z cechą broni)'],
  ['Amunicja gumowa (magazynek)', 60, 'obrażenia o 1 niższe, ale nie zabijają – cel trafiony krytycznie pada nieprzytomny'],
  ['Amunicja zapalająca (magazynek)', 400, 'trafiony cel płonie (obr. 1 co rundę, aż ugasi akcją)']])
  I('Amunicja', 'Amunicja', n, price, /przeciw|zapal/.test(n) ? 'czarny rynek' : 'sklep', eff);
// ---- pancerze
const P = 'Pancerz liczy się na lokacje: głowa, tułów, ręce, nogi. Wartość odejmuje się od obrażeń trafienia w daną lokację.';
A('Odzież ochronna', 'Kurtka kevlarowa', 400, 'sklep', { t: 1, a: 1 }, '', P);
A('Odzież ochronna', 'Płaszcz z wkładami', 700, 'sklep', { t: 1, a: 1, l: 1 }, 'wygląda jak zwykły płaszcz', P);
A('Odzież ochronna', 'Kombinezon motocyklowy', 600, 'sklep', { t: 1, a: 1, l: 1 }, '', P);
A('Kamizelki i hełmy', 'Kamizelka kuloodporna', 900, 'sklep', { t: 2 }, '', P);
A('Kamizelki i hełmy', 'Kamizelka taktyczna z płytami', 2000, 'czarny rynek', { t: 3 }, 'krępuje ruchy przy Atletyce (−1)', P);
A('Kamizelki i hełmy', 'Hełm', 300, 'sklep', { h: 1 }, '', P);
A('Kamizelki i hełmy', 'Hełm bojowy z wizjerem', 1200, 'czarny rynek', { h: 2 }, 'wizjer z noktowizją', P);
A('Pancerze ciężkie', 'Ciężki pancerz', 6000, 'czarny rynek', { h: 2, t: 3, a: 2, l: 2 }, 'krępuje ruchy', P);
A('Pancerze ciężkie', 'Pancerz szturmowy z serwami', 18000, 'czarny rynek', { h: 3, t: 4, a: 3, l: 3 }, 'serwomotory: bez kar do ruchu, ale wymaga zasilania (8 h); bez zasilania −2 do Atletyki i Szybkości', P);
I('Pancerz', 'Tarcze', 'Tarcza balistyczna', 1500, 'czarny rynek', 'zajmuje rękę; daje osłonę częściową od przodu', { kind: 'item' });

// niezawodność i waga (kg) – nazwa → [rel, waga]; broń biała i miotana nie zużywa się jak palna (rel 0)
const RW = {
  'Vesta P9': [4, 0.6], 'Kordon 10': [5, 0.9], 'Sarna Twin': [3, 1.1], 'Grom .44': [6, 1.3], 'Ferrum H12': [4, 1.2], 'Kowadło .50': [3, 2],
  'Osa M5': [4, 2.6], 'Rój SMG-40': [3, 2.2], 'Wilk PDW': [4, 2.8], 'Taran 12': [5, 3.4], 'Burza AS-12': [3, 5.5], 'Obrzyn': [5, 2.2],
  'Stal K-5': [4, 3], 'Bastion AR-7': [4, 3.6], 'Huragan BR': [4, 4.4], 'Żubr M': [5, 3.8], 'Tarcza SR': [4, 4.8],
  'Sokół L-308': [4, 6.5], 'Kruk DMR': [4, 5.5], 'Igła .50': [3, 13],
  'Młot LKM': [3, 8], 'Kolos KMO': [4, 11], 'Grad GL': [4, 6], 'Szerszeń': [4, 1.5], 'Pochodnia': [2, 18], 'Bazylika RPG': [3, 7],
  'Iskra SP': [3, 1.1], 'Rój-S': [3, 3], 'Sowa SR': [3, 4.5],
  'Nóż bojowy': [0, 0.3], 'Pałka teleskopowa': [0, 0.6], 'Maczeta': [0, 0.8], 'Kij bejsbolowy / łom': [0, 1.2], 'Katana z kompozytu': [0, 1.1],
  'Monoostrze': [0, 0.5], 'Pałka paraliżująca': [0, 0.7], 'Młot udarowy': [0, 6], 'Noże do rzucania (3 szt.)': [0, 0.6],
  'Granat odłamkowy': [0, 0.4], 'Granat błyskowo-hukowy': [0, 0.4], 'Granat EMP': [0, 0.5],
};
for (const it of items) if (it.w) {
  const k = Object.keys(RW).find(x => it.n === x || it.n.startsWith(x + ' '));
  if (!k) throw new Error('brak niezawodności i wagi dla: ' + it.n);
  [it.w.rel, it.w.wt] = RW[k];
  if (it.fam === 'Broń smart') it.w.smart = 1;
}

fs.writeFileSync(OUT, JSON.stringify({ format: 'miasto-nocy-katalog', v: 1, name: 'Broń i pancerze', items }, null, 1));
const idx = path.join(path.dirname(OUT), 'index.json'), list = JSON.parse(fs.readFileSync(idx, 'utf8')).filter(x => x.file !== path.basename(OUT));
list.unshift({ file: path.basename(OUT), name: 'Broń i pancerze (własne modele, statystyki na zasady grupy, niezawodność jak w Twilight 2000)', n: items.length });
fs.writeFileSync(idx, '[\n' + list.map(x => ' ' + JSON.stringify(x)).join(',\n') + '\n]\n');
console.log(`${items.length} pozycji → ${OUT}`);
