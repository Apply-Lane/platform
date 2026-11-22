// Contenedor `pdf` del spike S2 (#8). Prototipo descartable: no es código de producto.
// POST /pdf con el HTML del CV (text/html) → application/pdf.  GET /healthz → 200 si puede imprimir.
//
// Variables:
//   MODE=live|launch      live: un navegador vivo, un contexto por pedido. launch: un navegador por pedido.
//   CONCURRENCY=2         impresiones simultáneas; el resto espera en cola.
//   QUEUE_MAX=16          pedidos en espera; más allá, 503.
//   TIMEOUT_MS=15000      tope por pedido (cola excluida); al vencer, 504 y se descarta el contexto.
//   MAX_BODY=2000000      bytes de HTML; más, 413.
//   SANDBOX=0|1           1: Chrome con su sandbox (necesita permisos extra en Docker); 0: --no-sandbox.
import { createServer } from "node:http";
import { readFileSync } from "node:fs";
import puppeteer from "puppeteer-core";

const env = (k, d) => process.env[k] ?? d;
const MODE = env("MODE", "live");
const CONCURRENCY = Number(env("CONCURRENCY", 2));
const QUEUE_MAX = Number(env("QUEUE_MAX", 16));
const TIMEOUT_MS = Number(env("TIMEOUT_MS", 15000));
const MAX_BODY = Number(env("MAX_BODY", 2_000_000));
const SANDBOX = env("SANDBOX", "0") === "1";
const PORT = Number(env("PORT", 3002));
const CHROME_PATH = env("CHROME_PATH", readFileSync("/app/chrome-path", "utf8").trim());

const launchOptions = {
  executablePath: CHROME_PATH,
  headless: "shell",
  args: [...(SANDBOX ? [] : ["--no-sandbox"]), "--disable-dev-shm-usage", "--disable-gpu", "--no-first-run",
         "--disable-extensions", "--disable-background-networking", "--disable-component-update", "--disable-sync",
         "--metrics-recording-only", "--mute-audio", "--font-render-hinting=none"],
};

let browserPromise = null;
function getBrowser() {
  if (!browserPromise) {
    browserPromise = puppeteer.launch(launchOptions).then((b) => {
      b.on("disconnected", () => { browserPromise = null; log("navegador desconectado; se relanza en el próximo pedido"); });
      return b;
    }).catch((err) => { browserPromise = null; throw err; });
  }
  return browserPromise;
}

// Semáforo con cola acotada.
let active = 0;
const waiting = [];
function acquire() {
  if (active < CONCURRENCY) { active++; return Promise.resolve(); }
  if (waiting.length >= QUEUE_MAX) return Promise.reject(Object.assign(new Error("cola llena"), { status: 503 }));
  return new Promise((resolve) => waiting.push(resolve));
}
function release() {
  const next = waiting.shift();
  if (next) next(); else active--;
}

function withTimeout(promise, ms, onTimeout) {
  let t;
  return Promise.race([
    promise.finally(() => clearTimeout(t)),
    new Promise((_, reject) => { t = setTimeout(() => { onTimeout?.(); reject(Object.assign(new Error("timeout"), { status: 504 })); }, ms); }),
  ]);
}

async function render(html) {
  const t0 = performance.now();
  const browser = MODE === "launch" ? await puppeteer.launch(launchOptions) : await getBrowser();
  const tLaunch = performance.now();
  const context = MODE === "launch" ? null : await browser.createBrowserContext();
  const page = await (context ?? browser).newPage();
  let blocked = 0;
  const cleanup = async () => {
    await page.close().catch(() => {});
    if (context) await context.close().catch(() => {});
    if (MODE === "launch") await browser.close().catch(() => {});
  };
  try {
    return await withTimeout((async () => {
      await page.setJavaScriptEnabled(false);
      await page.setRequestInterception(true);
      page.on("request", (req) => {
        const url = req.url();
        if (url.startsWith("data:") || url === "about:blank") return req.continue();
        blocked++;
        return req.abort("blockedbyclient");
      });
      await page.setContent(html, { waitUntil: "load", timeout: TIMEOUT_MS });
      const pdf = await page.pdf({ printBackground: true, preferCSSPageSize: true, tagged: true, outline: true, waitForFonts: true, timeout: TIMEOUT_MS });
      return { pdf, blocked, launchMs: tLaunch - t0, totalMs: performance.now() - t0 };
    })(), TIMEOUT_MS, () => { cleanup(); });
  } finally {
    await cleanup();
  }
}

function readBody(req) {
  return new Promise((resolve, reject) => {
    const declared = Number(req.headers["content-length"] ?? 0);
    if (declared > MAX_BODY) return reject(Object.assign(new Error("HTML demasiado grande"), { status: 413 }));
    const chunks = [];
    let size = 0;
    req.on("data", (c) => {
      size += c.length;
      if (size > MAX_BODY) { reject(Object.assign(new Error("HTML demasiado grande"), { status: 413 })); req.destroy(); return; }
      chunks.push(c);
    });
    req.on("end", () => resolve(Buffer.concat(chunks).toString("utf8")));
    req.on("error", reject);
  });
}

function log(msg) { process.stdout.write(`[pdf] ${new Date().toISOString()} ${msg}\n`); }

const server = createServer(async (req, res) => {
  try {
    if (req.method === "GET" && req.url === "/healthz") {
      if (MODE === "launch") { res.writeHead(200).end("ok"); return; }
      const b = await withTimeout(getBrowser(), 5000);
      await b.version();
      res.writeHead(200).end("ok");
      return;
    }
    if (req.method !== "POST" || req.url !== "/pdf") { res.writeHead(404).end(); return; }
    const html = await readBody(req);
    await acquire();
    let result;
    try { result = await render(html); } finally { release(); }
    res.writeHead(200, {
      "content-type": "application/pdf",
      "x-render-ms": result.totalMs.toFixed(1),
      "x-launch-ms": result.launchMs.toFixed(1),
      "x-blocked-requests": String(result.blocked),
    }).end(result.pdf);
  } catch (err) {
    const status = err.status ?? 500;
    if (status === 500) log(`error: ${err.stack ?? err}`);
    if (!res.headersSent) res.writeHead(status, { "content-type": "text/plain; charset=utf-8" }).end(err.message);
  }
});

server.listen(PORT, () => log(`escuchando en :${PORT} (MODE=${MODE}, CONCURRENCY=${CONCURRENCY}, SANDBOX=${SANDBOX ? 1 : 0})`));
for (const sig of ["SIGTERM", "SIGINT"]) {
  process.on(sig, async () => {
    server.close();
    if (browserPromise) (await browserPromise.catch(() => null))?.close();
    process.exit(0);
  });
}
