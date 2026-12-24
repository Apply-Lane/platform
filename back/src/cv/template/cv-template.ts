import { readFileSync } from 'node:fs';
import type { Language } from '../../language/index.js';
import type { CvContentDto } from '../cv-content.dto.js';
import { printedContent } from '../printed-content.js';
import { escapeHtml } from './html.js';
import { PAPER_TOKENS } from './paper-tokens.js';
import { certifications } from './sections/certifications.js';
import { renderContact } from './sections/contact.js';
import { customSections } from './sections/custom-sections.js';
import { education } from './sections/education.js';
import { experience } from './sections/experience.js';
import { languages } from './sections/languages.js';
import { projects } from './sections/projects.js';
import { renderSection, type TemplateSection } from './sections/section.js';
import { skills } from './sections/skills.js';
import { summary } from './sections/summary.js';

/** Sube con cada cambio en lo que se ve en el papel: cada exportación guarda con cuál se hizo (ADR-0007). */
export const CV_TEMPLATE_VERSION = 5;

/** En el orden en que salen en el papel, que es el del esquema. Provisorio: ningún documento lo fija todavía. */
const SECTIONS: TemplateSection[] = [
  summary,
  experience,
  education,
  projects,
  skills,
  languages,
  certifications,
  customSections,
];

/** A4, en milímetros. */
const PAGE = { width: 210, height: 297, marginY: 16, marginX: 18 };

/** Lo que queda sin los márgenes, redondeado como lo hace Chrome al imprimir: así la vista previa corta igual. */
const CONTENT = {
  width: Math.round(toPixels(PAGE.width - 2 * PAGE.marginX)),
  height: Math.round(toPixels(PAGE.height - 2 * PAGE.marginY)),
};

/** En Linux, el navegador redondea el ancho de cada letra y el PDF no: sin esto, la vista previa corta en otro lado. */
const TEXT_RENDERING = 'geometricPrecision';

/**
 * Lo que Geist no trae sale en la primera que lo tenga. Liberation Sans, en la imagen `pdf`, y Arial, en una Mac o en
 * Windows, tienen las mismas medidas: así el renglón se corta igual en la vista previa.
 */
const FONTS = "'Geist', 'Liberation Sans', Arial, sans-serif";

/** Lo único que cambia al editar. */
export function renderCvBody(content: CvContentDto, language: Language): string {
  const printed = printedContent(content);
  const sections = SECTIONS.flatMap((section) => section.render(printed, language)).map(renderSection);
  return `<main class="page" lang="${language}">${renderContact(content.contact)}${sections.join('')}</main>`;
}

/** El documento sin contenido. La vista previa lo carga una sola vez y le pone adentro cada `renderCvBody`. */
export function renderCvShell(): string {
  return `<!doctype html><html>${renderHead('CV')}<body></body></html>`;
}

/** El documento completo, para el PDF. No pide nada: estilos y tipografía van adentro. */
export function renderCvDocument(content: CvContentDto, language: Language, title: string): string {
  return `<!doctype html><html lang="${language}">${renderHead(title)}<body>${renderCvBody(content, language)}</body></html>`;
}

function renderHead(title: string): string {
  return `<head><meta charset="utf-8"><meta http-equiv="Content-Security-Policy" content="${CSP}"><title>${escapeHtml(title)}</title><style>${css()}</style></head>`;
}

const CSP =
  "default-src 'none'; style-src 'unsafe-inline'; font-src data:; img-src data:; base-uri 'none'; form-action 'none'";

let cachedCss: string | undefined;

function css(): string {
  cachedCss ??= `${fontFace(400, 'Geist-Regular')}
${fontFace(600, 'Geist-SemiBold')}
@property --page-content-height { syntax: '<length>'; inherits: true; initial-value: 0px; }
@page { size: ${PAGE.width}mm ${PAGE.height}mm; margin: ${PAGE.marginY}mm ${PAGE.marginX}mm; }
:root {
  color-scheme: only light;
  --page-content-height: ${CONTENT.height}px;
  ${Object.entries(PAPER_TOKENS)
    .map(([name, value]) => `${name}: ${value};`)
    .join(' ')}
}
* { box-sizing: border-box; }
html, body { margin: 0; padding: 0; }
body { background: var(--surface-paper); color: var(--text-on-paper); font-family: ${FONTS}; font-size: 10pt;
  line-height: 1.4; font-variant-ligatures: no-common-ligatures; overflow-wrap: anywhere; text-rendering: ${TEXT_RENDERING}; }
@media screen {
  .page { width: calc(${CONTENT.width}px + ${2 * PAGE.marginX}mm); min-height: ${PAGE.height}mm; padding: ${PAGE.marginY}mm ${PAGE.marginX}mm; }
}
a { color: inherit; text-decoration: none; }
.nowrap { white-space: nowrap; }
h1 { margin: 0; font-size: 18pt; line-height: 1.2; font-weight: 600; }
h2 { margin: 0 0 var(--space-50); padding-bottom: var(--space-25); border-bottom: 1px solid var(--gray-200);
  color: var(--text-on-paper-muted); font-size: 9pt; line-height: 1.3; font-weight: 600; letter-spacing: .08em;
  text-transform: uppercase; break-after: avoid; break-inside: avoid; }
p, li { margin: 0; orphans: 2; widows: 2; }
ul { margin: var(--space-25) 0 0; padding-left: 14pt; }
section { margin-top: var(--space-200); }
.entry { break-inside: avoid; }
.entry + .entry { margin-top: var(--space-100); }
.entry > :not(ul, :last-child) { break-after: avoid; }
.name { font-weight: 600; }
.dates { color: var(--text-on-paper-muted); }
.detail { color: var(--text-on-paper-muted); font-size: 9pt; }
.headline { margin-top: var(--space-25); }
.contact { margin-top: var(--space-50); color: var(--text-on-paper-muted); font-size: 9pt; }`;
  return cachedCss;
}

function toPixels(millimeters: number): number {
  return (millimeters * 96) / 25.4;
}

function fontFace(weight: number, file: string): string {
  const data = readFileSync(new URL(`./fonts/${file}.woff2`, import.meta.url)).toString('base64');
  return `@font-face { font-family: 'Geist'; font-weight: ${weight}; src: url(data:font/woff2;base64,${data}) format('woff2'); }`;
}
