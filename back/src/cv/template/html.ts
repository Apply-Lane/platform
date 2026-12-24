/** Una palabra más larga que esto puede no entrar en un renglón: se deja cortar, para que no desborde el papel. */
const LONGEST_UNBROKEN = 80;

const ENTITIES: Record<string, string> = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' };

/** Todo dato del CV pasa por acá, también dentro de un atributo. */
export function escapeHtml(value: string): string {
  return value.replace(/[&<>"']/g, (character) => ENTITIES[character]);
}

/** Texto corrido. Una palabra con guion no se parte: algunos lectores de PDF borran el guion al unir los renglones. */
export function prose(value: string): string {
  return value
    .trim()
    .split(/(\s+)/)
    .map((word) => (/[\p{L}\p{N}]-[\p{L}\p{N}]/u.test(word) ? unbroken(word) : escapeHtml(word)))
    .join('');
}

export function unbroken(text: string, html = escapeHtml(text)): string {
  return text.length > LONGEST_UNBROKEN ? html : `<span class="nowrap">${html}</span>`;
}

export function link(href: string | null, text: string): string {
  return href ? `<a href="${escapeHtml(href)}">${escapeHtml(text)}</a>` : escapeHtml(text);
}
