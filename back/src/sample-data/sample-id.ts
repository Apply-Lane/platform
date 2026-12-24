import { createHash } from 'node:crypto';

/** Siempre el mismo uuid para la misma clave: así se reconoce lo que cargó el comando, sin guardarlo en la base. */
export function sampleId(...key: string[]): string {
  const hex = createHash('sha256').update(key.join('/')).digest('hex');
  // Con la forma de un uuid v4, que es la que exige el esquema del CV.
  return `${hex.slice(0, 8)}-${hex.slice(8, 12)}-4${hex.slice(13, 16)}-a${hex.slice(17, 20)}-${hex.slice(20, 32)}`;
}
