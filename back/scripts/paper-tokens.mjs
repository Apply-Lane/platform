// `npm run tokens:sync`: los tokens del papel, resueltos desde la fuente única (ADR-0007, decisión 6).
import { readFileSync, writeFileSync } from 'node:fs';

const NAMES = [
  '--surface-paper',
  '--text-on-paper',
  '--text-on-paper-muted',
  '--gray-200',
  '--space-25',
  '--space-50',
  '--space-100',
  '--space-200',
];

const css = readFileSync(new URL('../../docs/design/mocks/tokens.css', import.meta.url), 'utf8');
const values = new Map();
for (const [, name, value] of css.replace(/\/\*[\s\S]*?\*\//g, '').matchAll(/(--[\w-]+)\s*:\s*([^;]+);/g)) {
  // El papel es igual en los dos modos: alcanza con la primera definición.
  if (!values.has(name)) values.set(name, value.trim());
}

function resolve(name) {
  const value = values.get(name);
  if (value === undefined) throw new Error(`tokens.css no define ${name}`);
  return value.replace(/var\((--[\w-]+)\)/g, (_, reference) => resolve(reference));
}

const lines = NAMES.map((name) => `  '${name}': '${resolve(name)}',`).join('\n');
writeFileSync(
  new URL('../src/cv/template/paper-tokens.ts', import.meta.url),
  `/** Generado con \`npm run tokens:sync\` desde docs/design/mocks/tokens.css: no se edita a mano. */\nexport const PAPER_TOKENS = {\n${lines}\n};\n`,
);
