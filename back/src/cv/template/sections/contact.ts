import { emailHref } from '../../contact-format.js';
import type { CvContactDto } from '../../cv-content.dto.js';
import { address, element, personName, prose } from '../html.js';

/** El encabezado del papel: es la única sección sin título. */
export function renderContact({ fullName, headline, email, phone, location, links }: CvContactDto): string {
  const details = [
    address(email, emailHref),
    address(phone, () => null),
    address(location, () => null),
    ...links.map(({ id, url }) => {
      const html = address(url);
      return html && element('span', id, html);
    }),
  ].filter(Boolean);

  const lines = [
    fullName.trim() && `<h1>${personName(fullName)}</h1>`,
    headline?.trim() && `<p class="headline">${prose(headline)}</p>`,
    details.length > 0 && `<p class="contact">${details.join(' · ')}</p>`,
  ].filter(Boolean);
  return lines.length > 0 ? `<header>${lines.join('')}</header>` : '';
}
