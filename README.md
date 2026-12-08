# Miasto Nocy – wirtualny stół

Prosty wirtualny stół (VTT) do domowej mechaniki cyberpunk opartej na puli kości k6–k12, dla zamkniętej grupy graczy.
Jeden proces Node.js, bez zewnętrznej bazy danych – dane trzymane w pliku `data/db.json`.

## Jak to działa

- **Konta.** Każdy gracz zakłada własne konto (login + hasło). Hasła są haszowane (scrypt), sesja w ciasteczku HttpOnly.
- **Postacie należą do konta.** Gracz może mieć kilka postaci i edytuje je w lobby.
- **Gry zakłada Mistrz Gry.** Kto założy grę, jest jej MG. MG dodaje graczy po loginie.
- **Drużyny (grupy).** Gra może mieć kilka drużyn. Każda ma własną mapę, tokeny, inicjatywę i dziennik rzutów.
- **Przydział postaci.** MG przydziela postacie graczy do drużyn w swojej grze. Postać gra naraz w jednej grze.
  Gracz widzi tylko drużyny, do których przydzielono jego postać.
- **Wspólny świat i kronika.** Wpisy świata (lokacje, frakcje, NPC, wątki) są wspólne dla gry; MG może je ukryć
  przed wybranymi drużynami – serwer wtedy w ogóle ich tym drużynom nie wysyła. Gracze zgłaszają zmiany w świecie,
  MG je zatwierdza lub odrzuca, a historia wpisu pokazuje, która drużyna co zmieniła i w którym dniu kampanii.
- **Rzuty na serwerze.** Kości losuje serwer. Wpis w dzienniku ma znaczek ✓, gdy wynik pochodzi z serwera,
  a liczbę sukcesów przelicza serwer.

Uprawnienia pilnuje serwer, nie tylko interfejs: gracz nie zapisze świata, cudzej postaci ani danych drużyny, w której go nie ma.

## Uruchomienie lokalne

Wymaga Node.js 18 lub nowszego.

```bash
npm install
npm start            # http://127.0.0.1:3000
npm test             # test dymny serwera i uprawnień
```

## Zmienne środowiskowe

| Zmienna | Domyślnie | Opis |
|---|---|---|
| `PORT` | `3000` | Port serwera |
| `HOST` | `127.0.0.1` | Adres nasłuchu (za nginx zostaw 127.0.0.1) |
| `DATA_DIR` | `./data` | Katalog z plikiem bazy `db.json` |
| `REGISTER_CODE` | puste | Jeśli ustawione, założenie konta wymaga tego kodu |
| `COOKIE_SECURE` | puste | `1` = ciasteczko tylko po HTTPS (ustaw na produkcji) |
| `TRUST_PROXY` | puste | `1` = ufaj nagłówkowi `X-Forwarded-For` z nginx (limit prób logowania) |

## Wdrożenie na VPS (Ubuntu/Debian, nginx, systemd)

```bash
# 1. Node.js (np. 20 LTS) i nginx
sudo apt update && sudo apt install -y nginx
curl -fsSL https://deb.nodesource.com/setup_20.x | sudo -E bash - && sudo apt install -y nodejs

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
2. Gracze tworzą postacie w lobby („+ nowa postać”) i podają MG swoje loginy.
3. MG zakłada grę, w zakładce **Kampania** dodaje graczy, tworzy drużyny i przydziela postacie.
4. Gracze wchodzą do gry z lobby – widzą swoją drużynę, mapę, tackę z kośćmi i wspólny świat.

## Prawa autorskie

Strona zawiera wyłącznie mechanikę (zasady działania kości, progi, wzory) opisaną własnymi słowami,
na podstawie domowych zasad grupy. Nie zawiera tekstów, nazw, grafik ani układu żadnego podręcznika.
Katalogi sprzętu, wszczepów i narkotyków gracze wpisują sami.

## Struktura

```
server.js          serwer HTTP + WebSocket, konta, uprawnienia, zapis bazy
public/index.html  układ i wygląd
public/app.js      logika stołu w przeglądarce
test/smoke.js      test dymny (npm test)
deploy/            przykładowa usługa systemd i konfiguracja nginx
```
