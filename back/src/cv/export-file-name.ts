/** Cada parte, para que el nombre entero entre en lo que admiten los sistemas de archivos. */
const MAX_LENGTH = 60;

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
  return trim([...trim(valid)].slice(0, MAX_LENGTH).join('')) || 'CV';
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
