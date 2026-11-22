// Alternativa Typst del template del CV, spike S2 (#8). Prototipo descartable: no es código de producto.
// Imita la variante v2 de template/render-cv-html.mjs: una columna, Geist 400/600 a 10pt, nombre a 18pt,
// contacto separado por « · » con los links como texto visible, títulos de sección por idioma,
// «Puesto · Empresa | fechas» en una sola línea de texto, viñetas, habilidades como «Grupo: a, b, c»,
// ligaduras apagadas, sin cortes de línea dentro de palabras con guion ni de links, entradas que no se
// parten entre páginas, A4 con márgenes de 16mm/18mm.
//
//   typst compile cv.typ out.pdf --root / --font-path /fonts --ignore-system-fonts \
//     --input data=/ruta/absoluta/al/cv.json --input page=A4|Letter
//
// Los datos del CV entran siempre como valores (#x), nunca como markup: un «*» o un «#» en el JSON
// se imprime tal cual y no puede ejecutar nada.

#let cv = json(sys.inputs.at("data"))
#let page-size = sys.inputs.at("page", default: "A4")
#let meta = cv.at("meta", default: (:))
#let lang = if meta.at("lang", default: "es") == "en" { "en" } else { "es" }
#let c = cv.content

// Los mismos textos que TITLES en template/render-cv-html.mjs.
#let TITLES = (
  es: (summary: "Resumen", experience: "Experiencia laboral", education: "Educación", projects: "Proyectos",
       skills: "Habilidades", languages: "Idiomas", certifications: "Certificaciones", present: "actualidad",
       technologies: "Tecnologías", months: ("ene", "feb", "mar", "abr", "may", "jun", "jul", "ago", "sep", "oct", "nov", "dic")),
  en: (summary: "Summary", experience: "Work Experience", education: "Education", projects: "Projects",
       skills: "Skills", languages: "Languages", certifications: "Certifications", present: "Present",
       technologies: "Technologies", months: ("Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec")),
)
#let t = TITLES.at(lang)

// Tokens del papel (DEFAULT_PAPER_TOKENS). 1px CSS = 0.75pt.
#let ink = rgb("#111111")
#let muted = rgb("#4D4D4D")
#let gray-200 = rgb("#CCCCCC")
#let px(n) = n * 0.75pt
#let space-25 = px(2)
#let space-50 = px(4)
#let space-100 = px(12)
#let space-200 = px(16)

// line-height de CSS con las métricas de Geist (hhea: ascender 1005, descender -295, upem 1000):
// el área de contenido mide 1.3em y la diferencia hasta `r` se reparte mitad arriba y mitad abajo.
// Con par.leading en 0, cada línea mide exactamente r × tamaño, como en Chrome.
#let lh(r) = (top-edge: 1.005em + (r - 1.3) / 2 * 1em, bottom-edge: -0.295em - (r - 1.3) / 2 * 1em)

// ---------- utilidades de datos (espejo de las del template HTML) ----------

#let get(d, k) = if d == none { none } else { d.at(k, default: none) }
#let has(v) = v != none and v != "" and v != () and v != (:)

/// Solo http(s), mailto y tel. Cualquier otro esquema se descarta (el texto queda, sin link).
#let safe-url(url) = {
  let raw = str(url).trim()
  let with-scheme = if raw.match(regex("^[a-zA-Z][a-zA-Z0-9+.-]*:")) != none { raw } else { "https://" + raw }
  if lower(with-scheme.split(":").at(0)) in ("http", "https", "mailto", "tel") { with-scheme } else { none }
}

/// Texto visible de un link: la URL sin el esquema ni la barra final.
#let visible-url(url) = str(url).replace(regex("^(?i)https?://"), "").replace(regex("/$"), "")

#let format-partial-date(value) = {
  if not has(value) { return "" }
  let parts = str(value).split("-")
  if parts.len() > 1 { t.months.at(int(parts.at(1)) - 1) + " " + parts.at(0) } else { parts.at(0) }
}

#let format-range(dates) = {
  if dates == none { return "" }
  let start = format-partial-date(get(dates, "start"))
  let end = if get(dates, "current") == true { t.present } else { format-partial-date(get(dates, "end")) }
  if start != "" and end != "" and start != end { start + " – " + end } else if start != "" { start } else { end }
}

// ---------- reglas de corte de v2 ----------

/// Texto visible con el ajuste de v2: una palabra con guion interno va en una caja, para que la línea no
/// se corte en el guion (pdftotext borra el guion de final de línea al unir: «AI-|assisted» → «AIassisted»).
#let tx(s) = {
  show regex("\\S*[\\p{L}\\p{N}]-[\\p{L}\\p{N}]\\S*"): it => box(it)
  text(str(s))
}

/// Link con el texto visible; la caja evita que la línea se corte dentro de la URL.
/// `ua: true` copia el estilo por defecto de Chrome para <a> (azul #0000EE, subrayado), que v2 deja en los
/// links de proyectos y certificaciones; en el contacto, v2 los pone del color del texto y sin subrayar.
#let a(url, label: none, ua: false) = {
  let href = safe-url(url)
  let shown = if label != none { label } else { visible-url(url) }
  if href == none { return box(text(shown)) }
  if ua { box(link(href, underline(offset: 1.5pt, text(fill: rgb("#0000EE"), shown)))) } else { box(link(href, shown)) }
}

// ---------- página y estilos ----------

