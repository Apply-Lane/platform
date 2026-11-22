// Lo que los chequeos esperan encontrar en el texto extraído de un PDF, derivado del JSON del CV.
//   expectedFor(cv)                       → para los PDFs que genera el template (orden incluido)
//   expectedFor(cv, { contentOnly: true }) → para los PDFs originales (sin títulos ni formato del template)
import { TITLES, formatRange, formatPartialDate, visibleUrl } from "../../template/render-cv-html.mjs";

export function expectedFor(cv, { contentOnly = false } = {}) {
  const lang = cv.meta?.lang === "en" ? "en" : "es";
  const t = TITLES[lang];
  const c = cv.content;
  const elements = []; // en orden de lectura
  const entries = [];  // para «fechas en la misma línea» y «entrada en una sola página»
  const add = (kind, text) => text && elements.push({ kind, text: String(text) });
  const title = (key) => !contentOnly && add("section", t[key]);

  add("name", c.contact.fullName);
  add("headline", c.contact.headline);
  add("contact", c.contact.email);
  add("contact", c.contact.phone);
  if (!contentOnly) add("contact", c.contact.location);
  if (!contentOnly) for (const l of c.contact.links ?? []) add("link", visibleUrl(l.url));

  if (c.summary?.text) { title("summary"); add("summary", c.summary.text); }

  const entry = (key, x, parts, dates, extra = []) => {
    for (const p of parts) add(`${key}-title`, p);
    for (const e of extra) add(`${key}-meta`, e);
    for (const b of x.bullets ?? []) add("bullet", b.text);
    entries.push({ section: key, id: x.id, titleParts: parts, dates, bullets: (x.bullets ?? []).map((b) => b.text) });
  };

  if (c.experience?.length) { title("experience"); for (const x of c.experience) entry("experience", x, [x.role, x.company], formatRange(x.dates, t), contentOnly ? [] : [x.location].filter(Boolean)); }
  if (c.education?.length) { title("education"); for (const x of c.education) entry("education", x, [x.degree, x.institution], formatRange(x.dates, t), contentOnly ? [] : [x.area].filter(Boolean)); }
  if (c.projects?.length) {
    title("projects");
    for (const x of c.projects) entry("projects", x, [x.name], formatRange(x.dates, t),
      contentOnly ? [] : [x.technologies?.length ? `${t.technologies}: ${x.technologies.join(", ")}` : null, x.url ? visibleUrl(x.url) : null].filter(Boolean));
  }
  if (c.skills?.length) { title("skills"); for (const g of c.skills) { if (!contentOnly) add("skill-group", `${g.name}:`); for (const s of g.skills) add("skill", s.name); } }
  if (c.languages?.length) { title("languages"); for (const l of c.languages) { add("language", l.language); add("language", l.level); } }
  if (c.certifications?.length) { title("certifications"); for (const x of c.certifications) entry("certifications", x, [x.name, x.issuer].filter(Boolean), formatPartialDate(x.date, t)); }
  for (const s of c.customSections ?? []) {
    if (!contentOnly) add("section", s.title);
    for (const x of s.items) entry("custom", x, [x.title, x.subtitle].filter(Boolean), formatRange(x.dates, t));
  }

  return {
    lang,
    contentOnly,
    elements,
    entries: entries.filter((e) => e.dates),
    pageEntries: entries.filter((e) => e.bullets.length),
    contact: { email: c.contact.email ?? null, phone: c.contact.phone ?? null },
    links: (c.contact.links ?? []).map((l) => visibleUrl(l.url)),
  };
}
