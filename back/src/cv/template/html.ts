import { linkHref, visibleAddress } from '../contact-format.js';

/**
 * Una palabra más ancha que esto, en `em`, puede no entrar en un renglón: se deja cortar. Si desborda el papel, Chrome
 * achica la página entera.
 */
const WIDEST = 47;
/** En el nombre, que va más grande. */
const WIDEST_IN_NAME = 26;
/** En el título de una sección, que va en mayúsculas y espaciado. */
const WIDEST_IN_TITLE = 24;

const ENTITIES: Record<string, string> = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' };

/** Todo dato del CV pasa por acá, también dentro de un atributo. */
export function escapeHtml(value: string): string {
  return value.replace(/[&<>"']/g, (character) => ENTITIES[character]);
}

/** Texto corrido. Una palabra con guion no se parte: algunos lectores de PDF borran el guion al unir los renglones. */
export function prose(value: string, widest = WIDEST): string {
  return value
    .trim()
    .split(/(\s+)/)
    .map((word) => (/[\p{L}\p{N}]-[\p{L}\p{N}]/u.test(word) ? unbroken(word, undefined, widest) : escapeHtml(word)))
    .join('');
}

/** El título de una sección, que en las del usuario puede ser cualquier texto. */
export function sectionTitle(title: string): string {
  return prose(title, WIDEST_IN_TITLE);
}

/** El nombre de la persona. */
export function personName(name: string): string {
  return prose(name, WIDEST_IN_NAME);
}

export function unbroken(text: string, html = escapeHtml(text), widest = WIDEST): string {
  return widthOf(text) > widest ? html : `<span class="nowrap">${html}</span>`;
}

/** El ancho aproximado en Geist SemiBold, en `em`. */
function widthOf(text: string): number {
  return [...text].reduce((width, character) => {
    if (/[mw@%]/i.test(character)) return width + 1;
    if (/\p{Lu}/u.test(character)) return width + 0.76;
    if (/\d/.test(character)) return width + 0.68;
    // Fuera del alfabeto latino hay de todo: el más ancho es un emoji.
    return width + (/[\p{Script=Latin}\x21-\x7e]/u.test(character) ? 0.58 : 1.25);
  }, 0);
}

/** Un elemento del CV, con su `id`. `html` ya viene escapado. */
export function element(tag: 'p' | 'span', id: string, html: string): string {
  return `<${tag} data-id="${escapeHtml(id)}">${html}</${tag}>`;
}

function link(href: string | null, text: string): string {
  return href ? `<a href="${escapeHtml(href)}">${escapeHtml(text)}</a>` : escapeHtml(text);
}

/** Un link o un email, sin el esquema a la vista y sin partirse entre renglones. Vacío si no tiene nada para mostrar. */
export function address(value = '', href: (value: string) => string | null = linkHref): string {
  const visible = visibleAddress(value);
  return visible && unbroken(visible, link(href(value.trim()), visible));
}
