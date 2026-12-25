// node extract.mjs <librería> <archivo>  →  {"pages": ["texto", …]} por la salida estándar.
import { readFile } from 'node:fs/promises';
import { readers } from './readers.mjs';

const [library, file] = process.argv.slice(2);
const loaded = performance.now();
const data = await readFile(file);
try {
  const pages = await readers[library](data);
  process.stdout.write(JSON.stringify({ pages, ms: performance.now() - loaded }), () => process.exit(0));
} catch (error) {
  process.stderr.write(`${error.name}: ${error.code ?? ''} ${String(error.message).slice(0, 160)}\n`, () => process.exit(3));
}
