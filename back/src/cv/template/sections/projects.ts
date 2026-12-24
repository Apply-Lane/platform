import { formatDateRange } from '../dates.js';
import { renderEntry } from '../entry.js';
import type { TemplateSection } from './section.js';

const TITLE = { es: 'Proyectos', en: 'Projects' };
const TECHNOLOGIES = { es: 'Tecnologías', en: 'Technologies' };

export const projects: TemplateSection = {
  render({ projects }, language) {
    const html = projects
      .map(({ id, name, url, dates, technologies, bullets }) => {
        const used = technologies.filter((technology) => technology.trim()).join(', ');
        return renderEntry({
          id,
          name,
          dates: formatDateRange(dates, language),
          detail: used && `${TECHNOLOGIES[language]}: ${used}`,
          url,
          bullets,
        });
      })
      .join('');
    return html ? [{ title: TITLE[language], html }] : [];
  },
};
