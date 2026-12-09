#!/usr/bin/env bash
# Sprawdza GitHuba; jeśli jest nowa wersja gałęzi main, uruchamia update.sh. Odpalane co 5 min przez timer systemd.
set -euo pipefail
APP=/opt/miasto-nocy
git -C "$APP" fetch -q origin main
[ "$(git -C "$APP" rev-parse HEAD)" = "$(git -C "$APP" rev-parse FETCH_HEAD)" ] && exit 0
echo "Nowa wersja: $(git -C "$APP" log -1 --format='%h %s' FETCH_HEAD)"
bash "$APP/deploy/update.sh"
# stare kopie bazy sprzed aktualizacji: zostaw 20 najnowszych
ls -1t /var/backups/miasto-nocy/przed-aktualizacja-*.tgz 2>/dev/null | tail -n +21 | xargs -r rm -f --
