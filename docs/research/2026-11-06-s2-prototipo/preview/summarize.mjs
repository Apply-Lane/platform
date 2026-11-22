// Resume <out>/<prefijo>-*.json en tablas de texto (y las guarda en <out>/<prefijo>-summary.txt).
// El prefijo es «preview» (run.sh) o el de una corrida en el host: PREFIX=mac node summarize.mjs <out>.
import { readFileSync, writeFileSync, existsSync } from "node:fs";
import { join } from "node:path";

const out = process.argv[2];
const PREFIX = process.env.PREFIX ?? "preview";
const load = (n) => (existsSync(join(out, `${PREFIX}-${n}.json`)) ? JSON.parse(readFileSync(join(out, `${PREFIX}-${n}.json`), "utf8")) : []);
const lines = [];
const p = (s = "") => lines.push(s);
const pad = (s, n) => String(s).padEnd(n);

p("LÍNEAS: vista previa (cada motor, media screen) contra el PDF de Chromium, página 1");
p(`${pad("motor", 22)}${pad("archivo", 40)}${pad("líneas iguales", 16)}${pad("Δy mediana pt", 15)}Δy máx pt`);
for (const r of load("lines")) p(`${pad(r.engine, 22)}${pad(r.file, 40)}${pad(`${r.identical}/${r.pdfLines}`, 16)}${pad(r.dyMedianPt, 15)}${r.dyMaxPt}`);

p("\nSALTOS DE PÁGINA: predicción en el front contra el PDF (solo CVs de 2 o más páginas)");
const breaks = load("breaks").filter((r) => r.pages > 1);
for (const engine of [...new Set(breaks.map((r) => r.engine))]) {
  const rs = breaks.filter((r) => r.engine === engine);
  p(`${pad(engine, 10)}${rs.filter((r) => r.ok).length}/${rs.length} aciertos`);
  for (const r of rs.filter((x) => !x.ok)) p(`                      ${r.file}: PDF «${r.actual.join(" / ")}» · predicho «${r.predicted.join(" / ")}»`);
}

p("\nACTUALIZACIÓN de la vista previa (20 ediciones del resumen)");
p(`${pad("motor", 22)}${pad("cv", 22)}${pad("estrategia", 20)}${pad("mediana ms", 12)}${pad("máx ms", 9)}${pad("KB por cambio", 15)}scroll conservado`);
for (const r of load("update")) p(`${pad(r.engine, 22)}${pad(r.cv, 22)}${pad(r.strategy, 20)}${pad(r.medianMs, 12)}${pad(r.maxMs, 9)}${pad(r.payloadKB, 15)}${r.scrollKept}`);

p("\nTRANSPORTE: navegador → «Next» → «back» por cada cambio (localhost, cota inferior)");
p(`${pad("motor", 22)}${pad("cv", 22)}${pad("respuesta", 12)}${pad("mediana ms", 12)}${pad("p95 ms", 9)}${pad("KB pedido", 11)}KB respuesta`);
for (const r of load("transport")) p(`${pad(r.engine, 22)}${pad(r.cv, 22)}${pad(r.part === "full" ? "HTML entero" : "solo cuerpo", 12)}${pad(r.medianMs, 12)}${pad(r.p95Ms, 9)}${pad(r.requestKB, 11)}${r.responseKB}`);

p("\nSEGURIDAD: contenido hostil en el iframe de la vista previa");
p(`${pad("motor", 22)}${pad("configuración", 66)}${pad("se ejecutó", 34)}${pad("links javascript:", 19)}pedidos externos`);
for (const r of load("security")) p(`${pad(r.engine, 22)}${pad(r.config, 66)}${pad(r.pwned.join(",") || "nada", 34)}${pad(r.jsLinks, 19)}${r.externalRequests}`);

const text = lines.join("\n");
writeFileSync(join(out, `${PREFIX}-summary.txt`), text + "\n");
console.log(text);
