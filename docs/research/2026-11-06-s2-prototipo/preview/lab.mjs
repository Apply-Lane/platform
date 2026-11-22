// Laboratorio de la vista previa del spike S2, con Playwright en Chromium, Firefox y WebKit.
//   node lab.mjs lines    <dir>   → ¿cada motor corta las líneas igual que el PDF? (html/*.html contra pdf/*.pdf.lines.json)
//   node lab.mjs breaks   <dir>   → ¿el front puede predecir los saltos de página del PDF?
//   node lab.mjs update   <dir>   → srcdoc completo contra cáscara + parche del cuerpo: tiempo, scroll, bytes
//   node lab.mjs security <dir>   → contenido hostil contra escape, sandbox y CSP
//   node lab.mjs transport <dir>  → ida y vuelta navegador → «Next» → «back» por cada cambio, HTML completo contra solo el cuerpo
import { readFileSync, readdirSync, existsSync, writeFileSync } from "node:fs";
import { createServer, request as httpRequest } from "node:http";
import { join } from "node:path";
import { chromium, firefox, webkit } from "playwright";
import { renderCvHtml, renderCvHead, renderCvBody } from "../template/render-cv-html.mjs";

const [mode, dir] = process.argv.slice(2);
// «chromium-sin-hinting» usa el mismo flag que el contenedor `pdf`. En Linux el hinting cambia el ancho
// de los glifos y con eso los cortes de línea; en macOS Chrome no aplica hinting.
const ENGINES = {
  chromium: { type: chromium, args: [] },
  "chromium-sin-hinting": { type: chromium, args: ["--font-render-hinting=none"] },
  firefox: { type: firefox, args: [] },
  webkit: { type: webkit, args: [] },
  // Google Chrome instalado en la máquina (fuera de Docker): la vista previa real de quien use macOS o Windows.
  "chrome-del-sistema": { type: chromium, args: [], channel: "chrome" },
};
// LAB_ENGINES=chrome-del-sistema,webkit elige motores; por defecto, los de Playwright (sin el Chrome del sistema).
const SELECTED = (process.env.LAB_ENGINES ?? "chromium,chromium-sin-hinting,firefox,webkit").split(",").map((x) => x.trim());
for (const e of SELECTED) if (!ENGINES[e]) throw new Error(`motor desconocido: ${e}`);
const inPage = readFileSync(new URL("./in-page.js", import.meta.url), "utf8");
const PX_PER_PT = 96 / 72;
const CONTENT_H = { A4: ((297 - 32) / 25.4) * 96, Letter: ((279.4 - 32) / 25.4) * 96 };
const norm = (s) => s.replace(/^[•◦▪]\s*/, "").replace(/\s+/g, " ").trim().toLowerCase(); // los h2 llevan text-transform: uppercase
const median = (a) => { const s = [...a].sort((x, y) => x - y); return s.length ? s[s.length >> 1] : NaN; };
const out = [];
const log = (o) => { out.push(o); console.log(JSON.stringify(o)); };

async function withBrowsers(fn) {
  for (const name of SELECTED) {
    const { type, args, channel } = ENGINES[name];
    const browser = await type.launch({ args, ...(channel ? { channel } : {}) });
    try { await fn(name, browser); } finally { await browser.close(); }
  }
}

async function openCv(browser, html, width = 794) {
  const page = await browser.newPage({ viewport: { width, height: 1123 }, bypassCSP: true }); // solo para medir: la CSP del template bloquea el script de medición
  await page.setContent(html, { waitUntil: "load" });
  await page.evaluate(() => document.fonts.ready);
  await page.addScriptTag({ content: inPage });
  return page;
}

function pdfLinesMerged(pdfPage) {
  // Une las líneas que pdftotext separa en la misma altura (viñeta + texto) y saca la viñeta.
  const lines = [];
  for (const l of pdfPage.lines) {
    const last = lines.at(-1);
    if (last && Math.abs(last.y - l.y) <= 1.5) last.text = `${last.text} ${l.text}`;
    else lines.push({ y: l.y, text: l.text });
  }
  return lines.map((l) => ({ y: l.y, text: norm(l.text) })).filter((l) => l.text);
}

