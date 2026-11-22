// Template del CV del spike S2 (#8). Prototipo descartable: no es código de producto.
//
// renderCvParts(cv, opts) → { head, body }   cáscara (CSS + fuentes) y cuerpo por separado
// renderCvHtml(cv, opts)  → string            documento completo (lo que imprime el contenedor `pdf`)
//
// `cv` es { meta: { lang }, content: CvContent } con la forma de la nota de S1.
// Funciones puras: sin E/S, sin dependencias. Las fuentes y los tokens entran por `opts`.

/** Variantes del papel que se comparan en la nota. */
export const VARIANTS = {
  // v0: copia el `.paper` del mock (fechas a la derecha con flex, ligaduras por defecto).
  v0: { datesRight: "flex", ligatures: true, contactSeparators: false, breakRules: false },
  // v1: la versión corregida (fechas en la línea como texto, ligaduras apagadas, reglas de corte).
  v1: { datesRight: false, ligatures: false, contactSeparators: true, breakRules: true },
  // v1r: como v1, pero con las fechas alineadas a la derecha con `float` dentro de la misma línea.
  v1r: { datesRight: "float", ligatures: false, contactSeparators: true, breakRules: true },
  // v2: v1 + la línea no se corta dentro de una palabra con guion ni dentro de un link o un dato de contacto.
  // Motivo: pdftotext borra el guion de final de línea al unir («AI-|assisted» → «AIassisted»).
  v2: { datesRight: false, ligatures: false, contactSeparators: true, breakRules: true, noBreakAtHyphen: true },
};

