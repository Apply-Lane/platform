// Funciones que corren dentro del documento del CV (se inyectan con page.evaluate).
// Sin dependencias: el producto podría hacer lo mismo desde el front, sobre el iframe de la vista previa.

/** Líneas visuales del papel: [{ y (px desde el borde de .page), text }]. */
function previewLines(doc = document) {
  const page = doc.querySelector(".page");
  const top0 = page.getBoundingClientRect().top;
  const walker = doc.createTreeWalker(page, NodeFilter.SHOW_TEXT);
  const words = [];
  for (let n = walker.nextNode(); n; n = walker.nextNode()) {
    for (const m of n.data.matchAll(/\S+/g)) {
      const r = doc.createRange();
      r.setStart(n, m.index);
      r.setEnd(n, m.index + m[0].length);
      const rect = r.getClientRects()[0];
      if (rect) words.push({ y: rect.top - top0, x: rect.left, text: m[0] });
    }
  }
  const lines = [];
  for (const w of words) {
    const last = lines.at(-1);
    if (last && Math.abs(last.y - w.y) <= 2) last.words.push(w);
    else lines.push({ y: w.y, words: [w] });
  }
  return lines.map((l) => ({ y: l.y, text: l.words.sort((a, b) => a.x - b.x).map((w) => w.text).join(" ") }));
}

/**
 * Predice dónde corta las páginas el PDF, con las mismas reglas del template:
 * `.entry` y el encabezado no se parten (break-inside: avoid), un h2 no queda solo al pie
 * (break-after: avoid) y los párrafos dejan al menos 2 líneas de cada lado (orphans/widows: 2).
 * Devuelve el texto de la primera línea de cada página desde la segunda.
 */
function predictPageBreaks(contentHeightPx, doc = document) {
  const page = doc.querySelector(".page");
  const pad = parseFloat(getComputedStyle(page).paddingTop);
  const origin = page.getBoundingClientRect().top + pad;
  const units = [];
  const lineRects = (el) => {
    const r = doc.createRange();
    r.selectNodeContents(el);
    const tops = [];
    for (const rect of r.getClientRects()) {
      if (rect.height === 0) continue;
      const last = tops.at(-1);
      if (last && Math.abs(last.top - rect.top) <= 2) last.bottom = Math.max(last.bottom, rect.bottom);
      else tops.push({ top: rect.top, bottom: rect.bottom });
    }
    return tops.map((t) => ({ top: t.top - origin, bottom: t.bottom - origin }));
  };
  for (const el of page.querySelectorAll(":scope > header, section > h2, section > p, section .entry, section .skills > p")) {
    const r = el.getBoundingClientRect();
    const kind = el.matches("header, .entry") ? "atomic" : el.matches("h2") ? "heading" : "para";
    units.push({ el, kind, top: r.top - origin, bottom: r.bottom - origin, lines: kind === "para" ? lineRects(el) : null });
  }
  const firstText = (el, lineTop) => {
    if (lineTop === undefined) return el.textContent.trim().split(/\s+/).slice(0, 6).join(" ");
    const lines = previewLines(doc);
    const pageTop = page.getBoundingClientRect().top;
    const target = lineTop + origin - pageTop;
    const l = lines.find((x) => Math.abs(x.y - target) <= 2);
    return l ? l.text.split(" ").slice(0, 6).join(" ") : "?";
  };
  const breaks = [];
  let start = 0;
  for (let i = 0; i < units.length; i++) {
    const u = units[i];
    if (u.bottom - start <= contentHeightPx) continue;
    if (u.kind === "para" && u.lines.length >= 4) {
      let fit = u.lines.filter((l) => l.bottom - start <= contentHeightPx).length;
      if (fit > u.lines.length - 2) fit = u.lines.length - 2;
      if (fit >= 2) {
        breaks.push(firstText(u.el, u.lines[fit].top));
        start = u.lines[fit].top;
        i--; // el resto del párrafo puede necesitar otro corte
        continue;
      }
    }
    // Corte antes de la unidad; si la anterior es un h2, el h2 baja con ella.
    let j = i;
    if (j > 0 && units[j - 1].kind === "heading") j--;
    breaks.push(firstText(units[j].el));
    start = units[j].top;
  }
  return breaks;
}
