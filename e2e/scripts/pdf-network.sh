#!/bin/sh
# Comprueba desde adentro de los contenedores quién llega a quién (ADR-0007, decisión 3).
# Lo corre stack.sh con el stack levantado.
set -u
cd "$(dirname "$0")/../.."
failed=0

# reaches <servicio> <host> <puerto>: 0 si ese contenedor abre la conexión.
reaches() {
  docker compose exec -T "$1" node -e '
    const [host, port] = process.argv.slice(1);
    const socket = require("node:net").connect({ host, port: Number(port), timeout: 5000 });
    socket.on("connect", () => process.exit(0));
    socket.on("timeout", () => process.exit(1));
    socket.on("error", () => process.exit(1));
  ' "$2" "$3"
}

check() {
  expected="$1" description="$2"
  shift 2
  if "$@"; then actual=yes; else actual=no; fi
  if [ "$actual" = "$expected" ]; then
    echo "ok: $description"
  else
    echo "FAIL: $description"
    failed=1
  fi
}

# El primero también prueba que hay internet: sin él, el segundo pasaría siempre.
check yes 'backend sale a internet (lo necesita el LLM)' reaches backend registry.npmjs.org 443
check no 'pdf no sale a internet' reaches pdf registry.npmjs.org 443
check no 'pdf no sale a internet por IP' reaches pdf 1.1.1.1 443
check yes 'backend llega a pdf' reaches backend pdf 3002
check no 'frontend no llega a pdf' reaches frontend pdf 3002
check no 'pdf no llega a la base' reaches pdf db 5432
check no 'pdf no publica puertos al host' sh -c 'docker compose ps --format "{{.Ports}}" pdf | grep -q -- "->"'

# De punta a punta: el HTML sale de backend y vuelve un PDF.
check yes 'backend recibe un PDF de pdf' docker compose exec -T backend node -e '
  fetch(new URL("/pdf", process.env.PDF_URL), { method: "POST", body: "<!doctype html><p>Hola</p>" })
    .then(async (response) => {
      const pdf = Buffer.from(await response.arrayBuffer());
      process.exit(response.ok && pdf.subarray(0, 5).toString() === "%PDF-" ? 0 : 1);
    }, () => process.exit(1));
'

exit "$failed"
