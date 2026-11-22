// Renderiza el HTML de cada CV × variante × tamaño de página, y su archivo de lo esperado.
// node render-all.mjs <dir de fixtures>... --out <dir>
//   fixtures/*.json         → <out>/html/<cv>.<variante>.<A4|Letter>.html  y  <out>/expected/<cv>.json
import { readFileSync, writeFileSync, mkdirSync, readdirSync } from "node:fs";
import { join, basename } from "node:path";
import { renderCvHtml, VARIANTS } from "../../template/render-cv-html.mjs";
import { expectedFor } from "./expected.mjs";
import { paperTokens } from "./paper-tokens.mjs";

const args = process.argv.slice(2);
const outIdx = args.indexOf("--out");
const out = args[outIdx + 1];
const dirs = args.filter((_, i) => i !== outIdx && i !== outIdx + 1);
mkdirSync(join(out, "html"), { recursive: true });
mkdirSync(join(out, "expected"), { recursive: true });

// Geist desde el paquete npm, el mismo que usa front/.
const geistDir = new URL("./node_modules/geist/dist/fonts/geist-sans/", import.meta.url).pathname;
const fonts = {
  regular: readFileSync(join(geistDir, "Geist-Regular.woff2")).toString("base64"),
  semibold: readFileSync(join(geistDir, "Geist-SemiBold.woff2")).toString("base64"),
};
const tokensCss = process.env.TOKENS_CSS;
const tokens = tokensCss ? paperTokens(readFileSync(tokensCss, "utf8")) : undefined;

const timings = [];
for (const dir of dirs) {
  for (const f of readdirSync(dir).filter((x) => x.endsWith(".json"))) {
    const name = basename(f, ".json");
    const cv = JSON.parse(readFileSync(join(dir, f), "utf8"));
    writeFileSync(join(out, "expected", `${name}.json`), JSON.stringify(expectedFor(cv), null, 2));
    if (name.startsWith("real-")) writeFileSync(join(out, "expected", `${name}.original.json`), JSON.stringify(expectedFor(cv, { contentOnly: true }), null, 2));
    for (const variant of Object.keys(VARIANTS)) {
      for (const pageSize of ["A4", "Letter"]) {
        const t0 = performance.now();
        const html = renderCvHtml(cv, { variant, pageSize, fonts, tokens });
        timings.push(performance.now() - t0);
        writeFileSync(join(out, "html", `${name}.${variant}.${pageSize}.html`), html);
      }
      // Variante con text-wrap: pretty, solo para comparar motores en la vista previa.
      writeFileSync(join(out, "html", `${name}.${variant}.A4.pretty.html`), renderCvHtml(cv, { variant, pageSize: "A4", fonts, tokens, textWrapPretty: true }));
    }
  }
}
timings.sort((a, b) => a - b);
console.log(JSON.stringify({ renders: timings.length, medianMs: timings[timings.length >> 1], maxMs: timings.at(-1), fontsBytes: fonts.regular.length + fonts.semibold.length }));
