// Tokens del papel para el template del back, resueltos desde docs/design/mocks/tokens.css (fuente única).
// El papel es blanco en los dos modos, así que alcanza con la primera definición de cada token.
//   node paper-tokens.mjs <tokens.css>          → imprime el objeto JSON
//   node paper-tokens.mjs <tokens.css> --check  → falla si difiere de DEFAULT_PAPER_TOKENS del template
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { DEFAULT_PAPER_TOKENS } from "../../template/render-cv-html.mjs";

export const PAPER_TOKEN_NAMES = Object.keys(DEFAULT_PAPER_TOKENS);

export function paperTokens(css, names = PAPER_TOKEN_NAMES) {
  const defs = new Map();
  for (const m of css.replace(/\/\*[\s\S]*?\*\//g, "").matchAll(/(--[\w-]+)\s*:\s*([^;]+);/g)) {
    if (!defs.has(m[1])) defs.set(m[1], m[2].trim());
  }
  const resolve = (name, seen = new Set()) => {
    if (seen.has(name)) throw new Error(`referencia circular en ${name}`);
    seen.add(name);
    const raw = defs.get(name);
    if (raw === undefined) throw new Error(`token inexistente en tokens.css: ${name}`);
    return raw.replace(/var\((--[\w-]+)\)/g, (_, ref) => resolve(ref, seen));
  };
  return Object.fromEntries(names.map((n) => [n, resolve(n)]));
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const tokens = paperTokens(readFileSync(process.argv[2], "utf8"));
  if (process.argv.includes("--check")) {
    const drift = Object.entries(tokens).filter(([k, v]) => DEFAULT_PAPER_TOKENS[k].toUpperCase() !== v.toUpperCase());
    if (drift.length) { console.error("El template se desvió de tokens.css:", drift); process.exit(1); }
    console.log("tokens del papel al día con tokens.css");
  } else {
    console.log(JSON.stringify(tokens, null, 2));
  }
}
