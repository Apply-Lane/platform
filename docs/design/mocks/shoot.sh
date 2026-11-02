#!/usr/bin/env bash
# Capturas de la galería de mocks con Chrome headless.
#   ./shoot.sh v1      → shots/v1/0-galeria.png, shots/v1/N-seccion.png (una por sección, al alto real)
#                        y shots/v1/pantallas/*.png (cada pantalla a tamaño nativo: 1440 × 994 o 390 × 844)
# shots/ está en .gitignore: se regenera, no se commitea.
set -euo pipefail

V="${1:-v1}"
DIR="$(cd "$(dirname "$0")" && pwd)"
OUT="$DIR/shots/$V"
CHROME="/Applications/Google Chrome.app/Contents/MacOS/Google Chrome"
PROFILE="${TMPDIR:-/tmp}/al-shoot-profile"
FLAGS=(--headless=new --hide-scrollbars --allow-file-access-from-files --virtual-time-budget=15000 --disable-gpu --no-first-run --no-default-browser-check --user-data-dir="$PROFILE" --force-device-scale-factor=1)
URL="file://$DIR/index.html"

mkdir -p "$OUT/pantallas"

measure() { # imprime el alto que la galería escribió en <title> (H=px); 4000 si no lo encuentra
  local h
  h="$("$CHROME" "${FLAGS[@]}" --window-size=1440,1200 --dump-dom "$1" 2>/dev/null | grep -o '<title>H=[0-9]*' | head -1 | sed 's/<title>H=//')"
  echo "${h:-4000}"
}
shot() { # shot <url> <salida.png> <ancho> <alto>
  "$CHROME" "${FLAGS[@]}" --window-size="$3,$4" --screenshot="$2" "$1" >/dev/null 2>&1
  echo "  $(basename "$2")  ${3}×${4}"
}

echo "Galería completa"
H="$(measure "$URL?full=1&measure=1")"
shot "$URL?full=1" "$OUT/0-galeria.png" 1440 "$H"

n=1
for s in $(grep -o 'id="s-[a-z-]*"' "$DIR/index.html" | sed 's/id="s-//;s/"//'); do
  H="$(measure "$URL?s=$s&bare=1&full=1&measure=1")"
  shot "$URL?s=$s&bare=1&full=1" "$OUT/$n-$s.png" 1440 "$H"
  n=$((n+1))
done

echo "Pantallas a tamaño nativo"
grep -h -E '^\s*[dm]\|' "$DIR/index.html" | sed 's/^[[:space:]]*//' | while IFS='|' read -r kind src rest; do
  name="$(echo "$src" | sed 's/\.html//; s/[?&=]/_/g')"
  if [ "$kind" = "m" ]; then
    # Chrome no acepta ventanas de 390 px: el phone se captura dentro de un iframe de 390 × 844
    printf '<!doctype html><html><head><meta charset="utf-8"></head><body style="margin:0;background:#181818"><iframe src="file://%s/%s" style="width:390px;height:844px;border:0;display:block"></iframe></body></html>' "$DIR" "$src" > "$OUT/_phone.html"
    shot "file://$OUT/_phone.html" "$OUT/pantallas/$name.png" 390 844
  else shot "file://$DIR/$src" "$OUT/pantallas/$name.png" 1440 994; fi
done

echo "Listo: $OUT"
