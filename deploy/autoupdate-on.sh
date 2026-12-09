#!/usr/bin/env bash
# Jednorazowo: włącza automatyczne aktualizacje (co 5 minut sprawdza GitHuba).
# Wyłączenie: systemctl disable --now miasto-nocy-update.timer
set -euo pipefail
[ "$(id -u)" = 0 ] || { echo "Uruchom jako root."; exit 1; }
APP=/opt/miasto-nocy
git -C "$APP" remote set-url origin https://github.com/MrFischoeder/Miasto_nocy_vtt.git
cat > /etc/systemd/system/miasto-nocy-update.service <<U
[Unit]
Description=Miasto Nocy – automatyczna aktualizacja z GitHuba
After=network-online.target
[Service]
Type=oneshot
ExecStart=/bin/bash $APP/deploy/autoupdate.sh
U
cat > /etc/systemd/system/miasto-nocy-update.timer <<U
[Unit]
Description=Miasto Nocy – sprawdzaj aktualizacje co 5 minut
[Timer]
OnBootSec=2min
OnUnitActiveSec=5min
[Install]
WantedBy=timers.target
U
systemctl daemon-reload
systemctl enable --now miasto-nocy-update.timer
systemctl start miasto-nocy-update.service
journalctl -u miasto-nocy-update -n 5 --no-pager
echo "Gotowe: automatyczne aktualizacje włączone."