if (mode === "lines") {
  const files = readdirSync(join(dir, "html")).filter((f) => /\.v2\.(A4|Letter)(\.pretty)?\.html$/.test(f) && !f.startsWith("sweep-"));
  await withBrowsers(async (engine, browser) => {
    for (const f of files) {
      const base = f.replace(/\.html$/, "");
      const linesFile = join(dir, "pdf", `${base}.pdf.lines.json`);
      if (!existsSync(linesFile)) continue;
      const pdf = JSON.parse(readFileSync(linesFile, "utf8"));
      const pageSize = base.includes("Letter") ? "Letter" : "A4";
      const page = await openCv(browser, readFileSync(join(dir, "html", f), "utf8"));
      const prev = (await page.evaluate(() => previewLines())).map((l) => ({ y: l.y / PX_PER_PT, text: norm(l.text) }));
      await page.close();
      const pdf1 = pdfLinesMerged(pdf.pages[0]);
      const margin = 16 * 72 / 25.4;
      const page1Bottom = pdf1.at(-1).y + 1;
      const prev1 = prev.filter((l) => l.y <= page1Bottom + 2);
      // Se compara por contenido, no por índice: una línea partida distinto no desplaza a las demás.
      const pdfByText = new Map(pdf1.map((l) => [l.text, l]));
      let same = 0; const dys = []; const firstDiff = [];
      for (const l of prev1) {
        const m = pdfByText.get(l.text);
        if (m) { same++; dys.push(m.y - l.y); }
        else if (firstDiff.length < 2) firstDiff.push({ preview: l.text.slice(0, 70) });
      }
      log({ test: "lines", engine, file: base, pageSize, pdfLines: pdf1.length, previewLines: prev1.length, identical: same,
        dyMedianPt: +median(dys).toFixed(2), dyMaxPt: +Math.max(...dys.map(Math.abs)).toFixed(2), margin: +margin.toFixed(1), firstDiff });
    }
  });
}

if (mode === "breaks") {
  const files = readdirSync(join(dir, "html")).filter((f) => /\.v2\.(A4|Letter)\.html$/.test(f));
  await withBrowsers(async (engine, browser) => {
    for (const f of files) {
      const base = f.replace(/\.html$/, "");
      const linesFile = join(dir, "pdf", `${base}.pdf.lines.json`);
      if (!existsSync(linesFile)) continue;
      const pdf = JSON.parse(readFileSync(linesFile, "utf8"));
      const actual = pdf.pages.slice(1).map((p) => pdfLinesMerged(p)[0]?.text.split(" ").slice(0, 6).join(" ") ?? "");
      const pageSize = base.includes("Letter") ? "Letter" : "A4";
      const page = await openCv(browser, readFileSync(join(dir, "html", f), "utf8"));
      const predicted = (await page.evaluate((h) => predictPageBreaks(h), CONTENT_H[pageSize])).map(norm);
      await page.close();
      const ok = predicted.length === actual.length && predicted.every((p, i) => p === actual[i]);
      log({ test: "breaks", engine, file: base, pages: pdf.pages.length, ok, actual, predicted });
    }
  });
}

// Página «de la app» servida desde un origen propio, como el front de Next. El CV va en un iframe.
const APP = "http://app.test/";
const appHtml = `<!doctype html><html><head><meta charset="utf-8"><title>app</title></head>
<body style="margin:0"><div id="col" style="width:560px;height:800px;overflow:hidden">
<iframe id="cv" style="width:794px;height:1123px;border:0;transform:scale(${560 / 794});transform-origin:0 0"></iframe></div></body></html>`;

async function appPage(browser) {
  const ctx = await browser.newContext();
  const requests = [];
  await ctx.route("**/*", (route) => {
    const url = route.request().url();
    if (url === APP) return route.fulfill({ contentType: "text/html", body: appHtml });
    requests.push(url);
    return route.abort();
  });
  const page = await ctx.newPage();
  await page.goto(APP);
  return { page, ctx, requests };
}

