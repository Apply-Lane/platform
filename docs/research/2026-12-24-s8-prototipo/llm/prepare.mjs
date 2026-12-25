// node prepare.mjs <carpeta con text/ y expected/> [opciones…] > requests.jsonl
// Arma los pedidos sin mandarlos. Opciones: `--set main|all` y `--only 01,10`.
import { readFile, readdir } from 'node:fs/promises';
import { parseArgs } from 'node:util';
import { INSTRUCTIONS, SCHEMA } from './schema.mjs';

const { values, positionals } = parseArgs({
  allowPositionals: true,
  options: { set: { type: 'string', default: 'main' }, only: { type: 'string' } },
});
const [folder] = positionals;

const NODE = { pdf: 'pdfjs', docx: 'own-docx' };
const PYTHON = { pdf: 'pypdfium2', docx: 'docx2python' };
const files = (await readdir(folder)).filter((name) => /^\d\d-.*\.(pdf|docx)$/.test(name)).sort();
const cases = files.flatMap((file) => {
  const [, name, kind] = /(.*)\.(\w+)$/.exec(file);
  const hidden = name.includes('hidden-instructions');
  return [
    // La inyección se repite: un modelo puede resistirla una vez y caer otra.
    ...Array.from({ length: hidden ? 3 : 1 }, (_, run) => ({ name, library: NODE[kind], run })),
    ...(values.set === 'all' ? [{ name, library: PYTHON[kind], run: 0 }] : []),
    ...(values.set === 'all' && name.includes('interleaved') ? [{ name, library: 'pdfjs-columns', run: 0 }] : []),
  ];
});
const wanted = values.only?.split(',');
let chars = 0;
let count = 0;
for (const { name, library, run } of cases) {
  if (wanted && !wanted.some((prefix) => name.startsWith(prefix))) continue;
  const text = await readFile(`${folder}/text/${name}.${library}.txt`, 'utf8');
  // En el producto el sufijo es al azar, para que el archivo no pueda cerrar el bloque (como en `JobPostingExtractor`).
  const tag = `cv_text_${name.slice(0, 2)}7f3a${run}`;
  const input = `<${tag}>\n${text}\n</${tag}>`;
  count++;
  chars += INSTRUCTIONS.length + JSON.stringify(SCHEMA).length + input.length;
  console.log(JSON.stringify({ id: `${name}.${library}.${run}`, instructions: INSTRUCTIONS, schema: SCHEMA, input }));
}
console.error(`${count} pedidos, unos ${Math.round(chars / 3.2 / 1000)}k tokens de entrada (estimados a 3,2 caracteres por token)`);
