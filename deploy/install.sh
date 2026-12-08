#!/usr/bin/env bash
# Instalacja Miasta Nocy na świeżym VPS (Ubuntu 24.04/26.04, Debian 12) – uruchom jako root:
#   curl -fsSL https://raw.githubusercontent.com/MrFischoeder/Miasto_nocy_vtt/main/deploy/install.sh -o install.sh
#   bash install.sh
# Skrypt pyta o domenę, e-mail do certyfikatu, kod rejestracji i dane poczty (SMTP).
# Można go uruchomić ponownie: zaktualizuje kod i ustawienia, nie ruszy bazy gry.
# Hasło do poczty trafia tylko do /etc/miasto-nocy/env (czyta je wyłącznie root i usługa).
set -euo pipefail

REPO=https://github.com/MrFischoeder/Miasto_nocy_vtt.git
APP=/opt/miasto-nocy
DATA=/var/lib/miasto-nocy
ENVF=/etc/miasto-nocy/env

say() { printf '\n\033[1;36m== %s\033[0m\n' "$*"; }
die() { printf '\n\033[1;31mBŁĄD: %s\033[0m\n' "$*" >&2; exit 1; }
ask() { # ask ZMIENNA "Pytanie" [domyślna] [-s = ukryte]
  local v="${!1:-}" def="${3:-}" ans
  [ -n "$v" ] && return 0
  if [ "${4:-}" = "-s" ]; then read -r -s -p "$2: " ans </dev/tty; echo; else read -e -r -p "$2${def:+ [$def]}: " ans </dev/tty; fi
  printf -v "$1" '%s' "${ans:-$def}"
}
q() { local s=${1//\\/\\\\}; s=${s//\"/\\\"}; printf '"%s"' "$s"; } # wartość w cudzysłowie dla pliku EnvironmentFile

[ "$(id -u)" = 0 ] || die "Uruchom jako root (albo: sudo bash install.sh)."
. /etc/os-release; case "$ID" in ubuntu|debian) ;; *) die "Skrypt obsługuje Ubuntu i Debiana, a tu jest: $PRETTY_NAME";; esac

# wcześniejsze ustawienia (ponowne uruchomienie)
OLD_SMTP_PASS=""
if [ -f "$ENVF" ]; then
  OLD_DOMAIN=$(sed -n 's/^PUBLIC_URL="https:\/\/\(.*\)"$/\1/p' "$ENVF")
  OLD_SMTP_PASS=$(sed -n 's/^SMTP_PASS=//p' "$ENVF")
  OLD_REG=$(sed -n 's/^REGISTER_CODE="\(.*\)"$/\1/p' "$ENVF")
fi

say "Ustawienia"
ask DOMAIN "Adres gry (subdomena) – naciśnij Enter, jeśli podpowiedź się zgadza" "${OLD_DOMAIN:-nocnemiasto.terminalzero.uk}"
until [[ "$DOMAIN" =~ ^[a-z0-9]([a-z0-9-]*[a-z0-9])?(\.[a-z0-9]([a-z0-9-]*[a-z0-9])?)+$ ]]; do
  echo "To nie wygląda na adres strony (np. nocnemiasto.terminalzero.uk, bez @ i bez https://)."; DOMAIN=""
  ask DOMAIN "Adres gry (subdomena)" "nocnemiasto.terminalzero.uk"
done
ask LE_EMAIL "Twój e-mail (do certyfikatu HTTPS i przypomnień Let's Encrypt)"
ask REGISTER_CODE "Kod, który gracz podaje przy zakładaniu konta (wpisz „brak”, jeśli każdy może się zarejestrować)" "${OLD_REG:-}"
[ "$REGISTER_CODE" = brak ] && REGISTER_CODE=""
echo
echo "Poczta: gra wysyła linki do potwierdzenia adresu i resetu hasła."
echo "Potrzebna jest skrzynka z dostępem SMTP, np. no-reply@terminalzero.uk w IONOS (smtp.ionos.co.uk, port 587)"
echo "albo Gmail z hasłem aplikacji (smtp.gmail.com, port 587). Wpisz „brak”, żeby na razie działać bez poczty."
ask SMTP_HOST "Serwer SMTP" "smtp.ionos.co.uk"
[ "$SMTP_HOST" = brak ] && SMTP_HOST=""
if [ -n "$SMTP_HOST" ]; then
  ask SMTP_PORT "Port SMTP (587 albo 465)" "587"
  ask SMTP_USER "Login skrzynki (pełny adres skrzynki)" "no-reply@${DOMAIN#*.}"
  until [[ "$SMTP_USER" =~ ^[^@[:space:]]+@[^@[:space:]]+\.[a-z]+$ ]]; do echo "Login to pełny adres e-mail skrzynki."; SMTP_USER=""; ask SMTP_USER "Login skrzynki" "no-reply@${DOMAIN#*.}"; done
  if [ -n "$OLD_SMTP_PASS" ] && [ -z "${SMTP_PASS:-}" ]; then
    read -r -p "Hasło skrzynki jest już zapisane. Zmienić? [t/N]: " ch </dev/tty
    [[ "$ch" =~ ^[tTyY] ]] || SMTP_PASS=KEEP
  fi
  ask SMTP_PASS "Hasło skrzynki (nie będzie widać, co piszesz)" "" -s
  ask MAIL_FROM_ADDR "Adres nadawcy" "$SMTP_USER"
fi

