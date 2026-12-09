#!/usr/bin/env bash
# Zmiana adresu gry (domeny) na VPS z Caddy. Stary adres zostaje i przekierowuje na nowy.
# Użycie: bash /opt/miasto-nocy/deploy/domena.sh miastonocy.terminalzero.uk
set -euo pipefail
[ "$(id -u)" = 0 ] || { echo "Uruchom jako root."; exit 1; }
ENVF=/etc/miasto-nocy/env CF=/etc/caddy/Caddyfile
NEW="${1:-}"; [ -n "$NEW" ] || read -rp "Nowy adres gry (np. miastonocy.terminalzero.uk): " NEW
NEW=$(echo "$NEW" | tr 'A-Z' 'a-z' | sed 's#^https\?://##; s#/.*$##')
echo "$NEW" | grep -Eq '^[a-z0-9]([a-z0-9-]*[a-z0-9])?(\.[a-z0-9]([a-z0-9-]*[a-z0-9])?)+$' || { echo "To nie wygląda na adres: $NEW"; exit 1; }
[ -f "$CF" ] && grep -q '^# miasto-nocy BEGIN' "$CF" || { echo "Nie znalazłem bloku gry w $CF (ten skrypt działa z Caddy)."; exit 1; }
OLD=$(sed -n 's/^PUBLIC_URL="\{0,1\}https:\/\/\([^"]*\)"\{0,1\}$/\1/p' "$ENVF")
PORT=$(sed -n 's/^PORT="\{0,1\}\([0-9]*\)"\{0,1\}$/\1/p' "$ENVF")
[ -n "$PORT" ] || { echo "Brak PORT w $ENVF."; exit 1; }
[ "$OLD" = "$NEW" ] && { echo "Gra już działa pod $NEW."; exit 0; }

# DNS: nowy adres musi wskazywać na ten serwer, inaczej Caddy nie dostanie certyfikatu HTTPS
MYIP=$(curl -4 -s --max-time 8 https://api.ipify.org || true)
DNSIP=$(getent ahostsv4 "$NEW" | awk 'NR==1{print $1}' || true)
echo "Ten serwer: ${MYIP:-?}   $NEW w DNS: ${DNSIP:-brak wpisu}"
if [ -z "$DNSIP" ] || { [ -n "$MYIP" ] && [ "$DNSIP" != "$MYIP" ]; }; then
  echo "Adres $NEW jeszcze nie wskazuje na ten serwer. Dodaj rekord A w IONOS i spróbuj za kilkanaście minut."; exit 1
fi

TS=$(date +%F-%H%M); cp "$CF" "$CF.bak-$TS"; cp "$ENVF" "$ENVF.bak-$TS"
sed -i '/^# miasto-nocy BEGIN/,/^# miasto-nocy END/d' "$CF"
{
  echo "# miasto-nocy BEGIN"
  printf '%s {\n\trequest_body {\n\t\tmax_size 12MB\n\t}\n\treverse_proxy 127.0.0.1:%s\n}\n' "$NEW" "$PORT"
  [ -n "$OLD" ] && printf '%s {\n\tredir https://%s{uri} permanent\n}\n' "$OLD" "$NEW"
  echo "# miasto-nocy END"
} >> "$CF"
if ! caddy validate --config "$CF" --adapter caddyfile >/dev/null 2>&1; then
  cp "$CF.bak-$TS" "$CF"; cp "$ENVF.bak-$TS" "$ENVF"; echo "Caddy nie przyjął konfiguracji – przywróciłem poprzednią. Nic się nie zmieniło."; exit 1
fi
if grep -q '^PUBLIC_URL=' "$ENVF"; then sed -i "s#^PUBLIC_URL=.*#PUBLIC_URL=\"https://$NEW\"#" "$ENVF"; else echo "PUBLIC_URL=\"https://$NEW\"" >> "$ENVF"; fi
systemctl reload caddy
systemctl restart miasto-nocy
sleep 6
CODE=$(curl -s -o /dev/null -w '%{http_code}' --max-time 20 "https://$NEW/" || true)
echo "Gra pod https://$NEW odpowiada kodem: ${CODE:-brak} (200 = działa; przy pierwszym razie certyfikat może potrzebować minuty)."
[ -n "$OLD" ] && echo "Stary adres https://$OLD przekierowuje na nowy."
if grep -Eq '^GOOGLE_CLIENT_ID="?[^" ]+' "$ENVF"; then
  echo "UWAGA: logowanie Google – w Google Cloud Console dopisz adres przekierowania: https://$NEW/auth/google/callback"
fi
echo "Kopie poprzednich ustawień: $CF.bak-$TS i $ENVF.bak-$TS"
