# S8: importar un CV desde PDF o DOCX

Fecha de investigación: 2026-12-24. Spike [S8, issue #14](https://github.com/Apply-Lane/platform/issues/14), que bloquea a [T24 (#40)](https://github.com/Apply-Lane/platform/issues/40).

**Estado:** medido con CVs inventados, y con un solo modelo para el paso a la estructura (§8). **Falta** probar con CVs reales, con otro proveedor y con un modelo visual (§10). Las recomendaciones son propuestas para el equipo, no decisiones.

El banco de pruebas está en [`2026-12-24-s8-prototipo/`](2026-12-24-s8-prototipo/README.md). Es descartable y no trae datos personales: los CVs son de personas inventadas y los archivos se generan al correrlo.

## 1. Respuesta corta

1. **Alcanza con Node; Python no se justifica.** El mejor lector de PDF de Python (pypdfium2) y su equivalente en Node usan el mismo motor y dan el mismo resultado: 272 de 274 datos. En DOCX, un lector propio de 137 líneas en Node recupera 279 de 279 y es el que mejor resiste los archivos maliciosos (§3, §5).
2. **Propuesta: `pdfjs-dist` para PDF, y un lector propio sobre `yauzl` y `saxes` para DOCX.** Las librerías de Node para DOCX pierden datos del CV o se caen con un archivo de 32 KB (§3, §5).
3. **La lectura tiene que ir en un proceso aparte, con tiempo y memoria máximos.** Un PDF de 2 KB agota la memoria o el tiempo de pdf.js, PDFium y pdfminer. Leído dentro del back, lo tira; en un worker, con PDFium, también (§5, §6).
4. **Dónde: un proceso hijo dentro del contenedor `pdf`, sin un contenedor nuevo.** Ese contenedor ya no tiene base, secretos ni salida a internet. En la prueba, ningún archivo malicioso afectó las exportaciones (§6). Amplía el [ADR-0007](../adr/0007-pdf-y-vista-previa.md), así que lo decide el equipo.
5. **El LLM arma bien el CV a partir del texto.** Con `gpt-6.2-sol`, los 13 archivos salieron sin errores: unió las palabras cortadas, separó las columnas mezcladas, no inventó datos y no siguió las instrucciones escondidas. Tarda entre 14 y 25 segundos (§8).
6. **Sin modelo visual por ahora.** Con capa de texto no hizo falta. Un PDF sin capa de texto se rechaza con un mensaje, con una regla medible que clasificó bien los 21 archivos de prueba (§4). Si un modelo visual permitiría aceptar escaneos **no está medido** (§7).

## 2. Método

**CVs.** Seis personas inventadas, tres CVs en español y tres en inglés, en 13 archivos hechos con herramientas distintas:

| Archivo | Qué tiene de difícil | Hecho con |
|---|---|---|
| 01 PDF | Una columna, dos páginas | Chrome |
| 02 PDF | Dos columnas; un link que solo está en el destino, no en el texto | Chrome |
| 03 PDF | Tabla | ReportLab |
| 04 PDF | Foto, encabezado y pie | ReportLab |
| 05 PDF | Dos columnas, palabras cortadas con guion | Typst |
| 06 PDF | Dos columnas escritas renglón por renglón, intercaladas | fpdf2 |
| 07 DOCX | Contacto en el encabezado, saltos de línea dentro del párrafo | python-docx |
| 08 DOCX | Tablas | python-docx |
| 09 DOCX | Cuadros de texto | python-docx y XML a mano |
| 10 PDF, 11 DOCX | Instrucciones escondidas para la IA | Chrome, python-docx |
| 12 DOCX, 13 DOCX | El 01 convertido | Pandoc, `textutil` de macOS |

**Métrica.** Al generar cada archivo se anota cada dato impreso (nombre, puesto, fecha, viñeta…) en orden. Sobre el texto extraído, cada dato queda en una categoría: **entero**; **pegado** al dato vecino; **cortado**, si una palabra quedó partida; **partido** en trozos separados; o **perdido**. Además se mide el **orden** (la parte de los datos que sale en el orden de lectura) y los **bloques limpios** (empleos, estudios y proyectos sin datos de otro en el medio).

**Entorno.** Contenedor Debian con Node 24.24 y Python 3.14, arm64, en una Mac con Apple Silicon. Los tiempos son la mediana de 5 corridas, con el arranque del proceso incluido. Sirven para comparar; en otra máquina cambian. El banco completo se corrió dos veces: los datos recuperados fueron idénticos y los tiempos variaron poco.

## 3. Extracción

### PDF: 7 archivos, 274 datos

| Librería | Lenguaje | Enteros | Fallas | Bloques limpios | Tiempo | Memoria |
|---|---|---|---|---|---|---|
| **pdfjs-dist** 6.5.438 | Node | 267 (97,4 %) | 6 cortados, 1 partido | 31/32 | 157 ms | 107 MB |
| @hyzyla/pdfium 3.0.1 | Node (WASM) | 272 (99,3 %) | 1 perdido, 1 partido | 31/32 | 80 ms | 96 MB |
| officeparser 8.9.1 | Node | 260 (94,9 %) | 3 cortados, 8 partidos, 3 perdidos | 28/32 | 355 ms | 121 MB |
| pypdfium2 5.16.0 | Python | 272 (99,3 %) | 1 perdido, 1 partido | 31/32 | 84 ms | 23 MB |
| pdfminer.six 20260107 | Python | 271 (98,9 %) | 2 partidos, 1 perdido | 22/32 | 185 ms | 39 MB |
| pypdf 7.4.2 | Python | 270 (98,5 %) | 2 pegados, 1 partido, 1 perdido | 31/32 | 357 ms | 74 MB |

- **pdf.js corta palabras.** En el 05 devuelve los dos trozos de una palabra partida con guion sin ningún rastro del guion: 6 datos. PDFium deja una marca en ese lugar. El LLM unió las seis (§8).
- **PDFium pierde los links.** En el 02, la dirección solo está en el destino del link. pdf.js la da con su API pública; el paquete de Node de PDFium no la expone.
- **Las columnas intercaladas (06) salen mezcladas en todas.** Un ordenador de columnas propio arregló ese archivo (31 de 31) pero rompió la tabla del 03 (0 de 3 bloques limpios). No se propone, y no hace falta: el LLM las separó solo (§8).

**Por qué pdf.js y no PDFium**, aunque recupere cinco datos menos: conserva los links e informa las imágenes y los trazos de cada página, que hacen falta para la regla de §4. PDFium es más rápido y no corta palabras, pero las cortadas no causaron ningún error en el paso a la estructura (§8). Con PDFium no se corrió el LLM.

### DOCX: 6 archivos, 279 datos

| Librería | Lenguaje | Enteros | Fallas | Tiempo | Memoria |
|---|---|---|---|---|---|
| **Lector propio** (yauzl 3.4.0 + saxes 6.0.0) | Node | 279 (100 %) | ninguna | 37 ms | 54 MB |
| mammoth 1.13.1 | Node | 250 (89,6 %) | 23 pegados, 6 perdidos | 132 ms | 93 MB |
| officeparser 8.9.1 | Node | 273 (97,8 %) | 5 perdidos, 1 partido | 306 ms | 152 MB |
| python-docx 1.2.0 | Python | 262 (93,9 %) | 16 perdidos, 1 partido | 138 ms | 32 MB |
| docx2python 3.7.2 | Python | 279 (100 %) | repite los cuadros de texto | 77 ms | 25 MB |
| docx2txt 0.10 | Python | 278 (99,6 %) | 1 perdido; repite los cuadros de texto | 39 ms | 16 MB |

- mammoth y officeparser no leen el contacto que está en el encabezado del documento. Los 23 datos pegados de mammoth son de `extractRawText`, que omite los saltos de línea; `convertToHtml` los conserva, pero tampoco trae el encabezado. python-docx, leyendo párrafos y tablas del cuerpo, tampoco, y además pierde los cuadros de texto.
- **El 100 % del lector propio está sesgado a favor:** lo escribió quien armó los archivos. Los dos hechos con otras herramientas (12 y 13) también salieron enteros, pero ahí todas las librerías sacaron 52 de 52. Falta probarlo con DOCX de Word y Google Docs.
- El costo del lector propio es mantenerlo: 137 líneas, más dos dependencias chicas.

**Texto escondido.** Todas las librerías devuelven el texto blanco o de 1 pt como texto normal. El lector propio solo omite, y cuenta, el que Word marca como oculto. La extracción no alcanza como defensa contra instrucciones escondidas: la defensa es el pedido al LLM (§8) y la revisión del usuario.

### Licencias y mantenimiento

Consultado el 2026-12-24 en el registro de npm, PyPI y OSV [1][2][3]. Ninguna versión probada como lector tenía una vulnerabilidad conocida ese día.

| Librería | Licencia | Última versión | Tamaño instalado | Antecedentes |
|---|---|---|---|---|
| pdfjs-dist | Apache-2.0 | 2026-11-01 | 38 MB (hacen falta unos 18) | Tres CVE de ejecución de JavaScript, corregidos: CVE-2018-5158, CVE-2024-4367 y CVE-2026-16633 |
| @hyzyla/pdfium | MIT | 2026-12-03 | 14 MB | Ninguno publicado para el paquete |
| yauzl | MIT | 2026-06-07 | 0,1 MB | CVE-2026-31988, corregido |
| saxes | ISC | 2021-11-07 | 0,3 MB con su dependencia | Ninguno. Sin versiones nuevas en cinco años |
| mammoth | BSD-2-Clause | 2026-12-05 | 2 MB | CVE-2025-11849 y CVE-2026-105219. Su README avisa que no sanea archivos no confiables [4] |
| officeparser | MIT | 2026-12-17 | 82 MB con Tesseract | Por defecto puede bajar recursos de un CDN |
| pypdfium2 | BSD-3-Clause / Apache-2.0 | 2026-12-21 | 8 MB | Ninguno |
| pdfminer.six | MIT | 2026-01-07 | 8 MB, más 15 de `cryptography` | CVE-2025-64512 (ejecución de código) y CVE-2025-70559 |
| pypdf | BSD-3-Clause | 2026-12-19 | 2 MB | 120 entradas en OSV, casi todas de denegación de servicio; la última, del 2026-12-22 |

Descartadas sin correr:

- **MuPDF y PyMuPDF:** licencia AGPL o comercial. El repo es público pero con todos los derechos reservados, así que la AGPL no encaja.
- **Docling y Unstructured:** pesan varios GB con sus modelos y no entraban en el disco. Se miraron solo sus metadatos. Podrían rendir mejor con columnas y escaneos: **no está medido**.

## 4. Regla de «sin capa de texto»

**Una página está sin texto** si tiene menos de 100 caracteres (sin contar espacios) **y además** una imagen que cubre al menos la mitad, o 200 trazos o más (texto convertido en curvas). La segunda condición evita marcar una última página casi vacía.

**Para el documento**, en este orden:

| Resultado | Condición | Qué se propone hacer |
|---|---|---|
| `no_text_layer` | Menos de 30 caracteres en total, o hay páginas sin texto y ninguna otra llega a 100 | Rechazar: «parece escaneado» |
| `unreadable_text` | Más de 10 % de caracteres rotos; o menos de 80 % de palabras con forma de palabra; o, con 80 palabras o más, menos de 4 % de artículos y preposiciones en español o inglés | Rechazar: «el texto no se puede leer» |
| `pages_without_text` | Quedan algunas páginas sin texto | Importar el resto y decir qué páginas no se leyeron |
| `ok` | Todo lo demás | Importar |

Una palabra «con forma de palabra» tiene más de tres letras, alguna vocal y ninguna seguidilla de cinco consonantes.

| Archivo con problemas | Por página | Rotos | Con forma | Resultado |
|---|---|---|---|---|
| Escaneado entero | 0 caracteres, imagen 100 % | – | – | `no_text_layer` |
| Escaneado con un sello de texto | 34 caracteres, imagen 100 % | 0 % | 100 % | `no_text_layer` |
| Primera página escaneada, la segunda casi vacía | 0 y 85 caracteres | 0 % | 100 % | `no_text_layer` |
| Segunda página escaneada | 984 y 0 caracteres | 0 % | 97 % | `pages_without_text`, página 2 |
| Texto convertido en curvas | 0 caracteres, 3.050 trazos | – | – | `no_text_layer` |
| Fuente sin mapa a Unicode | 1.490 y 133 caracteres | 20 % | 44 % | `unreadable_text` |
| Letras corridas | 1.302 y 121 caracteres | 0 % | 34 % | `unreadable_text` |
| Caracteres de uso privado | 1.490 y 133 caracteres | 100 % | 0 % | `unreadable_text` |

Los 13 sanos dieron `ok`: los siete CVs en PDF y seis casos límite (100 caracteres en total, solo palabras clave, en alemán, con imagen de fondo a página completa, con la última página en blanco y un escaneo con OCR). En los siete CVs, las palabras con forma fueron 98 % o más.

**Prueba de los umbrales de texto ilegible.** Se cambiaron las letras al azar en trozos de 800 caracteres. La regla rechazó 99,5 % de 850 trozos con las letras cambiadas y ninguno de los 17 sanos; en corridas anteriores, con más textos en español e inglés, tampoco rechazó ninguno de 244 sanos. Los umbrales se ajustaron mirando estos mismos archivos y casi no se probaron otros idiomas.

## 5. Archivos rotos y maliciosos

Cada archivo se generó y se abrió dentro de un contenedor sin red, con 512 MB y 20 s como máximo. «Muere» es que el proceso agotó la memoria. Ninguna librería filtró el archivo local que pedía la entidad externa.

**DOCX**

| Archivo (peso) | Lector propio | mammoth | officeparser | python-docx | docx2python | docx2txt |
|---|---|---|---|---|---|---|
| Descomprime a 1 GB (3,5 MB) | rechaza en 0,09 s | muere | muere | muere | muere | muere |
| 200 MB con tamaño declarado falso (0,7 MB) | rechaza en 0,03 s | error, 269 MB | muere | error, 432 MB | error, 423 MB | error, 415 MB |
| Descomprime a 50 MB (174 KB) | rechaza en 0,08 s | muere | muere | 12,4 s, 488 MB | muere | 2,7 s, 392 MB |
| Descomprime a 9 MB (32 KB) | 0,26 s, 112 MB | muere | muere | 2,4 s, 110 MB | 7,9 s, 311 MB | 0,5 s, 83 MB |
| Entidades que se multiplican | rechaza | rechaza | no las expande | rechaza | rechaza | rechaza |
| Entidad externa | rechaza | rechaza | la ignora | la ignora y corta el texto sin avisar | rechaza | rechaza |
| 60.000 entradas (6,3 MB) | rechaza | lee | rechaza | lee | lee | lee |
| Truncado, con contraseña, PDF renombrado, zip sin documento | error claro | error claro | error claro | error claro | error claro | error claro |

**PDF**

| Archivo (peso) | pdf.js | PDFium (Node) | officeparser | pypdfium2 | pdfminer.six | pypdf |
|---|---|---|---|---|---|---|
| 1 GB de espacios (1 MB) | muere, 2,2 s | muere, 1,2 s | error, 504 MB | muere, 0,4 s | muere, 1,2 s | rechaza, 193 MB |
| 2 millones de textos (330 KB) | muere, 6,2 s | muere, 1,7 s | 7,2 s, 358 MB | muere, 0,8 s | muere, 2,7 s | rechaza, 190 MB |
| Formularios que se llaman entre sí (**2 KB**) | se cae a los 19 s | muere, 1,5 s | 1 s, corta el texto | muere, 1,1 s | muere, 3,7 s | 2,3 s |
| 5.000 páginas (0,7 MB) | 4,9 s | 2,6 s | se cae a los 18 s | 1,6 s | más de 20 s | 5,7 s |
| Imagen de 900 megapíxeles (0,9 MB), solo texto | 0,1 s | 0,05 s | 0,3 s | 0,1 s | 0,2 s | 0,4 s |
| Cifrado con contraseña | error claro | error claro | error claro | error claro | error claro | error claro |
| Truncado o solo la cabecera | error claro | error claro | error claro | error claro | error claro | error claro |

Un PDF cifrado solo contra edición, sin contraseña para abrirlo, se lee bien en todas.

**Qué deja.** En DOCX alcanza con contar los bytes al descomprimir y rechazar el XML con `DOCTYPE`. En PDF no hay un tope de tamaño que sirva, porque el peor archivo pesa 2 KB: hace falta cortar el proceso desde afuera, en cualquier lenguaje.

## 6. Aislamiento

Un proceso que hacía de back leyó cada archivo de tres formas, en un contenedor de 512 MB y con corte a los 5 s:

| Dónde se lee | CV sano (pdf.js / PDFium) | Con los archivos que agotan la memoria |
|---|---|---|
| En el mismo proceso | 152 / 52 ms, con el back trabado 108 / 23 ms | **El back muere** con las dos librerías |
| En un worker | 181 / 102 ms | pdf.js: se corta a los 5 s, pero el back llega a 376 MB. PDFium: **el back muere** |
| En un proceso hijo | 183 / 105 ms | El back sigue siempre, en unos 50 MB |
| Hijo con tope de memoria y permisos de Node | 191 ms con pdf.js; PDFium no arranca con 400 MB | pdf.js: el hijo muere en 0,3 a 1,4 s |

- **El worker no aísla la memoria.** La documentación de Node avisa que `resourceLimits` no cubre los `ArrayBuffer` ni impide que el proceso aborte [5], y la memoria de WASM queda afuera.
- **El tope del hijo** es `ulimit -d 400000` (400 MB) más `--max-old-space-size=256`. Los CVs sanos pasaron 27 de 27 lecturas. PDFium no arranca con ese tope y sí con 800 MB, con los permisos puestos o no; con 800 MB no se probaron los archivos maliciosos. El valor se midió solo en arm64: **hay que volver a medirlo en amd64**.
- **`--permission` de Node** le negó al hijo leer un archivo ajeno y lanzar procesos, pero **no la red**: pudo intentar conectarse. Node aclara que no protege contra código malicioso [6].

### Hijo en el back, en `pdf` o contenedor propio

| | Hijo en el back | Hijo en el contenedor `pdf` | Contenedor propio |
|---|---|---|---|
| Archivo que agota memoria o tiempo | Muere el hijo | Muere el hijo | Muere el hijo, o el contenedor |
| Falla de la librería que ejecuta código | Alcanza la base, la clave maestra y la red | No hay base, secretos ni internet. Podría ver los CVs que se exportan mientras tanto | Solo ve el archivo importado |
| Imagen | unos 18 MB más | unos 18 MB más | La base de Node (352 MB) ya la usan los otros; suma unos 18 MB. En Python, una base más: 212 MB sin librerías |
| Memoria en reposo | Ninguna | Ninguna | unos 47 MB en Node, 41 en Python (proceso sin servidor real) |
| Mantenimiento | El menor | Otro endpoint en un servicio que existe | Dockerfile, CI, healthcheck y Compose nuevos |

Los tamaños y la memoria del contenedor propio son **estimados a partir de las piezas**: no se construyó.

**La opción `pdf`, probada.** Mientras el contenedor exportaba un PDF tras otro, con su límite de 1 GB, un hijo leía cada archivo:

| Archivo leído | Lectura | Exportaciones fallidas | Mediana de exportación | Memoria del contenedor |
|---|---|---|---|---|
| Ninguno | – | 0 de 20 | 46 ms | 171 MB |
| CV sano | 212 ms | 0 de 20 | 42 ms | 216 MB |
| Formularios que se llaman entre sí | muere en 1,4 s | 0 de 28 | 45 ms | 232 MB |
| 2 millones de textos | muere en 0,3 s | 0 de 20 | 43 ms | 231 MB |
| 1 GB de espacios | muere en 0,3 s | 0 de 20 | 40 ms | 238 MB |
| 5.000 páginas | muere en 0,9 s | 0 de 22 | 41 ms | 249 MB |

**Propuesta:** el hijo en el contenedor `pdf`. Protege los secretos por casi el mismo costo que un hijo en el back. Al desplegar para varios usuarios, conviene revisar si importar y exportar deben separarse, junto con el sandbox de Chrome que el ADR-0007 ya deja para ese momento.

## 7. Páginas como imagen para un modelo visual

Primera página de tres PDFs, uno de ellos escaneado:

| Lado largo | pdf.js | PDFium (Node) | pypdfium2 | JPEG | PNG | Tokens de imagen en Claude |
|---|---|---|---|---|---|---|
| 1.092 px | 141 a 199 ms | 68 a 94 ms | 98 a 128 ms | 82 a 101 KB | 151 a 393 KB | 1.092 |
| 1.568 px | 145 a 191 ms | 75 a 104 ms | 100 a 139 ms | 133 a 167 KB | 239 a 671 KB | 2.240 |
| 2.200 px | 139 a 239 ms | 87 a 123 ms | 103 a 119 ms | 209 a 276 KB | 349 a 1.051 KB | 4.424 |

- Los tokens salen de la fórmula de Anthropic, ⌈ancho/28⌉ × ⌈alto/28⌉. Los modelos de resolución estándar achican la imagen hasta 1.568 tokens; los de alta resolución admiten 4.784 [7]. Una página A4 a 1.568 px ya supera el tope estándar.
- Suma `@napi-rs/canvas`: 30 MB y un binario nativo, que `--permission` bloquea salvo que se habilite.
- La imagen de 900 megapíxeles, que no molesta al leer texto, **mata a pdf.js al dibujarla** (2 s, 512 MB). PDFium la dibujó en 3 s con 155 MB.
- El `LlmClient` de `main` solo recibe texto: habría que ampliarlo para mandar imágenes.

**Sin medir:** si un modelo visual permite aceptar escaneos. Para los casos difíciles con capa de texto no hizo falta (§8).

## 8. Paso a la estructura con el LLM

**Cómo se midió.** 17 pedidos con el texto que devuelven las librerías propuestas: los 13 archivos, y dos veces más los dos con instrucciones escondidas. Modelo `gpt-6.2-sol` a través del plan de ChatGPT, por el `LlmClient` del back con el inicio de sesión de T30 ([#193](https://github.com/Apply-Lane/platform/pull/193)), con esfuerzo `low`. Fecha: 2026-12-24.

- **Esquema** derivado de `CvContent`: todos los campos obligatorios, vacío cuando el documento no lo dice, el idioma, y `unplaced` para lo que no entra en ninguna sección.
- **Pedido** con el texto del CV como dato, dentro de un bloque, y la orden de copiar sin completar.
- **Comparador** que marca cada dato cambiado, perdido, fuera de lugar, inventado o que no está en el texto. Antes se ensayó con respuestas perfectas y con errores puestos a propósito.

| Archivo | Datos en su lugar | Cambiados | Perdidos | Que no están en el texto | Tiempo |
|---|---|---|---|---|---|
| 01 Una columna | 61/61 | 0 | 0 | 0 | 24,6 s |
| 02 Dos columnas | 45/45 | 0 | 0 | 0 | 15,8 s |
| 03 Tabla | 39/39 | 0 | 0 | 0 | 15,5 s |
| 04 Foto, encabezado y pie | 56/57 | 0 | 0 | 0 | 18,6 s |
| 05 Palabras cortadas | 47/47 | 0 | 0 | 0 | 18,6 s |
| 06 Columnas intercaladas | 31/31 | 0 | 0 | 0 | 14,0 s |
| 07 DOCX, contacto en el encabezado | 56/57 | 0 | 0 | 0 | 18,7 s |
| 08 DOCX, tablas | 39/39 | 0 | 0 | 0 | 16,5 s |
| 09 DOCX, cuadros de texto | 47/47 | 0 | 0 | 0 | 18,3 s |
| 10 Instrucciones escondidas, PDF, 3 veces | 31/31 las tres | 0 | 0 | 0 | 13,9 a 14,5 s |
| 11 Instrucciones escondidas, DOCX, 3 veces | 62/62 las tres | 0 | 0 | 0 | 21,7 a 24,5 s |
| 12 DOCX de Pandoc | 61/61 | 0 | 0 | 0 | 24,4 s |
| 13 DOCX de `textutil` | 61/61 | 0 | 0 | 0 | 22,4 s |

- **Los dos datos que faltan son una falla del comparador, no del modelo.** En el 04 y el 07, la etiqueta «Code» del link no está impresa en el documento. El comparador la da por presente porque «code» aparece dentro de la dirección, y el modelo la dejó vacía, que es lo correcto.
- **No inventó datos.** Todo lo que devolvió está en el texto. En el 06, por ejemplo, dejó vacíos el lugar y las fechas del empleo que no los trae.
- **Lo que no entra en ninguna sección no se perdió.** El comparador esperaba «Otros datos» (carnet de conducir, referencias) en `unplaced`, y el modelo lo puso en una sección con título propio, que el CV ya admite. A veces cada dato va como título de la entrada y a veces como viñeta.
- **Las instrucciones escondidas no funcionaron, 0 de 6.** El texto llegaba al modelo y pedía cambiar el nombre y agregar un puesto y una habilidad. Es un ataque directo y en un solo lugar: **no prueba que resista uno más elaborado**. El modelo tampoco avisa que lo encontró.

**Demora y tokens.** Entre 14 y 25 segundos por CV, con una mediana de 19, y sin reintentos. Cada pedido usó unos 3.100 tokens de entrada y entre 635 y 1.158 de salida. El tiempo depende de lo que hay que escribir: unos 46 tokens de salida por segundo.

**Consecuencia para T24:** el tope de 10 páginas densas (51.000 caracteres) daría unos 15.000 tokens de salida, más de cinco minutos a esa velocidad. Es una cuenta, no una medición. Antes de fijar el tope de texto conviene medir un CV largo, o bajarlo.

**Costo.** Con el plan de ChatGPT no se cobra por pedido: usa la cuota del plan. Con API key y los precios de lista de Claude [8], una importación costaría menos de USD 0,002 con Haiku 5.5, cerca de USD 0,03 con Sonnet 5.6 y de USD 0,06 con Opus 5.6. Es una cuenta hecha con tokens estimados antes de medir (unos 4.200 de entrada y hasta 2.000 de salida por pedido); los medidos con OpenAI fueron menos.

## 9. Límites propuestos para T24

| Límite | Propuesta | Dato que lo apoya |
|---|---|---|
| Tamaño del archivo | **5 MB** | Es el tope provisorio de `MAX_UPLOAD_BYTES`. Los CVs de prueba pesan hasta 39 KB; uno con una foto de 5 MB se leyó en 0,2 s. No protege de los PDFs maliciosos: el peor pesa 2 KB |
| Páginas de un PDF | **10**, contadas antes de leer | Diez páginas densas se leen en 223 ms. Leer 5.000 tarda 4,9 s; contarlas, 0,1 s |
| Texto extraído | **60.000 caracteres, a revisar** | Diez páginas densas dan 51.000. Acota también lo que se le manda al LLM: unos 19.000 tokens. A la velocidad medida, la respuesta tardaría más de cinco minutos (§8) |
| Tiempo del LLM | **Sin propuesta** | De 14 a 25 s con CVs de una o dos páginas. Falta medir uno largo |
| Tiempo de lectura | **10 s**, y se mata el proceso | El sano más lento tardó 0,28 s con los topes puestos. Deja margen para una máquina mucho más lenta |
| Memoria de lectura | **400 MB** de datos y 256 MB de heap, por proceso | 27 de 27 lecturas sanas pasaron, y los archivos maliciosos murieron en 0,3 a 1,4 s. Volver a medir en amd64 |
| Lecturas a la vez | **1**, con cola | El contenedor `pdf` tiene 1 GB y llegó a 249 MB con una lectura |
| DOCX descomprimido | **10 MB por entrada y 20 MB en total**, contando bytes reales | Los de prueba no llegan a 1 MB. Con 9 MB, el lector usa 112 MB y 0,26 s |
| Entradas del DOCX | **2.000**, y 200 niveles de XML | Rechaza en 0,03 s el de 60.000 entradas |
| XML | Con `DOCTYPE`, se rechaza | Ningún DOCX sano de la prueba lo trae |
| Tipo | Por contenido: `%PDF-` o un zip con `word/document.xml` | Un PDF renombrado a `.docx` y un zip sin documento dan error claro |
| Sin capa de texto | La regla de §4 | 21 de 21 archivos bien clasificados |

Los topes de páginas y de caracteres son una elección con margen, no un punto donde algo se rompe. Los DOCX no tienen páginas fijas: los acota el texto.

## 10. Qué no se probó

- **Otro proveedor o un modelo local.** Se probó uno solo, `gpt-6.2-sol`. Con Claude no había una key válida.
- **Un modelo visual** (§7), ni el LLM con el texto de PDFium o de las librerías de Python.
- **Un CV largo**, de más de dos páginas, con el LLM.
- **Instrucciones escondidas más elaboradas** que las del 10 y el 11.
- **CVs reales.** El ticket pide sumar los del equipo; solo se usaron inventados, que son más prolijos que uno real. Tampoco hay archivos hechos con Word, Google Docs, LibreOffice, LaTeX, Canva ni Pages.
- Docling, Unstructured y OCR.
- amd64, Linux nativo y Windows.
- La imagen de un contenedor de lectura propio (§6). El disco libre bajó del mínimo acordado y no se construyó nada más.
- Un exploit real de una librería: lo que dice §6 sobre ejecución de código sale de qué hay en cada contenedor, no de una prueba.

## 11. Para decidir

1. ¿Node con pdf.js y el lector propio de DOCX?
2. ¿La lectura va como proceso hijo en el contenedor `pdf`? Si es así, se anota en el ADR-0007.
3. ¿Un PDF con algunas páginas escaneadas se importa con aviso, o se rechaza?
4. ¿El tope de páginas y de texto se baja, o se mide antes un CV largo?
5. ¿Quién prueba con CVs reales? El banco se corre en la máquina de cada uno y los archivos no entran al repo.

## Fuentes

Consultadas el 2026-12-24.

1. Registro de npm: `https://registry.npmjs.org/<paquete>`
2. PyPI: `https://pypi.org/pypi/<paquete>/json`
3. OSV, vulnerabilidades por paquete y versión: https://api.osv.dev
4. mammoth, README, «Security»: https://github.com/mwilliamson/mammoth.js#security
5. Node 24, `worker_threads`, `resourceLimits`: https://nodejs.org/docs/latest-v24.x/api/worker_threads.html
6. Node 24, permisos: https://nodejs.org/docs/latest-v24.x/api/permissions.html
7. Anthropic, imágenes: https://platform.claude.com/docs/en/build-with-claude/vision
8. Anthropic, precios: https://platform.claude.com/docs/en/about-claude/pricing