say "Sprawdzam DNS dla $DOMAIN"
IP=$(curl -fsS4 https://api.ipify.org || hostname -I | awk '{print $1}')
apt-get update -qq && apt-get install -y -qq dnsutils >/dev/null
DNSIP=$(dig +short A "$DOMAIN" @1.1.1.1 2>/dev/null | tail -n1 || true)
if [ "$DNSIP" != "$IP" ]; then
  echo "Rekord A dla $DOMAIN wskazuje na: ${DNSIP:-(brak)}, a ten serwer ma IP $IP."
  echo "Dodaj w DNS domeny rekord:  typ A,  nazwa: ${DOMAIN%%.*},  wartość: $IP"
  echo "i uruchom skrypt ponownie za kilka minut (zmiana DNS potrzebuje chwili)."
  read -r -p "Mimo to kontynuować? (HTTPS się wtedy nie uda) [t/N]: " ch </dev/tty
  [[ "$ch" =~ ^[tTyY] ]] || exit 1
fi

say "Pakiety: nginx, certbot, git, zapora"
apt-get install -y -qq nginx certbot python3-certbot-nginx git curl ca-certificates ufw >/dev/null
NODE_MAJOR=$(node -v 2>/dev/null | sed 's/^v\([0-9]*\).*/\1/' || true)
if [ -z "$NODE_MAJOR" ] || [ "$NODE_MAJOR" -lt 20 ]; then
  CAND=$(apt-cache policy nodejs | sed -n 's/ *Candidate: \([0-9]*\).*/\1/p')
  if [ -n "$CAND" ] && [ "$CAND" -ge 20 ] 2>/dev/null; then apt-get install -y -qq nodejs npm >/dev/null
  else curl -fsSL https://deb.nodesource.com/setup_22.x | bash - >/dev/null && apt-get install -y -qq nodejs >/dev/null; fi
fi
echo "Node.js $(node -v)"

say "Kod gry w $APP"
id miasto >/dev/null 2>&1 || useradd --system --home "$APP" --shell /usr/sbin/nologin miasto
if [ -d "$APP/.git" ]; then git -C "$APP" pull --ff-only -q; else git clone -q "$REPO" "$APP"; fi
(cd "$APP" && npm ci --omit=dev --no-audit --no-fund --loglevel=error)
install -d -o miasto -g miasto -m 750 "$DATA"
install -d -m 750 /etc/miasto-nocy

say "Ustawienia usługi ($ENVF)"
umask 077
{
  echo "PUBLIC_URL=$(q "https://$DOMAIN")"
  echo "REGISTER_CODE=$(q "$REGISTER_CODE")"
  if [ -n "$SMTP_HOST" ]; then
    echo "SMTP_HOST=$(q "$SMTP_HOST")"
    echo "SMTP_PORT=$(q "$SMTP_PORT")"
    echo "SMTP_USER=$(q "$SMTP_USER")"
    if [ "$SMTP_PASS" = KEEP ]; then echo "SMTP_PASS=$OLD_SMTP_PASS"; else echo "SMTP_PASS=$(q "$SMTP_PASS")"; fi
    echo "MAIL_FROM=$(q "Miasto Nocy <$MAIL_FROM_ADDR>")"
  fi
} > "$ENVF"
chmod 600 "$ENVF"; umask 022
install -m 644 "$APP/deploy/miasto-nocy.service" /etc/systemd/system/miasto-nocy.service
systemctl daemon-reload
systemctl enable -q miasto-nocy
systemctl restart miasto-nocy

say "nginx dla $DOMAIN"
sed "s/twoja-domena.pl/$DOMAIN/g" "$APP/deploy/nginx.conf" > /etc/nginx/sites-available/miasto-nocy
ln -sf /etc/nginx/sites-available/miasto-nocy /etc/nginx/sites-enabled/miasto-nocy
rm -f /etc/nginx/sites-enabled/default
nginx -t -q
systemctl enable -q nginx
systemctl restart nginx

say "Zapora: SSH, HTTP, HTTPS"
ufw allow OpenSSH >/dev/null; ufw allow 'Nginx Full' >/dev/null; ufw --force enable >/dev/null
echo "Pamiętaj: w panelu IONOS (Network → Firewall Policies) też muszą być otwarte porty 80 i 443."

say "Certyfikat HTTPS (Let's Encrypt)"
if certbot --nginx -n --agree-tos -m "$LE_EMAIL" -d "$DOMAIN" --redirect; then HTTPS=1
else HTTPS=0; echo "Nie udało się uzyskać certyfikatu – sprawdź DNS i porty 80/443, potem uruchom skrypt ponownie."; fi

say "Kopie zapasowe: codziennie o 4:17, ostatnie 14 dni w /var/backups/miasto-nocy"
install -d -m 700 /var/backups/miasto-nocy
cat > /etc/cron.d/miasto-nocy-backup <<'EOF'
17 4 * * * root tar -czf /var/backups/miasto-nocy/gra-$(date +\%F).tgz -C /var/lib miasto-nocy && find /var/backups/miasto-nocy -name 'gra-*.tgz' -mtime +14 -delete
EOF

sleep 2
say "Gotowe"
systemctl is-active --quiet miasto-nocy && echo "Usługa działa." || { echo "Usługa nie wystartowała:"; journalctl -u miasto-nocy -n 20 --no-pager; }
journalctl -u miasto-nocy -n 30 --no-pager | grep -E 'SMTP|Poczta' || true
[ "$HTTPS" = 1 ] && echo "Gra: https://$DOMAIN"
if [ -n "$SMTP_HOST" ]; then
  read -r -p "Wysłać list testowy? Podaj adres (puste = pomiń): " TO </dev/tty
  [ -n "$TO" ] && node "$APP/deploy/test-mail.js" "$TO" || true
fi
echo "Aktualizacja gry w przyszłości:  bash $APP/deploy/update.sh"
