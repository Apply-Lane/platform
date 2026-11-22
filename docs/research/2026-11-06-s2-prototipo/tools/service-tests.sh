#!/usr/bin/env bash
# Pruebas de robustez del contenedor `pdf` (no miden tiempos; eso lo hace tools/bench-service.sh).
# Uso: tools/service-tests.sh <html de prueba> [imagen, por defecto s2-pdf:amd64]
set -uo pipefail
HTML="$1"; IMG="${2:-s2-pdf:amd64}"
NET=s2-test-net; INTERNAL=s2-test-internal
pass() { printf '  OK    %s\n' "$*"; }
fail() { printf '  FALLA %s\n' "$*"; }
start() { # nombre, [opciones de docker run...] [-- comando]
  local name="$1"; shift
  local opts=() cmd=()
  while (($#)); do [[ "$1" == -- ]] && { shift; cmd=("$@"); break; }; opts+=("$1"); shift; done
  docker rm -f "$name" >/dev/null 2>&1
  docker run -d --name "$name" ${opts[@]+"${opts[@]}"} "$IMG" ${cmd[@]+"${cmd[@]}"} >/dev/null
  for _ in $(seq 1 40); do docker exec "$name" node -e "fetch('http://127.0.0.1:3002/healthz').then(r=>process.exit(r.ok?0:1),()=>process.exit(1))" 2>/dev/null && return 0; sleep 0.5; done
  echo "  no arrancó $name:"; docker logs "$name" 2>&1 | tail -5; return 1
}
post() { # contenedor, archivo → código HTTP (desde dentro del contenedor, sin publicar puertos)
  docker cp "$2" "$1:/tmp/in.html" >/dev/null
  docker exec "$1" node -e "
    const fs=require('fs');fetch('http://127.0.0.1:3002/pdf',{method:'POST',headers:{'content-type':'text/html'},body:fs.readFileSync('/tmp/in.html')})
    .then(async r=>{const b=Buffer.from(await r.arrayBuffer());console.log(r.status, r.headers.get('x-blocked-requests')??'-', b.subarray(0,5).toString())})
    .catch(e=>console.log('ERR',e.message))"
}
# La imagen slim no trae procps: se lee /proc.
zombies() { docker exec "$1" sh -c 'grep -l "^State:[[:space:]]*Z" /proc/[0-9]*/status 2>/dev/null | wc -l'; }
chrome_pids() { docker exec "$1" sh -c 'for p in /proc/[0-9]*; do grep -q chrome-headless-shell "$p/cmdline" 2>/dev/null && echo "${p#/proc/}"; done | sort -n'; }
kill_chrome_all() { docker exec "$1" sh -c "kill -9 $(chrome_pids "$1" | tr '\n' ' ') 2>/dev/null"; }
kill_chrome_main() { local pid; pid="$(chrome_pids "$1" | head -n1)"; [[ -n "$pid" ]] && docker exec "$1" kill -9 "$pid"; }

docker network create "$NET" >/dev/null 2>&1
docker network create --internal "$INTERNAL" >/dev/null 2>&1
TMP="$(mktemp -d)"

echo "1. Límite de tamaño (MAX_BODY=2 MB)"
start s2-t1 || exit 1
head -c 3000000 /dev/zero | tr '\0' 'a' > "$TMP/big.html"
r="$(post s2-t1 "$TMP/big.html")"; [[ "$r" == 413* ]] && pass "3 MB → $r" || fail "3 MB → $r"
r="$(post s2-t1 "$HTML")"; [[ "$r" == 200*%PDF* ]] && pass "HTML normal → $r" || fail "HTML normal → $r"

echo "2. Recuperación si Chrome muere"
kill_chrome_all s2-t1; sleep 1
r="$(post s2-t1 "$HTML")"; [[ "$r" == 200*%PDF* ]] && pass "después de matar Chrome → $r" || fail "después de matar Chrome → $r"

echo "3. Zombis: PID 1 = tini contra PID 1 = node (5 caídas de Chrome)"
start s2-t3a || exit 1                                   # con tini (ENTRYPOINT de la imagen)
start s2-t3b --entrypoint node -- server.mjs || exit 1   # sin init: node es PID 1
for c in s2-t3a s2-t3b; do
  for _ in 1 2 3 4 5; do post "$c" "$HTML" >/dev/null; kill_chrome_main "$c"; sleep 0.5; done
  post "$c" "$HTML" >/dev/null; sleep 1
  echo "  $c: zombis = $(zombies "$c")"
done
docker exec s2-t3b sh -c 'cat /proc/1/cmdline | tr "\0" " "'; echo

echo "4. Timeout (TIMEOUT_MS=1)"
start s2-t4 -e TIMEOUT_MS=1 || exit 1
r="$(post s2-t4 "$HTML")"; [[ "$r" == 504* ]] && pass "→ $r" || fail "→ $r"
docker exec s2-t4 node -e "fetch('http://127.0.0.1:3002/healthz').then(r=>console.log('  healthz después del timeout:',r.status))"

echo "5. Pedidos de red bloqueados (canario en la misma red)"
docker rm -f s2-canary >/dev/null 2>&1
docker run -d --name s2-canary --network "$NET" python:3.13-slim python -u -m http.server 8080 >/dev/null
start s2-t5 --network "$NET" || exit 1
sleep 1
cat > "$TMP/net.html" <<'EOF'
<!doctype html><html><head><meta charset="utf-8">
<link rel="stylesheet" href="http://s2-canary:8080/style.css">
<style>@import url("http://s2-canary:8080/import.css"); @font-face{font-family:x;src:url(http://s2-canary:8080/font.woff2)} body{font-family:x;background:url(http://s2-canary:8080/bg.png)}</style>
<script>fetch("http://s2-canary:8080/script-fetch")</script></head>
<body><img src="http://s2-canary:8080/img.png"><iframe src="http://s2-canary:8080/frame.html"></iframe><p>canario</p></body></html>
EOF
r="$(post s2-t5 "$TMP/net.html")"; echo "  respuesta: $r (código, pedidos bloqueados, cabecera)"
hits="$(docker logs s2-canary 2>&1 | grep -c '"GET ')"
[[ "$hits" == 0 ]] && pass "el canario recibió 0 pedidos" || fail "el canario recibió $hits pedidos: $(docker logs s2-canary 2>&1 | grep -o 'GET [^ ]*' | tr '\n' ' ')"

echo "6. Red interna sin salida (Compose: networks.pdf.internal: true)"
start s2-t6 --network "$INTERNAL" || exit 1
docker exec s2-t6 node -e "fetch('https://example.com',{signal:AbortSignal.timeout(4000)}).then(r=>console.log('  FALLA salió a internet:',r.status),e=>console.log('  OK    sin salida a internet:',e.cause?.code??e.name))"

echo "7. Sandbox de Chrome"
for opts in "" "--cap-add SYS_ADMIN" "--security-opt seccomp=unconfined"; do
  name=s2-t7
  # shellcheck disable=SC2086
  if start "$name" -e SANDBOX=1 $opts >/dev/null 2>&1; then r="$(post "$name" "$HTML")"; else r="no arranca"; fi
  printf '  SANDBOX=1 %-36s → %s\n' "${opts:-(permisos por defecto)}" "$r"
  [[ "$r" != 200* ]] && docker logs "$name" 2>&1 | grep -m1 -i -E 'sandbox|namespace|error' | cut -c1-160 | sed 's/^/        /'
done

docker rm -f s2-t1 s2-t3a s2-t3b s2-t4 s2-t5 s2-t6 s2-t7 s2-canary >/dev/null 2>&1
docker network rm "$NET" "$INTERNAL" >/dev/null 2>&1
rm -rf "$TMP"
