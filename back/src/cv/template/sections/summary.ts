import { escapeHtml, prose } from '../html.js';
import type { TemplateSection } from './section.js';

export const summary: TemplateSection = {
  title: { es: 'Resumen', en: 'Summary' },
  render({ summary }) {
    const paragraphs = (summary?.text ?? '').split('\n').filter((line) => line.trim());
    if (!summary || paragraphs.length === 0) return '';
    return `<div data-id="${escapeHtml(summary.id)}">${paragraphs.map((line) => `<p>${prose(line)}</p>`).join('')}</div>`;
  },
};
