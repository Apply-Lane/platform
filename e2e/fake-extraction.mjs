// Lo que contestan los proveedores falsos cuando el back les pide los datos de una oferta.
import { existsSync, readdirSync, readFileSync } from 'node:fs';

const POSTINGS = process.env.JOB_POSTINGS_DIR ?? '/job-postings';
const replies = existsSync(POSTINGS) ? JSON.parse(readFileSync(`${POSTINGS}/replies.json`, 'utf8')) : {};
const postings = Object.keys(replies).length ? readdirSync(POSTINGS).filter((file) => file.endsWith('.txt')) : [];
export const NOTHING = { company: null, role: null, location: null, publishedQuote: null };

/** La respuesta para una de las ofertas de ejemplo del back; para otro texto, que no encontró nada. */
export function extraction(input) {
  const file = postings.find((name) => input.includes(readFileSync(`${POSTINGS}/${name}`, 'utf8').trim()));
  return file ? replies[file.replace('.txt', '')] : NOTHING;
}
