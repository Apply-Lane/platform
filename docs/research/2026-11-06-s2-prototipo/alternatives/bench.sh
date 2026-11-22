#!/usr/bin/env bash
# Tiempos de render de las alternativas del spike S2 (Typst, @react-pdf/renderer, Gotenberg), en caliente y
# en las mismas condiciones: cada una en su contenedor, con los mismos límites de CPU y memoria, A4, y la
# medición tomada adentro del contenedor (sin el viaje host → Docker Desktop).
#
#   alternatives/bench.sh <dir de fixtures> <out> [N=10]
#   CPUS=2 MEM=2g alternatives/bench.sh …        (límites por contenedor; por defecto 2 CPUs y 2g)
#
# Qué se mide, por CV (los *xss* se saltean), N veces después de un calentamiento:
#   typst     `typst compile` repetido dentro de un contenedor vivo (un `docker exec` con el bucle adentro):
#             cada render paga arrancar el proceso, cargar Geist y leer el JSON, que es como se usa la CLI.
#   reactpdf  renderToBuffer() repetido en un solo proceso de Node (render.mjs --bench).
#   gotenberg POST a /forms/chromium/convert/html con el HTML v2, desde curl dentro del mismo contenedor
#             (time_total de curl). skipNetworkIdleEvent=true explícito (es el default; en false suma ~0,9 s por
#             pedido en esta máquina). Chromium arranca con el contenedor y no se reinicia (--chromium-restart-after=0;
#             el default de 9.9.3 lo reinicia cada 100 conversiones).
# Los datos de entrada se copian al sistema de archivos del contenedor (docker cp) para que el bind mount de
# Docker Desktop no entre en la medición. El código es el que está horneado en las imágenes: reconstruir
# s2-typst y s2-tools-node si cambiaron cv.typ o render.mjs (comandos en sus render.sh).
#
# Salida: <out>/bench/samples.tsv (una fila por render), <out>/bench/summary.tsv (mediana/mín/máx por CV y por
# renderer) y <out>/bench/env.txt (imágenes y máquina). El resumen también va a stdout.
set -euo pipefail
FIX="$(cd "$1" && pwd)"; OUT="$(mkdir -p "$2" && cd "$2" && pwd)"; N="${3:-10}"
LIMITS=(--cpus "${CPUS:-2}" --memory "${MEM:-2g}")
GOTENBERG_IMAGE=gotenberg/gotenberg:9.9.3-chromium
mkdir -p "$OUT/bench"
RAW="$OUT/bench/samples.tsv"; : > "$RAW"

