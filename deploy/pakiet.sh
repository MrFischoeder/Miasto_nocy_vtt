#!/usr/bin/env bash
# Wgrywa prywatny pakiet na serwer gry: mapę miasta (pakiet.json + obrazki) albo katalog do Księgi (*.katalog.json + ilustracje).
# Mapa trafia do każdej gry, która jeszcze jej nie ma; pakiet katalogu dopisuje się raz do każdej gry (istniejącej i nowej).
# Użycie:  bash /opt/miasto-nocy/deploy/pakiet.sh [plik.zip albo folder]
# Bez argumentu bierze najnowszy plik .zip z /root (albo folder z pakietem w /root).
set -euo pipefail
[ "$(id -u)" = 0 ] || { echo "Uruchom jako root."; exit 1; }
SRC=${1:-}
if [ -z "$SRC" ]; then
  SRC=$(ls -t /root/*.zip 2>/dev/null | head -n1 || true)
  [ -n "$SRC" ] || SRC=$(dirname "$(ls -t /root/*/pakiet.json /root/*/*.katalog.json 2>/dev/null | head -n1)" 2>/dev/null || true)
fi
[ -n "$SRC" ] && [ -e "$SRC" ] || { echo "Nie znalazłem w /root pakietu (ZIP albo folder). Wgraj go najpierw (scp)."; exit 1; }
BASE=/var/lib/miasto-nocy
TMP=$BASE/pakiet.tmp
echo "Pakiet: $SRC"
rm -rf "$TMP"; mkdir -p "$TMP"
if [ -d "$SRC" ]; then
  find "$SRC" -maxdepth 2 -type f \( -name pakiet.json -o -name '*.katalog.json' -o -iname '*.jpg' -o -iname '*.jpeg' -o -iname '*.png' -o -iname '*.webp' \) -exec cp -t "$TMP" {} +
else
  # rozpakuj płasko (bez folderów), tylko pliki pakietu i obrazki
  python3 -I - "$SRC" "$TMP" <<'PY'
import sys, zipfile, os, re
z = zipfile.ZipFile(sys.argv[1]); out = sys.argv[2]; n = 0
for i in z.infolist():
    name = os.path.basename(i.filename)
    if i.is_dir() or not re.fullmatch(r'[\w.-]{1,120}', name): continue
    if not (name == 'pakiet.json' or name.endswith('.katalog.json') or re.search(r'\.(jpe?g|png|webp)$', name, re.I)): continue
    with z.open(i) as src, open(os.path.join(out, name), 'wb') as dst: dst.write(src.read()); n += 1
print(f"Rozpakowano {n} plików.")
PY
fi
if [ -f "$TMP/pakiet.json" ]; then
  DEST=$BASE/pakiet-miasta; rm -rf "$DEST"; mv "$TMP" "$DEST"; echo "To mapa miasta → $DEST"
elif ls "$TMP"/*.katalog.json >/dev/null 2>&1; then
  # katalog: dokładamy do folderu (można mieć kilka pakietów); obrazki z tą samą nazwą są nadpisywane
  DEST=$BASE/pakiet-katalog; mkdir -p "$DEST"; cp -f "$TMP"/* "$DEST"/; rm -rf "$TMP"; echo "To pakiet katalogu (Księga) → $DEST"
else
  rm -rf "$TMP"; echo "W pakiecie nie ma ani pakiet.json (mapa), ani pliku *.katalog.json (Księga)."; exit 1
fi
chown -R miasto:miasto "$DEST"; chmod -R go-rwx "$DEST"
systemctl restart miasto-nocy
sleep 2
journalctl -u miasto-nocy -n 40 --no-pager | grep -E 'mapę miasta|do katalogu|Pakiet' || echo "Gotowe. Gry, które już ten pakiet dostały, zostały bez zmian."
