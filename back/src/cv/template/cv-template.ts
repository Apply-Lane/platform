import { readFileSync } from 'node:fs';
import type { Language } from '../../language/index.js';
import type { CvContentDto } from '../cv-content.dto.js';
import { PAPER_TOKENS } from './paper-tokens.js';
import { renderContact } from './sections/contact.js';
import type { TemplateSection } from './sections/section.js';
import { summary } from './sections/summary.js';

/** Sube con cada cambio en lo que se ve en el papel: cada exportación guarda con cuál se hizo (ADR-0007). */
export const CV_TEMPLATE_VERSION = 1;

/** En el orden en que salen en el papel. */
const SECTIONS: TemplateSection[] = [summary];

/** A4, en milímetros. */
const PAGE = { width: 210, height: 297, marginY: 16, marginX: 18 };

/** Lo único que cambia al editar. */
export function renderCvBody(content: CvContentDto, language: Language): string {
  const sections = SECTIONS.map((section) => {
    const html = section.render(content, language);
    return html && `<section><h2>${section.title[language]}</h2>${html}</section>`;
  });
  return `<main class="page" lang="${language}">${renderContact(content.contact)}${sections.join('')}</main>`;
}

/** Estilos, tipografía y CSP. No depende del contenido: la vista previa lo carga una sola vez. */
export function renderCvHead(): string {
  return `<meta charset="utf-8"><meta http-equiv="Content-Security-Policy" content="${CSP}"><title>CV</title><style>${css()}</style>`;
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
  --page-content-height: ${PAGE.height - 2 * PAGE.marginY}mm;
  ${Object.entries(PAPER_TOKENS)
    .map(([name, value]) => `${name}: ${value};`)
    .join(' ')}
}
* { box-sizing: border-box; }
html, body { margin: 0; padding: 0; }
body { background: var(--surface-paper); color: var(--text-on-paper); font-family: 'Geist', sans-serif; font-size: 10pt;
  line-height: 1.4; font-variant-ligatures: no-common-ligatures; overflow-wrap: anywhere; }
@media screen {
  .page { width: ${PAGE.width}mm; min-height: ${PAGE.height}mm; padding: ${PAGE.marginY}mm ${PAGE.marginX}mm; }
  /* En la vista previa un link abriría el sitio adentro del papel. */
  a { pointer-events: none; }
}
a { color: inherit; text-decoration: none; }
.nowrap { white-space: nowrap; }
h1 { margin: 0; font-size: 18pt; line-height: 1.2; font-weight: 600; }
h2 { margin: 0 0 var(--space-50); padding-bottom: var(--space-25); border-bottom: 1px solid var(--gray-200);
  color: var(--text-on-paper-muted); font-size: 9pt; line-height: 1.3; font-weight: 600; letter-spacing: .08em;
  text-transform: uppercase; break-after: avoid; }
p { margin: 0; orphans: 2; widows: 2; }
section { margin-top: var(--space-200); }
.headline { margin-top: var(--space-25); }
.contact { margin-top: var(--space-50); color: var(--text-on-paper-muted); font-size: 9pt; }`;
  return cachedCss;
}

function fontFace(weight: number, file: string): string {
  const data = readFileSync(new URL(`./fonts/${file}.woff2`, import.meta.url)).toString('base64');
  return `@font-face { font-family: 'Geist'; font-weight: ${weight}; src: url(data:font/woff2;base64,${data}) format('woff2'); }`;
}
