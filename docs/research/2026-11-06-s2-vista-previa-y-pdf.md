# S2: vista previa y PDF desde el mismo template

Fecha de investigación: 2026-11-06. Spike [S2, issue #8](https://github.com/Apply-Lane/platform/issues/8). Se comparó contra el [ADR-0001](../adr/0001-cv-estructurado.md) (los templates solo renderizan la estructura), el [ADR-0004](../adr/0004-stack.md) (contenedor `pdf` con navegador headless; desde la actualización del 2026-11-05 el template vive en el back), los chequeos de parseo de [§5.3 del alcance](../product/alcance-mvp.md), la [nota de filtros ATS](2026-11-01-filtros-ats.md), la estructura de CV de la [nota de S1](2026-11-05-s1-como-se-guarda-el-cv.md) y la [dirección de diseño §2](../design/direccion-de-diseno.md) («lo que se exporta es lo que se ve»). Fuentes primarias: documentación y código de Puppeteer, Playwright, Chrome DevTools Protocol y Gotenberg, especificaciones del W3C (CSS Fragmentation, Paged Media, Fonts), documentación de Typst, @react-pdf/renderer, pdfminer.six y pypdf. Las versiones de imágenes y paquetes valen al 2026-11-06.

Vocabulario según [GLOSSARY.md](../../GLOSSARY.md). Identificadores en inglés y en `código`.

**Qué no hay en esta nota.** No hay ADR: el issue está `ready-for-human` y la recomendación del final es una **hipótesis** para el equipo. El prototipo es descartable y no está en el repo (ver §10).

## 1. Resumen en 5 líneas

1. Sí: el template HTML impreso con Chromium headless (Puppeteer en un contenedor) da un PDF que cumple todos los chequeos de parseo de §5.3 que se pueden verificar sobre el archivo, con capa de texto, Geist embebida y subconjuntada, PDF tagged, 43 KB para una página y 61 KB para dos.
2. Pero no «gratis»: el template copiado del mock del editor falló dos chequeos. Las ligaduras de Geist («fi», «fl») salen como `U+FB01`/`U+FB02` en pdfminer.six y pypdf, y rompen la búsqueda literal de «eficiencia» o «confiable». Las fechas alineadas a la derecha con flex salen en otra línea que el título del puesto. Las dos cosas se arreglan con CSS (§6).
3. Vista previa y PDF coinciden: las 44 líneas de la página 1 caen en el mismo lugar, con menos de 1 pt de diferencia. Donde divergen es en los saltos de página: la vista previa es una hoja continua y el PDF mueve un puesto entero a la página 2. Para que el editor no mienta, la vista previa tiene que mostrar dónde corta la página (pregunta abierta, §9).
4. Números en una Mac Intel (i7-9750H) con Docker Desktop: exportación en caliente de unos 200 ms con el navegador vivo; en frío, 1,6 a 2,3 s levantando un contenedor por exportación. Imagen propia (Node slim + `chrome-headless-shell`): 257 MB comprimida y 706 MB en disco, menos que el «orden de 1 GB» que estimaba el ADR-0004.
5. Typst da el mejor PDF (34 KB, tagged, con un esquema de secciones, todos los chequeos en verde, 30 a 40 ms) y @react-pdf/renderer también pasa los chequeos con ajustes, pero los dos obligan a mantener un segundo template que ya no es el HTML de la vista previa. Quedan como plan B.

## 2. Pregunta y método

**Pregunta del issue.** ¿Renderizar el template HTML con un navegador headless en el contenedor `pdf` da un PDF que cumple los chequeos de parseo de §5.3 y se ve igual que la vista previa?

**CV de ejemplo.** Un CV real de un integrante del equipo, en español, pasado a mano al JSON de la nota de S1. Para respetar la privacidad, la nota lo describe solo por su forma. Original: una página A4 a dos columnas (barra lateral con foto, contacto, educación, idiomas y habilidades blandas). Contenido: contacto con email, teléfono, ubicación y dos links; perfil de dos párrafos; **cero puestos**; 2 entradas de educación; 3 proyectos (uno con tres bullets y dos con uno); 4 grupos de skills (27 skills en total); 2 idiomas. Sin certificaciones ni secciones personalizadas. La foto no se pasó al JSON porque S4 (#10) no decidió si el CV la admite. Con el template de una columna entra en **una página**.

Como el CV no tiene puestos, para probar saltos de página se armó una **variante larga**: el mismo CV más 5 puestos **sintéticos** (empresas ficticias «Ejemplo», tres bullets cada uno). Esa variante ocupa **dos páginas**, y sin reglas de corte el quinto puesto queda partido entre la página 1 y la 2.

**Template.** Una función pura `renderCvHtml(cv, { lang })` en JavaScript, sin dependencias, que devuelve un documento HTML completo. Ese mismo string es la vista previa (el front lo muestra en un `iframe` con `srcdoc`) y lo que imprime el contenedor `pdf`. Tiene una sola columna, el contacto como texto en el cuerpo, títulos de sección estándar en español («Perfil», «Experiencia laboral», «Educación», «Proyectos», «Habilidades», «Idiomas») y Geist 400 y 600 del mismo paquete npm que usa `front/` (`geist@1.9.1`, licencia OFL), embebida en el HTML como `data:` URI en woff2. Renderizar el HTML tarda 0,03 a 0,07 ms y produce entre 125 y 129 KB, de los cuales unos 92 KB son las fuentes.

Se probaron dos variantes del template:

- **v0**: copia los estilos del papel del mock del editor (`docs/design/mocks/ui.css`, `.paper`): las fechas del puesto a la derecha con `display: flex; justify-content: space-between`, el contacto en `span` separados por `gap`, `h2` con `letter-spacing: .08em` y ligaduras por defecto.
- **v1**: la versión corregida después de los chequeos (§6).

**Render.** Un servicio Node de unas 60 líneas con `puppeteer-core@25.16.0` y `chrome-headless-shell` 156.0.8078.47, la versión que fija esa versión de Puppeteer [5]. Mantiene un navegador vivo y abre una página por pedido: `POST /pdf` con el HTML devuelve el PDF. Llama a `page.pdf({ printBackground: true, preferCSSPageSize: true, tagged: true, outline: true })` [1][3], con JavaScript desactivado en la página y todas las peticiones bloqueadas salvo `data:`. Para comparar, el mismo HTML se imprimió con **Gotenberg 8.40.0** (imagen `-chromium`, misma versión de Chromium) por su ruta `/forms/chromium/convert/html` [9].

**Chequeos.** Un script corre sobre cada PDF:

- `pdfinfo`, `pdffonts` y `pdfimages` de Poppler 26.04.0.
- Tres extractores de texto: `pdftotext` de Poppler (modo crudo y `-layout`), pdfminer.six 20260107 [17] y pypdf 7.0.0 [18].
- Para cada extractor:
  - que aparezcan, en orden, los 29 elementos del CV (50 en la variante larga): nombre, contacto, títulos de sección, títulos de entrada, bullets completos, skills e idiomas;
  - que el email y el teléfono aparezcan una sola vez;
  - que no haya caracteres raros: ligaduras, uso privado, guion blando, letras espaciadas.
- Que las fechas queden en la misma línea que el título del puesto.
- Que cada entrada (título y todos sus bullets) quede en una sola página.

**Comparación visual.** Se capturó la vista previa con el mismo Chromium (media `screen`, 794 × 1123 px CSS, escala 2) y se rasterizó el PDF con `pdftoppm -r 192`, que da el mismo tamaño en píxeles. Además se compararon las posiciones de cada línea de texto: en la vista previa, medidas con `Range.getClientRects()`; en el PDF, con `pdftotext -bbox-layout`.

**Entorno.** MacBook con Intel i7-9750H y Docker Desktop 28.3.2 (VM con 12 CPU y 8 GB). Los tiempos son de esa máquina; en Apple Silicon o en Linux nativo cambian.

## 3. Resultados del prototipo

### Tiempos de exportación

| Escenario | Medición | Resultado |
|---|---|---|
| Caliente: navegador vivo, una página por pedido (Puppeteer) | 10 exportaciones por archivo, tiempo dentro del servicio | CV de 1 página: mediana 197 ms (149 a 350). CV de 2 páginas: mediana 198 ms (161 a 215). Por HTTP desde el host, 159 a 369 ms. |
| Primer pedido después de arrancar | | 558 ms |
| Arranque del servicio | `docker run` hasta que responde | 1,9 s, de los cuales el navegador tarda 467 ms en lanzar |
| Frío: un contenedor nuevo por exportación | 5 corridas de `docker run --rm` | 1,57 a 2,32 s de reloj. Dentro del contenedor: lanzar el navegador 150 a 266 ms y renderizar 180 a 346 ms; el resto es Docker. |
| Memoria del servicio | `docker stats` después de 50 exportaciones | 114 MiB |
| Gotenberg 8.40.0 | 12 pedidos multipart | primero 1,58 s; después 0,34 a 0,45 s |
| Typst 0.15.1 (binario, fuera de Docker) | 3 compilaciones por archivo | 0,03 a 0,04 s por proceso |
| @react-pdf/renderer 4.9.0 (Node 20, en proceso) | 5 renders | primero 218 ms; después 51 a 62 ms |

### Tamaño de las imágenes

«Comprimida» es lo que se descarga; «en disco», lo que ocupa descomprimida (`du -sx /` dentro del contenedor).

| Imagen | Comprimida | En disco | Cómo se midió |
|---|---|---|---|
| Propia: `node:24-bookworm-slim` + `puppeteer-core` + `chrome-headless-shell` | 257 MB | 706 MB (274 MB son el navegador) | `docker save` y `du` |
| `node:24-bookworm-slim` sola (referencia) | 81 MB | 235 MB | ídem |
| `gotenberg/gotenberg:8.40.0-chromium` | 507 MB | 1131 MB | ídem; Docker Hub informa 507 MB [10] |
| `ghcr.io/puppeteer/puppeteer:25.16.0` (oficial) | 803 MB | no medido | manifiesto del registry (amd64) [14]. No se pudo bajar: ver abajo. |
| `mcr.microsoft.com/playwright:v1.65.0-noble` (oficial) | 1003 MB | no medido | manifiesto del registry (amd64); trae Chromium, Firefox y WebKit [8] |
| `ghcr.io/typst/typst:0.15.1` | 29,5 MB | no medido | manifiesto del registry (amd64) [13] |

Los `docker pull` desde `ghcr.io` fallaron con `denied`, aun sin credenciales, en el Docker Desktop de esta máquina. Desde `curl`, el mismo registry respondía de forma anónima. La causa probable es una credencial vieja de `ghcr.io` en el almacén de credenciales de Docker Desktop. Por eso la imagen oficial de Puppeteer se midió por su manifiesto y no se usó. La imagen propia se armó con el zip de `chrome-headless-shell` del bucket oficial de Chrome for Testing [6] y con las dependencias de sistema que trae el propio zip (`deb.deps`), igual que hace `@puppeteer/browsers --install-deps` [5].

### Peso de los PDFs

| Archivo | Puppeteer | Gotenberg | Typst | react-pdf |
|---|---|---|---|---|
| CV real, 1 página | 42,8 KB | 48,2 KB | 34,2 KB | 24,9 KB |
| Variante larga, 2 páginas | 60,7 KB | 66,3 KB | 43,5 KB | 28,6 KB |

Referencia: el PDF original del CV, a dos columnas y con foto, pesa 614 KB, de los cuales 593 KB son la foto de 600 × 600 px.

## 4. Chequeo de parseo de §5.3, punto por punto

Archivo evaluado: el CV real con el template v1, exportado por el servicio Puppeteer. Gotenberg con el mismo HTML dio los mismos resultados en el CV real y en la variante larga (48,2 y 66,3 KB).

| Chequeo de §5.3 | Resultado | Evidencia |
|---|---|---|
| PDF o DOCX con capa de texto, no PDF-imagen | **Cumple** | Los tres extractores recuperan los 29 elementos completos y en orden. `pdfimages`: 0 imágenes. |
| Menos de 2,5 MB | **Cumple** | 42,8 KB (1 página) y 60,7 KB (2 páginas). El límite de Greenhouse [nota ATS, 9] queda 60 veces lejos. |
| Tipografía embebida (pedido del issue) | **Cumple** | `pdffonts`: `Geist-Regular` y `Geist-SemiBold`, CID TrueType, `emb yes`, `sub yes`, `uni yes`, es decir, embebidas, subconjuntadas y con mapa a Unicode. |
| Email y teléfono presentes y únicos | **Cumple** | Una aparición de cada uno en los cuatro textos extraídos. |
| Contacto en el cuerpo, no en encabezado, pie ni cuadro de texto | **Cumple** | Es un párrafo del flujo, debajo del nombre, sin `displayHeaderFooter` [1]. Según `pdftotext -bbox`, el email está a 87,7 pt del borde superior, dentro del área de contenido (el margen superior es de 45,4 pt). En el árbol de etiquetas el contacto es un `P`, no un artefacto de paginación. |
| Sin tablas, cuadros de texto ni columnas que desordenen el texto | **Cumple** | No hay tablas ni posicionamiento absoluto. El orden extraído es el mismo en `pdftotext`, `pdftotext -layout`, pdfminer.six y pypdf: 0 elementos fuera de orden. |
| Títulos de sección estándar | **Cumple** | En el árbol de etiquetas: un `H1` (nombre) y cinco `H2`. Se extraen en mayúsculas («EDUCACIÓN») por `text-transform`, sin letras separadas. |
| Cada empleo con título, empresa y rango de fechas completo y homogéneo | **Cumple en v1, falla en v0** | v1: «Rol · Empresa \| mes año – mes año» en una sola línea, en los tres extractores, con el mismo formato en todas las entradas. v0, con las fechas a la derecha por flex: `pdftotext` y pdfminer las sacan en una línea aparte, debajo del título. pypdf las deja juntas. RChilli pide título, empresa y fechas en la misma línea [nota ATS, 35]. |
| Sin gráficos, barras de skills ni íconos portando información | **Cumple** | 0 imágenes. Las skills son texto plano separado por comas. Las viñetas de lista se dibujan como marcador (`Lbl` en el árbol de etiquetas), sin texto que agregue información. |
| Sin caracteres raros portando información | **Cumple en v1, falla en v0** | v0: pdfminer.six y pypdf devuelven `ﬁ` (U+FB01) y `ﬂ` (U+FB02) en lugar de «fi» y «fl». Por eso 4 de los 29 elementos no se encuentran literalmente (los que contienen «eficiencia», «confiable», «planificación» y «flujos»). `pdftotext` las normaliza y no lo muestra. v1 (`font-variant-ligatures: no-common-ligatures`): sin ligaduras ni otros caracteres raros en ningún extractor. El `letter-spacing: .08em` de los títulos no produjo letras separadas. |
| Sin sección de referencias | **No aplica al render** | Depende del contenido: el template no tiene una sección de referencias, y el chequeo va en el análisis del CV, no en el export. |

Extras que no pide §5.3 y conviene saber:

- **PDF tagged.** `pdfinfo` informa `Tagged: yes`, con `Lang: es` tomado de `<html lang>`. El árbol de etiquetas tiene `Document`, `H1`, `H2`, `P`, `L`, `LI` y `Lbl`.
- **Esquema de secciones.** Con `outline: true`, Chrome arma un esquema con el `H1` y los `H2` anidados.
- **Etiquetas de PDF 2.0.** Chrome escribe etiquetas `Strong`, que son de PDF 2.0, dentro de un PDF 1.4, y Poppler lo advierte. No afectó la extracción de texto.
- **Valores por defecto distintos.** Puppeteer genera el PDF tagged por defecto [1]; Playwright no lo hace salvo que se pida `tagged: true` [7].

## 5. Vista previa contra PDF

**Misma página, misma diagramación.** En el CV de una página, la vista previa y el PDF tienen las mismas 44 líneas de texto, con los mismos cortes. La línea base de cada una cae entre 0,22 y 0,93 pt más arriba en el PDF, y el margen izquierdo difiere en 0,14 pt. A ojo son indistinguibles: en la captura ampliada coinciden los cortes de línea, los pesos y los grises.

**La diferencia píxel a píxel no sirve como métrica.** Comparando píxeles, el 6,4 % de la página difiere en más de un 25 % de gris. Aun alineando cada franja de texto con su mejor corrimiento (de −3 a −1 px a 192 dpi), queda un residuo del 64 % de la «tinta». Es el antialiasing: la vista previa la rasteriza Skia con *hinting* de pantalla y el PDF lo rasteriza Poppler. Por eso la comparación válida es la de posiciones de línea. Para la CI del template conviene comparar posiciones y cortes de línea, no capturas.

**Dónde sí difieren: los saltos de página.** En la variante larga, la vista previa (media `screen`) muestra una hoja continua: 48 líneas entran en la altura de la primera página. El PDF corta después de 45, porque `break-inside: avoid` manda el quinto puesto entero a la página 2. Las 45 líneas comunes coinciden con la misma tolerancia de menos de 1 pt. Como el editor de contenido muestra la vista previa al lado de los formularios, esta diferencia es la que haría que «el editor mienta» con un CV de dos páginas.

**Por qué coinciden.** El template no tiene reglas que cambien entre `screen` y `print`, salvo el «papel»:

- En pantalla, un `.page` de 210 mm con un padding igual al margen de `@page`.
- Al imprimir, `@page { size: A4; margin: 16mm 18mm }` y el `.page` sin padding ni alto mínimo.

Con `preferCSSPageSize: true`, el tamaño lo pone el CSS [1][3]. Si se olvida `min-height: 0` en `print`, aparece una página en blanco de más (pasó en el prototipo).

## 6. Hallazgos que cambian el template (y el mock)

1. **Ligaduras apagadas en el papel.** Agregar `font-variant-ligatures: no-common-ligatures` (o `none`) al CSS del CV. Las ligaduras comunes están activas por defecto en fuentes OpenType [15]. Chrome escribe la ligadura «fi» de Geist como un solo carácter Unicode `U+FB01`: pdfminer.six y pypdf lo devuelven tal cual y la búsqueda literal de «eficiencia» falla. pypdf documenta que esa ambigüedad existe [18]. Typst, con ligaduras activas, no tuvo el problema: su PDF devuelve «fi» en los cuatro extractores. Es un comportamiento del motor y por eso hay que medirlo con cada uno.
2. **Fechas en la misma línea del título, como texto.** «Rol · Empresa | fechas» en una sola línea, inline. Las fechas alineadas a la derecha con flex quedan muy lejos del título en el eje x, y dos de tres extractores las separan en otra línea. Si diseño quiere la columna de fechas a la derecha, hay que volver a medirla con los tres extractores antes de adoptarla. El mock `.paper .pjob .l1` usa hoy el patrón que falla.
3. **Separadores visibles entre datos de contacto.** Con el `gap` de flex del mock, los extractores insertaron espacios y el contacto salió bien. Igual conviene un « · » de texto entre cada dato: no depende de cómo cada extractor interprete un hueco horizontal.
4. **Reglas de corte por entrada.** `.entry { break-inside: avoid }`, `h2 { break-after: avoid }` y `orphans`/`widows: 2` en párrafos y bullets [12]. Sin ellas, el título y la ubicación del quinto puesto quedaron solos al pie de la página 1 y sus tres bullets en la 2. Con ellas, el puesto pasa entero a la página 2. Límite de la especificación: si una entrada sola mide más que una página, el navegador «may break anywhere» [12]. Para un puesto de CV no es realista.
5. **Fuentes embebidas en el HTML, no del sistema.** Con las fuentes como `data:` URI, el contenedor `pdf` no necesita red ni fuentes instaladas, y la imagen puede ser `slim`. La imagen oficial de Puppeteer instala fuentes CJK, tailandesas y árabes [4], que este template no usa.
6. **Endurecer el contenedor.** El prototipo corre con `--no-sandbox`, usuario sin privilegios, JavaScript desactivado en la página e intercepción que bloquea todo pedido que no sea `data:`. La guía de Puppeteer pide la capacidad `SYS_ADMIN` para correr con sandbox [2]. En Compose, el contenedor `pdf` iría en una red interna sin salida y solo el `backend` le hablaría.

## 7. Alternativas

| | Chromium + Puppeteer, imagen propia (prototipo) | Gotenberg 8 (`-chromium`) | Playwright (imagen oficial) | Typst 0.15 | @react-pdf/renderer 4.9 |
|---|---|---|---|---|---|
| Mismo template que la vista previa | Sí: imprime el mismo HTML | Sí: mismo HTML, mismo Chromium | Sí | No: template aparte en Typst. La vista previa podría ser el SVG o PNG que exporta Typst [13], pero dejaría de ser HTML editable en vivo. | No: componentes propios (`View`, `Text`). La vista previa sería el PDF (`PDFViewer`) [16] o un segundo template HTML. |
| Capa de texto y orden (4 extractores) | Sí (v1) | Sí (v1) | No probado; mismo motor | Sí | Sí, desactivando la hiphenación. Por defecto corta palabras con guion («estratégi-camente») y 3 de 4 extractores no encuentran el perfil. Se apaga con `Font.registerHyphenationCallback` [16]. |
| Ligaduras | Hay que apagarlas por CSS | Ídem | Ídem | Sin problema | Sin problema en la prueba |
| PDF tagged / esquema | Sí / sí (H1 y H2) | Sí / sí (`generateTaggedPdf`, `generateDocumentOutline`) [9] | Sí si se pide (`tagged` vale `false` por defecto) [7] | Sí por defecto; PDF/UA-1 opcional [13]; esquema con las 5 secciones | No / no (`Tagged: no`, PDF 1.3) |
| Saltos de página | `break-inside: avoid` (probado) | Ídem | Ídem | `block(breakable: false)` y títulos `sticky` (probado) | `wrap={false}` y `minPresenceAhead` (probado) |
| Fuentes | woff2 embebida en el HTML | Ídem | Ídem | TTF/OTF con `--font-path` | Solo TTF y WOFF, sin fuentes variables [16] |
| Tiempo por exportación | ~200 ms en caliente | ~400 ms en caliente | No medido | 30 a 40 ms | 50 a 60 ms en caliente |
| Imagen o dependencia | 257 MB comprimida / 706 MB en disco | 507 / 1131 MB | 1003 MB comprimida | 29,5 MB comprimida (o el binario de 17 MB) | Sin contenedor: 37 MB de `node_modules` en el back |
| Código propio | Servicio de ~60 líneas | Ninguno: API HTTP lista | Igual que Puppeteer | Template nuevo | Template nuevo |
| Riesgo principal | Mantener el servicio y la versión de Chrome | Imagen el doble de pesada; versión de Chromium atada a la de Gotenberg (v9.0.0 salió el 2026-11-05) | La imagen trae tres navegadores | Dos templates que divergen; el equipo aprende Typst | Dos templates; subconjunto de CSS sin tagging |

No se evaluaron WeasyPrint (es el motor que generó el PDF original del CV) ni Paged.js. Los dos resolverían la paginación de otra forma.

## 8. Recomendación (hipótesis para el equipo, no decisión)

**Chromium headless con `puppeteer-core` en una imagen propia** para el contenedor `pdf`, imprimiendo el mismo HTML que muestra la vista previa:

- **Imagen**: `node:24-bookworm-slim` + `chrome-headless-shell` en la versión que fija Puppeteer [5][6], sin fuentes del sistema. Mide 257 MB comprimida y la mitad que Gotenberg en disco.
- **Servicio**: un servicio HTTP mínimo (`POST /pdf` con el HTML, devuelve el PDF) con el navegador vivo y una página por pedido. Tarda unos 200 ms por exportación.
- **Opciones de `page.pdf`**: `preferCSSPageSize`, `printBackground`, `tagged` y `outline`.
- **Template**: vive en el back como función pura `CvContent → HTML`, como pide la actualización del ADR-0004. El front muestra ese HTML en un `iframe`.
- **Reglas del template**: las de §6 (ligaduras apagadas, fechas inline, separadores de texto, reglas de corte, fuentes embebidas).
- **CI**: un test que exporte los CVs de ejemplo y corra los chequeos de §4 con al menos `pdftotext` y pdfminer.six, más la comparación de posiciones de línea de §5.

**Gotenberg** es la alternativa si el equipo prefiere no mantener ese servicio: mismo motor, mismos resultados, API lista. A cambio, la imagen es el doble y cada exportación tarda unos 200 ms más. **Typst** es el plan B si Chromium da problemas: el mejor PDF y el más liviano, al precio de un segundo template y de una vista previa que deja de ser HTML.

Motivo: es la única opción en la que la vista previa y el PDF salen del mismo template, que es lo que pide el ADR-0004 y la dirección de diseño. El costo que preocupaba (una imagen «del orden de 1 GB») resultó menor. Lo que se resigna: el template depende de reglas de CSS que hay que testear (las de §6), y la vista previa tiene que resolver la paginación (§9, pregunta 1).

## 9. Preguntas abiertas para el equipo

1. **Paginación en la vista previa.** Con dos páginas, la vista previa continua no muestra dónde corta. Opciones:
   - (a) marcar el corte, calculando en el front dónde cae con las mismas reglas;
   - (b) paginar la vista previa con Paged.js (no evaluado);
   - (c) mostrar el PDF ya exportado, que pierde la edición en vivo;
   - (d) pedir que el CV entre en una página y avisar cuando no.
2. **Columna de fechas a la derecha.** ¿Diseño la quiere? Hoy falla en dos extractores (§6, punto 2). Si sí, hay que buscar un CSS que la mantenga en la misma línea de texto y volver a medirla.
3. **Contenedor por exportación o servicio vivo.** ¿El `pdf` arranca un navegador por exportación (1,6 a 2,3 s) o mantiene uno vivo (~200 ms, 114 MiB)? Para una persona local las dos sirven; el servicio vivo es lo que hace sentir instantáneo el «Exportar PDF».
4. **Sandbox.** ¿Se corre Chrome con sandbox (`SYS_ADMIN` o perfil seccomp [2]), o alcanza con `--no-sandbox` más JavaScript apagado, sin red y usuario sin privilegios?
5. **¿Se adopta el tagging?** Chrome escribe etiquetas de PDF 2.0 dentro de un PDF 1.4 (§4). ¿Se valida con un chequeo de PDF/UA, o alcanza con que los extractores lean bien?
6. **Foto (S4, #10).** Si el CV admite foto, hay que medir el peso: en el original, la foto es el 97 % del archivo. Habría que reescalarla antes de embeberla.
7. **`ghcr.io` en Docker Desktop.** Si a otros les falla el `pull` como acá, T08 debería usar imágenes de Docker Hub o documentar `docker logout ghcr.io`.

## 10. Prototipo: dónde quedó y cómo reproducirlo

El prototipo es descartable y quedó **fuera del repo**, en el scratchpad de la sesión del spike, con los datos del CV real (JSON, HTML, PDFs, capturas y textos extraídos). Lo que tiene datos personales no se sube. Para reproducirlo con otro CV:

1. **Datos**: un `cv.json` con la estructura de la nota de S1 (`schemaVersion`, `contact`, `summary`, `experience`, `education`, `skills`, `projects`, `languages`, `certifications`, `customSections`). Para la variante larga, sumarle puestos sintéticos hasta pasar a dos páginas.
2. **Template**: `renderCvHtml(cv)` → HTML con `@font-face` de `Geist-Regular.woff2` y `Geist-SemiBold.woff2` del paquete `geist@1.9.1` como `data:` URI. Las reglas que importan:
   ```css
   @page { size: A4; margin: 16mm 18mm; }
   body { font-variant-ligatures: no-common-ligatures; }
   @media screen { .page { width: 210mm; min-height: 297mm; padding: 16mm 18mm; background: #fff; } }
   @media print  { .page { width: auto; min-height: 0; padding: 0; } }
   h2 { break-after: avoid; }
   .entry { break-inside: avoid; }
   p, li { orphans: 2; widows: 2; }
   ```
3. **Imagen `pdf`**:
   ```dockerfile
   FROM node:24-bookworm-slim
   # zip de chrome-headless-shell 156.0.8078.47 (linux64) del bucket de Chrome for Testing, en ./dl
   RUN --mount=type=bind,source=dl,target=/dl apt-get update && apt-get install -y --no-install-recommends unzip \
    && unzip -q /dl/chrome-headless-shell-linux64.zip -d /opt \
    && apt-get satisfy -y --no-install-recommends "$(tr '\n' ',' < /opt/chrome-headless-shell-linux64/deb.deps | sed 's/,*$//')" \
    && apt-get purge -y unzip && apt-get autoremove -y && apt-get clean && rm -rf /var/lib/apt/lists/*
   WORKDIR /app
   COPY package.json ./          # { "dependencies": { "puppeteer-core": "25.16.0" } }
   RUN npm install --omit=dev
   ENV CHROME_PATH=/opt/chrome-headless-shell-linux64/chrome-headless-shell
   RUN useradd -r -m pdf
   USER pdf
   COPY server.mjs ./            # navegador vivo; POST /pdf → page.pdf({ printBackground, preferCSSPageSize, tagged, outline })
   CMD ["node", "server.mjs"]
   ```
   Con buena red, `npx @puppeteer/browsers install chrome-headless-shell@156.0.8078.47 --install-deps` reemplaza el zip, pero necesita `unzip` y `apt-get update` antes. Sin `unzip`, falla con «no zip archiver is available».
4. **Chequeos**:
   - `pdfinfo`, `pdffonts`, `pdfimages -list` y `pdftotext` (crudo, `-layout`, `-bbox-layout` y por página) con Poppler;
   - `pdfminer.high_level.extract_text` y `PdfReader(...).pages[i].extract_text()` en un contenedor `python:3.13-slim` con `pdfminer.six==20260107` y `pypdf==7.0.0`;
   - buscar cada elemento del JSON en orden sobre el texto con espacios normalizados;
   - buscar `[ﬀ-ﬆ]`, `­` y letras espaciadas;
   - para los saltos, ubicar la página del título de cada entrada y exigir que todos sus bullets estén en esa página.
5. **Comparación**: captura del HTML con el mismo Chromium (viewport 794 × 1123, `deviceScaleFactor: 2`) contra `pdftoppm -r 192`, y posiciones de línea (`Range.getClientRects()` × 0,75 contra `pdftotext -bbox-layout`).

## Fuentes

Consultadas el 2026-11-06.

1. Puppeteer, [PDFOptions](https://pptr.dev/api/puppeteer.pdfoptions): `printBackground`, `preferCSSPageSize`, `displayHeaderFooter`, `tagged` (por defecto `true`, experimental), `outline` (por defecto `false`, experimental), `waitForFonts`. Coincide con `packages/puppeteer-core/src/common/PDFOptions.ts` en el tag `puppeteer-v25.16.0`.
2. Puppeteer, [Docker](https://pptr.dev/guides/docker): imagen en `ghcr.io/puppeteer/puppeteer` con Chrome for Testing; tags por versión; requiere `SYS_ADMIN` para el sandbox; usar `--init`.
3. Chrome DevTools Protocol, `Page.printToPDF` ([browser_protocol.json](https://raw.githubusercontent.com/ChromeDevTools/devtools-protocol/master/json/browser_protocol.json)): `preferCSSPageSize`, `printBackground`, `generateTaggedPDF` y `generateDocumentOutline` (experimentales), `headerTemplate`.
4. Puppeteer, [`docker/Dockerfile`](https://github.com/puppeteer/puppeteer/blob/puppeteer-v25.16.0/docker/Dockerfile) (tag `puppeteer-v25.16.0`): base `node:24-bookworm`, fuentes CJK, tailandesas y árabes, `dbus`, usuario `pptruser`, `npx puppeteer browsers install chrome --install-deps`.
5. Puppeteer, [`revisions.ts`](https://github.com/puppeteer/puppeteer/blob/puppeteer-v25.16.0/packages/puppeteer-core/src/revisions.ts) (Chrome y `chrome-headless-shell` 156.0.8078.47) y [`packages/browsers/src/install.ts`](https://github.com/puppeteer/puppeteer/blob/puppeteer-v25.16.0/packages/browsers/src/install.ts) (`--install-deps` lee `deb.deps` y corre `apt-get satisfy`). `npm view puppeteer version`: 25.16.0.
6. Chrome for Testing, [bucket público](https://storage.googleapis.com/chrome-for-testing-public/156.0.8078.47/linux64/chrome-headless-shell-linux64.zip) (125.799.226 bytes), y Chrome for Developers, [chrome-headless-shell](https://developer.chrome.com/blog/chrome-headless-shell): el modo headless viejo como binario aparte desde Chrome 120, sin X11/Wayland ni D-Bus, recomendado para automatización liviana.
7. Playwright, [`docs/src/api/class-page.md`](https://github.com/microsoft/playwright/blob/v1.65.0/docs/src/api/class-page.md) (v1.65.0): `page.pdf()` usa media `print`; `tagged` y `outline` desde v1.42, ambos `false` por defecto; `preferCSSPageSize`.
8. Playwright, [Docker](https://playwright.dev/docs/docker) e imagen `mcr.microsoft.com/playwright:v1.65.0-noble` (manifiesto amd64: 1002,8 MB comprimida).
9. Gotenberg, [`pkg/modules/chromium/routes.go`](https://github.com/gotenberg/gotenberg/blob/v8.40.0/pkg/modules/chromium/routes.go) (v8.40.0): campos `preferCssPageSize`, `printBackground`, `generateTaggedPdf`, `generateDocumentOutline`, `emulatedMediaType`, `failOnResourceLoadingFailed`; rutas de conversión y de captura. [Releases](https://github.com/gotenberg/gotenberg/releases): v8.40.0 y v9.0.0 del 2026-11-05.
10. Docker Hub, [gotenberg/gotenberg tags](https://hub.docker.com/r/gotenberg/gotenberg/tags): `8.40.0-chromium` 507 MB, `8.40.0` 697 MB (amd64, comprimidas).
11. W3C, [CSS Paged Media Module Level 3](https://www.w3.org/TR/css-page-3/) (Working Draft, 2023-09-14): `@page`, `size: A4`, márgenes de página y cajas de margen.
12. W3C, [CSS Fragmentation Module Level 3](https://www.w3.org/TR/css-break-3/) (Candidate Recommendation, 2018-12-04): `break-inside: avoid` («Avoid breaks within the box»); si no hay puntos de corte, «the UA may break anywhere»; `orphans` y `widows` (valor inicial 2).
13. Typst, [PDF](https://typst.app/docs/reference/pdf/): PDF tagged por defecto, PDF/UA-1 y PDF/A opcionales, PDF 1.7 por defecto; [`json`](https://typst.app/docs/reference/data-loading/json/). [Release v0.15.1](https://github.com/typst/typst/releases/tag/v0.15.1) (2026-07-17). `typst compile --help`: formatos `pdf`, `png`, `svg`, `html`. Imagen `ghcr.io/typst/typst:0.15.1` (manifiesto amd64: 29,5 MB).
14. Puppeteer, imagen `ghcr.io/puppeteer/puppeteer:25.16.0`: manifiesto amd64 consultado de forma anónima en `ghcr.io/v2/puppeteer/puppeteer/manifests/25.16.0`, 802,7 MB comprimida.
15. W3C, [CSS Fonts Module Level 4](https://www.w3.org/TR/css-fonts-4/) (Working Draft, 2026-11-04), `font-variant-ligatures`: con `normal`, en fuentes OpenType las ligaduras comunes están activas; `none` y `no-common-ligatures` las desactivan.
16. @react-pdf/renderer, [Fonts](https://react-pdf.org/fonts) («only TTF and WOFF fonts files are supported», sin fuentes variables, `registerHyphenationCallback`), [Styling](https://react-pdf.org/styling) y [Components](https://react-pdf.org/components) (`Document`, `Page`, `View`, `Text`, `PDFViewer`). `npm view @react-pdf/renderer version`: 4.9.0.
17. pdfminer.six, [High-level functions](https://pdfminersix.readthedocs.io/en/latest/reference/highlevel.html): `extract_text(pdf_file, …, laparams)`. Versión 20260107 en PyPI.
18. pypdf, [Extract text](https://pypdf.readthedocs.io/en/stable/user/extract-text.html): límites de la extracción; el dilema «‘ﬀ’ o ‘ff’» con las ligaduras; modo `layout`. Versión 7.0.0 en PyPI.
19. Poppler 26.04.0 (`pdftotext -v`): `pdftotext`, `pdfinfo`, `pdffonts`, `pdfimages` y `pdftoppm`, usados como herramientas.
20. Vercel, paquete npm [`geist@1.9.1`](https://www.npmjs.com/package/geist): Geist en woff2 y TTF, licencia SIL Open Font License 1.1 (permite embeber).
