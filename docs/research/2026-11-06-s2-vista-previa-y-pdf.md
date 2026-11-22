# S2: vista previa y PDF desde el mismo template

Fecha de investigación: 2026-11-06. **Revisión: 2026-11-22**, con un banco de pruebas reproducible, más CVs, más extractores, tres motores de navegador para la vista previa y las alternativas medidas en las mismas condiciones (qué cambió: §14). Spike [S2, issue #8](https://github.com/Apply-Lane/platform/issues/8).

Se comparó contra:

- el [ADR-0001](../adr/0001-cv-estructurado.md): los templates solo renderizan la estructura;
- el [ADR-0004](../adr/0004-stack.md): contenedor `pdf` con navegador headless, y desde el 2026-11-05 el template vive en el back y el navegador habla con el servidor de Next, no con el back;
- los chequeos de parseo de [§5.3 del alcance](../product/alcance-mvp.md) y la [nota de filtros ATS](2026-11-01-filtros-ats.md);
- la estructura de CV de la [nota de S1](2026-11-05-s1-como-se-guarda-el-cv.md);
- la [dirección de diseño §2](../design/direccion-de-diseno.md): «lo que se exporta es lo que se ve».

Fuentes primarias: documentación y código de Puppeteer, Playwright, Chrome DevTools Protocol y Gotenberg; especificaciones del W3C y del WHATWG; documentación de Typst, @react-pdf/renderer, pdfminer.six, pypdf, PyMuPDF y pdf.js. Las versiones valen al 2026-11-22.

Vocabulario según [GLOSSARY.md](../../GLOSSARY.md). Identificadores en inglés y en `código`.

**Qué no hay en esta nota.** No hay ADR: el issue está `ready-for-human` y la recomendación del final es una **hipótesis** para el equipo. El banco de pruebas está en [`2026-11-06-s2-prototipo/`](2026-11-06-s2-prototipo/README.md). Es descartable, no es código de producto, y no trae datos personales: los CVs reales del equipo quedan fuera del repo (§2).

**Límite que atraviesa toda la nota.** Los extractores de texto usados son de código abierto. **No son los parsers de los ATS** (Textkernel, Daxtra, los de Workday o Greenhouse), que no se pueden correr fuera de esos productos. Un chequeo «en verde» significa que siete extractores comunes leen bien el PDF. No garantiza que lo lea bien un ATS en particular. Donde una falla depende de si el parser normaliza el texto, la nota lo dice (§3).

## 1. Resumen en 5 líneas

1. Sí: el HTML del template impreso con Chromium headless da un PDF que pasa todos los chequeos de §5.3 verificables sobre el archivo, en **7 de 7 extractores**, con 6 CVs (4 reales del equipo y 2 sintéticos), en A4 y en Carta. El PDF pesa 40 a 63 KB, va etiquetado (tagged) y lleva Geist embebida. Eso vale para el template **v2** (§10); el papel del mock actual (v0) falla.
2. De las fallas del mock, dos se arreglan con CSS y valen la pena aunque su impacto en un ATS sea incierto.
   - **Ligaduras.** Solo afectan a pdfminer.six y pypdf, y **desaparecen si el parser normaliza Unicode (NFKC)**.
   - **Fechas a la derecha.** Fallan con flex en 4 de 7 extractores, y con `float` en 6 de 7.
   - **Guion al final de línea (nuevo).** `pdftotext` lo borra al unir líneas: «AI-|assisted» pasa a «AIassisted», y una URL de LinkedIn se rompe. También pasa en los PDFs de FlowCV del equipo.
3. La vista previa coincide con el PDF **si el navegador mide el texto como el contenedor**.
   - Chromium sin hinting de fuentes, que es como corre el contenedor: todas las líneas idénticas, con menos de 1 pt de diferencia.
   - WebKit: idénticas.
   - Firefox: casi siempre una línea partida distinto, y hasta 7 pt de deriva vertical en un CV largo.
   - El front puede **predecir dónde corta la página** con las mismas reglas del template: acertó 28 de 28 casos en Chromium y WebKit, y 27 de 28 en Firefox.
4. La vista previa debería cargarse **una vez con CSS y fuentes, y después recibir solo el cuerpo**. Así viajan 3 a 7 KB por cambio en lugar de 125 KB, y se conserva el scroll (20 de 20 contra 0 de 20). El iframe necesita **escape, `sandbox` sin scripts y CSP**. Sin escape ni sandbox, el contenido hostil se ejecuta en el origen de la app en los tres motores.
5. Servicio `pdf` con el navegador vivo:
   - Tiempos: unos 95 ms para una página y 110 ms para dos. Con un navegador por pedido, unos 190 ms.
   - Imagen: 265 MB comprimida, multiarquitectura. Arranca con `tini`; sin él quedan procesos zombis.
   - Alternativas medidas en las mismas condiciones: Typst (50 a 95 ms) y react-pdf (59 a 97 ms) también pasan los chequeos, pero obligan a un segundo template. Gotenberg (unos 360 ms, 473 MB) da el mismo PDF.

## 2. Pregunta y método

**Pregunta del issue.** ¿Renderizar el template HTML con un navegador headless en el contenedor `pdf` da un PDF que cumple los chequeos de parseo de §5.3 y se ve igual que la vista previa?

### CVs de prueba

| CV | Origen | Idioma | Forma | Páginas con v2 (A4 / Carta) |
|---|---|---|---|---|
| `real-a` a `real-d` | 4 CVs reales de un integrante del equipo, hechos en FlowCV, pasados a mano a la estructura de S1 | inglés | Estudiante sin puestos: 2 educaciones, 3 proyectos, 2 a 4 grupos de skills, idiomas e intereses. Dos de los originales son de una columna; los otros dos, de dos columnas con foto. | 1 / 1, salvo `real-c` y `real-d`, que pasan a 2 en Carta |
| `sintetico-es-largo` | sintético, en el repo | español | 6 puestos, siglas con símbolos (C#, C++, .NET, K8s), palabras con «fi», «fl» y «ff», un bullet de 6 líneas, certificaciones, sección personalizada, email con `+` | 2 / 2 |
| `sintetico-en-junior` | sintético, en el repo | inglés | 2 pasantías, perfil junior | 1 / 1 |
| `sweep-00` a `sweep-11` | `sintetico-es-largo` con 0 a 33 oraciones extra en el resumen | español | Mueve el salto de página por todo el documento | 2 cada uno, 24 PDFs |
| `sintetico-xss` | sintético, en el repo | inglés | Contenido hostil para la prueba de seguridad (§7) | — |

Los JSON de los CVs reales, sus PDFs y los textos extraídos **no están en el repo** y la nota solo los describe por su forma. Sirven para comparar contra los PDFs originales de FlowCV, que se usan como línea de base. Todos los CVs reales son de la misma persona y ninguno tiene puestos: los puestos solo se prueban con los sintéticos.

### Template

`renderCvHtml(cv, opts)` es una función pura, sin dependencias. Escapa todo dato y solo deja links `https:`, `mailto:` y `tel:`. Pone una CSP en el `<head>` y saca los tokens del papel de `tokens.css` (§10.4). Tiene cuatro variantes:

| Variante | Qué es |
|---|---|
| **v0** | El papel del mock (`docs/design/mocks/ui.css`, `.paper`): fechas a la derecha con flex, contacto con `gap`, ligaduras activas, sin reglas de corte. |
| **v1** | La versión corregida de la nota del 2026-11-06: fechas en la línea como texto, ligaduras apagadas, « · » entre datos de contacto, reglas de corte. |
| **v1r** | v1 con las fechas alineadas a la derecha con `float`, dentro de la misma línea. Responde la pregunta de diseño (§12, punto 6). |
| **v2** | v1 sin cortes de línea dentro de palabras con guion, links ni datos de contacto (§3.3). |

Las cuatro se renderizaron en A4 y en Carta. Además se hizo una copia de cada una con `text-wrap: pretty`, que usa el mock, para ver su efecto entre motores.

### Render

El contenedor `pdf` usa `puppeteer-core` 25.18.1 y `chrome-headless-shell` 157.0.8103.78, la versión que fija Puppeteer [5]. Corre sobre `node:24-bookworm-slim`, con `tini` y usuario sin privilegios. La página se abre con JavaScript apagado y bloquea todo pedido que no sea `data:`. Se imprime con `page.pdf({ printBackground, preferCSSPageSize, tagged, outline, waitForFonts })` [1]. Para comparar, el mismo HTML se imprimió con Gotenberg 9.9.3 (§9).

### Chequeos de parseo

`check.py` se corre sobre cada PDF con **7 extractores**:

- `pdftotext` de Poppler 26.04 en tres modos: normal, `-layout` y `-raw`;
- pdfminer.six 20260107 [17];
- pypdf 7.1.1 [18];
- PyMuPDF 2.1;
- pdf.js 6.5.438, el extractor de Firefox y de muchas herramientas web.

Cada chequeo corre dos veces: sobre el texto tal cual y después de la **normalización NFKC**, que muchos parsers aplican y que convierte `ﬁ` (U+FB01) en «fi». La comparación distingue mayúsculas de minúsculas solo en lo indispensable: usa `lower()`, no `casefold()`, porque `casefold()` también convierte las ligaduras y escondía el problema. Por cada PDF se mira:

- que estén todos los elementos del CV, en orden;
- que el email y el teléfono aparezcan una sola vez;
- que los links estén como texto visible;
- que las fechas queden en la misma línea de texto que el título;
- que ninguna entrada quede partida entre páginas;
- que no haya caracteres raros: ligaduras, uso privado, guion blando, caracteres de ancho cero (incluido U+2060), espacio duro, carácter de reemplazo o letras espaciadas;
- y, sobre el archivo: peso, páginas, etiquetado, fuentes embebidas con mapa Unicode e imágenes.

### Vista previa

Playwright 1.65.1 con cuatro configuraciones de navegador:

- Chromium, con el hinting de fuentes que trae por defecto en Linux;
- Chromium con `--font-render-hinting=none`, el mismo flag del contenedor `pdf`;
- Firefox;
- WebKit.

Se midieron líneas, saltos de página, estrategias de actualización, transporte y seguridad (§5 a §7).

### Entorno

MacBook con Intel i7-9750H y Docker Desktop 28.3.2 (VM con 12 CPU y 8 GB). Los tiempos son de esa máquina. La imagen ARM64 se construyó, pero no se pudo probar de punta a punta (§8.4).

## 3. Resultados de parseo

Cada celda cuenta los PDFs en los que **al menos un extractor** falla, sobre el texto tal cual y, después de la barra, tras NFKC. Hay 12 PDFs por variante (6 CVs en A4 y en Carta) y 4 originales de FlowCV. Entre corchetes, los extractores que fallan.

| Chequeo | v0 (mock) | v1 | v1r (fechas con `float`) | **v2** | FlowCV original |
|---|---|---|---|---|---|
| Elementos que faltan | 12 / 5 [pdfminer, pypdf, pdftotext] | 7 / 7 [pdftotext] | 7 / 7 [pdftotext] | **0 / 0** | 4 / 4 [los 7] |
| Elementos fuera de orden | 4 / 4 [pdftotext] | 0 | 0 | **0** | no aplica |
| Fechas fuera de la línea del título | 12 / 12 [pdftotext, pdfminer, PyMuPDF; pypdf en 2] | 0 | 12 / 12 [6 de 7: todos menos `-layout`] | **0** | 4 / 4 |
| Entradas partidas entre páginas | 2 / 2 [los 7] | 0 | 0 | **0** | no aplica |
| Links que faltan como texto | 2 / 0 [pdfminer, pypdf] | 6 / 6 [pdftotext] | 6 / 6 [pdftotext] | **0** | 2 / 2 [pdftotext] |
| Contacto repetido o ausente | 0 | 0 | 0 | **0** | 0 |
| Caracteres raros | ligaduras (pdfminer, pypdf) | ninguno | ninguno | **ninguno** | U+2060 en 4 de 4; un espacio duro |
| Peso | 39 a 63 KB | 39 a 63 KB | 39 a 63 KB | **40 a 63 KB** | 61 a 838 KB |

Las copias con `text-wrap: pretty` dan los mismos resultados de parseo que su variante.

### 3.1 Ligaduras: un problema de dos extractores, no de todos

Con ligaduras activas, Chrome escribe la «fi» de Geist como un solo carácter, U+FB01. pdfminer.six y pypdf lo devuelven tal cual, y por eso no encuentran «eficiencia», «workflows» ni el link «linkedin.com/in/ana-sofia-…». Los otros cinco extractores sí lo encuentran.

Con NFKC, las fallas por ligaduras pasan de 12 PDFs a 0. Las 5 que quedan en v0 son del guion de §3.3. Para un ATS que normaliza el texto, las ligaduras no importan; para uno que no lo hace, sí. Apagarlas no cuesta nada visible (`font-variant-ligatures: no-common-ligatures` [15]), así que la regla se mantiene. Pero la nota del 2026-11-06 exageraba al decir que «rompen la búsqueda literal»: la rompen en dos extractores sin normalización.

### 3.2 Fechas a la derecha: fallan, y con `float` es peor

Con flex (v0), pdftotext, pdfminer y PyMuPDF sacan las fechas en una línea aparte. pdf.js, `-layout` y `-raw` las dejan juntas. La nota anterior lo describía bien («en una línea aparte»). El issue #8 y DS01 (#70) lo resumieron como «el texto sale desordenado», que es inexacto: **el orden se conserva; lo que cambia es la línea**.

La alternativa que pedía diseño, fechas a la derecha con `float` en la misma línea (v1r), es peor: falla en 6 de 7 extractores, porque las fechas quedan antes que el título en el orden del contenido. Los PDFs originales de FlowCV también fallan: los de una columna en 3 extractores, y los de dos columnas en los 7, porque ahí las fechas van en otra línea a propósito. RChilli pide título, empresa y fechas en la misma línea [nota ATS, 35]. Ningún CSS probado mantiene las fechas a la derecha y en la línea del título para todos los extractores.

### 3.3 Nuevo: `pdftotext` borra el guion al final de línea

Cuando Chrome corta una línea justo después de un guion («AI-» al final, «assisted» al principio de la siguiente), `pdftotext` en su modo normal une las dos líneas y **borra el guion**: lo trata como si fuera un guion de silabeo. Así «AI-assisted» queda «AIassisted», y un link como «linkedin.com/in/nombre-apellido-123» queda «linkedin.com/in/nombre-apellido123». Pasa en v0, v1 y v1r según dónde caiga el corte, y en los cuatro PDFs de FlowCV: «AIassisted» en dos y «end-toend» en los otros dos.

v2 lo evita sin cambiar el texto: envuelve cada palabra con guion interno en un `span` con `white-space: nowrap`, y también los links y cada dato de contacto. Con eso, 0 fallas en 12 PDFs.

### 3.4 Nuevo: Chrome achica la página en silencio si algo desborda

Un error del prototipo dejó la línea de contacto sin ningún punto de corte: el `nowrap` alcanzaba también a los separadores « · ». Al imprimir, Chrome **achicó toda la página** para que entrara. El PDF salió con interlineado de 11,5 pt en lugar de 14 pt, sin ningún aviso. Los chequeos de texto no lo detectan, porque el texto está completo y en orden. Lo detectó la comparación de posiciones de línea entre la vista previa y el PDF (§5). Por eso esa comparación tiene que estar en la CI del template, no solo los chequeos de texto (§10, regla 10).

### 3.5 Línea de base: los PDFs de FlowCV del equipo

Los cuatro originales también los genera Chromium: Skia/PDF m148 y m150. Comparados contra el contenido de los mismos CVs:

- Los cuatro llevan U+2060 («word joiner», invisible) después de cada link, en pdftotext y PyMuPDF.
- En los dos de dos columnas, ningún extractor deja las fechas en la línea del título.
- En los dos con foto, una imagen de 600 × 600 px lleva el archivo a 838 KB.

Es decir: los CVs que el equipo manda hoy pasan peor estos chequeos que el template v2.

## 4. Chequeo de §5.3 punto por punto, con v2

Archivos evaluados: los 12 PDFs de v2 (6 CVs en A4 y Carta), con 7 extractores.

| Chequeo de §5.3 | Resultado | Evidencia |
|---|---|---|
| PDF con capa de texto, no PDF-imagen | **Cumple** | Los 7 extractores recuperan todos los elementos, en orden. `pdfimages`: 0 imágenes. |
| Menos de 2,5 MB | **Cumple** | 40 a 63 KB. |
| Tipografía embebida (pedido del issue) | **Cumple** | `pdffonts`: Geist Regular y SemiBold, embebidas, subconjuntadas y con mapa Unicode. |
| Email y teléfono presentes y únicos | **Cumple** | Una aparición de cada uno en los 7 extractores. |
| Contacto en el cuerpo, no en encabezado, pie ni cuadro de texto | **Cumple** | Es un párrafo del flujo, sin `displayHeaderFooter` [1]. |
| Sin tablas, cuadros de texto ni columnas que desordenen el texto | **Cumple** | 0 elementos fuera de orden en los 7 extractores. |
| Títulos de sección estándar | **Cumple** | «Resumen», «Experiencia laboral», «Educación», «Proyectos», «Habilidades», «Idiomas» y «Certificaciones», o sus equivalentes en inglés según el idioma del CV. Ya no dice «Perfil», que T04 pide evitar. |
| Cada empleo con título, empresa y rango de fechas completo y homogéneo | **Cumple con v1 y v2; falla con v0 y v1r** | §3.2. Probado con 8 puestos sintéticos: el CV real no tiene puestos. |
| Sin gráficos, barras de skills ni íconos portando información | **Cumple** | 0 imágenes; las skills son texto. |
| Sin caracteres raros portando información | **Cumple con v1 y v2; falla con v0** | §3.1. v2 tampoco tiene guiones perdidos (§3.3) ni espacios duros. |
| Sin sección de referencias | **No aplica al render** | Depende del contenido; va en el análisis. |

**Etiquetado.** Chrome etiqueta el PDF: `Tagged: yes`, `Lang` tomado de `<html lang>`, y un árbol con `H1`, `H2`, `P`, `L`, `LI` y `Lbl`. Escribe etiquetas `Strong` de PDF 2.0 dentro de un PDF 1.4, y Poppler lo advierte, sin efecto en la extracción. Ver §12, punto 9.

## 5. Vista previa contra PDF

### 5.1 Cortes de línea por motor

Primera página de los 6 CVs con v2, en A4, en Carta y en A4 con `text-wrap: pretty`: 18 documentos por motor. Se compararon las líneas visuales de la vista previa (media `screen`, 794 px de ancho) con las del PDF según `pdftotext -bbox-layout`. Las líneas se emparejan por contenido, no por posición.

| Motor | Documentos con todas las líneas iguales | Diferencia vertical | Con `text-wrap: pretty` |
|---|---|---|---|
| Chromium con `--font-render-hinting=none` (como el contenedor) | **18 de 18** | mediana −0,5 pt; máximo 1,0 pt | sin cambios |
| Google Chrome 157 instalado en macOS (Mac Intel, fuera de Docker) | **18 de 18** | mediana −0,5 pt; máximo 1,0 pt | sin cambios |
| WebKit | 12 de 12 | máximo 1,6 pt | **cambia los cortes**: entre 25 y 33 de 43 líneas iguales |
| Firefox | 2 de 12; en los demás, 1 línea distinta | mediana −1,5 a −3 pt; hasta 6,9 pt acumulados en un CV de 2 páginas | cambia más cortes |
| Chromium con el hinting por defecto de Linux | 1 de 18 | ≤1 pt en las líneas que coinciden | sin cambios |

Lecturas:

- **«Mismo motor» no alcanza: también importa cómo se dibujan las fuentes.** En Linux el hinting cambia el ancho de los glifos. Con el hinting por defecto, Chromium parte la línea de contacto en otro lugar que el contenedor, y todo lo que sigue se corre una línea. El contenedor usa `--font-render-hinting=none`, el ajuste habitual con Puppeteer para PDFs estables.
- **Chrome en macOS se comporta como la fila «sin hinting»**: medido con el Google Chrome del sistema en una Mac Intel (`LAB_ENGINES=chrome-del-sistema`, fuera de Docker). Falta repetirlo en una Mac con Apple Silicon y en Windows; los pasos están en el [README del banco de pruebas](2026-11-06-s2-prototipo/README.md#probar-en-una-mac-con-apple-silicon).
- **`text-wrap: pretty` no conviene en el papel.** Cada motor lo implementa distinto, y el PDF lo imprime Chromium. El mock lo usa en los bullets.
- La comparación de la nota anterior (Chromium contra Chromium, en el mismo contenedor) era casi una tautología: medía el caso favorable.

### 5.2 Saltos de página: la vista previa puede marcarlos

La vista previa es una hoja continua, y el PDF corta en páginas: ahí es donde «el editor miente».

Se probó la opción (a) de la nota anterior. Una función de unas 60 líneas (`preview/in-page.js`), que corre en el front sobre el documento de la vista previa, predice dónde cortará el PDF con las mismas reglas del template:

- `.entry` y el encabezado no se parten;
- un `h2` no queda solo al pie de una página;
- los párrafos dejan al menos 2 líneas de cada lado.

Se probó con 28 documentos de 2 páginas: el CV largo en A4 y Carta, `real-c` y `real-d` en Carta, y los 24 del barrido.

| Motor | Aciertos |
|---|---|
| Chromium sin hinting | **28 de 28** |
| Google Chrome en macOS (Mac Intel) | **28 de 28** |
| WebKit | **28 de 28** |
| Firefox | 27 de 28 |
| Chromium con hinting de Linux | 21 de 28 |

Los errores siguen a los de §5.1: si el motor parte las líneas distinto, el contenido mide distinto. Con un motor que mide como el contenedor, marcar el corte en la vista previa es viable. Paged.js (opción b) no se evaluó: necesita scripts dentro del iframe, lo que choca con el `sandbox` sin scripts de §7.

### 5.3 Escalar el papel a la columna

T04 pide que el papel entre completo a 1280 px de ancho. El laboratorio muestra el iframe de 794 px achicado con `transform: scale(0.705)`. `transform` no cambia la diagramación dentro del iframe, así que los cortes de línea son los mismos. `zoom` sí puede cambiarla, y no se usó.

## 6. Cómo llega la vista previa al navegador

Con el ADR-0004, cada cambio del editor viaja del navegador a Next, de Next al back, y vuelve el HTML. Se compararon dos estrategias en los tres motores, con 20 ediciones del resumen:

| | `srcdoc` completo en cada cambio (nota anterior) | **Cáscara una vez y parche del cuerpo** |
|---|---|---|
| Qué viaja por cambio | El documento entero: **125 a 129 KB**, de los cuales 122 KB son las fuentes en base64 | Solo `<main>`: **3 a 7 KB** |
| Tiempo hasta pintar (mediana) | 37 a 68 ms; el primer cambio, hasta 422 ms en WebKit | 28 a 31 ms. El piso es la espera de 2 cuadros, el método de medición. |
| Scroll del papel | **Se pierde**: 0 de 20 | **Se conserva**: 20 de 20 |
| Transiciones del mock, como el `.fade` al aceptar | Imposibles: el documento se recarga | Posibles: el DOM persiste |

**Transporte.** Se imitó con dos servidores en el mismo contenedor: «Next» reenvía y «back» renderiza. El viaje de ida y vuelta tarda 4 a 15 ms con el HTML entero y 3,5 a 8 ms con el cuerpo solo. Por cambio se mandan 2,6 a 6,5 KB del CV en JSON. Es una cota inferior: no hay red de Compose ni Next real. **No es el cuello de botella**; el costo está en recargar el documento y en los 125 KB.

**Propuesta para T04.**

- El back expone dos funciones: `renderCvHead` (CSS, tokens, fuentes y CSP, que no dependen del contenido) y `renderCvBody`.
- El front carga la cáscara una vez y, en cada cambio, reemplaza el cuerpo desde el documento padre. Puede hacerlo porque el iframe tiene `sandbox="allow-same-origin"` sin `allow-scripts`. Así el padre puede tocar el DOM y nada se ejecuta adentro.
- El PDF sale de `renderCvHtml` = cáscara + cuerpo, el mismo string.

## 7. Seguridad de la vista previa

Un `iframe srcdoc` **hereda el origen de la página que lo contiene** [22]. Se probó el CV `sintetico-xss`, que tiene `<script>`, `<img onerror>`, `<svg onload>`, un link `javascript:` y una imagen remota en los campos. Así llegaría un texto pegado por el usuario, o una sugerencia del LLM salida de una oferta con instrucciones inyectadas (S6). Los resultados son iguales en Chromium, Firefox y WebKit:

| Configuración | Se ejecutó en el origen de la app | Link `javascript:` | Pedidos a internet |
|---|---|---|---|
| Sin escape, sin sandbox, sin CSP | **script, onerror, onload y el link al hacer click** | 1 | 2 |
| Sin escape, `sandbox` sin scripts | nada | 1 (no se ejecuta) | **2** |
| Sin escape, CSP del template | nada | 1 (no se ejecuta) | 0 |
| Con escape, sin sandbox ni CSP | nada | 0 | 0 |
| **Escape + `sandbox="allow-same-origin"` + CSP**, con `srcdoc` o con parche del cuerpo | **nada** | **0** | **0** |
| `sandbox="allow-scripts allow-same-origin"` | **todo**, igual que sin sandbox | 1 | 2 |

Lecturas:

- El escape solo ya alcanza contra este conjunto. El sandbox y la CSP son defensas por si el escape falla en algún campo nuevo.
- El sandbox solo no frena los pedidos de red: las imágenes cargan. La CSP sí los frena.
- `allow-scripts` junto con `allow-same-origin` anula el sandbox. MDN lo advierte [23]. No hay que usarlo: Paged.js, por ejemplo, necesitaría scripts.
- El contenedor `pdf` tiene sus propias defensas (§8.3): JavaScript apagado, pedidos bloqueados y red interna.

## 8. Servicio `pdf`

### 8.1 Tiempos

Medido con `tools/bench-service.sh` y la máquina quieta: había dos contenedores de otro proyecto, ociosos. 30 exportaciones después de calentar.

| | 1 página | 2 páginas | Memoria |
|---|---|---|---|
| Navegador vivo, un contexto por pedido (`MODE=live`) | 85 ms en el servidor, 95 ms en el cliente | 97 / 105 ms | 135 MiB al empezar; 260 MiB a las 250 exportaciones y 261 a las 500 (se estabiliza) |
| Un navegador por pedido, contenedor vivo (`MODE=launch`) | 148 / 189 ms | 172 / 211 ms | 83 MiB en reposo |
| Arranque del contenedor (de `docker run` a la respuesta del healthcheck) | 0,75 a 0,85 s | | |
| Primer pedido | 106 ms (vivo), 209 ms (por pedido) | | |

**Concurrencia.** Con el navegador vivo, `CONCURRENCY=2` y 48 pedidos de una página:

| Clientes simultáneos | Mediana | p95 |
|---|---|---|
| 1 | 101 ms | 121 ms |
| 4 | 215 ms | 252 ms |
| 8 | 482 ms | 611 ms |

Lo que se excede de la concurrencia espera en una cola acotada. Para una persona local alcanza con lo que hay.

**«Un contenedor nuevo por exportación» no es una opción real.** La nota anterior lo medía en 1,6 a 2,3 s, pero para eso el `backend` tendría que lanzar contenedores, y eso exige montarle el socket de Docker, que equivale a ser root en el host. La alternativa real es `MODE=launch`: lanzar el navegador por pedido dentro del contenedor vivo, con unos 100 ms más y la mitad de memoria en reposo.

### 8.2 Robustez

Cada punto lo prueba `tools/service-tests.sh`.

| Prueba | Resultado |
|---|---|
| HTML de 3 MB (límite: 2 MB) | 413 |
| Chrome muere (`kill -9` a todos sus procesos) | El siguiente pedido da 200: el servicio relanza el navegador |
| Timeout por pedido (`TIMEOUT_MS=1`) | 504; el healthcheck sigue en 200 |
| Cinco caídas de Chrome con `tini` como PID 1 | **0** procesos zombis |
| Cinco caídas de Chrome con `node` como PID 1 (sin init) | **25** procesos zombis |

La guía de Puppeteer pide `--init` [2]; el Dockerfile de la nota anterior no lo tenía.

### 8.3 Red y sandbox

| Prueba | Resultado |
|---|---|
| HTML sin CSP que pide CSS, `@import`, fuente, imagen, `fetch` e iframe a un servidor «canario» en la misma red | 6 pedidos bloqueados por el servicio; el canario recibió **0** |
| Contenedor en una red `internal` de Docker | Sin salida a internet (`EAI_AGAIN`). En Compose: `networks: { pdf: { internal: true } }`, y solo `backend` en esa red. |
| `SANDBOX=1` con los permisos por defecto de Docker | Chrome no arranca: «No usable sandbox!» |
| `SANDBOX=1` con `--cap-add SYS_ADMIN`, o con `--security-opt seccomp=unconfined` | Funciona |

El sandbox de Chrome en Docker exige ampliar los permisos del contenedor. Para un contenedor sin red, sin JavaScript en la página, con usuario sin privilegios y con contenido escapado, la propuesta es `--no-sandbox` (§12, punto 5).

### 8.4 Imagen

| | Comprimida | En disco | Arquitecturas |
|---|---|---|---|
| Propia: `node:24-bookworm-slim` + `puppeteer-core` + `chrome-headless-shell` + `tini` | 265 MB (`docker save \| gzip`) | 711 MB, de los cuales 277 MB son el navegador | amd64 y arm64 |

El Dockerfile deja que `@puppeteer/browsers` elija el binario según la arquitectura: Chrome for Testing publica `linux-arm64` desde la versión 153 [5][6]. La nota anterior bajaba un zip `linux64` fijo. La imagen arm64 se construyó con `buildx` y trae el binario `linux-arm64`, que arranca (`--version`). Pero bajo la emulación QEMU de una Mac Intel, Chrome no llega a imprimir: el protocolo vence por tiempo. **Falta probar el PDF en una Mac con Apple Silicon.**

Los `docker pull` desde `ghcr.io` volvieron a fallar con `denied` en esta máquina, aun sin credenciales, al bajar la imagen de Typst. Es la misma máquina de la nota anterior, así que no es una confirmación independiente (§12, punto 11).

## 9. Alternativas, en las mismas condiciones

Cada renderer corrió en su contenedor, con 2 CPU y 2 GB, en caliente, 10 renders por CV, en A4, midiendo dentro del contenedor. Para el servicio propio se tomó el tiempo del servidor. Script: `alternatives/bench.sh`.

| | **Chromium + Puppeteer, imagen propia** | Gotenberg 9.9.3 (`-chromium`) | Typst 0.15.1 | @react-pdf/renderer 4.9.0 |
|---|---|---|---|---|
| Mismo template que la vista previa | **Sí** | Sí | No: `cv.typ` aparte | No: componentes aparte |
| Chequeos (7 extractores, 12 PDFs) | Todos en verde con v2 | Todos en verde | Todos en verde | Todos en verde; **espacios duros** en el contacto, según pypdf y PyMuPDF |
| Tiempo, 1 página / 2 páginas | **95 / 111 ms** | 357 / 368 ms | 50 / 95 ms (un proceso por render) | 59 / 97 ms (en el proceso del back) |
| PDF | 40 a 63 KB, PDF 1.4, etiquetado | 45 a 68 KB, PDF 1.4, etiquetado | 34 a 49 KB, PDF 1.7, etiquetado | 24 a 31 KB, PDF 1.3, **sin etiquetar** |
| Imagen o dependencia | 265 MB comprimida / 711 MB en disco | 473 MB comprimida / 1,57 GB en disco | 29,5 MB la oficial, que no bajó desde `ghcr.io`; 208 MB la armada con el binario | Sin contenedor; dependencia del back |
| Multiarquitectura | amd64, arm64 | amd64, arm64, ppc64le, 386, arm/v7 | amd64, arm64 | depende del back |
| Código propio | Servicio de unas 150 líneas con cola, timeouts, límites y reconexión | Ninguno: API HTTP lista | Template nuevo | Template nuevo |
| Riesgo principal | Mantener el servicio y la versión de Chrome | 4 veces más lento; Gotenberg 9 renombró las opciones de etiquetado (`nativeTaggedPdf`, `nativeBookmarks`) y por defecto reinicia Chromium cada 100 conversiones | Dos templates que divergen; la vista previa deja de ser HTML editable en vivo | Dos templates; sin etiquetado; espacios duros |

Typst y react-pdf necesitaron los mismos cuidados que el HTML para pasar los chequeos:

- **Typst:** las palabras con guion y los links van en `box()`. Las viñetas se dibujan en lugar de ser un carácter «•», porque pdfminer sacaba una fuera de orden.
- **react-pdf:** hay que apagar la partición de palabras con `registerHyphenationCallback`, que por defecto corta palabras con guion (nota anterior), y apagar las ligaduras.

No se evaluaron WeasyPrint ni Paged.js (§5.2).

**Usar el navegador del usuario en lugar del contenedor.** Hay dos formas, y ninguna reemplaza al contenedor:

- **`window.print()` desde la vista previa**, con «Guardar como PDF» en el diálogo de impresión.
  - **A favor:** sacaría el contenedor `pdf`. Además, el Chrome de macOS diagrama igual que el contenedor (§5.1).
  - **En contra:**
    - **El diálogo lo controla el usuario.** La opción «Encabezados y pies de página» de Chrome agrega fecha, título y URL al PDF, y su estado depende de lo que eligió antes cada uno (no se verificó).
    - **Firefox y Safari imprimen con otro motor**, y no se midió qué capa de texto producen.
    - **No hay control** del etiquetado, de los flags de fuentes ni del nombre del archivo.
    - **El back no sabe si el PDF se guardó**, y eso afecta a la métrica 1.
  - Queda, a lo sumo, como alternativa secundaria («Imprimir desde el navegador») junto al botón de exportar. Esa alternativa habría que medirla antes de ofrecerla.
- **Que el back maneje el Chrome del usuario con Puppeteer.** No es viable: el back corre en Docker y no puede lanzar el navegador del host. Conectarse a uno abierto exige que el usuario arranque Chrome con un puerto de depuración, lo que es incómodo y abre un agujero de seguridad.

El PDF que se envía tiene que salir igual para todos. Por eso el camino principal sigue siendo el contenedor, como dice el ADR-0004. Reemplazarlo pediría un ADR nuevo.

## 10. Reglas del template (para T04, T08 y DS01)

Cada regla tiene detrás un chequeo que falla sin ella.

1. **Ligaduras apagadas:** `font-variant-ligatures: no-common-ligatures` en el papel (§3.1).
2. **Fechas en la línea del título, como texto:** «Rol · Empresa | mes año – mes año». Ni flex ni `float` a la derecha (§3.2).
3. **Sin cortes de línea en guiones, links ni datos de contacto:** `white-space: nowrap` en cada palabra con guion interno, en cada link y en cada dato de contacto, **pero no en los separadores**. Si no, Chrome achica la página (§3.3, §3.4).
4. **Tokens del papel generados desde `tokens.css`:** `tools/node/paper-tokens.mjs` resuelve los tokens del papel desde `docs/design/mocks/tokens.css`, y su `--check` falla si el template se desvía. El back los toma de ahí, como el front toma los suyos con `tokens:sync`.
5. **Separadores visibles entre datos de contacto:** « · » como texto, y cada link como texto visible.
6. **Reglas de corte:**

   ```css
   .entry { break-inside: avoid; }
   h2 { break-after: avoid; }
   p, li { orphans: 2; widows: 2; }
   ```

   Sin ellas, el CV largo parte un puesto en los 7 extractores.
7. **Sin `text-wrap: pretty` en el papel** (§5.1).
8. **Fuentes embebidas en el HTML** como `data:` en woff2, con `--font-render-hinting=none` en el contenedor y el mismo ajuste en la vista previa (§5.1).
9. **Escape de todo dato, links solo `https:`, `mailto:` y `tel:`, CSP en el `<head>`, e iframe con `sandbox="allow-same-origin"` sin `allow-scripts`** (§7).
10. **CI del template:** exportar los CVs sintéticos y correr `check.py` (por lo menos pdftotext, pdfminer.six y pdf.js) más la comparación de posiciones de línea de §5.1, que es la que detecta el achicado silencioso. Comparar capturas píxel a píxel no sirve: el antialiasing difiere (nota anterior).
11. **Títulos de sección** «Resumen» / «Summary», nunca «Perfil».

## 11. Recomendación (hipótesis para el equipo, no decisión)

**Chromium headless con `puppeteer-core` en una imagen propia** para el contenedor `pdf`, imprimiendo el mismo HTML que muestra la vista previa:

- **Imagen:** la de `pdf-service/Dockerfile`. Multiarquitectura, `tini` como PID 1, usuario sin privilegios, sin fuentes del sistema.
- **Servicio:** el de `pdf-service/server.mjs`.
  - Navegador vivo con un contexto por pedido (o `MODE=launch` si el equipo prefiere no tener un Chrome residente).
  - Cola acotada, timeout, límite de 2 MB y reconexión.
  - JavaScript apagado y pedidos bloqueados.
  - Red `internal` en Compose, con solo `backend` adentro.
  - `--no-sandbox`.
- **Template:** en el back, como `renderCvHead` + `renderCvBody`, con las reglas de §10.
- **Vista previa:**
  - iframe con sandbox sin scripts, con la cáscara cargada una vez y el cuerpo reemplazado en cada cambio (§6);
  - marcas de salto de página calculadas en el front (§5.2);
  - papel escalado con `transform`.
- **CI:** la de §10, regla 10.

**Gotenberg** es la alternativa si el equipo no quiere mantener el servicio: mismo PDF, API lista, multiarquitectura. A cambio, es unas 4 veces más lento y pesa el doble. **Typst** es el plan B si Chromium da problemas: el PDF más liviano y rápido, al precio de un segundo template.

Motivo: es la única opción en la que la vista previa y el PDF salen del mismo HTML, que es lo que piden el ADR-0004 y la dirección de diseño. Y ahora está medido que, con las reglas de §10, coinciden línea por línea y página por página en un navegador que mide el texto como el contenedor.

Lo que se resigna:

- El template depende de reglas de CSS que hay que testear.
- La coincidencia con la vista previa depende del navegador del usuario: Firefox se corre una línea en la mayoría de los CVs probados.
- La imagen arm64 y la vista previa en Apple Silicon faltan probarlas en hardware real (pasos en el README del banco de pruebas).

## 12. Preguntas abiertas para el equipo

Sincronizadas con «Lo que falta decidir» del issue #8.

1. **Saltos de página en la vista previa.** La propuesta es marcarlos con el cálculo de §5.2. ¿Se adopta, o se pide que el CV entre en una página y se avisa cuando no?
2. **Cómo llega la vista previa al navegador.** Propuesta: cáscara una vez y cuerpo por cambio, vía Next (§6). Falta medir con Next real y con el guardado automático de P12 (#62).
3. **Tamaño de página: A4 o Carta.** Cambia la cantidad de páginas: dos CVs reales pasan de 1 página en A4 a 2 en Carta, con el mismo contenido. Las búsquedas remotas hacia EE.UU. esperan Carta. ¿Se fija uno, o depende del idioma del CV o de la oferta?
4. **Servicio vivo o navegador por pedido** (§8.1). Los dos sirven; la diferencia es unos 100 ms contra unos 50 MiB en reposo.
5. **Red y sandbox.** ¿Alcanza con `--no-sandbox` más red interna, JavaScript apagado, usuario sin privilegios y contenido escapado, o se acepta `SYS_ADMIN` para tener el sandbox de Chrome (§8.3)?
6. **Fechas a la derecha.** Ningún CSS probado las mantiene en la línea del título para todos los extractores (§3.2). ¿Diseño acepta las fechas inline? Lo corrige DS01 (#70), que hoy dice «desordenado» y debería decir «en otra línea».
7. **Colores y tipografía del papel en el back.** Propuesta: generarlos desde `tokens.css` con el script de §10, regla 4, y fallar la CI si se desvían.
8. **`text-wrap: pretty` en el mock** (§5.1). ¿Se saca del papel?
9. **Etiquetado del PDF.** ¿Se valida con un chequeo de PDF/UA, o alcanza con los extractores?
10. **Foto (S4, #10).** En los originales del equipo, la foto lleva el PDF de 61 KB a 838 KB. Si el CV la admite, hay que reescalarla antes de embeberla.
11. **`ghcr.io` en Docker Desktop.** Sigue fallando en esta máquina. Si a otros también les falla, T08 debería usar imágenes de Docker Hub o documentar `docker logout ghcr.io`.
12. **Probar en una Mac con Apple Silicon:** la imagen arm64 de punta a punta y la vista previa en su Chrome (§5.1, §8.4). En una Mac Intel, el Chrome del sistema ya coincide con el PDF. Pasos en el [README del banco de pruebas](2026-11-06-s2-prototipo/README.md#probar-en-una-mac-con-apple-silicon).
13. **«Imprimir desde el navegador» como alternativa secundaria** (§9). ¿Se ofrece? Si se ofrece, antes hay que medir los PDFs de Chrome, Safari y Firefox con los 7 extractores y ver qué agregan los encabezados por defecto del diálogo.

## 13. Cómo reproducirlo

Todo corre en Docker. Detalle en [`2026-11-06-s2-prototipo/README.md`](2026-11-06-s2-prototipo/README.md).

```sh
cd docs/research/2026-11-06-s2-prototipo
./run.sh /tmp/s2-out                       # CVs sintéticos
./run.sh /tmp/s2-out ~/cvs-reales-json     # además, CVs reales en JSON (fuera del repo)
tools/service-tests.sh /tmp/s2-out/html/sintetico-es-largo.v2.A4.html
tools/bench-service.sh /tmp/s2-out/html/sintetico-en-junior.v2.A4.html /tmp/s2-out/html/sintetico-es-largo.v2.A4.html
alternatives/bench.sh fixtures /tmp/s2-out/alt 10
```

## 14. Qué cambió respecto de la versión del 2026-11-06

| Antes | Ahora |
|---|---|
| Un CV real en español, sin puestos, más 5 puestos sintéticos | 4 CVs reales en inglés, 2 sintéticos (con 8 puestos), 24 variantes para los saltos de página, A4 y Carta, y los PDFs originales como línea de base |
| 4 extractores, texto tal cual | 7 extractores (se suman PyMuPDF, pdf.js y `pdftotext -raw`), tal cual y con NFKC |
| «Las ligaduras rompen la búsqueda literal» | Solo en pdfminer.six y pypdf, y desaparecen con NFKC (§3.1) |
| Fechas a la derecha: «falla en dos extractores» | Flex: 4 de 7, con el orden conservado. `float`: 6 de 7 (§3.2) |
| — | Nuevo: el guion que borra `pdftotext` (§3.3), el achicado silencioso de Chrome (§3.4) y la regla v2 |
| Vista previa = PDF medido con el mismo Chromium del contenedor | Tres motores. El hinting de fuentes cambia los cortes, Firefox se corre una línea y `text-wrap: pretty` diverge (§5.1) |
| Saltos de página: pregunta abierta | La vista previa puede predecirlos: 28 de 28 en Chromium sin hinting y en WebKit (§5.2) |
| `iframe srcdoc` con el HTML entero, sin medir | Cáscara más parche del cuerpo: de 125 KB a 3 a 7 KB por cambio, y conserva el scroll (§6) |
| Sin nada de seguridad de la vista previa | Matriz de escape, sandbox y CSP en tres motores (§7) |
| «Un contenedor por exportación» como opción | Descartado: exige el socket de Docker. La alternativa real es un navegador por pedido (§8.1) |
| Servicio de unas 60 líneas, sin `--init`, zip `linux64` fijo | Cola, timeouts, límites, reconexión, `tini` (0 contra 25 zombis), multiarquitectura, red interna probada, sandbox probado (§8) |
| Alternativas medidas en condiciones distintas: Typst fuera de Docker, react-pdf con Node 20 | Todas en contenedores con los mismos límites; Gotenberg 9 (§9) |
| Prototipo en el scratchpad de la sesión, perdido | Banco de pruebas en el repo, sin datos personales |
| Título de sección «Perfil» | «Resumen» / «Summary» |

## Fuentes

Consultadas el 2026-11-06; las marcadas con (r) se revisaron o se sumaron el 2026-11-22.

1. Puppeteer, [PDFOptions](https://pptr.dev/api/puppeteer.pdfoptions): `printBackground`, `preferCSSPageSize`, `displayHeaderFooter`, `tagged` (por defecto `true`, experimental), `outline` (por defecto `false`, experimental) y `waitForFonts`.
2. Puppeteer, [Docker](https://pptr.dev/guides/docker): imagen en `ghcr.io/puppeteer/puppeteer`, `SYS_ADMIN` para el sandbox, usar `--init`.
3. Chrome DevTools Protocol, `Page.printToPDF` ([browser_protocol.json](https://raw.githubusercontent.com/ChromeDevTools/devtools-protocol/master/json/browser_protocol.json)): `preferCSSPageSize`, `printBackground`, `generateTaggedPDF` y `generateDocumentOutline`.
4. Puppeteer, [`docker/Dockerfile`](https://github.com/puppeteer/puppeteer/blob/puppeteer-v25.16.0/docker/Dockerfile): fuentes CJK, tailandesas y árabes; `npx puppeteer browsers install chrome --install-deps`.
5. (r) Puppeteer `puppeteer-core@25.18.1`, `lib/puppeteer/revisions.js` (`chrome-headless-shell` 157.0.8103.78), y `@puppeteer/browsers@3.2.7`, `browser-data/chrome-headless-shell.js`: `LINUX_ARM` → `linux-arm64` desde la versión 153.0.8001.0. `install.js`: `--install-deps` lee `deb.deps` y corre `apt-get satisfy`. Leídos de los paquetes de npm.
6. (r) Chrome for Testing, [last-known-good-versions-with-downloads.json](https://googlechromelabs.github.io/chrome-for-testing/last-known-good-versions-with-downloads.json): `chrome-headless-shell` para `linux64` y `linux-arm64`. El zip `linux-arm64` de la 157.0.8103.78 respondió 200 en el bucket público.
7. Playwright, [`class-page.md`](https://github.com/microsoft/playwright/blob/v1.65.0/docs/src/api/class-page.md): `page.pdf()` con media `print`, y `tagged` y `outline` en `false` por defecto.
8. (r) Playwright 1.65.1 e imagen `mcr.microsoft.com/playwright:v1.65.1-noble` (Chromium, Firefox y WebKit), usadas como laboratorio.
9. (r) Gotenberg 9.9.3, `gotenberg/gotenberg:9.9.3-chromium`: manifiesto multiarquitectura (amd64, arm64, ppc64le, 386, arm/v7), 473 MB comprimida en amd64. Campos `preferCssPageSize`, `printBackground`, `nativeTaggedPdf` y `nativeBookmarks` en `/forms/chromium/convert/html`. Los nombres de Gotenberg 8 (`generateTaggedPdf`, `generateDocumentOutline`) devuelven 400.
10. Docker Hub, [gotenberg/gotenberg tags](https://hub.docker.com/r/gotenberg/gotenberg/tags).
11. W3C, [CSS Paged Media Module Level 3](https://www.w3.org/TR/css-page-3/): `@page`, `size: A4` y `letter`.
12. W3C, [CSS Fragmentation Module Level 3](https://www.w3.org/TR/css-break-3/): `break-inside: avoid`, `break-after: avoid`, `orphans` y `widows`; si no hay puntos de corte, «the UA may break anywhere».
13. Typst, [PDF](https://typst.app/docs/reference/pdf/) y [`json`](https://typst.app/docs/reference/data-loading/json/); [release v0.15.1](https://github.com/typst/typst/releases/tag/v0.15.1).
14. Puppeteer, imagen `ghcr.io/puppeteer/puppeteer:25.16.0`: manifiesto amd64, 802,7 MB comprimida.
15. W3C, [CSS Fonts Module Level 4](https://www.w3.org/TR/css-fonts-4/), `font-variant-ligatures`.
16. @react-pdf/renderer, [Fonts](https://react-pdf.org/fonts) (`registerHyphenationCallback`), [Styling](https://react-pdf.org/styling) y [Components](https://react-pdf.org/components).
17. pdfminer.six, [High-level functions](https://pdfminersix.readthedocs.io/en/latest/reference/highlevel.html). Versión 20260107.
18. (r) pypdf, [Extract text](https://pypdf.readthedocs.io/en/stable/user/extract-text.html): el dilema «‘ﬀ’ o ‘ff’» con las ligaduras. Versión 7.1.1.
19. Poppler 26.04.0: `pdftotext` (normal, `-layout`, `-raw` y `-bbox-layout`), `pdfinfo`, `pdffonts` y `pdfimages`, usados como herramientas.
20. Vercel, paquete npm [`geist@1.9.2`](https://www.npmjs.com/package/geist): Geist en woff2 y TTF, licencia SIL OFL 1.1.
21. (r) PyMuPDF 2.1 (`page.get_text("text")`) y pdf.js `pdfjs-dist@6.5.438` (`getTextContent`), usados como extractores.
22. (r) WHATWG HTML Living Standard, [The `iframe` element](https://html.spec.whatwg.org/multipage/iframe-embed-object.html#the-iframe-element): el documento de un `srcdoc` es `about:srcdoc` y toma el origen del documento que lo contiene; atributo `sandbox` y sus palabras clave.
23. (r) MDN, [`<iframe>`: `sandbox`](https://developer.mozilla.org/en-US/docs/Web/HTML/Element/iframe#sandbox): con contenido del mismo origen, usar `allow-scripts` junto con `allow-same-origin` deja que el documento embebido quite el sandbox.