if (mode === "update") {
  const cvs = readdirSync(dir).filter((f) => f.endsWith(".json") && !f.includes("xss"));
  const fonts = JSON.parse(readFileSync(join(process.env.FONTS_JSON), "utf8"));
  await withBrowsers(async (engine, browser) => {
    for (const f of cvs) {
      const cv = JSON.parse(readFileSync(join(dir, f), "utf8"));
      const opts = { variant: "v2", fonts };
      for (const strategy of ["srcdoc-completo", "cascara-y-parche"]) {
        const { page, ctx } = await appPage(browser);
        const sandbox = strategy === "srcdoc-completo" ? null : "allow-same-origin";
        await page.evaluate((s) => { const i = document.getElementById("cv"); if (s !== null) i.setAttribute("sandbox", s); }, sandbox);
        // Primera carga.
        const first = strategy === "srcdoc-completo" ? renderCvHtml(cv, opts)
          : `<!doctype html><html lang="${cv.meta.lang}"><head>${renderCvHead(cv, opts)}</head><body>${renderCvBody(cv, opts)}</body></html>`;
        await page.evaluate((html) => new Promise((res) => { const i = document.getElementById("cv"); i.onload = () => i.contentDocument.fonts.ready.then(res); i.srcdoc = html; }), first);
        const times = []; const bytes = []; let scrollKept = 0; let scrollable = 0;
        for (let k = 0; k < 20; k++) {
          const edited = structuredClone(cv);
          edited.content.summary.text += ` edición ${k}`;
          const payload = strategy === "srcdoc-completo" ? renderCvHtml(edited, opts) : renderCvBody(edited, opts);
          bytes.push(Buffer.byteLength(payload));
          const r = await page.evaluate(([s, html]) => new Promise((res) => {
            const i = document.getElementById("cv");
            i.contentWindow.scrollTo(0, 300);
            const before = i.contentWindow.scrollY;
            const t0 = performance.now();
            const done = () => requestAnimationFrame(() => requestAnimationFrame(() => res({ ms: performance.now() - t0, before, after: i.contentWindow.scrollY })));
            if (s === "srcdoc-completo") { i.onload = () => i.contentDocument.fonts.ready.then(done); i.srcdoc = html; }
            else { i.contentDocument.body.innerHTML = html; done(); }
          }), [strategy, payload]);
          times.push(r.ms);
          if (r.before > 0) { scrollable++; if (Math.abs(r.after - r.before) < 1) scrollKept++; }
        }
        log({ test: "update", engine, cv: f.replace(".json", ""), strategy, sandbox, medianMs: +median(times).toFixed(1), maxMs: +Math.max(...times).toFixed(1),
          payloadKB: +(median(bytes) / 1024).toFixed(1), scrollKept: scrollable ? `${scrollKept}/${scrollable}` : "no aplica (entra sin scroll)" });
        await ctx.close();
      }
    }
  });
}

