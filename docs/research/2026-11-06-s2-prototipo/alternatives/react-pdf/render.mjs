// Alternativa @react-pdf/renderer del template del CV, spike S2 (#8). Prototipo descartable: no es código de producto.
// Imita la variante v2 de template/render-cv-html.mjs (ver el comentario de VARIANTS ahí). JS plano con
// React.createElement, sin paso de build. Corre dentro de la imagen s2-tools-node (node 24).
//
//   node render.mjs <out> <dir de fixtures>...              → <out>/pdf/<cv>.reactpdf.<A4|Letter>.pdf
//   node render.mjs --bench <N> <dir de fixtures>...         → N renders A4 por CV en este mismo proceso
//                                                               (uno de calentamiento antes), una fila TSV por render
//
// Diferencias con el HTML que no se pueden copiar tal cual (anotadas en el reporte):
// - No hay `white-space: nowrap`. El corte de línea parte las palabras solo en U+0020 y después llama a
//   hyphenationCallback por palabra; devolviendo [w] no se corta nunca dentro de una palabra (cubre las
//   palabras con guion y las URLs). Para que un dato de contacto con espacios («+54 9 11 …») no se parta,
//   sus espacios se cambian por U+00A0 (NBSP), que sí queda en la capa de texto.
// - No genera PDF etiquetado: react-pdf no le pasa `tagged` a pdfkit ni arma el árbol de estructura.
// - «break-after: avoid» del h2: el título va en un View wrap={false} junto con la primera entrada; en las
//   secciones sin entradas (resumen, habilidades, idiomas), con minPresenceAhead.
import { readFileSync, writeFileSync, mkdirSync, readdirSync } from "node:fs";
import { join, basename } from "node:path";
import { createRequire } from "node:module";
import { pathToFileURL } from "node:url";
import { TITLES, formatRange, formatPartialDate, visibleUrl, safeUrl } from "../../template/render-cv-html.mjs";

// Las dependencias viven en tools/node/node_modules (ver tools/node/package.json, versiones fijas). Como este
// archivo está fuera de esa carpeta, la resolución de ESM no las encuentra sola: se resuelven desde ahí.
const require = createRequire(new URL("../../tools/node/package.json", import.meta.url));
const React = (await import(pathToFileURL(require.resolve("react")))).default;
const { Document, Page, View, Text, Link, Font, renderToBuffer } = await import(pathToFileURL(require.resolve("@react-pdf/renderer")));
const h = React.createElement;

// Geist desde el paquete npm (el mismo de tools/node y front/). `geist` no exporta package.json: ruta directa.
const geistDir = new URL("../../tools/node/node_modules/geist/dist/fonts/geist-sans/", import.meta.url).pathname;
Font.register({
  family: "Geist",
  fonts: [
    { src: join(geistDir, "Geist-Regular.ttf"), fontWeight: 400 },
    { src: join(geistDir, "Geist-SemiBold.ttf"), fontWeight: 600 },
  ],
});
// Sin partición de palabras: ni guiones agregados ni cortes dentro de «end-to-end» o de una URL.
Font.registerHyphenationCallback((word) => [word]);

// Tokens del papel (DEFAULT_PAPER_TOKENS); 1px CSS = 0.75pt.
const INK = "#111111", MUTED = "#4D4D4D", GRAY_200 = "#CCCCCC";
const S25 = 1.5, S50 = 3, S100 = 9, S200 = 12;
const NBSP = " ";
const PAGE_SIZE = { A4: "A4", Letter: "LETTER" };

