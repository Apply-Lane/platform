import { formatPartialDate } from '../dates.js';
import { renderEntry } from '../entry.js';
import type { TemplateSection } from './section.js';

const TITLE = { es: 'Certificaciones', en: 'Certifications' };

export const certifications: TemplateSection = {
  render({ certifications }, language) {
    const html = certifications
      .map(({ id, name, issuer, date, url }) =>
        renderEntry({ id, name, place: issuer, dates: formatPartialDate(date, language), url }),
      )
      .join('');
    return html ? [{ title: TITLE[language], html }] : [];
  },
};
