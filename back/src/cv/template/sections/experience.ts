import { formatDateRange } from '../dates.js';
import { renderEntry } from '../entry.js';
import type { TemplateSection } from './section.js';

const TITLE = { es: 'Experiencia laboral', en: 'Work Experience' };

export const experience: TemplateSection = {
  render({ experience }, language) {
    const html = experience
      .map(({ id, role, company, location, dates, bullets }) =>
        renderEntry({
          id,
          name: role,
          place: company,
          dates: formatDateRange(dates, language),
          detail: location,
          bullets,
        }),
      )
      .join('');
    return html ? [{ title: TITLE[language], html }] : [];
  },
};
