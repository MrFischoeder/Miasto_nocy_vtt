#!/usr/bin/env bash
# Aktualizacja gry na VPS: pobiera nową wersję, instaluje zależności i restartuje usługę. Baza gry zostaje.
set -euo pipefail
APP=/opt/miasto-nocy
[ "$(id -u)" = 0 ] || { echo "Uruchom jako root (sudo bash $0)."; exit 1; }
tar -czf /var/backups/miasto-nocy/przed-aktualizacja-$(date +%F-%H%M).tgz -C /var/lib miasto-nocy
git -C "$APP" pull --ff-only
(cd "$APP" && npm ci --omit=dev --no-audit --no-fund --loglevel=error)
install -m 644 "$APP/deploy/miasto-nocy.service" /etc/systemd/system/miasto-nocy.service
systemctl daemon-reload && systemctl restart miasto-nocy
sleep 2; systemctl is-active miasto-nocy && git -C "$APP" log -1 --format='Wersja: %h %s'
