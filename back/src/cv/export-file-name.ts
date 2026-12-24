/** De cada parte, en UTF-8: el nombre entero tiene que entrar en 255, con lugar para el « (1)» del navegador. */
const MAX_BYTES = 100;

/** «Nombre de la persona - nombre del CV.pdf», sin nada que un sistema de archivos rechace. */
export function exportFileName(fullName: string, cvName: string): string {
  return `${clean(fullName)} - ${clean(cvName)}.pdf`;
}

function clean(name: string): string {
  const valid = name
    .normalize('NFC')
    .replace(/\s+/g, ' ')
    // Los de control y los invisibles, que pueden dar vuelta el nombre que se ve.
    .replace(/\p{C}/gu, '')
    .replace(/[/\\:]/g, '-')
    .replace(/[*?"<>|]/g, '');
  return trim(shorten(trim(valid))) || 'CV';
}

const segmenter = new Intl.Segmenter(undefined, { granularity: 'grapheme' });

/** Corta entre letras como se ven: una puede ocupar varios caracteres. */
function shorten(name: string): string {
  let end = 0;
  for (const { index, segment } of segmenter.segment(name)) {
    const next = index + segment.length;
    if (Buffer.byteLength(name.slice(0, next)) > MAX_BYTES) break;
    end = next;
  }
  return name.slice(0, end);
}

function trim(name: string): string {
  return name.replace(/^[\s.-]+|[\s.]+$/g, '');
}

/** `Content-Disposition` con el nombre en ASCII para los clientes viejos y en UTF-8 para el resto (RFC 6266). */
export function attachment(fileName: string): string {
  const ascii = fileName
    .normalize('NFD')
    .replace(/\p{M}/gu, '')
    .replace(/[^\x20-\x7e]|["\\%]/gu, '_');
  const encoded = encodeURIComponent(fileName).replace(
    /['()*]/g,
    (character) => `%${character.charCodeAt(0).toString(16).toUpperCase()}`,
  );
  return `attachment; filename="${ascii}"; filename*=UTF-8''${encoded}`;
}
