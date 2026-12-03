#!/bin/sh
# Runs inside a docker:dind container: a Linux host with Docker Engine (no Docker Desktop).
# Ollama runs with --network host, so it listens in the host's network namespace exactly like a native install.
set -u
mkdir -p /work && cd /work
cat > compose.yaml <<'EOF'
name: linuxtest
services:
  backend:
    image: node:24.22-bookworm-slim
    extra_hosts:
      - "host.docker.internal:host-gateway"
    command: ["sleep", "infinity"]
  backend-sin-extra-hosts:
    image: node:24.22-bookworm-slim
    command: ["sleep", "infinity"]
EOF
docker compose up -d >/dev/null 2>&1

probe() {
  svc=$1; url=$2
  docker compose exec -T "$svc" node -e '
const u = process.argv[1];
fetch(u + "/api/version", { signal: AbortSignal.timeout(5000) })
  .then((r) => r.text())
  .then((t) => console.log("   ", u, "->", t), (e) => console.log("   ", u, "-> ERROR", e.cause?.code ?? e.name));
' "$url"
}

run_ollama() {
  docker rm -f ollama-host >/dev/null 2>&1
  docker run -d --name ollama-host --network host -e OLLAMA_HOST="$1" ollama/ollama:0.40.19 >/dev/null
  for i in $(seq 1 30); do wget -qO- "http://${2}/api/version" >/dev/null 2>&1 && break; sleep 1; done
  echo "== OLLAMA_HOST=$1 (escucha: $(netstat -ltn 2>/dev/null | grep 11434 | awk '{print $4}' | tr '\n' ' '))"
}

echo "Docker $(docker version --format '{{.Server.Version}} {{.Server.Os}}'), $(docker info --format '{{.OperatingSystem}}'), kernel $(uname -r)"
echo "docker0: $(ip -4 addr show docker0 | awk '/inet/{print $2}')"
echo "host.docker.internal desde backend con extra_hosts: $(docker compose exec -T backend getent hosts host.docker.internal)"
echo "host.docker.internal desde backend sin extra_hosts: $(docker compose exec -T backend-sin-extra-hosts getent hosts host.docker.internal || echo 'no resuelve')"
GW=$(ip -4 addr show docker0 | awk '/inet/{print $2}' | cut -d/ -f1)

run_ollama 127.0.0.1:11434 127.0.0.1:11434
probe backend http://host.docker.internal:11434
probe backend http://localhost:11434
probe backend-sin-extra-hosts http://host.docker.internal:11434

run_ollama 0.0.0.0:11434 127.0.0.1:11434
probe backend http://host.docker.internal:11434
probe backend-sin-extra-hosts http://host.docker.internal:11434

run_ollama "$GW:11434" "$GW:11434"
probe backend http://host.docker.internal:11434
echo "    desde el host por 127.0.0.1: $(wget -qO- http://127.0.0.1:11434/api/version 2>&1 || echo 'ERROR (no escucha en loopback)')"

docker rm -f ollama-host >/dev/null 2>&1
docker compose down >/dev/null 2>&1
