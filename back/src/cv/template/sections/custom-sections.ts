import { formatDateRange } from '../dates.js';
import { renderEntry } from '../entry.js';
import type { TemplateSection } from './section.js';

/** Las que suma el usuario, con el título que les puso, sin traducir. Sin título no salen (T06b, provisorio). */
export const customSections: TemplateSection = {
  render({ customSections }, language) {
    return customSections.flatMap(({ title, items }) => {
      const html = items
        .map(({ id, title, subtitle, dates, bullets }) =>
          renderEntry({ id, name: title, place: subtitle, dates: formatDateRange(dates, language), bullets }),
        )
        .join('');
      return title.trim() && html ? [{ title, html }] : [];
    });
  },
};
