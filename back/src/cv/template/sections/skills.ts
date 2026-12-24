import { element, prose } from '../html.js';
import type { TemplateSection } from './section.js';

const TITLE = { es: 'Habilidades', en: 'Skills' };

/** Un renglón por grupo, como texto: «Lenguajes: C#, Go». Sin niveles ni barras, que un ATS no lee. */
export const skills: TemplateSection = {
  render({ skills: groups }, language) {
    const html = groups
      .map(({ id, name, skills }) => {
        const names = skills.filter(({ name }) => name.trim()).map(({ id, name }) => element('span', id, prose(name)));
        if (names.length === 0) return '';
        const title = name.replace(/[\s:]+$/, '');
        const label = title.trim() && `<span class="name">${prose(title)}:</span> `;
        return element('p', id, label + names.join(', '));
      })
      .join('');
    return html ? [{ title: TITLE[language], html }] : [];
  },
};