const st = {
  page: { paddingTop: "16mm", paddingBottom: "16mm", paddingHorizontal: "18mm", fontFamily: "Geist", fontWeight: 400,
          fontSize: 10, lineHeight: 1.4, color: INK, fontFeatureSettings: { liga: false, clig: false } },
  h1: { fontSize: 18, lineHeight: 1.2, fontWeight: 600 },
  headline: { marginTop: S25 },
  // lineHeight sin unidad se resuelve a puntos donde se declara (en Page: 1.4 × 10 = 14pt) y así se hereda;
  // los textos de 9pt lo repiten para quedar en 1.4 × 9, como en CSS.
  contact: { marginTop: S50, fontSize: 9, lineHeight: 1.4, color: MUTED },
  contactLink: { color: MUTED, textDecoration: "none" },
  section: { marginTop: S200 },
  h2: { fontSize: 9, lineHeight: 1.3, fontWeight: 600, textTransform: "uppercase", letterSpacing: 0.08 * 9, color: MUTED,
        borderBottomWidth: 0.75, borderBottomColor: GRAY_200, borderBottomStyle: "solid", paddingBottom: S25, marginBottom: S50 },
  entry: { marginTop: S100 },
  role: { fontWeight: 600 },
  dates: { color: MUTED },
  l2: { fontSize: 9, lineHeight: 1.4, color: MUTED },
  // El estilo por defecto de Chrome para <a>, que v2 deja en los links de proyectos y certificaciones.
  uaLink: { color: "#0000EE", textDecoration: "underline" },
  ul: { marginTop: S25 },
  li: { flexDirection: "row" },
  // Disco dibujado como en Chrome (no es texto): 14pt de sangría hasta el texto, centrado en la altura x.
  dot: { width: 3.2, height: 3.2, borderRadius: 1.6, backgroundColor: INK, marginLeft: 4.5, marginRight: 6.3, marginTop: 6.1 },
  liText: { flex: 1 },
  skillP: { marginTop: S25 },
};

function link(url, label, style) {
  const href = safeUrl(url);
  const text = label ?? visibleUrl(url);
  return href ? h(Link, { src: href, style }, text) : text;
}

function entryLine(main, dates) {
  return dates ? h(Text, null, ...main, " | ", h(Text, { style: st.dates }, dates)) : h(Text, null, ...main);
}

function bullets(list) {
  if (!list?.length) return null;
  return h(View, { style: st.ul },
    ...list.map((b) => h(View, { key: b.id, style: st.li }, h(View, { style: st.dot }), h(Text, { style: st.liText }, b.text))));
}

function entry(i, key, children) {
  return h(View, { key, wrap: false, style: i === 0 ? null : st.entry }, ...children.filter(Boolean));
}

function heading(title) {
  return h(Text, { style: st.h2, bookmark: { title, fit: false, expanded: false } }, title);
}

/** Sección con entradas: el título y la primera entrada van juntos (break-after: avoid). */
function entrySection(key, title, entries) {
  if (!entries.length) return null;
  const [first, ...rest] = entries;
  return h(View, { key, style: st.section }, h(View, { wrap: false }, heading(title), first), ...rest);
}

/** Sección de párrafos: el título pide al menos dos líneas debajo en la misma página. */
function textSection(key, title, ...children) {
  return h(View, { key, style: st.section },
    h(View, { minPresenceAhead: 28 }, heading(title)), ...children);
}

