#!/usr/bin/env bash
# shared_container.sh <carpeta de los CVs>: el lector como proceso hijo adentro del contenedor `pdf`, junto a Chrome.
# Exporta un PDF tras otro mientras el hijo lee un archivo, y compara los tiempos con los de no leer nada.
set -euo pipefail
here=$(cd "$(dirname "$0")" && pwd)
out=$1
docker volume create al-s8-files >/dev/null
trap 'docker rm -f al-s8-shared >/dev/null 2>&1; docker volume rm al-s8-files >/dev/null' EXIT
# Las dependencias del lector y los archivos maliciosos pasan por un volumen: no tocan la Mac.
docker run --rm --user 0 --network none --memory 512m --pids-limit 128 -v al-s8-files:/files -v "$here":/lab/src:ro al-s8-lab sh -c '
  python src/hostile.py pdf 1 --generate && mkdir -p /files/lab/node_modules /files/lab/src && cp -r /tmp/hostile /files/ &&
  for name in pdfjs-dist saxes xmlchars yauzl pend; do cp -r node_modules/$name /files/lab/node_modules/; done && chmod -R a+rX /files'
docker run -d --rm --name al-s8-shared --network none --memory 1g --memory-swap 1g --cap-drop ALL \
  --security-opt no-new-privileges -v al-s8-files:/files:ro -v "$here":/files/lab/src:ro -v "$out":/out:ro al-s8-chrome >/dev/null
until docker exec al-s8-shared node -e "fetch('http://localhost:3002/health').then(r=>process.exit(r.ok?0:1),()=>process.exit(1))"; do sleep 0.5; done
docker exec -i al-s8-shared node --input-type=module - <<'JS'
import { spawn } from 'node:child_process';
import { readFile } from 'node:fs/promises';
const page = await readFile('/out/01-single-column.html');
const peak = async () => Math.round(Number(await readFile('/sys/fs/cgroup/memory.current', 'utf8')) / 1048576);
const read = (file) =>
  new Promise((resolve) => {
    const started = performance.now();
    const child = spawn('sh', ['-c', 'ulimit -d 400000; exec "$0" "$@"', process.execPath, '--max-old-space-size=256',
      '--permission', '--allow-fs-read=/files/', '--allow-fs-read=/out/', '/files/lab/src/extract.mjs', 'pdfjs', file], { env: {}, stdio: 'ignore' });
    const timer = setTimeout(() => child.kill('SIGKILL'), 10_000);
    child.on('exit', (code, signal) => {
      clearTimeout(timer);
      resolve(`lectura: código ${code} señal ${signal ?? '-'} en ${Math.round(performance.now() - started)} ms`);
    });
  });
async function exports(until) {
  const times = [];
  let failed = 0;
  let memory = 0;
  let done = false;
  const reading = until().then((value) => ((done = true), value));
  while (!done || times.length < 20) {
    const started = performance.now();
    const response = await fetch('http://localhost:3002/pdf', { method: 'POST', headers: { 'content-type': 'text/html' }, body: page });
    await response.arrayBuffer();
    if (!response.ok) failed++;
    times.push(performance.now() - started);
    memory = Math.max(memory, await peak());
  }
  times.sort((a, b) => a - b);
  return `${await reading}; ${times.length} exportaciones, ${failed} fallidas, mediana ${Math.round(times[times.length >> 1])} ms, máx. ${Math.round(times.at(-1))} ms, memoria ${memory} MB`;
}
await exports(async () => '');
console.log('sin leer |', await exports(async () => ''));
for (const file of ['/out/01-single-column.pdf', ...['forms-exponential', 'bomb-2m-texts', 'bomb-1gb-of-spaces', 'pages-5000'].map((f) => `/files/hostile/${f}.pdf`)])
  console.log(file.split('/').at(-1), '|', await exports(() => read(file)));
JS
