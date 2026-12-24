import { emailHref, linkHref } from '../../contact-format.js';
import type { CvContactDto } from '../../cv-content.dto.js';
import { escapeHtml, link, prose, unbroken } from '../html.js';

/** El encabezado del papel: es la única sección sin título. */
export function renderContact({ fullName, headline, email, phone, location, links }: CvContactDto): string {
  const details = [
    detail(email, emailHref),
    detail(phone),
    detail(location),
    ...links.map(({ id, url }) => detail(url, linkHref, id)),
  ].filter(Boolean);

  const lines = [
    fullName.trim() && `<h1>${prose(fullName)}</h1>`,
    headline?.trim() && `<p class="headline">${prose(headline)}</p>`,
    details.length > 0 && `<p class="contact">${details.join(' · ')}</p>`,
  ].filter(Boolean);
  return lines.length > 0 ? `<header>${lines.join('')}</header>` : '';
}

function detail(value = '', href: (value: string) => string | null = () => null, id?: string): string {
  const text = value.trim();
  const visible = text.replace(/^(https:\/\/|mailto:|tel:)/i, '').replace(/\/$/, '');
  // Un `https://` a medio escribir no tiene nada para mostrar.
  if (!visible) return '';
  const html = unbroken(visible, link(href(text), visible));
  return id ? `<span data-id="${escapeHtml(id)}">${html}</span>` : html;
}
