#!/usr/bin/env bash
# Tiempos del contenedor `pdf`. Correr con la máquina quieta (nada más usando Docker).
# Uso: tools/bench-service.sh <html de 1 página> <html de 2 páginas> [imagen, por defecto s2-pdf]
set -euo pipefail
ONE="$1"; TWO="$2"; IMG="${3:-s2-pdf}"; PORT=3094
stats() { sort -n | awk '{a[NR]=$1} END{printf "n=%d mediana=%.0f p95=%.0f mín=%.0f máx=%.0f\n", NR, a[int(NR/2)+1], a[int(NR*0.95)>0?int(NR*0.95):1], a[1], a[NR]}'; }
client_ms() { curl -s -o /dev/null -w '%{time_total}\n' -H 'content-type: text/html' --data-binary "@$1" "127.0.0.1:$PORT/pdf" | awk '{printf "%.0f\n", $1*1000}'; }
server_ms() { curl -s -o /dev/null -D - -H 'content-type: text/html' --data-binary "@$1" "127.0.0.1:$PORT/pdf" | awk -F': ' 'tolower($1)=="x-render-ms"{printf "%.0f\n", $2}'; }
up() { # opciones de docker run…
  docker rm -f s2-bench >/dev/null 2>&1 || true
  local t0; t0=$(python3 -c 'import time;print(time.time())')
  docker run -d --name s2-bench -p "127.0.0.1:$PORT:3002" "$@" "$IMG" >/dev/null
  until curl -sf "127.0.0.1:$PORT/healthz" >/dev/null; do sleep 0.05; done
  python3 -c "import time;print(f'  arranque (docker run → healthz 200): {(time.time()-$t0)*1000:.0f} ms')"
}
mem() { docker stats --no-stream --format '{{.MemUsage}}' s2-bench | cut -d/ -f1; }

echo "Máquina: $(sysctl -n machdep.cpu.brand_string 2>/dev/null || uname -m) · Docker $(docker version --format '{{.Server.Version}}') · VM $(docker info --format '{{.NCPU}} CPU, {{.MemTotal}} B')"

for mode in live launch; do
  echo "MODE=$mode"
  up -e MODE=$mode
  echo "  primer pedido: $(client_ms "$ONE") ms (cliente)"
  for _ in 1 2 3; do client_ms "$ONE" >/dev/null; done
  for f in "$ONE" "$TWO"; do
    printf '  %-28s servidor: ' "$(basename "$f")"; for _ in $(seq 1 30); do server_ms "$f"; done | stats
    printf '  %-28s cliente:  ' "$(basename "$f")"; for _ in $(seq 1 30); do client_ms "$f"; done | stats
  done
  echo "  memoria: $(mem)"
done

echo "Concurrencia (MODE=live, CONCURRENCY=2, 48 pedidos de 1 página, latencia del cliente)"
up -e MODE=live
for _ in 1 2 3; do client_ms "$ONE" >/dev/null; done
for c in 1 4 8; do
  printf '  %d clientes: ' "$c"
  export -f client_ms; export PORT
  seq 1 48 | xargs -P "$c" -I{} bash -c "client_ms '$ONE'" | stats
done

echo "Memoria en 500 exportaciones (MODE=live)"
echo "  después del calentamiento: $(mem)"
for i in $(seq 1 500); do client_ms "$ONE" >/dev/null; [[ $((i % 250)) == 0 ]] && echo "  después de $i: $(mem)"; done
docker rm -f s2-bench >/dev/null
