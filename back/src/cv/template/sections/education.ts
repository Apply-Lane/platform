import { formatDateRange } from '../dates.js';
import { renderEntry } from '../entry.js';
import type { TemplateSection } from './section.js';

const TITLE = { es: 'Educación', en: 'Education' };

export const education: TemplateSection = {
  render({ education }, language) {
    const html = education
      .map(({ id, degree, institution, area, dates, bullets }) =>
        renderEntry({
          id,
          name: degree,
          place: institution,
          dates: formatDateRange(dates, language),
          detail: area,
          bullets,
        }),
      )
      .join('');
    return html ? [{ title: TITLE[language], html }] : [];
  },
};
