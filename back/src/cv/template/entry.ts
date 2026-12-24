import type { CvBulletDto } from '../cv-content.dto.js';
import { address, escapeHtml, prose, unbroken } from './html.js';

interface Entry {
  id: string;
  /** Lo principal, en negrita: el título del puesto, el nombre del proyecto. */
  name: string;
  /** Dónde: la empresa, la institución, quién emite. */
  place?: string;
  /** Ya escritas en el idioma del CV. */
  dates?: string;
  /** Un renglón más chico debajo: la ubicación, el área, las tecnologías. */
  detail?: string;
  /** En otro renglón, como texto visible. Sin nombre ni lugar, va en su lugar. */
  url?: string;
  bullets?: CvBulletDto[];
}

/**
 * Un elemento con su línea «Nombre · Lugar | fechas», su detalle, su link y sus bullets. Las fechas son texto a continuación:
 * alineadas a la derecha, los lectores de PDF las sacan en otra línea (nota de S2, §3.2). Vacío si no hay nada cargado.
 */
export function renderEntry({ id, name, place, dates, detail, url, bullets = [] }: Entry): string {
  const link = address(url);
  const named = [name.trim() && `<span class="name">${prose(name)}</span>`, place?.trim() && prose(place)]
    .filter(Boolean)
    .join(' · ');
  const title = named || (link && `<span class="name">${link}</span>`);
  const line = [title, dates && `<span class="dates">${unbroken(dates)}</span>`].filter(Boolean).join(' | ');
  const items = bullets
    .filter(({ text }) => text.trim())
    .map(({ id, text }) => `<li data-id="${escapeHtml(id)}">${prose(text)}</li>`);

  const parts = [
    line && `<p class="line">${line}</p>`,
    detail?.trim() && `<p class="detail">${prose(detail)}</p>`,
    named && link && `<p class="detail">${link}</p>`,
    items.length > 0 && `<ul>${items.join('')}</ul>`,
  ].filter(Boolean);
  return parts.length > 0 ? `<div class="entry" data-id="${escapeHtml(id)}">${parts.join('')}</div>` : '';
}
