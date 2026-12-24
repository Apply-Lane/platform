import { element, prose } from '../html.js';
import type { TemplateSection } from './section.js';

const TITLE = { es: 'Idiomas', en: 'Languages' };

export const languages: TemplateSection = {
  render({ languages }, language) {
    const items = languages
      .map(({ id, language, level }) => {
        const text = [language, level].filter((part) => part.trim()).map(prose);
        return text.length > 0 ? element('span', id, text.join(': ')) : '';
      })
      .filter(Boolean);
    return items.length > 0 ? [{ title: TITLE[language], html: `<p>${items.join(' · ')}</p>` }] : [];
  },
};