#set document(title: c.contact.fullName, author: c.contact.fullName)
#set page(paper: if page-size == "Letter" { "us-letter" } else { "a4" }, margin: (x: 18mm, y: 16mm), fill: white)
#set text(font: "Geist", size: 10pt, weight: 400, fill: ink, lang: lang, ligatures: false, hyphenate: false, ..lh(1.4))
#set par(leading: 0pt, spacing: 0pt, justify: false)
#set block(spacing: 0pt)
// Viñeta dibujada (un círculo), no el carácter «•»: así la capa de texto queda como la de Chrome, que dibuja
// el disco de <li> como trazo. Con «•» como texto, pdfminer.six separó la viñeta de su línea y desordenó un
// bullet de sintetico-en-junior (layout de LAParams por defecto).
#set list(marker: box(width: 3.2pt, height: 0.53em, align(horizon, circle(radius: 1.6pt, fill: ink))),
  indent: 4.5pt, body-indent: 6.3pt, tight: true, spacing: 0pt)

// h1: el nombre. h2: títulos de sección, en mayúsculas, con una línea abajo y pegados a lo que sigue.
// La regla de transformación reemplaza el bloque por defecto del heading; el elemento sigue siendo un
// heading (etiqueta H1/H2 en el PDF y marcador en el índice), solo cambia cómo se dibuja.
#show heading: set text(weight: 600)
#show heading.where(level: 1): it => block(above: 0pt, below: 0pt, sticky: true,
  text(size: 18pt, ..lh(1.2), it.body))
#show heading.where(level: 2): it => block(above: space-200, below: space-50, inset: (bottom: space-25),
  stroke: (bottom: px(1) + gray-200), width: 100%, sticky: true,
  text(size: 9pt, fill: muted, tracking: 0.08em, ..lh(1.3), upper(it.body)))

#let l2(body) = par(text(size: 9pt, fill: muted, body))

/// Línea 1 de una entrada: «principal | fechas», todo en la misma línea de texto.
#let entry-line(main, dates) = if dates == "" { par(main) } else { par[#main | #text(fill: muted, dates)] }

// El margen de arriba del <ul> va en un bloque propio: `show list: set block(above: …)` no tiene efecto en 0.15.
#let bullets(list-of) = if has(list-of) { block(above: space-25, list(..list-of.map(b => tx(b.text)))) }

/// Entrada: nunca se parte entre páginas. La primera de la sección va pegada al título.
#let entry(i, body) = block(above: if i == 0 { 0pt } else { space-100 }, breakable: false, width: 100%, body)

#let role(s) = text(weight: 600, str(s))

// ---------- cuerpo ----------

// Encabezado
#heading(level: 1, c.contact.fullName)
#if has(get(c.contact, "headline")) {
  block(above: space-25, par(c.contact.headline))
}
#{
  let items = ()
  let ct = c.contact
  if has(get(ct, "email")) { items.push(a("mailto:" + ct.email, label: ct.email)) }
  if has(get(ct, "phone")) { items.push(box(text(ct.phone))) }
  if has(get(ct, "location")) { items.push(box(text(ct.location))) }
  for l in (if has(get(ct, "links")) { ct.links } else { () }) { items.push(a(l.url)) }
  if items.len() > 0 {
    block(above: space-50, par(text(size: 9pt, fill: muted, items.join(" · "))))
  }
}

// Resumen
#if has(get(get(c, "summary"), "text")) {
  heading(level: 2, t.summary)
  par(tx(c.summary.text))
}

// Experiencia
#let xs = get(c, "experience")
#if has(xs) {
  heading(level: 2, t.experience)
  for (i, x) in xs.enumerate() {
    entry(i, {
      entry-line([#role(x.role) · #x.company], format-range(get(x, "dates")))
      if has(get(x, "location")) { l2(x.location) }
      bullets(get(x, "bullets"))
    })
  }
}

// Educación
#let ed = get(c, "education")
#if has(ed) {
  heading(level: 2, t.education)
  for (i, x) in ed.enumerate() {
    entry(i, {
      entry-line([#role(x.degree) · #x.institution], format-range(get(x, "dates")))
      if has(get(x, "area")) { l2(x.area) }
      bullets(get(x, "bullets"))
    })
  }
}

// Proyectos
#let ps = get(c, "projects")
#if has(ps) {
  heading(level: 2, t.projects)
  for (i, x) in ps.enumerate() {
    entry(i, {
      entry-line(role(x.name), format-range(get(x, "dates")))
      if has(get(x, "technologies")) { l2[#t.technologies: #tx(x.technologies.join(", "))] }
      if has(get(x, "url")) { l2(a(x.url, ua: true)) }
      bullets(get(x, "bullets"))
    })
  }
}

// Habilidades
#let sk = get(c, "skills")
#if has(sk) {
  heading(level: 2, t.skills)
  for (i, g) in sk.enumerate() {
    block(above: if i == 0 { 0pt } else { space-25 },
      par[#text(weight: 600, g.name + ":") #tx(g.skills.map(s => s.name).join(", "))])
  }
}

// Idiomas
#let ls = get(c, "languages")
#if has(ls) {
  heading(level: 2, t.languages)
  par(ls.map(l => l.language + " (" + l.level + ")").join(" · "))
}

// Certificaciones
#let cs = get(c, "certifications")
#if has(cs) {
  heading(level: 2, t.certifications)
  for (i, x) in cs.enumerate() {
    let main = if has(get(x, "issuer")) [#role(x.name) · #x.issuer] else { role(x.name) }
    entry(i, {
      entry-line(main, format-partial-date(get(x, "date")))
      if has(get(x, "url")) { l2(a(x.url, ua: true)) }
    })
  }
}

// Secciones propias
#for s in (if has(get(c, "customSections")) { c.customSections } else { () }) {
  heading(level: 2, s.title)
  for (i, x) in s.items.enumerate() {
    let main = if has(get(x, "subtitle")) [#role(x.title) · #x.subtitle] else { role(x.title) }
    entry(i, {
      entry-line(main, format-range(get(x, "dates")))
      bullets(get(x, "bullets"))
    })
  }
}