export const TITLES = {
  es: { summary: "Resumen", experience: "Experiencia laboral", education: "Educación", projects: "Proyectos",
        skills: "Habilidades", languages: "Idiomas", certifications: "Certificaciones", present: "actualidad",
        technologies: "Tecnologías", months: ["ene", "feb", "mar", "abr", "may", "jun", "jul", "ago", "sep", "oct", "nov", "dic"] },
  en: { summary: "Summary", experience: "Work Experience", education: "Education", projects: "Projects",
        skills: "Skills", languages: "Languages", certifications: "Certifications", present: "Present",
        technologies: "Technologies", months: ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"] },
};

const PAGE = { A4: { size: "A4", width: "210mm", height: "297mm" }, Letter: { size: "letter", width: "8.5in", height: "11in" } };

// Tokens del papel. En el producto los genera un script desde docs/design/mocks/tokens.css
// (ver tools/paper-tokens.mjs); acá van por defecto los valores del 2026-11-22.
export const DEFAULT_PAPER_TOKENS = {
  "--surface-paper": "#FFFFFF", "--text-on-paper": "#111111", "--text-on-paper-muted": "#4D4D4D",
  "--gray-200": "#CCCCCC", "--space-25": "2px", "--space-50": "4px", "--space-100": "12px", "--space-200": "16px",
};

/** Escapa texto para contenido y atributos HTML. Todo dato del CV pasa por acá. */
export function escapeHtml(value) {
  return String(value ?? "")
    .replaceAll("&", "&amp;").replaceAll("<", "&lt;").replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;").replaceAll("'", "&#39;");
}

/** Solo http(s), mailto y tel. Cualquier otro esquema (javascript:, data:…) se descarta. */
export function safeUrl(url) {
  const raw = String(url ?? "").trim();
  const withScheme = /^[a-z][a-z0-9+.-]*:/i.test(raw) ? raw : `https://${raw}`;
  try {
    const u = new URL(withScheme);
    return ["http:", "https:", "mailto:", "tel:"].includes(u.protocol) ? u.href : null;
  } catch {
    return null;
  }
}

/** Texto visible de un link: la URL sin el esquema, para que el dato esté en la capa de texto. */
export function visibleUrl(url) {
  return String(url ?? "").replace(/^https?:\/\//i, "").replace(/\/$/, "");
}

export function formatPartialDate(value, t) {
  if (!value) return "";
  const [y, m] = value.split("-");
  return m ? `${t.months[Number(m) - 1]} ${y}` : y;
}

export function formatRange(dates, t) {
  if (!dates) return "";
  const start = formatPartialDate(dates.start, t);
  const end = dates.current ? t.present : formatPartialDate(dates.end, t);
  if (start && end && start !== end) return `${start} – ${end}`;
  return start || end;
}

function css({ variant, pageSize, tokens, textWrapPretty, fonts }) {
  const v = VARIANTS[variant];
  const page = PAGE[pageSize];
  const vars = Object.entries(tokens).map(([k, val]) => `${k}: ${val};`).join(" ");
  const fontFaces = fonts
    ? `@font-face { font-family: "Geist"; font-weight: 400; src: url(data:font/woff2;base64,${fonts.regular}) format("woff2"); }
@font-face { font-family: "Geist"; font-weight: 600; src: url(data:font/woff2;base64,${fonts.semibold}) format("woff2"); }`
    : "";
  return `${fontFaces}
:root { ${vars} }
@page { size: ${page.size}; margin: 16mm 18mm; }
* { box-sizing: border-box; }
html, body { margin: 0; padding: 0; }
body { background: #e8e8e8; color: var(--text-on-paper); font-family: "Geist", sans-serif; font-size: 10pt; line-height: 1.4;
  ${v.ligatures ? "" : "font-variant-ligatures: no-common-ligatures;"} }
.page { background: var(--surface-paper); margin: 0 auto; }
@media screen { .page { width: ${page.width}; min-height: ${page.height}; padding: 16mm 18mm; } }
@media print { body { background: none; } .page { width: auto; min-height: 0; padding: 0; } }
h1 { font-size: 18pt; line-height: 1.2; font-weight: 600; margin: 0; }
.headline { margin: var(--space-25) 0 0; }
.contact { margin: var(--space-50) 0 0; font-size: 9pt; color: var(--text-on-paper-muted);
  ${v.contactSeparators ? "" : "display: flex; flex-wrap: wrap; gap: var(--space-50) var(--space-100);"} }
.contact a { color: inherit; text-decoration: none; }
${v.noBreakAtHyphen ? ".contact > span:not(.sep), a, .nw { white-space: nowrap; }" : ""}
section { margin-top: var(--space-200); }
h2 { font-size: 9pt; line-height: 1.3; font-weight: 600; text-transform: uppercase; letter-spacing: .08em;
  color: var(--text-on-paper-muted); border-bottom: 1px solid var(--gray-200); padding-bottom: var(--space-25);
  margin: 0 0 var(--space-50); ${v.breakRules ? "break-after: avoid;" : ""} }
.entry { margin-top: var(--space-100); ${v.breakRules ? "break-inside: avoid;" : ""} }
.entry:first-of-type { margin-top: 0; }
.l1 { font-weight: 400; ${v.datesRight === "flex" ? "display: flex; justify-content: space-between; gap: var(--space-100);" : ""} }
.l1 .role { font-weight: 600; }
.l1 .dates { color: var(--text-on-paper-muted); ${v.datesRight === "float" ? "float: right; margin-left: var(--space-100);" : ""} }
.l1::after { content: ""; display: table; clear: both; }
.l2 { color: var(--text-on-paper-muted); font-size: 9pt; }
ul { margin: var(--space-25) 0 0; padding-left: 14pt; }
li { margin: 0; ${textWrapPretty ? "text-wrap: pretty;" : ""} }
p { margin: 0; ${textWrapPretty ? "text-wrap: pretty;" : ""} }
${v.breakRules ? "p, li { orphans: 2; widows: 2; }" : ""}
.skills p + p { margin-top: var(--space-25); }
.group { font-weight: 600; }`;
}

function sep(v) {
  return v.contactSeparators ? `<span class="sep"> · </span>` : " ";
}

function entryLine(v, mainHtml, dates) {
  if (!dates) return `<p class="l1">${mainHtml}</p>`;
  if (v.datesRight === "flex") return `<p class="l1"><span>${mainHtml}</span><span class="dates">${escapeHtml(dates)}</span></p>`;
  if (v.datesRight === "float") return `<p class="l1"><span class="dates">${escapeHtml(dates)}</span>${mainHtml}</p>`;
  return `<p class="l1">${mainHtml} | <span class="dates">${escapeHtml(dates)}</span></p>`;
}

function bullets(list, tx = escapeHtml) {
  if (!list?.length) return "";
  return `<ul>${list.map((b) => `<li data-id="${escapeHtml(b.id)}">${tx(b.text)}</li>`).join("")}</ul>`;
}

/** Envuelve en <span class="nw"> cada palabra con guion interno, para que la línea no se corte en el guion. */
function noBreakAtHyphen(escaped) {
  return escaped.replace(/(\S*[\p{L}\p{N}]-[\p{L}\p{N}]\S*)/gu, '<span class="nw">$1</span>');
}

function link(url, label, unsafe) {
  if (unsafe) return `<a href="${url}">${label ?? url}</a>`; // solo para la prueba de seguridad
  const href = safeUrl(url);
  const text = escapeHtml(label ?? visibleUrl(url));
  return href ? `<a href="${escapeHtml(href)}">${text}</a>` : text;
}

/** Cuerpo del CV: lo único que cambia al editar. */
export function renderCvBody(cv, opts = {}) {
  const { variant = "v1", unsafeNoEscape = false } = opts;
  const v = VARIANTS[variant];
  const lang = cv.meta?.lang === "en" ? "en" : "es";
  const t = TITLES[lang];
  const c = cv.content;
  const e = unsafeNoEscape ? (x) => String(x ?? "") : escapeHtml;
  // tx: texto visible. Igual que e(), más el ajuste de v2 sobre palabras con guion.
  const tx = !unsafeNoEscape && v.noBreakAtHyphen ? (x) => noBreakAtHyphen(escapeHtml(x)) : e;
  const out = [];

  const contactItems = [];
  if (c.contact.email) contactItems.push(unsafeNoEscape ? e(c.contact.email) : link(`mailto:${c.contact.email}`, c.contact.email));
  if (c.contact.phone) contactItems.push(e(c.contact.phone));
  if (c.contact.location) contactItems.push(e(c.contact.location));
  for (const l of c.contact.links ?? []) contactItems.push(link(l.url, unsafeNoEscape ? l.url : visibleUrl(l.url), unsafeNoEscape));
  out.push(`<header><h1>${e(c.contact.fullName)}</h1>`);
  if (c.contact.headline) out.push(`<p class="headline">${e(c.contact.headline)}</p>`);
  if (contactItems.length) out.push(`<p class="contact">${contactItems.map((x) => `<span>${x}</span>`).join(sep(v))}</p>`);
  out.push(`</header>`);

  const section = (key, title, inner) => inner && out.push(`<section data-section="${key}"><h2>${e(title)}</h2>${inner}</section>`);
  const b = unsafeNoEscape ? (list) => (list?.length ? `<ul>${list.map((x) => `<li>${x.text}</li>`).join("")}</ul>` : "") : (list) => bullets(list, tx);

  if (c.summary?.text) section("summary", t.summary, `<p data-id="${e(c.summary.id)}">${tx(c.summary.text)}</p>`);

  section("experience", t.experience, (c.experience ?? []).map((x) =>
    `<div class="entry" data-id="${e(x.id)}">${entryLine(v, `<span class="role">${e(x.role)}</span> · ${e(x.company)}`, formatRange(x.dates, t))}` +
    `${x.location ? `<p class="l2">${e(x.location)}</p>` : ""}${b(x.bullets)}</div>`).join(""));

  section("education", t.education, (c.education ?? []).map((x) =>
    `<div class="entry" data-id="${e(x.id)}">${entryLine(v, `<span class="role">${e(x.degree)}</span> · ${e(x.institution)}`, formatRange(x.dates, t))}` +
    `${x.area ? `<p class="l2">${e(x.area)}</p>` : ""}${b(x.bullets)}</div>`).join(""));

  section("projects", t.projects, (c.projects ?? []).map((x) =>
    `<div class="entry" data-id="${e(x.id)}">${entryLine(v, `<span class="role">${e(x.name)}</span>`, formatRange(x.dates, t))}` +
    `${x.technologies?.length ? `<p class="l2">${e(t.technologies)}: ${tx(x.technologies.join(", "))}</p>` : ""}` +
    `${x.url ? `<p class="l2">${link(x.url, undefined, unsafeNoEscape)}</p>` : ""}${b(x.bullets)}</div>`).join(""));

  section("skills", t.skills, (c.skills ?? []).length
    ? `<div class="skills">${c.skills.map((g) => `<p data-id="${e(g.id)}"><span class="group">${e(g.name)}:</span> ${tx(g.skills.map((s) => s.name).join(", "))}</p>`).join("")}</div>`
    : "");

  section("languages", t.languages, (c.languages ?? []).length
    ? `<p>${c.languages.map((l) => `${e(l.language)} (${e(l.level)})`).join(" · ")}</p>` : "");

  section("certifications", t.certifications, (c.certifications ?? []).map((x) =>
    `<div class="entry" data-id="${e(x.id)}">${entryLine(v, `<span class="role">${e(x.name)}</span>${x.issuer ? ` · ${e(x.issuer)}` : ""}`, formatPartialDate(x.date, t))}` +
    `${x.url ? `<p class="l2">${link(x.url, undefined, unsafeNoEscape)}</p>` : ""}</div>`).join(""));

  for (const s of c.customSections ?? []) {
    section(`custom-${s.id}`, s.title, s.items.map((x) =>
      `<div class="entry" data-id="${e(x.id)}">${entryLine(v, `<span class="role">${e(x.title)}</span>${x.subtitle ? ` · ${e(x.subtitle)}` : ""}`, formatRange(x.dates, t))}${b(x.bullets)}</div>`).join(""));
  }

  return `<main class="page">${out.join("")}</main>`;
}

/** Cáscara: CSS, tokens y fuentes. No depende del contenido; la vista previa la carga una sola vez. */
export function renderCvHead(cv, opts = {}) {
  const { variant = "v1", pageSize = "A4", tokens = DEFAULT_PAPER_TOKENS, textWrapPretty = false, fonts = null, csp = true } = opts;
  if (!VARIANTS[variant]) throw new Error(`variante desconocida: ${variant}`);
  if (!PAGE[pageSize]) throw new Error(`tamaño de página desconocido: ${pageSize}`);
  // CSP: sin scripts, sin red. Solo estilos inline y fuentes/imágenes data:. `csp: false` solo en la prueba de seguridad.
  const cspMeta = csp ? `<meta http-equiv="Content-Security-Policy" content="default-src 'none'; style-src 'unsafe-inline'; font-src data:; img-src data:">` : "";
  return `<meta charset="utf-8">${cspMeta}` +
    `<title>${escapeHtml(cv.content.contact.fullName)}</title><style>${css({ variant, pageSize, tokens, textWrapPretty, fonts })}</style>`;
}

export function renderCvParts(cv, opts = {}) {
  return { head: renderCvHead(cv, opts), body: renderCvBody(cv, opts) };
}

export function renderCvHtml(cv, opts = {}) {
  const lang = cv.meta?.lang === "en" ? "en" : "es";
  const { head, body } = renderCvParts(cv, opts);
  return `<!doctype html><html lang="${lang}"><head>${head}</head><body>${body}</body></html>`;
}