cvs=()
for f in "$FIX"/*.json; do n="$(basename "$f" .json)"; [[ "$n" == *xss* ]] && continue; cvs+=("$n"); done
[ "${#cvs[@]}" -gt 0 ] || { echo "no hay fixtures en $FIX" >&2; exit 1; }

cleanup() { docker rm -f s2-bench-typst s2-bench-gotenberg >/dev/null 2>&1 || true; }
trap cleanup EXIT
cleanup

{
  echo "fecha: $(date -u +%FT%TZ)  N=$N  límites: ${LIMITS[*]}"
  docker info --format 'docker: {{.ServerVersion}}  VM: {{.NCPU}} CPUs, {{.MemTotal}} bytes, {{.Architecture}}'
  for img in s2-typst s2-tools-node "$GOTENBERG_IMAGE"; do docker image inspect "$img" --format "$img {{.Id}}"; done
  echo "cvs: ${cvs[*]}"
} > "$OUT/bench/env.txt"

# ---------- Typst ----------
echo "typst…" >&2
docker run -d --name s2-bench-typst "${LIMITS[@]}" --entrypoint sleep s2-typst infinity >/dev/null
docker exec s2-bench-typst mkdir -p /tmp/in
for cv in "${cvs[@]}"; do docker cp -q "$FIX/$cv.json" "s2-bench-typst:/tmp/in/$cv.json"; done
docker exec -e N="$N" s2-bench-typst sh -c '
  for f in /tmp/in/*.json; do
    cv=$(basename "$f" .json)
    c="typst compile /typst/cv.typ /tmp/out.pdf --root / --font-path /fonts --ignore-system-fonts --ignore-embedded-fonts --input data=$f --input page=A4"
    $c  # calentamiento
    i=1
    while [ "$i" -le "$N" ]; do
      t0=$(date +%s%N); $c; t1=$(date +%s%N)
      awk -v cv="$cv" -v i="$i" -v a="$t0" -v b="$t1" "BEGIN { printf \"typst\t%s\t%d\t%.1f\n\", cv, i, (b - a) / 1e6 }"
      i=$((i + 1))
    done
  done' >> "$RAW"
docker rm -f s2-bench-typst >/dev/null

# ---------- @react-pdf/renderer ----------
echo "react-pdf…" >&2
docker run --rm "${LIMITS[@]}" -v "$FIX:/in:ro" s2-tools-node node /work/alternatives/react-pdf/render.mjs --bench "$N" /in >> "$RAW"

# ---------- Gotenberg ----------
echo "gotenberg…" >&2
# HTML v2 de cada CV con el template del banco (mismas fuentes y tokens que el contenedor `pdf`).
docker run --rm -v "$FIX:/in:ro" -v "$OUT:/out" s2-tools-node node render-all.mjs /in --out /out >/dev/null
docker run -d --name s2-bench-gotenberg "${LIMITS[@]}" "$GOTENBERG_IMAGE" \
  gotenberg --chromium-auto-start=true --chromium-restart-after=0 >/dev/null
docker exec s2-bench-gotenberg mkdir -p /tmp/bench-in
for cv in "${cvs[@]}"; do docker cp -q "$OUT/html/$cv.v2.A4.html" "s2-bench-gotenberg:/tmp/bench-in/$cv.html"; done
for _ in $(seq 1 60); do docker exec s2-bench-gotenberg curl -sf http://127.0.0.1:3000/health >/dev/null 2>&1 && break; sleep 1; done
docker exec -e N="$N" s2-bench-gotenberg sh -c '
  req() {
    curl -sf -o /dev/null -w "%{time_total}" http://127.0.0.1:3000/forms/chromium/convert/html \
      -F "files=@$1;filename=index.html" \
      --form-string preferCssPageSize=true --form-string printBackground=true \
      --form-string nativeTaggedPdf=true --form-string nativeBookmarks=true \
      --form-string marginTop=0 --form-string marginBottom=0 --form-string marginLeft=0 --form-string marginRight=0 \
      --form-string skipNetworkIdleEvent=true
  }
  for h in /tmp/bench-in/*.html; do
    cv=$(basename "$h" .html)
    req "$h" >/dev/null  # calentamiento
    i=1
    while [ "$i" -le "$N" ]; do
      s=$(req "$h")
      awk -v cv="$cv" -v i="$i" -v s="$s" "BEGIN { printf \"gotenberg\t%s\t%d\t%.1f\n\", cv, i, s * 1000 }"
      i=$((i + 1))
    done
  done' >> "$RAW"
docker rm -f s2-bench-gotenberg >/dev/null

# ---------- resumen ----------
stats() {
  sort -t $'\t' -k1,1 -k2,2 -k4,4n | awk -F '\t' '
    function flush() {
      if (!n) return
      med = (n % 2) ? v[(n + 1) / 2] : (v[n / 2] + v[n / 2 + 1]) / 2
      printf "%s\t%s\t%d\t%.1f\t%.1f\t%.1f\n", r, c, n, med, v[1], v[n]
    }
    { k = $1 FS $2; if (k != prev) { flush(); n = 0; prev = k; r = $1; c = $2 } v[++n] = $4 }
    END { flush() }'
}
{
  printf 'renderer\tcv\tn\tmedianMs\tminMs\tmaxMs\n'
  stats < "$RAW"
  awk -F '\t' -v OFS='\t' '{ $2 = "(todos)"; print }' "$RAW" | stats
} > "$OUT/bench/summary.tsv"
column -t -s $'\t' "$OUT/bench/summary.tsv"
