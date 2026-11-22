// Barrido de saltos de página: el CV sintético largo con un resumen de 0 a 11 oraciones extra,
// para que el corte entre páginas caiga en lugares distintos. Sirve para probar si la vista previa
// puede predecir dónde corta el PDF.
// node render-breaksweep.mjs <fixture> --out <dir>   → <out>/html/sweep-<k>.v2.<A4|Letter>.html
import { readFileSync, writeFileSync, mkdirSync } from "node:fs";
import { join } from "node:path";
import { renderCvHtml } from "../../template/render-cv-html.mjs";

const [fixture, , out] = process.argv.slice(2);
mkdirSync(join(out, "html"), { recursive: true });
const geistDir = new URL("./node_modules/geist/dist/fonts/geist-sans/", import.meta.url).pathname;
const fonts = {
  regular: readFileSync(join(geistDir, "Geist-Regular.woff2")).toString("base64"),
  semibold: readFileSync(join(geistDir, "Geist-SemiBold.woff2")).toString("base64"),
};
const base = JSON.parse(readFileSync(fixture, "utf8"));
const extra = "Oración de relleno para correr el contenido hacia abajo y mover el salto de página.";
for (let k = 0; k < 12; k++) {
  const cv = structuredClone(base);
  cv.content.summary.text += " " + Array(k * 3).fill(extra).join(" ");
  for (const pageSize of ["A4", "Letter"]) {
    writeFileSync(join(out, "html", `sweep-${String(k).padStart(2, "0")}.v2.${pageSize}.html`), renderCvHtml(cv, { variant: "v2", pageSize, fonts }));
  }
}
