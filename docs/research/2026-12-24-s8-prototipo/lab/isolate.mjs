// node isolate.mjs <inline|worker|child|child-limited> <librería> <archivo> [segundos]
// Hace de back: atiende un reloj cada 10 ms mientras lee un archivo de la forma pedida, y dice cómo quedó.
import { spawn } from 'node:child_process';
import { readFile } from 'node:fs/promises';
import { setTimeout as sleep } from 'node:timers/promises';
import { Worker } from 'node:worker_threads';
import { readers } from './readers.mjs';

const [mode, library, file, seconds = '5'] = process.argv.slice(2);
const HEAP_MB = 256;
const script = new URL('./extract.mjs', import.meta.url).pathname;

let last = performance.now();
let frozenMs = 0;
setInterval(() => {
  frozenMs = Math.max(frozenMs, performance.now() - last - 10);
  last = performance.now();
}, 10).unref();

const modes = {
  async inline() {
    const pages = await readers[library](await readFile(file));
    return { ended: 'ok', chars: pages.join('').length };
  },
  worker(signal) {
    const worker = new Worker(script, {
      argv: [library, file],
      env: {},
      stdout: true,
      stderr: true,
      resourceLimits: { maxOldGenerationSizeMb: HEAP_MB },
    });
    signal.addEventListener('abort', () => worker.terminate());
    return finished(worker);
  },
  child: (signal) => finished(node([], signal)),
  // El modelo de permisos y un tope de datos del sistema operativo, que sí cuenta la memoria de WASM y los buffers.
  'child-limited': (signal) =>
    finished(node(['--permission', '--allow-fs-read=/lab/', `--allow-fs-read=${file}`], signal, 400_000)),
};

function node(flags, signal, dataKb) {
  const args = [`--max-old-space-size=${HEAP_MB}`, ...flags, script, library, file];
  const child = dataKb
    ? spawn('sh', ['-c', `ulimit -d ${dataKb}; exec "$0" "$@"`, process.execPath, ...args], { env: {} })
    : spawn(process.execPath, args, { env: {} });
  signal.addEventListener('abort', () => child.kill('SIGKILL'));
  return child;
}

async function finished(running) {
  let out = '';
  let err = '';
  running.stdout.on('data', (chunk) => (out += chunk));
  running.stderr.on('data', (chunk) => (err += chunk));
  let error;
  running.on('error', (cause) => (error = cause));
  const [code, killedBy] = await new Promise((resolve) => running.on('exit', (...args) => resolve(args)));
  await sleep(20);
  if (code === 0) return { ended: 'ok', chars: JSON.parse(out).pages.join('').length };
  return { ended: `code=${code} signal=${killedBy ?? '-'} ${error?.code ?? ''}`, error: err.match(/FATAL[^\n]*|\w*Error[^\n]*/)?.[0]?.slice(0, 90) };
}

const abort = new AbortController();
const started = performance.now();
let cut = false;
const limit = sleep(Number(seconds) * 1000, { ended: 'time limit' }).then((value) => {
  cut = true;
  abort.abort();
  return value;
});
const result = await Promise.race([modes[mode](abort.signal), limit]).catch((error) => ({ ended: `threw ${error.name} ${error.code ?? ''}` }));
const ms = Math.round(performance.now() - started);
await sleep(200);
const memory = Number(await readFile('/sys/fs/cgroup/memory.peak', 'utf8').catch(() => 0));
console.log(
  JSON.stringify({ mode, library, file: file.split('/').at(-1), ...result, cut, ms, frozenMs: Math.round(frozenMs),
    hostRssMb: Math.round(process.memoryUsage.rss() / 1048576), containerPeakMb: Math.round(memory / 1048576) }),
);
process.exit(0);
