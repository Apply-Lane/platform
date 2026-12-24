import { escapeHtml, prose } from '../html.js';
import type { TemplateSection } from './section.js';

const TITLE = { es: 'Resumen', en: 'Summary' };

export const summary: TemplateSection = {
  render({ summary }, language) {
    const paragraphs = (summary?.text ?? '').split('\n').filter((line) => line.trim());
    if (!summary || paragraphs.length === 0) return [];
    const html = paragraphs.map((line) => `<p>${prose(line)}</p>`).join('');
    return [{ title: TITLE[language], html: `<div data-id="${escapeHtml(summary.id)}">${html}</div>` }];
  },
};