if (mode === "security") {
  const cv = JSON.parse(readFileSync(join(dir, "sintetico-xss.json"), "utf8"));
  const configs = [
    { name: "sin escape, sin sandbox, sin CSP (riesgo)", escape: false, sandbox: null, csp: false },
    { name: "sin escape, sandbox sin scripts", escape: false, sandbox: "allow-same-origin", csp: false },
    { name: "sin escape, CSP", escape: false, sandbox: null, csp: true },
    { name: "escape, sin sandbox, sin CSP", escape: true, sandbox: null, csp: false },
    { name: "escape + sandbox sin scripts + CSP (propuesta)", escape: true, sandbox: "allow-same-origin", csp: true },
    { name: "sin escape, parche del cuerpo con innerHTML, sandbox sin scripts", escape: false, sandbox: "allow-same-origin", csp: false, patch: true },
    { name: "sin escape, sandbox con scripts y mismo origen (mal configurado)", escape: false, sandbox: "allow-scripts allow-same-origin", csp: false },
    { name: "escape + sandbox sin scripts + CSP, con parche del cuerpo (propuesta)", escape: true, sandbox: "allow-same-origin", csp: true, patch: true },
  ];
  await withBrowsers(async (engine, browser) => {
    for (const c of configs) {
      const { page, ctx, requests } = await appPage(browser);
      const opts = { variant: "v2", unsafeNoEscape: !c.escape, csp: c.csp };
      const html = renderCvHtml(cv, opts);
      await page.evaluate(([html, sandbox, patch, body]) => new Promise((res) => {
        const i = document.getElementById("cv");
        if (sandbox !== null) i.setAttribute("sandbox", sandbox);
        i.onload = () => {
          if (patch) { i.contentDocument.body.innerHTML = body; }
          setTimeout(res, 800);
        };
        i.srcdoc = patch ? html.replace(/<body>[\s\S]*<\/body>/, "<body></body>") : html;
      }), [html, c.sandbox, !!c.patch, renderCvBody(cv, opts)]);
      // Hacer click en el link javascript: si quedó como href.
      const jsLinks = await page.evaluate(() => { try { return [...document.getElementById("cv").contentDocument.querySelectorAll('a[href^="javascript:"]')].length; } catch { return "sin acceso"; } });
      if (jsLinks > 0) await page.frameLocator("#cv").locator('a[href^="javascript:"]').first().click({ timeout: 2000 }).catch(() => {});
      await page.waitForTimeout(300);
      const pwned = await page.evaluate(() => window.__pwned ?? []);
      log({ test: "security", engine, config: c.name, pwned, jsLinks, externalRequests: requests.filter((u) => !u.startsWith("data:")).length });
      await ctx.close();
    }
  });
}

if (mode === "transport") {
  // Imita el camino de ADR-0004: el navegador no llama al back; habla con el servidor de Next, que llama al back.
  // Todo en localhost dentro del contenedor: es una cota inferior (sin red de Compose, sin Next real).
  const fonts = JSON.parse(readFileSync(process.env.FONTS_JSON, "utf8"));
  const back = createServer((req, res) => {
    let body = ""; req.on("data", (c) => (body += c)); req.on("end", () => {
      const { cv, part } = JSON.parse(body);
      const t0 = performance.now();
      const html = part === "body" ? renderCvBody(cv, { variant: "v2" }) : renderCvHtml(cv, { variant: "v2", fonts });
      res.writeHead(200, { "content-type": "text/html; charset=utf-8", "x-render-ms": (performance.now() - t0).toFixed(2) }).end(html);
    });
  }).listen(4001);
  const next = createServer((req, res) => {
    if (req.method === "GET") return res.writeHead(200, { "content-type": "text/html" }).end("<!doctype html><title>app</title>");
    const up = httpRequest({ host: "127.0.0.1", port: 4001, method: "POST", path: "/preview", headers: { "content-type": "application/json" } }, (r) => {
      res.writeHead(r.statusCode, r.headers); r.pipe(res);
    });
    req.pipe(up);
  }).listen(4000);
  const cvs = readdirSync(dir).filter((f) => f.endsWith(".json") && !f.includes("xss"));
  await withBrowsers(async (engine, browser) => {
    const page = await browser.newPage();
    await page.goto("http://127.0.0.1:4000/");
    for (const f of cvs) {
      const cv = JSON.parse(readFileSync(join(dir, f), "utf8"));
      for (const part of ["full", "body"]) {
        const r = await page.evaluate(async ([cv, part]) => {
          const times = []; let bytes = 0;
          for (let k = 0; k < 30; k++) {
            cv.content.summary.text += " x";
            const t0 = performance.now();
            const res = await fetch("/preview", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ cv, part }) });
            const text = await res.text();
            times.push(performance.now() - t0); bytes = text.length;
          }
          times.sort((a, b) => a - b);
          return { median: times[15], p95: times[28], bytes, requestBytes: JSON.stringify({ cv, part }).length };
        }, [cv, part]);
        log({ test: "transport", engine, cv: f.replace(".json", ""), part, medianMs: +r.median.toFixed(1), p95Ms: +r.p95.toFixed(1),
          responseKB: +(r.bytes / 1024).toFixed(1), requestKB: +(r.requestBytes / 1024).toFixed(1) });
      }
    }
    await page.close();
  });
  back.close(); next.close();
}

if (process.env.OUT_JSON) writeFileSync(process.env.OUT_JSON, JSON.stringify(out, null, 1));