export function cvDocument(cv, pageSize) {
  const lang = cv.meta?.lang === "en" ? "en" : "es";
  const t = TITLES[lang];
  const c = cv.content;
  const keep = (s) => String(s).replaceAll(" ", NBSP); // dato de contacto que no se parte

  const contact = [];
  if (c.contact.email) contact.push(link(`mailto:${c.contact.email}`, c.contact.email, st.contactLink));
  if (c.contact.phone) contact.push(keep(c.contact.phone));
  if (c.contact.location) contact.push(keep(c.contact.location));
  for (const l of c.contact.links ?? []) contact.push(link(l.url, undefined, st.contactLink));

  const body = [
    h(Text, { key: "h1", style: st.h1, bookmark: { title: c.contact.fullName, fit: false, expanded: true } }, c.contact.fullName),
    c.contact.headline ? h(Text, { key: "hl", style: st.headline }, c.contact.headline) : null,
    contact.length ? h(Text, { key: "ct", style: st.contact }, ...contact.flatMap((x, i) => (i ? [" · ", x] : [x]))) : null,
  ];

  if (c.summary?.text) body.push(textSection("summary", t.summary, h(Text, null, c.summary.text)));

  body.push(entrySection("experience", t.experience, (c.experience ?? []).map((x, i) => entry(i, x.id, [
    entryLine([h(Text, { style: st.role }, x.role), ` · ${x.company}`], formatRange(x.dates, t)),
    x.location ? h(Text, { style: st.l2 }, x.location) : null,
    bullets(x.bullets),
  ]))));

  body.push(entrySection("education", t.education, (c.education ?? []).map((x, i) => entry(i, x.id, [
    entryLine([h(Text, { style: st.role }, x.degree), ` · ${x.institution}`], formatRange(x.dates, t)),
    x.area ? h(Text, { style: st.l2 }, x.area) : null,
    bullets(x.bullets),
  ]))));

  body.push(entrySection("projects", t.projects, (c.projects ?? []).map((x, i) => entry(i, x.id, [
    entryLine([h(Text, { style: st.role }, x.name)], formatRange(x.dates, t)),
    x.technologies?.length ? h(Text, { style: st.l2 }, `${t.technologies}: ${x.technologies.join(", ")}`) : null,
    x.url ? h(Text, { style: st.l2 }, link(x.url, undefined, st.uaLink)) : null,
    bullets(x.bullets),
  ]))));

  if (c.skills?.length) {
    body.push(textSection("skills", t.skills, ...c.skills.map((g, i) =>
      h(Text, { key: g.id, style: i ? st.skillP : null }, h(Text, { style: st.role }, `${g.name}:`), ` ${g.skills.map((s) => s.name).join(", ")}`))));
  }

  if (c.languages?.length) {
    body.push(textSection("languages", t.languages, h(Text, null, c.languages.map((l) => `${l.language} (${l.level})`).join(" · "))));
  }

  body.push(entrySection("certifications", t.certifications, (c.certifications ?? []).map((x, i) => entry(i, x.id, [
    entryLine([h(Text, { style: st.role }, x.name), x.issuer ? ` · ${x.issuer}` : ""], formatPartialDate(x.date, t)),
    x.url ? h(Text, { style: st.l2 }, link(x.url, undefined, st.uaLink)) : null,
  ]))));

  for (const s of c.customSections ?? []) {
    body.push(entrySection(`custom-${s.id}`, s.title, s.items.map((x, i) => entry(i, x.id, [
      entryLine([h(Text, { style: st.role }, x.title), x.subtitle ? ` · ${x.subtitle}` : ""], formatRange(x.dates, t)),
      bullets(x.bullets),
    ]))));
  }

  return h(Document, { title: c.contact.fullName, author: c.contact.fullName, language: lang },
    h(Page, { size: PAGE_SIZE[pageSize], style: st.page }, ...body.filter(Boolean)));
}

function fixtures(dirs) {
  return dirs.flatMap((dir) => readdirSync(dir).filter((f) => f.endsWith(".json") && !f.includes("xss"))
    .map((f) => ({ name: basename(f, ".json"), cv: JSON.parse(readFileSync(join(dir, f), "utf8")) })));
}

const args = process.argv.slice(2);
if (args[0] === "--bench") {
  // Una fila por render (renderer, cv, iteración, ms); alternatives/bench.sh calcula mediana, mínimo y máximo.
  const n = Number(args[1]);
  for (const { name, cv } of fixtures(args.slice(2))) {
    await renderToBuffer(cvDocument(cv, "A4")); // calentamiento
    for (let i = 1; i <= n; i++) {
      const t0 = performance.now();
      await renderToBuffer(cvDocument(cv, "A4"));
      console.log(["reactpdf", name, i, (performance.now() - t0).toFixed(1)].join("\t"));
    }
  }
} else {
  const [out, ...dirs] = args;
  mkdirSync(join(out, "pdf"), { recursive: true });
  for (const { name, cv } of fixtures(dirs)) {
    for (const pageSize of ["A4", "Letter"]) {
      writeFileSync(join(out, "pdf", `${name}.reactpdf.${pageSize}.pdf`), await renderToBuffer(cvDocument(cv, pageSize)));
    }
  }
  console.log(`PDFs de react-pdf en ${join(out, "pdf")}`);
}
