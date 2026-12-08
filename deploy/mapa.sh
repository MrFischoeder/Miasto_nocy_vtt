#!/usr/bin/env bash
# Wgrywa prywatny pakiet mapy miasta (ZIP z pakiet.json i obrazkami) na serwer gry.
# Każda gra bez mapy – istniejąca i każda nowa – dostanie ją automatycznie.
# Użycie:  bash /opt/miasto-nocy/deploy/mapa.sh [plik.zip]
# Bez argumentu bierze najnowszy plik .zip z /root.
set -euo pipefail
[ "$(id -u)" = 0 ] || { echo "Uruchom jako root."; exit 1; }
# ZIP albo rozpakowany folder z pakiet.json (np. wysłany przez scp -r)
SRC=${1:-}
if [ -z "$SRC" ]; then
  SRC=$(ls -t /root/*.zip 2>/dev/null | head -n1 || true)
  [ -n "$SRC" ] || SRC=$(dirname "$(ls -t /root/*/pakiet.json /root/*/*/pakiet.json 2>/dev/null | head -n1)" 2>/dev/null || true)
fi
[ -n "$SRC" ] && [ -e "$SRC" ] || { echo "Nie znalazłem w /root pakietu mapy (ZIP albo folder z pakiet.json). Wgraj go najpierw (scp)."; exit 1; }
DEST=/var/lib/miasto-nocy/pakiet-miasta
echo "Pakiet: $SRC"
rm -rf "$DEST.tmp"; mkdir -p "$DEST.tmp"
if [ -d "$SRC" ]; then
  find "$SRC" -maxdepth 2 -type f \( -name pakiet.json -o -iname '*.jpg' -o -iname '*.jpeg' -o -iname '*.png' -o -iname '*.webp' \) -exec cp -t "$DEST.tmp" {} +
  ZIP=""
else ZIP=$SRC; fi
# rozpakuj płasko (bez folderów), tylko pakiet.json i obrazki
[ -z "$ZIP" ] || python3 -I - "$ZIP" "$DEST.tmp" <<'PY'
import sys, zipfile, os, re
z = zipfile.ZipFile(sys.argv[1]); out = sys.argv[2]; n = 0
for i in z.infolist():
    name = os.path.basename(i.filename)
    if i.is_dir() or not re.fullmatch(r'[\w.-]{1,120}', name): continue
    if not (name == 'pakiet.json' or re.search(r'\.(jpe?g|png|webp)$', name, re.I)): continue
    with z.open(i) as src, open(os.path.join(out, name), 'wb') as dst: dst.write(src.read()); n += 1
print(f"Rozpakowano {n} plików.")
PY
[ -f "$DEST.tmp/pakiet.json" ] || { echo "W ZIP-ie nie ma pliku pakiet.json – to nie jest pakiet mapy."; rm -rf "$DEST.tmp"; exit 1; }
rm -rf "$DEST"; mv "$DEST.tmp" "$DEST"
chown -R miasto:miasto "$DEST"; chmod -R go-rwx "$DEST"
systemctl restart miasto-nocy
sleep 2
journalctl -u miasto-nocy -n 30 --no-pager | grep -E 'mapę miasta|Pakiet mapy' || echo "Gotowe. Gry, które już miały mapę, zostały bez zmian; nowe gry dostaną tę mapę automatycznie."
