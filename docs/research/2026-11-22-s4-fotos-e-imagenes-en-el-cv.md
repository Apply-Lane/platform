# S4: fotos e imágenes en el CV

Fecha de investigación: 2026-11-22. Spike [S4, issue #10](https://github.com/Apply-Lane/platform/issues/10). Alcance: qué hacen con una foto los ATS y parsers de la [nota de filtros ATS](2026-11-01-filtros-ats.md) (documentación oficial), convenciones y marco legal por mercado (organismos públicos, texto de las leyes, estudios de campo publicados), qué hacen productos comparables (código y documentación oficial), otras imágenes, y una medición propia del peso de una foto dentro del PDF con el motor de la nota de S2 (`docs/research/2026-11-06-s2-vista-previa-y-pdf.md`, todavía en el [PR #49](https://github.com/Apply-Lane/platform/pull/49)) (Chromium headless con `puppeteer-core`). Se comparó contra la [pregunta #30](../product/preguntas-abiertas.md), [§5.3 del alcance](../product/alcance-mvp.md), el [ADR-0001](../adr/0001-cv-estructurado.md) y la [nota de S1](2026-11-05-s1-como-se-guarda-el-cv.md) §8. Las citas `[n]` remiten a las fuentes del final; `[ATS n]` remite a la fuente `n` de la nota de filtros ATS, que no se volvió a investigar. Lo que no pude verificar contra una fuente primaria está marcado como **sin verificar**. La recomendación es una hipótesis para el equipo, no una decisión.

## 1. Resumen en 5 líneas

1. Ninguna fuente oficial dice que una foto embebida rompa por sí sola el parseo de un PDF con capa de texto; Greenhouse y Workday solo advierten en general contra las imágenes, y en una prueba propia sobre formularios reales de Ashby, Lever y Workable el autocompletado dio lo mismo con foto y sin foto; en el perfil de candidato de Greenhouse la foto tampoco empeoró nada (§2). Tampoco es cierto que «el ATS la ignora»: el recruiter ve el archivo original, los cuatro parsers consultados pueden extraer la foto como dato del candidato, Workable la carga en el perfil (documentado y visto en la prueba), y la anonimización que la tapa es optativa para el empleador [1][2][3][8][11][13][112][114].
2. La convención depende del mercado y está respaldada por organismos oficiales: no se pone en EE.UU., Canadá, Reino Unido e Irlanda; es voluntaria pero habitual en Alemania, Francia, España, Dinamarca y Finlandia; no es habitual en Suecia y Noruega, y en Países Bajos las fuentes oficiales se contradicen. En Argentina el portal nacional de empleo la da como opcional y en CABA la Ley 6.471 prohíbe que una oferta la exija [29][32][33][39][40][43][61][66].
3. Sacar la foto no es neutro donde es la norma: en los experimentos de Buenos Aires y Ciudad de México el CV sin foto recibió tantas respuestas como el del grupo menos favorecido, y en Lima menos que el promedio de los CVs con foto; la ventaja fue para la foto «atractiva» o de fenotipo europeo. La foto habilita discriminar por aspecto; omitirla no protege al que la omite [83][85][86].
4. El peso está resuelto, pero con condiciones: una foto de 480 × 600 px en JPEG a calidad 80 suma 47 KB al PDF. El motor de S2 copia el JPEG byte a byte, con su EXIF y su GPS, y guarda sin pérdida todo lo que no sea un JPEG «derecho»: un WebP de 26 KB ocupa 363 KB y un JPEG de 313 KB con rotación EXIF produjo un PDF de 3,4 MB. Hay que reescalar y limpiar en el servidor (§6).
5. Recomendación para la pregunta #30, a decidir por el equipo: foto opcional, apagada por defecto y fuera de la etapa 1; ninguna otra imagen; el aviso del análisis se basa en el mercado de la oferta y no en el ATS, y solo sugiere quitarla (§7).

## 2. Qué hacen los ATS y los parsers con una foto

Hay que separar tres casos que suelen mezclarse:

- **PDF-imagen** (el CV entero escaneado o exportado como imagen): no tiene capa de texto. Es causa documentada de parseo fallido y ya lo cubre §5.3 [ATS 10][ATS 35][ATS 33]. No es el caso de esta nota, pero en la prueba en formularios reales se subió uno y tres ATS lo leyeron igual (más abajo, «Un PDF-imagen»).
- **Información dentro de una imagen** (el nombre o el contacto dibujados en un banner): el parser no la lee. RChilli lo lista como problema («Name in Image») [ATS 35].
- **Foto embebida en un PDF con capa de texto**: el texto sigue ahí. Es el caso que interesa, y es donde la documentación oficial es más escasa.

### Qué documenta cada sistema

| Sistema | Parseo de un CV con foto | Quién ve la foto | Extrae la foto | Anonimización | Fuente |
|---|---|---|---|---|---|
| Greenhouse | Lista entre los problemas de formato que pueden hacer fallar el parseo: «Resumes that include graphics, photos, or word art». No parsea archivos de más de 2,5 MB y nombra la causa: «their resume contains a lot of high-quality images». Si el parseo falla, el CV queda adjunto y los campos se cargan a mano. | El recruiter: el CV completo se puede abrir desde el perfil del candidato, aun con la anonimización activa. | No documentado. | «Anonymize resumes»: una IA difumina datos identificatorios; la lista incluye «Photo». Solo plan Pro y solo en dos etapas (Application Review y Hiring Manager Review). Advierte que un retrato con detalles periféricos (un logo en la ropa) puede seguir mostrándolos. | [1][2] |
| Workday | «For best results, use resumes that don't have images or image-based styles.» No dice qué pasa si las tiene. | El perfil enmascarado («Masked Candidate Profile») oculta «Candidate email and resume attachments»; sin esa configuración el adjunto es visible. | No encontrado. | El perfil enmascarado oculta tarjetas y adjuntos enteros, no edita el CV. La página no nombra la foto. | [3][4] |
| Lever | «Lever cannot parse information from image files (like JPG or PNG)»; la prueba que propone es si el texto se puede seleccionar con el cursor. Su lista de problemas de parseo no menciona fotos, gráficos ni columnas (artículo de julio de 2025, leído en el Internet Archive porque el sitio actual se renderiza del lado cliente). | El recruiter ve el archivo («you will be shown the resume and candidate details»); que vea la foto es una inferencia. | No documentado: el parseo de su API puede llenar «name, headline, emails, phones, location, company, and links», y no hay campo de foto. | No tiene revisión a ciegas propia. La integración con la extensión Unbiasify tapa «the top portion of the candidate resume», no la foto en sí. | [108][ATS 19] |
| Ashby | El CV subido «will then be parsed so candidate information is filled out from the provided file». Nada sobre formatos ni fotos. | El recruiter ve el archivo: «Resumes are displayed on job considerations and on the candidate view of the candidate profile»; que vea la foto es una inferencia. | No documentado: el esquema de candidato de su API no tiene campo de foto. | Por integración con MeVitae, que sube «a redacted version of candidates' documents»; la página no nombra la foto. El índice de su centro de ayuda no tiene ningún artículo de revisión anonimizada nativa: la que describen blogs de terceros no aparece en la documentación oficial. | [5][109] |
| SmartRecruiters | Su API de parseo devuelve `UNPARSABLE_RESUME` «when provided resume cannot be parsed, e.g. an image». Nada sobre fotos embebidas. | **Sin verificar**: no encontré centro de ayuda público. Dos blogs de terceros dicen que «quita la foto»: sin respaldo oficial, no usar. | No en la respuesta del parser (sin campo de foto). El perfil sí tiene foto, pero la manda el integrador aparte: la API de postulación acepta `avatar` y `resume` como adjuntos separados. | Por integración con MeVitae en su marketplace (la página devolvió 403). Su documento sobre IA dice: «The AI system does not process photos or videos». | [110] |
| iCIMS | Fragmento indexado de su base de conocimiento: el parseo falla más con layouts que tienen «text within text boxes, images, annotations, and/or tables». La página pide autenticación: **sin verificar**. | **Sin verificar**. | El perfil de persona tiene un campo `profilepicture` («Profile Picture», tipo IMAGE) en la documentación para desarrolladores; no dice cómo se llena. | No encontrado. | [111] |
| Oracle Recruiting (ORC) y Taleo | El parseo lo hace un proveedor asociado. El recurso REST del parser de CV de ORC tiene 32 atributos y 8 colecciones (nombre, contacto, educación, experiencia, skills, adjuntos) y ninguno es una foto. Taleo Enterprise, cuando el recruiter crea la ficha de un candidato con la opción de parseo: «The candidate's resume cannot exceed 100 kilobytes or the size defined by the system administrator», y el parseo «can detect text in the header and footer»; nada sobre fotos. Taleo Business Edition: «the resume will not be parsed when it is in an image format». | Una nota de versión de Oracle (25C) dice que el CV queda adjunto al registro del candidato; solo se vio el fragmento indexado: **sin verificar**. | No en el recurso REST documentado. | Taleo enmascara fecha de nacimiento, número de seguridad social y campos definidos por el usuario; Oracle Recruiting enmascara columnas de la grilla de postulaciones («blind sifting»). Ninguno toca el CV adjunto ni nombra la foto. | [6][113] |
| Workable (no está en la nota de ATS; se suma por su documentación) | Parsea también CVs en imagen. | El recruiter, salvo con «anonymized screening». Por defecto el perfil muestra una foto: la del CV o una que Workable busca en redes sociales; el empleador puede limitarlo a «only show photos submitted by the candidate». | **Sí, y la carga en el perfil**: los documentos «are parsed and scanned for the following fields: Candidate name / Email address and contact information / Social media account links / Profile picture», y si los encuentra «the data is extracted from the documents and entered directly into the candidate profile». | Oculta nombre, **foto**, redes, dirección, email y teléfono en el perfil y el CV, solo en las etapas Sourced y Applied. | [7][114] |
| Teamtailor (ídem) | No revisado. | El recruiter, salvo en modo anónimo. | No revisado. | El modo anónimo enmascara «Profile picture» y «the resume is hidden by default»; la versión redactada del CV tapa «the candidate's name, email address, phone number, and any image». Si no puede redactar el archivo, queda solo el original. Por etapa. | [115] |
| Recruitee (ídem) | No revisado. | El recruiter, salvo con candidatos anónimos. | No revisado. | La lista de datos ocultos incluye «Photo»; los datos del CV «are hidden by an AI» que «sometimes» no los reconoce bien. Solo en el plan Optimize. | [116] |
| Textkernel (parser) | No lista las imágenes embebidas como problema. El OCR para PDF-imagen es un adicional [ATS 33]. | n/a (es un parser). | **Sí, opcional**: `OutputCandidateImage`, «if the document contains inline images, the image that is most likely to be a photo of the candidate», devuelta en `CandidateImage` como base64 (el ejemplo de la API la trae en `false`). El modelo de datos del parser anterior tiene «Profile Picture» (`other.profilePicture`). | Marca los datos personales en la versión HTML del CV para que el cliente los tape. La lista de conceptos (nombre, email, teléfono, ubicación, fecha de nacimiento, nacionalidad, género…) no incluye la foto. | [8][9][10] |
| RChilli (parser) | «Name in Image» no se extrae [ATS 35]. | n/a | **Sí, por defecto**: el campo configurable «Required candidate image» viene en `true` y sirve «for fetching the candidate image pasted in the resume». Que elija la imagen con detección de rostros sale de un artículo de ayuda que devolvió 403: **sin verificar**. | Resume Redactor: `CandidateImage` está entre los campos que se pueden enmascarar. | [11][12] |
| Affinda (parser) | No lista las imágenes embebidas como problema. | n/a | **Sí**: el esquema de respuesta tiene `headShot`, «base64 encoded string». | Resume Redactor: «Headshot» es redactable y el parámetro `redactHeadshot` viene en `'true'`; devuelve un PDF redactado. | [13][14] |
| Daxtra (parser) | Su guía pública solo lista formatos de entrada (incluye PNG y JPEG). Nada sobre el efecto de una foto. | n/a | **Sí, opcional**: `-picture`, «if there is a candidate picture in the document, list its local filename», y `-picture_inline`, que la devuelve en Base64. | El producto Styler tiene las opciones `anonymize` y `keep_image`; la página no detalla qué tapa. | [ATS 34][112] |

### Qué se puede afirmar y qué no

1. **Ninguna fuente oficial dice que una foto embebida rompa por sí sola el parseo de un PDF con capa de texto.** Lo que hay son dos advertencias genéricas, de los dos ATS con más cuota en los datos de la nota anterior [ATS 52]: Greenhouse pone «photos» en la misma lista que «graphics» y «word art» [1], y Workday recomienda CVs sin imágenes «for best results» [3]. Ninguno explica el mecanismo. Del lado de los empleadores, Microsoft dice de su propio sistema que con columnas, tablas o imágenes «the parser may have a harder time identifying your skills» [125], y AT&T pone «no headshots» dentro de sus consejos de formato para ATS [119]; ninguno habla de rechazo. La hipótesis razonable es que el riesgo viene del layout que suele acompañar a la foto (barra lateral, columnas, contacto en un cuadro) y del peso, pero eso es una inferencia, no algo documentado.
2. **«Los ATS ignoran la foto» tampoco es exacto.** Los cuatro parsers consultados pueden extraerla como dato del candidato (RChilli por defecto; Textkernel y Daxtra si el cliente lo pide; Affinda siempre que la encuentre) [8][11][13][112]. Y al menos un ATS lo documenta de punta a punta: Workable busca la «Profile picture» en el CV y la carga en el perfil del candidato [114]. iCIMS tiene un campo de foto de perfil y SmartRecruiters acepta un `avatar` aparte del CV [110][111]; Lever y Ashby no tienen campo de foto en sus APIs [108][109].
3. **El recruiter ve la foto**, porque ve el archivo original: Greenhouse deja abrir el CV completo desde el perfil incluso con anonimización [2], y en Workday el adjunto solo se oculta con el perfil enmascarado [4]. La anonimización que tapa la foto existe (Greenhouse, Workable, Teamtailor, Recruitee, Affinda, RChilli), pero es optativa para el empleador, a veces paga, limitada a etapas tempranas, y los propios proveedores avisan que puede fallar [2][7][12][14][115][116].
4. **Los rankings con IA de la nota anterior trabajan sobre el texto parseado**, no sobre la imagen: Greenhouse Talent Matching extrae skills, títulos, años, fechas y empresas, y HiredScore evalúa el CV parseado [ATS 5][ATS 6][ATS 13]. Que esos dos no usen la foto es una inferencia a partir de esas listas. La única declaración explícita que encontré es de SmartRecruiters: «The AI system does not process photos or videos» [110].
5. **Medición propia** (§6): en un PDF generado con el motor de S2, agregar una foto flotada junto al encabezado no cambió ni un carácter del texto extraído con pdfminer.six y pypdf respecto del mismo CV sin foto. El texto alternativo de la imagen no aparece en el texto extraído (queda en el árbol de etiquetas). Es evidencia sobre nuestro PDF y dos extractores libres, no sobre los parsers comerciales.
6. **Prueba propia en formularios reales** (subsección siguiente): en Ashby, Lever y Workable el autocompletado dio exactamente los mismos campos con foto y sin foto, y Workable cargó la foto del CV en el campo «Photo» del formulario sin que el candidato hiciera nada. En el perfil de candidato de Greenhouse la foto no empeoró la lectura; una imagen grande en la página hizo que extrajera fechas que sin imagen pierde.

### Prueba en formularios reales

El 2026-11-22 se subieron seis CVs a formularios públicos de postulación para ver qué autocompleta el parser de cada ATS. No se envió ninguna postulación: se subió el archivo, se leyeron los campos y se vació y cerró el formulario.

**Qué se subió.** Tres CVs reales de integrantes del equipo, de una página y sin sección de experiencia laboral.

| | CV A | CV B | CV C |
|---|---|---|---|
| Idioma | Español | Español | Inglés |
| Generador (campo `Producer`) | FlowCV, `Skia/PDF m150`: el mismo motor que eligió S2 | `WeasyPrint 70.0` | FlowCV, `Skia/PDF m150` |
| Layout | Una columna; la foto en el encabezado, al lado del nombre | Dos columnas; foto, nombre y contacto en la barra lateral | Una columna; encabezado centrado |
| Foto | 600 × 600 px, JPEG (`DCTDecode`), 38,6 KB, sin EXIF | 600 × 600 px, sin pérdida (`FlateDecode`), 608 KB | El original no tiene |
| Peso del PDF | 111 KB | 629 KB (24 KB sin la foto) | 75 KB (120 KB con la foto agregada) |

Para comparar con y sin foto se armó una segunda copia de cada uno con pypdf, sin tocar nada más; pdfminer.six devuelve el mismo texto en las dos copias de cada CV.

- **CV A y CV B**: se quitaron del flujo de contenido el operador que dibuja la imagen y su referencia en los recursos de la página. En el CV A los bytes de la imagen quedaron dentro del archivo como objeto sin referencia; en el CV B también se quitaron.
- **CV C**: al revés, se le agregó la foto del CV A en la esquina superior derecha del encabezado, sin pisar texto.
- Un control más con el CV A, el original reescrito por pypdf sin tocar la foto, descarta que una diferencia venga de la reescritura.

| ATS (formulario) | CV A | CV B | CV C | ¿Cambió algo entre con foto y sin foto? |
|---|---|---|---|---|
| Ashby (Ramp, EE.UU.) | Nombre, email y LinkedIn. El nombre quedó partido en seis fragmentos; el teléfono, vacío. | Email y LinkedIn. Como nombre tomó solo la primera línea, sin el apellido, y al apellido lo puso como ubicación (lo resolvió como una localidad de España); el teléfono, vacío. | Nombre, email y LinkedIn, correctos; el teléfono, vacío. | No, en ninguno de los tres. |
| Lever (Palantir, EE.UU.) | Nombre, email, teléfono, LinkedIn y GitHub, correctos. | Nombre completo, email, teléfono, ubicación, LinkedIn y GitHub. | Nombre, email, teléfono, LinkedIn y GitHub, correctos. | No. |
| Workable (Globaldev Group, avisos en Polonia, Ucrania y Armenia; el formulario tiene «Photo (Optional)») | Nombre, apellido, email, titular, teléfono, dirección, resumen y dos entradas de educación con fechas. | Los mismos campos, y en educación una línea descriptiva tomada como tercera institución. | Los mismos campos que el CV A, en inglés. | Los campos de texto, no. **«Photo» queda cargado con la foto del CV en los tres con foto, y vacío en los tres sin foto.** |
| Workable (Hugging Face, aviso remoto en EE.UU.; formulario sin campo de foto) | Nombre, apellido, email y resumen, correctos. | No se probó. | No se probó. | No. |
| Greenhouse, formulario público (Figma, EE.UU.) | Adjunta el archivo y no completa ningún campo; el autocompletado que ofrece es con cuenta de MyGreenhouse. | No se probó. | No se probó. | No se probó: no hay nada que comparar. |
| Greenhouse, perfil de MyGreenhouse | Nombre, teléfono, ubicación, LinkedIn y dos entradas de educación. El segundo nombre quedó dentro del apellido. | No se probó: quedaría guardado en la cuenta de otra persona. | Lo mismo que el CV A, en inglés. | **Sí: las fechas de educación.** Con la foto las extrae; sin la foto pierde una (CV A) o las dos (CV C). El resto, igual. Detalle abajo. |
| SmartRecruiters (ServiceNow, EE.UU.) | No se probó. | No se probó. | El formulario ofrece autocompletar al subir el CV, pero no se pudo subir el archivo con la herramienta de automatización. | No se probó. |

Además se subieron a Ashby dos PDFs ficticios generados con el motor de S2 (§6), uno sin foto y otro con la foto de 480 × 600 px: completó email y ubicación en los dos, y nada más en ninguno.

**Un PDF-imagen.** También se subió un cuarto CV real, de otra persona: una sola imagen de página completa (JPEG de 2551 × 3579 px, 1,1 MB, exportado con Quartz de macOS), dos columnas, foto circular arriba a la derecha, sin fuentes ni capa de texto (pdfminer.six no extrae nada). No hay variante sin foto: la foto es parte de la misma imagen.

| ATS (formulario) | Qué completó |
|---|---|
| Ashby (Ramp) | Nombre y email. |
| Lever (Palantir) | Nombre, email, teléfono y ubicación, correctos. Como empresa actual tomó el título del primer proyecto. |
| Workable (Globaldev Group) | Nombre, apellido, email, titular, teléfono, dirección, resumen y dos entradas de educación con fechas, correctos; el primer proyecto cargado como experiencia laboral. **«Photo» quedó vacío.** Tardó entre 20 y 40 segundos, contra menos de 20 con los otros CVs. |

Los tres leyeron el texto, o sea que reconocen caracteres sobre la imagen; un PDF-imagen ya no significa un formulario vacío en estos ATS. Workable no recortó la foto de una página aplanada: solo la saca cuando es una imagen aparte dentro del PDF. No se subió a MyGreenhouse, porque los datos habrían quedado guardados en la cuenta de otra persona; Greenhouse lista «Resumes that are uploaded as an image» entre los que hacen fallar su parseo [1].

**Un CV generado con Chrome headless.** El quinto CV, de otra persona, es el más parecido a lo que va a producir Apply Lane: sus propiedades dicen `HeadlessChrome/153.0.0.0` sobre Linux y `Skia/PDF m153`, o sea HTML impreso con el mismo motor y por el mismo camino que eligió S2. Una página, en español, sin experiencia laboral; nombre en negrita de 25 pt arriba, barra lateral angosta con contacto y educación, la URL de LinkedIn cortada en dos líneas después de una barra, y una foto circular de 420 × 420 px en JPEG (24 KB) sobre un PDF de 79 KB. El control sin foto se armó igual que el del CV B.

| ATS (formulario) | Qué completó | ¿Cambió algo entre con foto y sin foto? |
|---|---|---|
| Ashby (Ramp) | Solo el nombre, y partido en cuatro fragmentos. Ni email ni LinkedIn. | No. |
| Lever (Palantir) | Nombre, email, teléfono, ubicación, LinkedIn (con la URL bien unida) y GitHub, correctos. | No. |
| Workable (Globaldev Group) | Nombre, apellido, email, titular, teléfono, dirección, resumen y dos entradas de educación con fechas. | «Photo»: cargado con la foto, vacío sin ella. Además partió distinto el título de la carrera (con foto, «Ingeniería» como título e «Informática» como campo; sin foto, todo junto como campo); fue una corrida por variante. |

**Un CV en Word, con experiencia laboral.** El sexto CV, de otra persona, es el único que no es PDF y el único con experiencia laboral: un `.docx` de Microsoft Word de 28 KB y dos páginas, en español, perfil de negocios, con dos empleos, dos entradas de educación y una foto de 160 × 163 px (JPEG de 10 KB) dentro de una tabla en el encabezado. Se subió como `.docx`, que es como lo mandaría el candidato. La copia sin foto es el mismo archivo sin el dibujo y sin la imagen.

| ATS (formulario) | Qué completó | ¿Cambió algo entre con foto y sin foto? |
|---|---|---|
| Ashby (Ramp) | Nombre, email y LinkedIn, correctos; el teléfono, vacío. | No. |
| Lever (Palantir) | Nombre, email, teléfono, ubicación, LinkedIn y la empresa actual, correctos. | No. |
| Workable (Globaldev Group) | Nombre, apellido, email, titular, teléfono, dirección, las dos entradas de educación y los dos empleos con puesto, empresa, descripción y fechas, correctos. | Solo «Photo»: cargado con la foto, vacío sin ella. |

Workable saca la foto también de un Word. La experiencia laboral, que no estaba en ninguno de los otros CVs, se leyó bien en los dos ATS que la muestran, con y sin foto.

**Qué muestra.**

- **En Ashby, Lever y Workable la foto no cambió el autocompletado** en dieciséis comparaciones: cinco CVs con texto (cuatro PDFs de tres generadores y un Word), español e inglés, una y dos columnas, una y dos páginas, con y sin experiencia laboral, foto en JPEG y sin pérdida. La única diferencia fue la de Workable con el título de la carrera del quinto CV, en una sola corrida por variante. Es el primer dato sobre parsers comerciales; hasta acá solo había extractores libres.
- **En Greenhouse la foto no empeoró nada, y una imagen grande en la página le cambió la lectura a favor** (detalle abajo). No es un motivo para poner foto: lo que muestra es que las fechas alineadas a la derecha quedan lejos de su entrada en la capa de texto.
- **La foto del CV llega al ATS como dato del candidato.** Lo que Workable documenta [114] se vio de punta a punta con los tres CVs: el parser saca la foto del PDF y la pone en el campo «Photo» de la postulación. El candidato que no revisa el formulario la manda como foto de perfil, aparte del PDF. Que el campo exista depende de cada empleador: de nueve formularios de Workable revisados, uno lo tenía.
- **El archivo sale del navegador antes de enviar la postulación.** Al elegirlo, Ashby lo sube a su almacenamiento y Lever lo manda a su servicio de parseo. Es lo esperable de un autocompletado, pero conviene saberlo.
- **Lo que falló fue el texto y el layout, nunca la imagen**, y siempre igual con y sin foto:
  - Ashby partió el nombre en dos de los tres PDFs generados con Skia: el CV A (Zilla Slab Bold de 28 pt, un espacio después de cada «n») y el quinto CV, el de Chrome headless (Archivo ExtraBold de 25 pt). Lever, Workable, pdfminer.six y pypdf los leyeron bien. El CV C sale del mismo generador que el CV A con otra tipografía (Alegreya Bold), y Ashby leyó su nombre sin errores: depende de la tipografía del título. La causa no se determinó: los PDFs posicionan cada glifo por separado, que es como escribe el texto Skia, y en el quinto CV la separación entre glifos es uniforme (0,25 pt), sin un hueco donde Ashby metió el espacio. Greenhouse lista «A resume with spaces between the letters» entre los formatos que hacen fallar su parseo [1].
  - En el CV B el nombre ocupa dos líneas porque la columna es angosta: Ashby se quedó con la primera línea y perdió el apellido. Lever y Workable lo leyeron completo.
  - En el CV B la URL de LinkedIn también se corta en dos líneas y la capa de texto tiene un guion en el corte: Lever conservó el guion y Ashby lo quitó. Una de las dos URLs no existe, y desde el PDF no se puede saber cuál.
  - En el quinto CV, Ashby no completó ni el email ni LinkedIn, que están en la barra lateral debajo de rótulos cortos («MAIL», «LINKEDIN»); en el CV B, también con barra lateral, sí los había tomado.
  - Fuera de eso, Lever y Workable leyeron bien el contacto de la barra lateral en los dos CVs que la tienen, incluida la URL cortada después de una barra.
- **Esto le toca a S2 y al template más que a S4**: el nombre en una sola línea, las URLs sin cortar, y un chequeo del nombre en cuerpo grande, con la tipografía del template, contra un formulario de Ashby. El quinto CV muestra que le pasa a un PDF hecho con Chrome headless, el camino de S2; con el PDF ficticio de la medición de §6 no se pudo probar, porque Ashby no reconoció «Nombre Apellido» como nombre.
- **El formato de la foto decide el peso también fuera de nuestro motor.** Las fotos de los CVs A y B tienen los mismos píxeles; la del CV B, guardada sin pérdida, pesa 16 veces más y es el 97 % del archivo. Coincide con la medición de §6.
- **Texto idéntico en un extractor libre no garantiza el mismo resultado en un parser comercial.** Una primera copia sin foto del CV A, hecha con `remove_images()` de pypdf (que además reescribió el contenido sin comprimir), daba el mismo texto con pdfminer.six y Ashby no le completó ningún campo. Fue una sola corrida y por eso se reemplazó por el control de cambio mínimo.

**Límites.** Seis CVs de cinco personas (cuatro PDFs con capa de texto, un PDF-imagen y un Word), todos de estudiantes o recién graduados y uno solo con experiencia laboral, que es la sección donde más se equivocan los parsers; una corrida por variante, salvo el CV A original en Ashby, que se repitió con el mismo resultado. Se vio el formulario del candidato, no lo que ve el recruiter ni lo que el ATS parsea después del envío. Los avisos son efímeros: para repetirlo hay que elegir avisos abiertos de cada ATS.

**Workday**, uno de los dos ATS que advierten contra las imágenes [3], sigue sin probar: pide una cuenta con contraseña por empleador. SmartRecruiters se puede probar a mano.

#### Greenhouse, desde una cuenta de MyGreenhouse

El formulario público de Greenhouse no parsea al adjuntar, y el parseo que documenta [1] lo dispara el recruiter al cargar un candidato. El camino desde el lado del candidato es MyGreenhouse, la cuenta para candidatos: según su FAQ usa el CV subido para completar el perfil y la postulación («we'll use it to fill in the application»), admite que puede equivocarse («Resume parsing is designed to save time, but can make mistakes») y se entra con un código por mail, sin contraseña [139]. Un integrante del equipo creó una cuenta y se subieron los CVs A y C al perfil, reemplazando el archivo cada vez; cada subida vuelve a parsear y pisa el perfil. No se postuló a nada.

| Archivo | Corridas | Fechas en las dos entradas de educación |
|---|---|---|
| CV A con foto (original) | 3 | Las dos |
| CV A con foto, reescrito por pypdf | 2 | Las dos |
| CV A sin foto | 3 | Una; la del secundario queda sin fechas |
| CV C sin foto (original) | 3 | Ninguna |
| CV C sin foto, reescrito por pypdf | 1 | Ninguna |
| CV C con la foto agregada (56 pt de lado) | 2 | Las dos |
| CV C con un cuadrado gris liso del tamaño de la foto | 2 | Las dos |
| CV C con una imagen blanca de 4 pt de lado | 2 | Ninguna |

Todo lo demás salió igual en todas las corridas de cada CV: el primer nombre en su campo, el segundo nombre junto al apellido en el campo de apellido, teléfono, ubicación y LinkedIn correctos; GitHub, habilidades y resumen sin completar. El perfil no tiene campo de foto y la foto no apareció en ningún lado. Cada archivo dio siempre el mismo resultado en las fechas; entre corridas solo varió el orden de las dos entradas y algún acento. Dos subidas no quedaron registradas (el perfil siguió mostrando el archivo anterior) y se descartaron.

Qué se puede decir:

- **La foto no rompe el parseo de Greenhouse en estos CVs.** Lo que cambia la lectura es que haya una imagen grande en la página, sea o no una cara: el cuadrado gris hace lo mismo que la foto y la imagen diminuta no hace nada. La reescritura con pypdf tampoco influye.
- **Por qué pasa es una inferencia.** En los dos CVs las fechas van alineadas a la derecha y en la capa de texto quedan lejos de su entrada: antes del título «Educación» en el CV A y casi al final del texto en el CV C (orden de pdfminer.six). Lo que se ve es compatible con que el parser lea la página de otra manera cuando tiene una imagen grande, por ejemplo sobre la página renderizada, y ahí sí junte cada fecha con su fila. Greenhouse no lo documenta.
- **No es un motivo para poner foto.** Lo accionable es para S2 y el template: cada fecha tiene que quedar pegada a su entrada en el orden de la capa de texto, no en una columna posicionada aparte. En el PDF ficticio del motor de S2 las fechas van en la línea siguiente al puesto.
- **No se sabe si es el mismo parser que usa el recruiter** en Greenhouse Recruiting, que es el que describe [1].

MyGreenhouse comparte el perfil por defecto: la página de la cuenta dice «Greenhouse shares your profile with potential employers who may be interested in someone with your work experience and skills» y trae desmarcada la casilla «Do not share my profile». En la cuenta de la prueba se marcó. No hay una opción visible para borrar la cuenta.

## 3. Convenciones por mercado

Se priorizaron servicios públicos de empleo, organismos de igualdad, el texto de las leyes y universidades. Donde solo hay blogs de constructores de CVs o bolsas de trabajo, se dice y no se usa.

### América Latina

| Mercado | Convención | Marco legal | Fuente |
|---|---|---|---|
| Argentina | **Opcional y habitual.** El portal nacional de empleo: «También podés sumar una foto, pero no es obligatorio que lo hagas», y entre los errores a evitar, «Usar una foto grande e informal: debe ser tamaño carnet y formal». Un material del Ministerio de Trabajo de 2010 era más restrictivo: foto 4x4 «sólo si ha sido solicitada». En sentido contrario, la guía del portal de empleo de Córdoba la da por sentada («Elegí una buena foto, en lo posible de los hombros para arriba»). Otras guías públicas la dan como opcional: Educ.ar («Si querés agregar una foto, esta debe ser del rostro hasta los hombros con un fondo liso»), el portal de empleo de la UNCuyo («Se puede agregar o no») y un manual alojado en argentina.gob.ar («Una excelente opción es tener un CV con foto y otro sin, para enviar según se requiera»). UBA, UTN, ITBA y Gobierno de la Ciudad: no encontré guía que hable de la foto. | Ley 23.592: actos discriminatorios por «caracteres físicos», entre otros motivos [ATS 46]. LCT art. 17 y 81: prohíben discriminar y obligan a igual trato; no nombran la foto. CABA Ley 5.261: «aspecto físico» entre los pretextos prohibidos. **CABA Ley 6.471 de «Búsqueda Laboral Equitativa»** (sancionada el 25/11/2021, publicada el 22/12/2021, vigente): en las ofertas «tampoco se podrá requerir de manera obligatoria y excluyente la remisión de videos, fotografías, imágenes»; alcanza a empleadores, consultoras y portales en la Ciudad; la sanción es capacitación obligatoria; el Ejecutivo debía designar la autoridad de aplicación y no encontré esa designación ni una reglamentación (el Digesto consolidado en 2024 mantiene el artículo sin cambios). La ley limita lo que puede **exigir** la oferta; no le prohíbe al candidato poner una foto. | [61][62][63][64][65][66][94][131][138] |
| Argentina, organismos y proyectos | La Recomendación General N.º 6 del INADI (2009) decía: «La solicitud de una foto en el Curriculum Vitae da lugar a una práctica discriminatoria, en tanto el aspecto físico es evaluado como un requisito para el acceso al empleo», y observaba que los postulantes la mandan aunque no se la pidan. Recomendaba además «Que no se solicite la remisión de una fotografía conjuntamente con el currículum vitae de los/las candidatos/as, y que, por el contrario, se indique la necesidad de que el/la candidata/a se abstenga de remitirla» (VII) y «Que no se habilite la opción de incorporar una fotografía en los buscadores de empleo que existen en internet» (VIII), leídas en el texto original. El INADI fue disuelto por el Decreto 696/2024. | Proyectos nacionales que prohibirían pedir foto o crearían un «currículum ciego»: 4521-D-2021, 0451-D-2023, 2744-D-2023, 2074-D-2024 y 5204-D-2024 en Diputados. Ninguno sancionado según lo encontrado. El estado de trámite no se pudo abrir (el sitio de Diputados no responde): **sin verificar**. Por la regla de caducidad de la Ley 13.640, los de 2021 y 2023 habrían caducado, y los de 2024 también si no tuvieron media sanción; es una inferencia. La reforma laboral de 2026 (Ley 27.802) no toca el tema. Mendoza: proyecto de 2017 (expediente E-73516), estado desconocido. No encontré ley provincial sancionada (búsqueda negativa, no exhaustiva). | [67][68][69][70][130][137] |
| Brasil | **Sin fuente federal.** No encontré guía de gov.br ni del SINE. Dos guías municipales la desaconsejan o no la piden: la Prefeitura de São Paulo lista «Foto» bajo «Evite no currículo» (2009) y la de Londrina dice «Não se preocupe em colocar uma foto». Una oficina de carreras universitaria: «A foto não é mais item obrigatório», y usarla solo si la vacante la pide (evidencia débil). | Lei 9.029/1995: prohíbe prácticas discriminatorias en el acceso al empleo; no nombra la foto. PL 187/2021 prohibiría exigir foto en el CV: en comisión, sin relator. | [71][72][73][136] |
| México | **Tradicionalmente pedida.** Los autores del experimento de Ciudad de México lo describen así: «employers explicitly ask applicants to include a photograph in their CVs». Una publicación de CONAPRED (2005) advierte: «La fotografía del candidato en la solicitud de empleo puede llevar a descartarlo sin la revisión de sus competencias y habilidades», y propone el CV anónimo. | LFT art. 133, fracción I: prohíbe negarse a aceptar trabajadores por origen étnico, género, edad y otros motivos; no nombra la foto. El Estado de México prohibió en mayo de 2024 exigirla para empleos del gobierno estatal y municipal, según una iniciativa del Senado (que cita el Decreto 263) y prensa: **sin verificar** en la Gaceta oficial. | [85][74][75][134] |
| Chile | **Históricamente pedida, y objetada por la autoridad laboral.** La Dirección del Trabajo (2005) encontró que 12,28 % de los avisos tenía un requisito discriminatorio y que entre los más frecuentes estaba «la solicitud de currículum con fotografía». En el sector público, el Código de Buenas Prácticas Laborales pide que en los concursos de ingreso el CV se entregue «sin nombres, foto, dirección, sexo, estado civil u otra identificación». | Código del Trabajo art. 2 (edición de la Dirección del Trabajo al 2 de noviembre de 2026): son actos de discriminación las ofertas que señalen como requisito cualquiera de las condiciones del inciso cuarto, que incluye «apariencia personal»; no nombra la foto. La Dirección del Trabajo sí la nombra: su dictamen de 2005 lista «Fotografía en curriculum» entre las exigencias discriminatorias «de común ocurrencia». El boletín 14.900-13 (remuneraciones en las ofertas de trabajo) se aprobó en Diputados y está en comisión del Senado desde marzo de 2024; que prohíba exigir fotos no se pudo leer en su texto: **sin verificar**. | [76][77][78][79][132][133] |
| Colombia | **Habitual pero no exigida**, según fragmentos de páginas oficiales que no abrieron: **sin verificar**. Lo verificable: el Formato Único de Hoja de Vida de Función Pública no tiene recuadro de foto. | Ley 2466 de 2025: agrega prohibiciones de discriminación al Código Sustantivo del Trabajo; no menciona fotos ni hojas de vida. El único proyecto encontrado sobre hojas de vida sin foto es de 2002 y fue archivado. | [80][81][82] |
| Perú (de paso) | Los autores del experimento de Lima: es estándar adjuntar foto, aunque la ley prohibiría pedirla. La Ley 26.772 y su reglamento no nombran las fotos: prohíben en general que las ofertas contengan requisitos discriminatorios. Falta leer la Ley 27.270, que la modificó: la afirmación de los autores queda **sin verificar**. | | [86][135] |

### EE.UU., Canadá, Reino Unido e Irlanda

| Mercado | Convención | Marco legal | Fuente |
|---|---|---|---|
| EE.UU. | **No se pone.** Una agencia estatal de empleo: «Don't send a photograph of yourself», y «picture» entre los datos personales que no se incluyen. USAJOBS la lista entre lo que hay que dejar afuera (solo fragmento: **sin verificar**). | El Title VII prohíbe no contratar por raza, color, religión, sexo u origen nacional; no nombra la foto. La regla sale de la guía de la EEOC, «Pre-Employment Inquiries»: «employers should not ask for a photograph of an applicant. If needed for identification purposes, a photograph may be obtained after an offer of employment is made and accepted». | [29][30][31] |
| Canadá | **No es la norma.** Job Bank: «Although in some countries it may be acceptable to include a photo, it is not the norm in Canada». | Canadian Human Rights Act, art. 8: es discriminatorio un formulario que exprese preferencia por un motivo prohibido. Comisión de Derechos Humanos de Ontario: «employers should not request photos of potential employees, since they may provide information related to a number of Code-related grounds, such as race, colour, sex or age». La guía de la comisión federal (edición de 1999) desaconseja pedir la foto antes de la selección. | [32][33][34][35] |
| Reino Unido | **No se pone ni se espera.** El National Careers Service pide dejar fuera edad, fecha de nacimiento, estado civil y nacionalidad, y no nombra la foto. Lo explícito viene de universidades («photos are not included in UK style CVs and employers do not expect them») y de EURES 2013 («No, neither should your date of birth be included»). | Equality Act 2010: nueve características protegidas. El código estatutario de empleo de la EHRC (2011), §16.42: «Applicants should not be asked to provide photographs, unless it is essential for selection purposes, for example for an acting job; or for security purposes». El propio código aclara que «does not impose legal obligations»; que siga vigente sin reemplazo queda **sin verificar**. Acas y GOV.UK no hablan de fotos en formularios. | [36][37][38][39][96][98] |
| Irlanda | **No, salvo pedido expreso** (EURES 2013 y 2021: «No, not unless specifically requested»). El portal EURES, sobre los formularios de postulación: «You only need to supply a photograph if this is requested on the form». | Employment Equality Act 1998, art. 6(2): nueve motivos. Una guía del comité que presidía la Equality Authority (c. 2001, alojada hoy por la IHREC) desaconseja pedirla: «Inviting candidates to send digital or scanned photographs with their on-line CV is not advisable». No encontré guía actual de la IHREC. | [39][40][41][97][99] |

### Europa continental

| Mercado | Convención | Marco legal | Fuente |
|---|---|---|---|
| Alemania | **Voluntaria, pero sigue siendo habitual.** Bundesagentur für Arbeit (2026): «Ein Foto ist freiwillig, aber weiterhin üblich» y «Lieber kein Foto, als ein schlechtes Foto». EURES 2021: la foto «remains part and parcel of a job application in Germany» (en 2013: «not compulsory. Nevertheless most employers like to have it»). | AGG §1, §7 y §11: no nombran la foto; que el empleador ya no puede exigirla es la lectura de la Bundesagentur («Fotos dürfen vom Unternehmen zwar nicht mehr verlangt werden, sind aber nach wie vor durchaus üblich»). El piloto federal de postulaciones anonimizadas (noviembre de 2010 a comienzos de 2012; 8 organizaciones, 8.550 postulaciones) quitaba la foto entre otros datos. La Antidiskriminierungsstelle recomienda a los empleadores quitar «alle Daten […], die Hinweise auf eines der AGG-Merkmale zulassen, insbesondere Fotos» (2019); no dice que el AGG la prohíba. Según el servicio científico del Bundestag (2024), no hay ley ni jurisprudencia sobre postulación anonimizada y la práctica no se impuso. | [42][43][40][44][45][103] |
| Francia | **Común**, sobre todo en puestos de contacto con clientes (EURES 2013 y 2021: «It is common to include a photo on your CV, especially for jobs that involve contact with clients»). Las guías oficiales la dan como opcional. Onisep: «Elle n'est pas un critère de sélection», y ponerla «si elle est demandée dans l'annonce ou selon la nature du poste». France Travail (candidatura en alternancia): «elle n'est pas obligatoire, c'est donc à vous de décider !». La ficha de service-public: «Aucun texte ne précise les conditions de rédaction et d'envoi du CV», y la lista como «Éventuellement une photographie d'identité». | Code du travail L1132-1: «apparence physique» entre los motivos prohibidos. L1221-7: la ley del 31 de marzo de 2006 previó el CV anónimo como obligatorio para empresas de 50 o más empleados, nunca entró en vigor por falta de decreto y pasó a ser facultativo en 2015. Défenseur des droits (2019): «exiger par exemple une photo sur un CV ne peut être qu'exceptionnel». | [39][50][46][47][48][49][102] |
| España | **Estándar, no obligatoria** (EURES: «A photo is standard but not obligatory»). El SEPE, en su ficha de 2025 sobre el CV en España: «Se puede incluir una foto» y «Es recomendable incluir una foto, de formato “carnet” o de medio cuerpo, que sea de calidad […], sobre un fondo neutro». | Ley 15/2022, art. 9.3: los servicios públicos de empleo deben favorecer medidas «como el currículo de vida anónimo». El proyecto de CV anónimo del Ministerio de Sanidad, Servicios Sociales e Igualdad (2017, 78 entidades adheridas) definía ese CV como el que «no incluye tampoco fotografía». No encontré evaluación del proyecto. | [39][51][52][100] |
| Países Bajos | **Las fuentes oficiales se contradicen.** EURES: «No, but it is acceptable to include one». werk.nl, el portal del servicio público de empleo (UWV), en su página de consejos sobre la foto de perfil: «Werkgevers kijken minder vaak naar social media-profielen of cv's zonder foto. Plaats dus altijd een foto» (los empleadores miran menos los perfiles y CVs sin foto; poné siempre una). Su guía «Cv maken» no nombra la foto entre las secciones. | Sin ley ni jurisprudencia sobre postulación anónima, según el informe del Bundestag (fuente secundaria). | [39][45][101] |
| Suecia | **No es estándar.** El servicio público de empleo ofrece una plantilla con foto y dos sin, y dice: «If you include a photograph, make sure to choose one that looks professional». | Diskrimineringslagen (2008:567), cap. 2 §1: protege a quien «is enquiring about or applying for work»; no nombra la foto. Sin ley ni jurisprudencia sobre postulación anonimizada, según el informe del Bundestag (fuente secundaria). El Justitieombudsmannen (2018) criticó a un organismo público por un formulario de postulación con un campo «Ladda upp bild» que no aclaraba que era opcional: «För mig framstår det närmast som olämpligt att en myndighet på detta sätt uppmanar en arbetssökande att ladda upp en bild av sig själv». Alcanza solo a organismos públicos. | [53][39][45][104] |
| Noruega | **Voluntaria y poco común.** Portal nacional de orientación: «Det er frivillig å ha med bilde» (es voluntario). EURES: «It is not common to include a photo». En sentido contrario, el servicio de carreras de la NTNU: «Bilde på CV har blitt mer vanlig, men du må ikke ha det» (se volvió más común, pero no es obligatoria). | Likestillings- og diskrimineringsloven, §30: prohíbe al empleador recabar datos del postulante sobre embarazo, religión, etnia, discapacidad u orientación sexual; no nombra la foto. | [55][39][56][106] |
| Dinamarca | **Opcional; cada vez más empleadores la piden** (EURES 2021: «Photos are usually optional, although it is becoming increasingly common for employers to request them»; en 2013: «increasingly popular to include one»). El portal oficial describe el perfil personal ubicado «sometimes next to your photo». | Forskelsbehandlingsloven, §4 y §5: el empleador no puede pedir ni usar datos sobre raza, color de piel, religión u origen, ni la edad al postular; no nombra la foto. | [40][54][105] |
| Finlandia | **Opcional y mayoritaria.** EURES pasó de «No, but in some cases it is possible» (2013) a «Today, 75 % of applications include a photo» (2021). Ciudad de Espoo (2025): «A photo is not required in an application, but it can help catch the recruiter's attention». | Ley de protección de la privacidad en la vida laboral (759/2004), §3: el empleador solo puede tratar datos «directly necessary» para la relación laboral, también de postulantes; no nombra la foto. No encontré guía oficial finlandesa sobre fotos (sitios no accesibles). | [39][40][57][107] |

### Europass y EURES

- **Europass cambió de postura.** Las instrucciones de Cedefop para el CV Europass (© 2002-2010) decían: «Insert photograph if requested (optional)» y «a picture is not essential in a CV, unless requested by the employer», formato «preferably jpg» [59]. La página actual de Europass, en «Polish and fine-tune», dice lo contrario: «add a professional photograph of yourself» [58]. El perfil admite subir imágenes [60].
- **EURES** publica una respuesta por país a «Is it standard to include a photo on the CV?» en «Ready to make the move?» (2013, reeditado en 2021) [39][40]. Límites: el contenido lo aportan los consejeros EURES de cada país para postulantes extranjeros, 17 de las 31 respuestas de 2021 son idénticas a las de 2013, y el Reino Unido no tiene capítulo en 2021.

### Qué dicen los empleadores

Relevamiento de las guías oficiales de CV (páginas de carreras o blogs oficiales) de 24 empleadores, para EE.UU., Canadá o globales en inglés. No es exhaustivo, y «no la menciona» significa que una búsqueda de los términos en la página no encontró nada.

- **8 desaconsejan la foto por nombre o dicen que no hace falta** (tabla de abajo).
- **2 desaconsejan las imágenes en general**, sin nombrar la foto: Microsoft y Amazon [125][126].
- **14 no la mencionan**: Google, Meta, IBM, Deloitte, Cisco, Intel, Intuit, Salesforce, Adobe, Northrop Grumman, JPMorganChase, Nvidia, Red Hat y KPMG Canadá [127].
- **Ninguno la admite ni la pide para EE.UU.**

| Empleador | Qué dice | Fuente |
|---|---|---|
| Accenture | «stick to standard fonts, and avoid pictures or logos». La misma página en su sitio para Argentina: «utilizá fuentes estándar y evitá usar imágenes o logotipos». | [118] |
| AT&T | «Refrain from adding pictures (this means no headshots).» | [119] |
| UnitedHealth Group | «Avoid visual distractions: Skip photos, graphics and overly decorative designs.» | [120] |
| Capital One | «if you are applying to roles in the US, you do not need to provide a picture, marital status, or other personal information that you might have to in other countries» (página retirada, leída en el Internet Archive). | [121] |
| Johnson & Johnson | «Pictures are not expected as part of the regular application process for roles in the United States or the United Kingdom—and including one can actually hurt your candidacy. Expectations vary across the rest of Europe, the Middle East and Asia» (leída en el Internet Archive; la URL viva no mostró el artículo). | [122] |
| Goldman Sachs | «I would be cautious of putting your picture on your resume. That takes up precious space» (transcripción de un video; aclara que puede no ser la postura institucional). | [123] |
| Philips (sitio de EE.UU.) | «A headshot opens the door to potential discrimination accusations that recruiters must stay away from.» | [124] |
| Roche | «In the U.S., your resume should never include your photo.» | [ATS 37] |

Las mismas empresas cambian el mensaje fuera de EE.UU. Amazon Alemania: «kannst du ein Foto in deinen Lebenslauf packen. Das ist aber kein Muss» [126]. Bosch y PwC Alemania la dan como optativa, Deloitte Alemania dice «wir kein Bewerbungsfoto benötigen», Cisco Polonia que «it is totally up to you», y KPMG Portugal la da por incluida y pide fondo blanco [128].

Qué se puede leer: los empleadores que tocan el tema la desaconsejan para EE.UU. y tres lo acotan por país, igual que el aviso propuesto en §7; ninguno la admite. Pero la mayoría (14 de 24) ni la nombra, así que no hay una «voz de las empresas» más fuerte que eso. No encontré guía pública de CV de Mercado Libre ni de Globant: para LATAM no hay voz propia de empleadores, salvo la traducción de Accenture.

### Evidencia empírica: foto contra sin foto

La decisión de producto es incluir u omitir, así que importan los experimentos de correspondencia que comparan el mismo CV con y sin foto.

| Estudio | Lugar y diseño | Resultado | Fuente |
|---|---|---|---|
| López Bóo, Rossi y Urzúa (2013), *Economics Letters* | Buenos Aires. 2.540 postulaciones; por género, un CV con foto «atractiva», uno con foto «no atractiva» y uno sin foto. | «Attractive people receive 36% more responses (callbacks) than unattractive people». En el documento de trabajo: 10,3 % contra 7,6 %, y «Resumes without a photograph attached have callback rates of 7.9 percent». Sin foto rinde como la foto no atractiva. | [83] |
| Arceo-Gómez y Campos-Vázquez (2014), *AER P&P* | Ciudad de México. Más de 8.000 CVs; tres fenotipos por foto y un CV sin foto como control. | «Indigenous looking females are discriminated against, but the effect is not present for males». En el documento de trabajo, las mujeres de fenotipo europeo recibieron 34 % más respuestas que las que no pusieron foto; entre las mujeres, sin foto fue el grupo con menos respuestas (12,76 %). | [85] |
| Galarza y Yamada (2017), *Journal of Applied Economics* | Lima. 4.988 CVs (el resumen dice 4.899): 1.628 sin foto, 1.676 con foto «atractiva» y 1.684 con foto «poco atractiva». | «Including a photo in the résumé pays off», con la salvedad de los propios autores: el resultado «depends heavily on the average level of attractiveness of the photos». El artículo no da tasas crudas por brazo: el coeficiente de tener foto es de 4,9 puntos sobre una tasa media de 13,95 %, y las tasas predichas son 20,14 % con foto atractiva y 11,05 % con foto poco atractiva. | [86] |
| Ruffle y Shtudiner (2015), *Management Science* | Israel. 5.312 CVs en pares: uno sin foto y otro casi idéntico con foto. | Los hombres atractivos recibieron más respuestas que los que no tenían foto, pero «women with no picture have a significantly higher rate of callback than attractive or plain-looking women». En el documento de trabajo de 2010: hombres, 19,7 % con foto atractiva, 13,7 % sin foto y 9,2 % con foto común; mujeres, 16,6 % sin foto, 13,6 % común y 12,8 % atractiva. | [84] |
| Weichselbaumer y Schuster (2021), IZA DP | Austria. Minorías étnicas con y sin foto. | «We did not find that their omission improved minorities' labour market chances. On the contrary, Asians were penalised for leaving out their photograph». Con nombre chino la tasa baja de 36 % a 31 % al sacar la foto (p = 0,09, marginal); con nombres austríacos y nigerianos, «callback rates are unaffected by the attachment of a photo». | [88] |
| Fernández-Reino y Rovira (2024), *Oxford Review of Economic Policy* | Alemania y Países Bajos. | Depende del grupo. Países Bajos: a las mujeres (del grupo mayoritario y turcas sin velo) les convenía ponerla; con velo la ventaja desaparece. Alemania: «we did not detect statistically significant differences» entre minorías con y sin foto, omitirla no se penalizó en promedio, y solo a las mujeres de minorías con velo les convenía omitirla (p = 0,028). Para los hombres no hubo efecto. En Alemania solo 10 a 12 % de las postulaciones reales iba sin foto; en Países Bajos, la mitad. Incluye «software developer» entre sus siete ocupaciones, sin resultados por ocupación. | [89] |
| Busetta, Fiorillo y Visalli (2013), MPRA | Italia. 11.008 CVs a 1.542 avisos: cuatro con foto (atractiva y no atractiva, hombre y mujer) y cuatro sin foto. | Italianos con foto atractiva 50 %, sin foto 39 %, con foto no atractiva 17 %; extranjeros sin foto 13 %. Sin foto queda en el medio. Por género: italiana sin foto 37 % contra 54 % atractiva y 7 % no atractiva; italiano sin foto 41 % contra 47 % y 26 %. | [90] |
| Weichselbaumer (2020), *ILR Review* | Alemania. Sin brazo sin foto; compara nombre alemán, nombre turco y nombre turco con velo en la foto. | La discriminación «increases substantially if the applicant wears a headscarf». En el documento de trabajo: 18,8 % con nombre alemán, 13,5 % con nombre turco sin velo y 4,2 % con velo; todas las postulaciones llevaban foto porque «photographs are an integral part of German job applications». | [87] |
| Behaghel, Crépon y Le Barbanchon (2015), *AEJ: Applied* | Francia. Anonimización completa del CV, no solo de la foto. | Las empresas participantes entrevistaron y contrataron **menos** candidatos de minorías con CV anónimo (entrevistas: de 9,3 % a 4,7 %; contratación: de 2,3 % a 1,7 %, en el documento de trabajo); los autores lo atribuyen a la autoselección de las empresas. La anonimización quitaba la foto, entre otros datos. En Suecia, Åslund y Nordström Skans (2012) encontraron lo contrario en la etapa de entrevista. | [92][93] |
| Galarza y Yamada (2019), *Review of Development Economics* | Perú. 3.828 CVs con apellidos y fotos afroperuanos y blancos: foto «beautiful», «homely looking» o sin foto. | Tiene brazo sin foto, pero el resumen no da la comparación con y sin foto y no encontré versión abierta: **sin verificar**. Reporta un premio a la belleza en ocupaciones no calificadas, ninguno en técnicas y una penalización en profesionales. | [117] |

Qué se puede leer y qué no:

1. **Donde la foto es la norma, omitirla no mejoró el resultado promedio.** En Buenos Aires y Ciudad de México el CV sin foto quedó a la par del grupo menos favorecido, y en Lima por debajo del promedio de los CVs con foto [83][85][86]. La foto es un vehículo de discriminación por aspecto y fenotipo, y eso justifica que los organismos pidan no exigirla, pero para una persona concreta sacarla no es una protección.
2. **El efecto depende de quién sos y de dónde postulás** [84][88][89][90]. En Italia e Israel el CV sin foto quedó entre la foto atractiva y la no atractiva, salvo para las mujeres israelíes, a las que les fue mejor sin foto. No hay una regla general que el producto pueda aplicar sin conocer el mercado.
3. **Límites.** Los datos latinoamericanos con resultado leído son de 2010 a 2015, de avisos locales de varias ocupaciones, no de desarrolladores ni de trabajo remoto; el estudio peruano de 2019 [117] solo se leyó por resumen. Ningún estudio encontrado mide el efecto de una foto ante un empleador de EE.UU. Los números del brazo «sin foto» de Buenos Aires y México salen de los documentos de trabajo, no del texto de las revistas. Rich (2018) advierte además que las fotos contaminan estos experimentos con rasgos que el investigador no controla [91].

### Lo que sale de esta sección

- Hay dos grupos de mercados bien respaldados: **no poner** (EE.UU., Canadá, Reino Unido, Irlanda) y **opcional pero usada** (Argentina, México, Alemania, Francia, España, Dinamarca, Finlandia). Para Brasil, Colombia, Suecia y Noruega la evidencia es más fina, y en Países Bajos EURES y el portal del servicio público de empleo dicen cosas opuestas.
- En ningún mercado revisado la ley le prohíbe al candidato poner una foto. Lo que las normas y guías limitan es que el empleador la **pida**.
- La tendencia regulatoria en Argentina va contra la foto (Ley 6.471 en CABA, la recomendación del INADI, cinco proyectos nacionales), aunque la práctica y el portal oficial de empleo la siguen admitiendo.

## 4. Opciones de producto

### Qué hacen los productos comparables

| Producto | Qué hace con la foto | Fuente |
|---|---|---|
| JSON Resume (esquema) | Un solo campo: `basics.image`, «URL (as per RFC 3986) to a image in JPEG or PNG format». Ningún otro campo de imagen (ni logos ni íconos). | [15] |
| Reactive Resume (código, commit `897bcf8`) | Foto opcional dentro de los datos del CV: `picture` con `url`, `hidden`, `fit`, `size`, `rotation`, `aspectRatio` y estilos. Al subirla, el servidor la pasa por `sharp`: tope de 25 millones de píxeles de entrada, `resize(800, 800, { fit: "inside", withoutEnlargement: true })` y `jpeg({ quality: 80 })`; acepta PNG, JPEG, WebP y GIF y guarda siempre JPEG. Recorte en el cliente antes de subir, tope de 10 MB. Su chequeo ATS tiene la regla `PICTURE_PRESENT` con severidad `info`: «Some systems mishandle images, and photos are discouraged in some countries», con la acción «Hide the photo». Su guía dice: «Whether to include a photo depends on where you're applying». | [16][17][18][19] |
| Rezi | Foto opcional con un interruptor «Show Photo». Su documentación aconseja por país («If you're applying for jobs in the United States or Canada, it's best to leave your photo off») y afirma que los ATS modernos «can usually process resumes that contain photos» (afirmación del proveedor, sin evidencia). | [20] |
| resume.io | Opción (c): la foto existe solo en algunos templates («Many of resume.io's professionally designed templates include the option to add a photo»); pide imagen cuadrada de al menos 600 × 600 px; la posición la fija el template. | [21] |
| Enhancv | Foto opcional que se oculta con un ícono de «ojo» sobre la foto. Sin consejo por país en la página de ayuda. | [22] |
| FlowCV | Foto opcional. En un PDF real generado con FlowCV, la foto está embebida como JPEG de 600 × 600 px y 38,6 KB, sin EXIF, y el productor es `Skia/PDF m150`: el mismo motor que S2 y un derivado de tamaño parecido al que recomienda §6. No se leyó su documentación; que reescale siempre a ese tamaño es una inferencia a partir de un solo archivo. | medición propia (§2) |
| Teal | No admite foto y lo justifica por los estándares de EE.UU. y Canadá; dice evaluar agregarla para otras regiones. El centro de ayuda devolvió 403: tomado del fragmento indexado, **sin verificar**. | n/d |
| Europass | Foto opcional en el perfil y en el CV. La guía actual recomienda agregar una foto profesional; las instrucciones anteriores decían que no era esencial salvo pedido del empleador (§3). | [58][59][60] |

Todos los productos con evidencia tratan la foto como opcional. Tres (Reactive Resume, Rezi y Enhancv) dejan ocultarla sin borrarla, y los dos que avisan (Reactive Resume y Rezi) lo hacen como información, no como error.

### Las tres opciones, por área

En las tres, «ninguna otra imagen» se mantiene (§5).

| | (a) Sin foto | (b) Foto opcional en el CV base, con aviso según la oferta | (c) Un template con foto y otro sin |
|---|---|---|---|
| Esquema | Nada. El contenido sigue siendo solo texto; no hay binarios en la cuenta. | `contact.photo = { assetId } \| null` y una tabla `Asset` inmutable, como propone S1 §8. Suma almacenamiento de binarios, su exportación y su borrado con la cuenta. | Igual que (b): la foto tiene que estar guardada en algún lado. Elegir template no evita el `Asset`. |
| Editor de contenido | Nada. | Subir, recortar, reemplazar y quitar; estados de error (formato, peso, imagen ilegible). | Igual que (b). |
| Template | Uno, el de S2, sin cambios. | El mismo template con un hueco opcional. Hay que probar las dos variantes contra los chequeos de §5.3. | Dos templates que mantener y probar. Con el ADR-0001 el template no tiene contenido, así que «con foto» y «sin foto» terminan siendo el mismo template con el hueco prendido o apagado: (c) se reduce a (b) con el interruptor en otro lugar. |
| Exportación | PDF de 43 a 61 KB (S2). | +41 a +47 KB con la foto reescalada (§6). Obliga a reescalar y limpiar metadatos en el servidor: el motor embebe el JPEG byte a byte. | Igual que (b). |
| Análisis contra la oferta | La heurística «omitir foto para empleadores de EE.UU.» de §5.3 deja de hacer falta para los CVs propios. | Hallazgo nuevo en la categoría de heurísticas: «este CV tiene foto y la oferta es de un mercado donde no se usa», con la acción de quitarla en esa versión. Depende de inferir el mercado de la oferta, que el texto pegado no siempre dice. | El aviso pasa a ser «cambiá de template», más pesado que quitar un elemento. |
| Importación | El importador descarta las imágenes del PDF. Conviene decírselo al usuario si el original tenía foto. | Dos caminos: descartar y pedir que la suba de nuevo (simple), o extraer del PDF la imagen que parezca un retrato, como hacen los parsers (§2), que es trabajo aparte. | Igual que (b). |
| CV enviado (ADR-0002) | Sin cambios. | La copia inmutable apunta a un `Asset` que no se puede borrar mientras exista la postulación. | Igual que (b). |
| Qué gana | Cero costo; el CV que sale es el que recomiendan las fuentes para EE.UU., Canadá, Reino Unido e Irlanda; ningún dato de imagen que custodiar. | Cubre los mercados donde la foto se usa, sin obligar a nadie; el aviso convierte la convención en algo que el usuario ve y decide. | Nada que (b) no dé. |
| Qué cuesta | Quien quiera foto para una búsqueda local no puede ponerla y lo resuelve fuera del producto. | Una dependencia nativa nueva en el back, almacenamiento de binarios, interfaz de recorte, una variante más del template que probar, y fotos de caras guardadas en la cuenta. | Lo de (b) más un segundo template. |

## 5. Otras imágenes

| Elemento | Qué dicen las fuentes | Conclusión | Fuente |
|---|---|---|---|
| Logos de empresas o universidades | Roche (empleador, guía sobre su ATS) los lista entre lo que hay que evitar: «Logos». Greenhouse: «graphics». Workday: sin imágenes «for best results». MIT CAPD: «Avoid use of graphics, icons, or images», porque el ATS puede distorsionarlos, ignorarlos o borrarlos. Además, el nombre de la empresa tiene que estar como texto (Greenhouse pide palabras identificatorias como Inc. o LLC). | Se excluyen. No aportan nada que el texto no diga, pesan, y ningún esquema comparable los modela (`JSON Resume` no tiene campo de logo). | [1][3][23][ATS 37][ATS 10][15] |
| Barras, estrellas o gráficos de skills | Roche: «Graphics, graphs, or other visuals»; las skills en un gráfico no tienen texto [ATS 37]. Medición propia: de dos skills con barra de nivel se extrae solo el nombre («Node.js PostgreSQL»); el nivel se pierde. | Se excluyen. Es el caso claro de imagen que porta información, ya prohibido por §5.3. | [ATS 37] y §6 |
| Íconos **decorativos** junto a texto real (un sobre al lado del email escrito) | Greenhouse advierte de «characters that aren't recognized by our text parsing technology» [ATS 11]. Medición propia: un SVG en línea no deja rastro en el texto extraído; el mismo ícono como símbolo Unicode (✉, ☎, 🔗) o como glifo de una fuente de íconos (simulado con un carácter de uso privado) sí entra al texto, pegado al dato: «✉ nombre@…» en un caso, un carácter nulo en el otro. | El riesgo no es el ícono, es **cómo se dibuja**. Como SVG en línea es inocuo para la extracción; como carácter (emoji, símbolo o fuente de íconos) ensucia el texto del contacto. Para el MVP se excluyen igual: no suman y agregan una regla más que testear. Si alguna vez se admiten, solo como SVG. | [ATS 11] y §6 |
| Íconos que **reemplazan** texto (un logo de LinkedIn con link, sin la URL escrita) | Medición propia: el destino del link no aparece en el texto extraído; queda solo el texto visible. RChilli: lo que está dentro de una imagen no se extrae [ATS 35]. | Se excluyen. El dato tiene que estar escrito. | [ATS 35] y §6 |
| Código QR | No encontré ninguna fuente primaria que lo trate. Por construcción es una imagen que porta información (una URL) que ningún extractor de texto lee. | Se excluye por la misma regla que el ícono que reemplaza texto. La ausencia de fuente queda declarada: **sin verificar**. | n/d |

La parte de «ninguna otra imagen» de la hipótesis de la pregunta #30 queda **confirmada** para logos, barras de skills, íconos que reemplazan texto y QR. Para los íconos decorativos queda **matizada**: no hay evidencia de que un SVG decorativo rompa nada; se excluyen por simplicidad, no por riesgo demostrado. Las guías de empleadores van en el mismo sentido (Accenture: «avoid pictures or logos»; Microsoft: «Do not embed experience, education, or skills in a png or other image file») [118][125]. La única voz en contra que apareció es una página corporativa de Santander (España), que recomienda gráficos de barras para las skills y un layout con columnas [129].

## 6. Peso y reescalado

### Cómo embebe las imágenes el motor de S2

Chromium genera el PDF con Skia. En `SkPDFBitmap.cpp`, `do_jpeg` escribe el JPEG original sin tocarlo (`dst->write(data->data(), data->size())`, filtro `DCTDecode`) siempre que sea YUV o escala de grises y que la orientación EXIF sea la normal; cualquier otra imagen pasa por `do_deflated_image`, que guarda los píxeles decodificados con `FlateDecode` (la transparencia va aparte, como `SMask`) [24]. PDF no tiene un filtro para WebP: la lista de filtros estándar (ISO 32000-1 §7.4) no la abrí, así que ese punto se apoya en el código de Skia y en la medición.

La medición lo confirma con el mismo motor de S2 (`puppeteer-core` 25.16.0 y `chrome-headless-shell` 156.0.8078.47):

- **JPEG**: el stream de imagen dentro del PDF es idéntico byte a byte al archivo JPEG, sea baseline o progresivo. El PDF crece lo que pesa el JPEG más unos 0,7 KB.
- **PNG y WebP**: se guardan como píxeles comprimidos sin pérdida. Un WebP de 26 KB ocupa 363 KB dentro del PDF, catorce veces más.
- **No hay reescalado**: una imagen de 1200 × 1500 px mostrada a 32 × 40 mm queda entera en el PDF. El tamaño lo decide el archivo, no el CSS.
- **Los metadatos viajan**: un JPEG con EXIF (marca, modelo y coordenadas GPS de prueba) quedó con el EXIF completo dentro del PDF; se recuperó el GPS leyendo el stream con Pillow. El motor no limpia nada.
- **Una orientación EXIF distinta de la normal anula el atajo**: el mismo JPEG de 400 × 500 con `Orientation = 6` (el caso de una foto de celular tomada en vertical) deja de copiarse y se guarda sin pérdida, 420 KB en vez de 36 KB. A 1200 × 1500 px, un JPEG de 313 KB produjo un PDF de 3,39 MB, por encima del tope de 2,5 MB de Greenhouse [1] con la foto sola. Es exactamente la condición `kTopLeft_SkEncodedOrigin != exifOrientation` del código [24].
- **El recorte por CSS no cambia el archivo**: con `border-radius: 50%` el JPEG sigue entrando entero (+0,8 KB).

Esto es consistente con el dato de S2: 593 KB para una foto de 600 × 600 px es el orden de lo que pesa una foto guardada sin pérdida. En la medición, la misma clase de imagen a 600 × 600 px ocupó 743 KB como PNG. Que el PDF original de S2 la tuviera como PNG o `FlateDecode` es una inferencia: ese archivo lo generó otro motor (WeasyPrint) y no lo inspeccioné.

### Medición

Foto de prueba: retrato oficial de NASA `jsc2003e41874` [95] (2400 × 3000 px, 1,21 MB), con fondo, bandera y texturas; un retrato con fondo liso comprime mejor. CV sintético de una página con el CSS de página de S2 y fuente del sistema; el PDF sin foto pesa 45,9 KB. La foto se muestra a 32 × 40 mm. Reescalado con `sharp` 0.35.5 (libvips 8.18.7), kernel `lanczos3`, submuestreo 4:2:0, sin metadatos. «Δ PDF» es lo que suma la foto.

| Variante | Píxeles | Imagen | Δ PDF | Filtro en el PDF |
|---|---|---|---|---|
| JPEG q70 | 240 × 300 | 13,1 KB | 13,8 KB | `DCTDecode` |
| JPEG q80 | 240 × 300 | 16,2 KB | 16,9 KB | `DCTDecode` |
| JPEG q80 | 320 × 400 | 25,3 KB | 26,0 KB | `DCTDecode` |
| JPEG q70 | 400 × 500 | 28,6 KB | 29,3 KB | `DCTDecode` |
| JPEG q80 | 400 × 500 | 35,7 KB | 36,4 KB | `DCTDecode` |
| JPEG q90 | 400 × 500 | 51,8 KB | 52,5 KB | `DCTDecode` |
| JPEG q80, mozjpeg (progresivo) | 400 × 500 | 31,9 KB | 32,6 KB | `DCTDecode` |
| JPEG q80, escala de grises | 400 × 500 | 28,3 KB | 29,0 KB | `DCTDecode` |
| JPEG q70 | 480 × 600 | 37,1 KB | 37,8 KB | `DCTDecode` |
| **JPEG q80** | **480 × 600** | **46,5 KB** | **47,2 KB** | `DCTDecode` |
| JPEG q90 | 480 × 600 | 67,9 KB | 68,5 KB | `DCTDecode` |
| JPEG q80, mozjpeg (progresivo) | 480 × 600 | 41,3 KB | 42,0 KB | `DCTDecode` |
| JPEG q80 | 600 × 750 | 66,5 KB | 67,1 KB | `DCTDecode` |
| JPEG q90 | 600 × 750 | 98,3 KB | 99,0 KB | `DCTDecode` |
| JPEG q80, 1:1 | 480 × 480 | 41,9 KB | 42,6 KB | `DCTDecode` |
| JPEG q80, 7:9 | 420 × 540 | 39,5 KB | 40,2 KB | `DCTDecode` |
| WebP q80 | 400 × 500 | 26,4 KB | 363,2 KB | `FlateDecode` |
| WebP q80 | 480 × 600 | 33,2 KB | 494,5 KB | `FlateDecode` |
| PNG de 8 bits (paleta de 256) | 400 × 500 | 101,0 KB | 134,8 KB | `FlateDecode` |
| PNG | 400 × 500 | 478,5 KB | 493,1 KB | `FlateDecode` |
| PNG | 480 × 600 | 686,7 KB | 707,9 KB | `FlateDecode` |
| PNG | 600 × 600 | 885,0 KB | 742,6 KB | `FlateDecode` |
| JPEG q90, sin reescalar a tamaño de CV | 1200 × 1500 | 309,4 KB | 310,0 KB | `DCTDecode` |
| Original tal cual se bajó (página de prueba mínima) | 2400 × 3000 | 1212,8 KB | ≈ 1212 KB | `DCTDecode` |
| JPEG q80 con `Orientation = 6` (página de prueba mínima) | 400 × 500 | 36,2 KB | ≈ 420 KB | `FlateDecode` |
| JPEG q90 con `Orientation = 6` (página de prueba mínima) | 1200 × 1500 | 312,6 KB | ≈ 3376 KB | `FlateDecode` |

KB = 1000 bytes. Los valores exactos en bytes de las primeras 23 filas quedan en `rows.json` del scratchpad. Las tres últimas se midieron sobre una página mínima distinta del CV sintético, así que su Δ es el largo del stream de imagen y es aproximado. No medí calidad percibida con una métrica (SSIM o similar); revisé a ojo la variante de 480 × 600 a q80.

Tiempo de reescalado en una MacBook con Apple M1 Pro, de 2400 × 3000 a 400 × 500: medianas de 17 a 31 ms según la configuración (10 corridas cada una; la más lenta usa mozjpeg y recorte por zona de atención).

### Cuántos píxeles hacen falta

El tamaño impreso lo decide el template; no hay una norma para la foto de un CV. Para tamaños de foto carnet:

| Tamaño impreso | 150 dpi | 200 dpi | 300 dpi |
|---|---|---|---|
| 32 × 40 mm (4:5) | 189 × 236 | 252 × 315 | 378 × 472 |
| 35 × 45 mm (7:9) | 207 × 266 | 276 × 354 | 413 × 531 |
| 40 × 50 mm (4:5) | 236 × 295 | 315 × 394 | 472 × 591 |
| 36 × 36 mm (1:1) | 213 × 213 | 283 × 283 | 425 × 425 |
| 40 × 40 mm (1:1) | 236 × 236 | 315 × 315 | 472 × 472 |

### Recomendación de reescalado (si la foto se admite)

1. **Un solo derivado de 480 × 600 px (4:5), JPEG, calidad 80, submuestreo 4:2:0, baseline.** Da 300 dpi hasta 40 × 50 mm y 380 dpi a 32 × 40 mm, y alcanza para la vista previa en pantallas de densidad 3× (40 mm son 151 px CSS). Suma unos 47 KB a un PDF de 43 a 61 KB: el CV con foto queda cerca de 100 KB, 25 veces por debajo del tope de 2,5 MB de Greenhouse [1]. El único tope documentado que queda cerca es el de Taleo Enterprise: 100 KB por defecto, configurable por el administrador, para el CV que el recruiter parsea al crear a mano la ficha de un candidato [113]. La guía no dice que valga para el CV que sube el candidato al postular. Un CV de 61 KB con esta foto llega a 108 KB, y con 400 × 500 a calidad 70 (+29 KB) queda en 90 KB: es un dato a tener presente, no alcanza para achicar el derivado. Bajar a 400 × 500 ahorra 11 KB y deja 254 dpi a 40 mm; no vale la pena. Subir a calidad 90 cuesta 21 KB más sin ganancia visible a ese tamaño.
2. **JPEG, nunca PNG ni WebP, dentro del template.** Es el único formato que el motor embebe sin recomprimir [24]. Se pueden aceptar PNG y WebP como entrada, pero lo que se guarda y se embebe es el JPEG derivado.
3. **Baseline antes que mozjpeg.** mozjpeg ahorra 5 KB (11 %) y genera JPEG progresivo, que el motor embebe igual. No encontré evidencia de que un JPEG progresivo moleste a un parser, pero tampoco de que no: por 5 KB, mejor el formato más conservador. Es una decisión de criterio, no un hallazgo.
4. **Quitar todos los metadatos, después de aplicar la orientación.** `sharp` los quita por defecto («By default all metadata will be removed, which includes EXIF-based orientation»), así que hay que aplicar antes la orientación con `autoOrient` (o con `rotate()` sin argumentos, que es lo que usó la medición) para que la foto no quede acostada [25][26]. Por defecto también convierte a sRGB y quita el perfil ICC [25]. Como el motor de PDF copia el JPEG byte a byte, esta limpieza es el único punto donde se frena el GPS de una foto de celular. Va también en la respuesta a «¿dónde?»: tiene que ser en el servidor.
5. **Recorte y relación de aspecto.** La relación la fija el template (4:5 vertical en esta propuesta; resume.io usa 1:1 [21]). El usuario encuadra en el editor, el cliente manda el recorte, y el servidor lo fuerza igual con `resize(480, 600, { fit: 'cover' })`. La forma (rectángulo, esquinas redondeadas, círculo) es CSS del template y no cambia el archivo, como pide S1 §8.
6. **Dónde: en el back, con `sharp`.** `back/package.json` no tiene hoy ninguna librería de imágenes. `sharp` trae binarios precompilados para Linux x64 y ARM64 (glibc y musl) y pide Node ≥ 20.9; el back declara ≥ 20.19 [27]. Ocupa unos 19 MB en `node_modules`. Es lo que usa Reactive Resume para lo mismo [17]. El cliente puede achicar antes de subir para ahorrar ancho de banda (`canvas.toBlob` con `image/jpeg` [28]), pero el servidor no puede confiar en eso: recodifica siempre. Que el canvas descarte el EXIF al exportar no lo dice la documentación de MDN: **sin verificar**, y por eso no se depende de ello.
7. **Límites de entrada.** Tope de peso de la subida (Reactive Resume usa 10 MB [18]), tope de píxeles con `limitInputPixels` (el valor por defecto de `sharp` es 268 millones; Reactive Resume lo baja a 25 millones [17][26]), validar el tipo por los bytes y no por la extensión, y `failOn: 'warning'`, que es el valor por defecto recomendado para entrada no confiable [26].
8. **HEIC.** Los binarios precompilados de `sharp` listan JPEG, PNG, WebP, AVIF, TIFF, GIF y SVG como entrada, no HEIC [27]; en la prueba, un `.heic` generado con `sips` falló al decodificar. Las fotos de iPhone llegan en HEIC salvo que el selector de archivos del navegador las convierta, cosa que no verifiqué: **sin verificar**. El ticket tiene que decidir entre convertir en el cliente o rechazar con un mensaje claro.
9. **En el HTML del template**, la foto va como `data:` URI, igual que las fuentes: el servicio de S2 bloquea todo pedido que no sea `data:`. Con `alt` descriptivo: no ensucia el texto extraído (medido).

### Cómo reproducir la medición

Los scripts y los resultados quedaron fuera del repo, en un directorio temporal que no se conserva. Para rehacerla desde un directorio vacío `$S`:

```sh
mkdir -p $S/work $S/dl && cd $S/work && npm init -y
npm install puppeteer-core@25.16.0 sharp@0.35.5
npx @puppeteer/browsers install chrome-headless-shell@156.0.8078.47 --path $S/browsers
python3 -m venv $S/venv && $S/venv/bin/pip install pypdf pdfminer.six pillow
curl -sL -A "research-script/1.0" -o $S/dl/portrait-orig.jpg \
  "https://images-assets.nasa.gov/image/jsc2003e41874/jsc2003e41874~orig.jpg"
node measure.mjs $S/dl/portrait-orig.jpg $S/out <ruta a chrome-headless-shell>   # variantes + PDFs + rows.json
node icons.mjs $S/out <ruta a chrome-headless-shell> $S/dl/portrait-orig.jpg      # íconos, barras, original crudo
node embed.mjs <ruta a chrome-headless-shell> $S/out <archivo.jpg>...             # un JPEG cualquiera en una página mínima
$S/venv/bin/python -I inspect_pdf.py $S/out                                        # filtro, tamaño y texto de cada PDF
```

- `measure.mjs`: por cada variante, `sharp(src).rotate().resize(w, h, { fit: 'cover', position: 'attention' }).jpeg({ quality })` (o `.png()`, `.webp()`), arma un CV sintético con la foto como `data:` URI y lo imprime con `page.pdf({ printBackground: true, preferCSSPageSize: true, tagged: true, outline: true })`, las mismas opciones de S2. La variante con EXIF usa `withExif({ IFD0: {…}, IFD3: { GPSLatitude… } })`.
- `inspect_pdf.py`: con pypdf lee cada `XObject` de imagen (filtro, ancho, alto, largo del stream sin decodificar) y lo compara byte a byte con el JPEG de origen; con pdfminer.six y pypdf extrae el texto y lo compara con el del PDF sin foto.
- `embed.mjs`: embebe un JPEG tal cual en una página mínima. Los JPEG con `Orientation = 6` se armaron con Pillow (`im.save(…, quality='keep', exif=ex)` con `ex[274] = 6`), que conserva las tablas de cuantización y agrega el EXIF.
- `icons.mjs`: seis variantes de la línea de contacto (solo texto, SVG en línea, símbolos Unicode, glifo de fuente de íconos simulado con un carácter de uso privado, ícono con link sin texto, barras de skills).

Diferencias con S2: corrí el navegador en macOS ARM64, no en el contenedor Linux, y con fuente del sistema en vez de Geist. La versión de Chromium y de Puppeteer es la misma, y lo que se compara es la diferencia contra el PDF sin foto.

## 7. Recomendación para la pregunta #30 (hipótesis para el equipo, no decisión)

**Admitir la foto como elemento opcional del CV, apagada por defecto, y ninguna otra imagen. No en la etapa 1: entra con su propio ticket cuando el template y la exportación de S2 estén funcionando.** Es la opción (b), con cuatro condiciones:

1. **Opcional y nunca sugerida.** Un CV nuevo no tiene foto y el producto no invita a agregarla. Quien la quiere, la sube.
2. **Vive en el CV base y cada versión de CV decide.** La versión hereda la foto y puede quitarla sin tocar el CV base. No hace falta un segundo template ni un campo «oculta».
3. **El aviso del análisis habla de mercado, no de ATS, y va en una sola dirección.** Sugiere quitar la foto cuando la oferta es de EE.UU., Canadá, Reino Unido o Irlanda, que es donde hay una fuente oficial que lo respalda [29][32][33][39][96], y donde los empleadores que tocan el tema dicen lo mismo (§3). No dice «el ATS te va a rechazar», porque ninguna fuente lo sostiene (§2), y nunca sugiere agregarla. Va en la categoría de heurísticas de §5.3.
4. **La foto pasa siempre por el reescalado del servidor** (§6): JPEG de 480 × 600, sin metadatos, con la orientación aplicada.

**Por qué (b) y no (a).** El mercado de origen del usuario es uno donde la foto es habitual y el portal oficial de empleo la presenta como opcional [61]; en Alemania, Francia y España sigue siendo corriente [43][39]. La evidencia de campo disponible para Buenos Aires, México y Lima no muestra que omitirla ayude [83][85][86]. Un producto que la prohíbe decide por el usuario algo que ni la ley ni las guías oficiales deciden. Y los costos que preocupaban quedaron acotados: 47 KB en el PDF, una dependencia en el back, y ningún cambio en el texto extraído en la medición.

**Por qué no en la etapa 1.** Ningún ticket de la etapa 1 la necesita: T06 (#22) y T24 (#40) ya la excluyen, y S1 §8 muestra que el campo se agrega después con una migración opcional. El caso de uso central del MVP (CV en inglés para trabajo remoto, muchas veces con empleadores de EE.UU.) es justo aquel en el que la foto se saca. Es trabajo real (almacenamiento de binarios, interfaz de recorte, una variante más del template que probar) que no suma al primer recorrido de punta a punta.

**(c) queda descartada**: con el ADR-0001 no agrega nada sobre (b) y duplica el template.

### Qué confirma, qué matiza y qué contradice de la hipótesis

- **Confirma**: foto opcional; ninguna otra imagen (§5); el aviso depende de la oferta.
- **Matiza el motivo del aviso.** El issue encuadra la foto como un problema de lectura por los ATS. La evidencia dice otra cosa: el problema de la foto ante un empleador de EE.UU. es de convención y de exposición a un sesgo, no de lectura por el ATS.
- **Matiza la dirección.** «Avisar cuando conviene sacarla» supone que sacarla es la opción segura. En los mercados donde es la norma no hay evidencia de eso; por eso el aviso se limita a los cuatro países con fuente oficial y no opina sobre el resto.
- **Matiza «según la oferta».** La oferta guarda empresa, puesto y fecha de publicación (§5.2 del alcance), no el país del empleador. El análisis tendría que inferirlo del texto pegado. Cuando no pueda, lo honesto es un aviso informativo neutro y no una sugerencia. Usar el idioma del CV como señal (CV en inglés, entonces mercado sin foto) es una heurística propia sin fuente; si se usa, va marcada como tal.
- **Matiza «Europa».** No es un bloque: va de «no se pone» en el Reino Unido a «75 % la incluye» en Finlandia, y Europass hoy recomienda agregarla [40][58].
- **Contradice en parte.** La recomendación del INADI iba más lejos que no pedirla: observaba que la gente la manda igual, y pedía que los avisos indicaran al candidato que se abstuviera de mandarla y que los buscadores de empleo en internet no habilitaran la opción de incorporarla [67][130]. Es el argumento más fuerte a favor de (a). Pesa menos de lo que parece por dos motivos: el organismo ya no existe y la norma vigente (Ley 6.471) limita lo que exige el empleador, no lo que ofrece una herramienta del candidato; y Apply Lane no es un portal donde el empleador reciba la foto como campo, sino el editor del documento del usuario.
- **Agrega lo que la hipótesis no veía**: los metadatos de la foto viajan al PDF y el formato de archivo cambia el peso en un orden de magnitud (§6). Admitir la foto obliga a un paso de servidor que hoy no existe.

### Qué haría cambiar la recomendación

- **Hacia (a), sin foto**: que el equipo defina el MVP solo para postulaciones remotas o a empleadores de EE.UU.; que una prueba con Workday, con el Greenhouse del lado del recruiter o con más CVs muestre que un PDF con foto se parsea peor que sin foto (la prueba de §2 sobre Ashby, Lever, Workable y MyGreenhouse no encontró ningún caso); que el equipo adopte por principio la línea del INADI; o que guardar binarios choque con la decisión de almacenamiento que salga de S1.
- **Hacia adelantarla a la etapa 1**: que las primeras pruebas con usuarios muestren que la falta de foto frena la adopción para postulaciones locales.
- **Hacia un aviso más amplio**: evidencia nueva para trabajo remoto o para desarrolladores, que hoy no existe.

## 8. Si se admite la foto: qué tendría que cubrir el ticket

- **Esquema**: `contact.photo = { assetId } | null` en el contenido y una entidad `Asset` inmutable con dueño, tipo y hash (S1 §8). Se guarda solo el derivado, no el archivo original. Un `Asset` referenciado por un CV enviado no se borra mientras exista la postulación. Entra en la exportación y el borrado de la cuenta.
- **Subida (back)**: validación del tipo por contenido, tope de peso y de píxeles, `sharp` con orientación aplicada, recorte a 4:5, 480 × 600, JPEG calidad 80, sin metadatos (§6). Decisión explícita sobre HEIC.
- **Editor de contenido**: subir, encuadrar, reemplazar y quitar; quitarla en una versión sin tocar el CV base; estados de error; una línea de contexto al subirla (la convención depende del mercado, y algunos ATS la cargan como foto de perfil de la postulación, §2), sin empujar a ponerla ni a sacarla; el campo dice que es opcional (un campo de foto sin esa aclaración fue lo que criticó el ombudsman sueco [104]).
- **Template**: hueco opcional en el flujo del cuerpo, fuera de tablas, columnas y encabezados; el contacto sigue siendo texto; `alt` descriptivo; forma por CSS. Las dos variantes (con y sin foto) pasan los chequeos de S2. Ninguna otra imagen: ni logos, ni íconos, ni barras, ni QR.
- **Exportación**: la foto como `data:` URI; un test que verifique que la imagen del PDF es `DCTDecode`, sin EXIF, y que el archivo sigue lejos de 2,5 MB.
- **Aviso del análisis**: hallazgo en la categoría de heurísticas cuando el CV tiene foto y la oferta es de EE.UU., Canadá, Reino Unido o Irlanda, con la acción «quitar la foto en esta versión»; variante informativa cuando no se puede inferir el mercado. Texto sin afirmaciones sobre el ATS. Depende de que el análisis pueda inferir el país del empleador.
- **Importación**: decidir entre descartar la foto del PDF importado y avisarlo, o extraerla. Para el primer ticket, descartar y avisar.
- **Fuera del ticket**: estilos de foto (bordes, filtros), fondo automático, retratos generados y cualquier otra imagen.

Si el equipo elige (a), no hay ticket. Quedan dos cambios chicos: sacar de §5.3 la heurística de omitir foto para los CVs propios (sigue valiendo para un CV importado) y avisar en la importación que la foto no se conserva.

## 9. Si hace falta un ADR

**Para «foto sí o no», no.** Es reversible en los dos sentidos: el campo es opcional y se agrega con una migración (S1 §8), y si se retira, las versiones dejan de mostrarla sin perder contenido. Alcanza con dejar la decisión en `preguntas-abiertas.md` y la regla «ninguna otra imagen» en §5.3 del alcance.

**Lo que sí es difícil de revertir es guardar binarios**: en cuanto un CV enviado apunta a un `Asset`, ese archivo tiene que seguir existiendo y renderizando igual mientras exista la postulación (ADR-0002), y la cuenta pasa a tener datos que no son texto, con su exportación y su borrado. Eso no es una decisión de S4 sino de almacenamiento. Si el equipo admite la foto, conviene que el ADR que salga de S1 incluya dos líneas: los binarios son `Asset` inmutables identificados por hash, y la foto es el único tipo admitido. Si S1 ya tiene su ADR escrito para entonces, un ADR corto aparte.

## 10. Lo que quedó sin verificar

**ATS y parsers**

- Lever y Ashby: no documentan nada sobre fotos y sus APIs no tienen campo de foto. En la prueba de §2 sus formularios tampoco lo tenían y el autocompletado no cambió con la foto; qué hacen con ella del lado del recruiter no se vio.
- SmartRecruiters: quién ve la foto y si hay anonimización nativa (no encontré centro de ayuda público). iCIMS: su base de conocimiento pide autenticación; solo se leyó la documentación para desarrolladores. SAP SuccessFactors, Personio y BambooHR: no leídos.
- RChilli: que elija la foto por detección de rostros (artículos de ayuda con 403).
- Que un ATS distinto de Workable muestre como foto de perfil la que extrae el parser: Workable lo documenta [114] y se vio en la prueba de §2; para el resto es una inferencia a partir de los campos de los parsers.
- Que la foto rompa el parseo en Workday: lo advierte sin explicar el mecanismo y no se pudo probar (pide crear una cuenta por empleador). SmartRecruiters tampoco se probó.
- Greenhouse: se probó el parser del perfil de MyGreenhouse con dos CVs de una persona (§2); no se sabe si es el mismo que usa el recruiter en Greenhouse Recruiting, ni por qué una imagen grande le cambia la lectura de las fechas (la explicación de §2 es una inferencia). Tampoco se sabe si una cuenta de MyGreenhouse se puede borrar, ni qué empleadores ven un perfil compartido.
- Por qué Ashby partió el nombre de uno de los CVs de la prueba, y si le pasaría a un PDF de Apply Lane: se vio con dos tipografías de título en negrita, una de ellas en un PDF hecho con Chrome headless, y no pasó con una tercera; la causa no se determinó. Tampoco se sabe cuál de las dos lecturas de la URL cortada en dos líneas es la correcta.
- Qué producto generó el segundo CV de la prueba: sus propiedades solo dicen `WeasyPrint 70.0`.
- Oracle Taleo: si el tope de 100 KB vale también para el CV que sube el candidato (la guía de Taleo Enterprise 21B lo da para el parseo al crear la ficha desde el lado del recruiter; no se probó).
- Teal: su postura sobre la foto (centro de ayuda con 403).

**Mercados**

- Argentina: el estado de trámite de los cinco proyectos de Diputados (el sitio no respondió en dos pasadas; que hayan caducado es una inferencia); la autoridad de aplicación de la Ley 6.471 (dos fuentes secundarias se contradicen: un estudio jurídico dice que no fue determinada y un informe chileno dice que sería el Ministerio de Desarrollo Económico); una ley provincial sancionada sobre la foto (búsqueda negativa, no exhaustiva); guías de UBA, UTN, ITBA y del Gobierno de la Ciudad.
- Brasil: no hay ninguna fuente federal sobre la convención; solo dos guías municipales.
- México: el decreto del Estado de México en su Gaceta oficial; el texto de la LFT posterior a septiembre de 2024 (se leyó la versión de esa fecha en el Orden Jurídico Nacional); la guía actual de CONAPRED.
- Chile: el texto del boletín 14.900-13 (se leyó solo su tramitación); la vigencia del instructivo sobre CV sin foto en el sector público.
- Colombia: las guías del Ministerio del Trabajo y del Servicio Público de Empleo (no encontradas en dos pasadas).
- Perú: que la ley prohíba pedir fotos, como afirman Galarza y Yamada; la Ley 26.772 no las nombra y falta leer la Ley 27.270.
- EE.UU.: USAJOBS y CareerOneStop (no accesibles en dos pasadas). Reino Unido: el texto del Equality Act en legislation.gov.uk (la lista de características se confirmó en GOV.UK y en el código de la EHRC) y la vigencia actual de ese código. Irlanda: una guía actual de la IHREC o del servicio público de empleo (gov.ie y citizensinformation.ie no accesibles); la guía de Trinity College (404).
- Alemania: ninguna página vigente de la Antidiskriminierungsstelle sobre el piloto (se leyeron dos guías en PDF, una en el Internet Archive). Francia: Legifrance (403; se usó el Code du travail numérique del ministerio). España: una evaluación del proyecto de CV anónimo de 2017. Países Bajos: por qué EURES y werk.nl difieren; la página de werk.nl habla de la foto de perfil, no solo del CV. Dinamarca, Noruega y Finlandia: se leyeron las leyes, que no nombran la foto; no hay pronunciamiento de un organismo oficial sobre fotos en la postulación (los sitios finlandeses no fueron accesibles). Suecia: guía del DO sobre fotos.
- Estudios: los textos de las revistas (se leyeron documentos de trabajo y versiones de acceso abierto, cuyas cifras pueden diferir de las publicadas); el texto completo de Rich (2018) y de Galarza y Yamada (2019); si Galarza y Yamada (2014) tenía brazo sin foto. No encontré ningún experimento con resultados para puestos de tecnología o trabajo remoto (búsqueda no exhaustiva).

**Técnica**

- La lista de filtros estándar de PDF en ISO 32000 (no se abrió la norma).
- Que `canvas.toBlob` descarte el EXIF, y que el selector de archivos de iOS convierta HEIC a JPEG.
- Que un JPEG progresivo moleste a algún parser.
- La calidad percibida de las variantes: sin métrica, solo inspección visual de una.
- El comportamiento en el contenedor Linux de S2: la medición se hizo con la misma versión de Chromium en macOS.
- Qué pesa una foto de CV típica con fondo liso: se midió una sola foto, más exigente que el promedio.

**Cómo se verificó.** La investigación abrió las fuentes 1 a 95. Una segunda pasada, con verificadores independientes, reabrió las fuentes 30 a 95 y comprobó cada cita textual contra la fuente; de ahí salieron las correcciones ya aplicadas (Francia, Dinamarca y Países Bajos en §3, Alemania en el estudio de Fernández-Reino y Rovira, el año del material del Ministerio de Trabajo, la autoría de EURES, entre otras). De las fuentes 1 a 29 se reabrió una muestra: Greenhouse [1], Skia [24] y EEOC [29]; la medición de §6 se recalculó contra los archivos crudos. Las fuentes 96 a 138 las encontró la segunda pasada y tienen una sola lectura. De esas, se buscó la cita en el texto descargado de las que cambian una afirmación de la nota: EHRC [96], IHREC [97], SEPE [100], werk.nl [101], el ombudsman sueco [104], SmartRecruiters [110], Daxtra [112], Taleo [113], Workable [114], los empleadores de la tabla de §3 [118] a [126] y la recomendación del INADI [130]. Eso confirma que la cita está en el archivo descargado, no reemplaza una segunda lectura independiente. La prueba en formularios reales de §2 se hizo a mano en un navegador, una corrida por variante, leyendo los valores de los campos después de cada subida. La fuente 139 se sumó al hacer esa prueba y tiene una sola lectura. Las subidas a MyGreenhouse se repitieron entre una y tres veces por archivo; la cantidad está en la tabla de §2.

## 11. Fuentes (consultadas el 2026-11-22)

`[ATS n]` es la fuente `n` de la [nota de filtros ATS](2026-11-01-filtros-ats.md). Las fuentes 1 a 95 salen de la investigación; las 30 a 95 se reabrieron además en una segunda pasada independiente, que corrigió lo que no coincidía. Las fuentes 96 en adelante se sumaron en esa segunda pasada y tienen una sola lectura, salvo las que se indican al final de §10.

**ATS y parsers**

1. Greenhouse Support, «Unsuccessful resume parse», https://support.greenhouse.io/hc/en-us/articles/200989175-Unsuccessful-resume-parse (es [ATS 10], reabierta para citar el texto sobre fotos y peso)
2. Greenhouse Support, «Anonymize resumes», https://support.greenhouse.io/hc/en-us/articles/19864880540827-Anonymize-resumes
3. Workday Administrator Guide, «Concept: Resume Parsing», https://doc.workday.com/admin-guide/en-us/human-capital-management/recruiting/candidates/set-up-prospects-and-candidates/hdc1552497830785.html
4. Workday Administrator Guide, «Steps: Set Up Masked Candidate Profiles», https://doc.workday.com/admin-guide/en-us/human-capital-management/recruiting/candidates/set-up-prospects-and-candidates/ggk1595973464051.html
5. Ashby Docs, «MeVitae», https://docs.ashbyhq.com/mevitae
6. Oracle Fusion Cloud HCM, REST API, «Recruiting CE Candidate Resume Parser: Get a single candidate resume», https://docs.oracle.com/en/cloud/saas/human-resources/farws/op-recruitingcecandidateresumeparsers-profileid-get.html
7. Workable Help, artículo sobre «anonymized screening», https://help.workable.com/hc/en-us/articles/360060351113
8. Textkernel Developer Docs, Tx Platform v10, Resume Parser API (`OutputCandidateImage`, `CandidateImage`, `CandidateImageExtension`, `RedactedResumeData`), https://developer.textkernel.com/tx-platform/v10/resume-parser/api
9. Textkernel Developer Docs, Parser, «CV/Resume parsing data model» (`other.profilePicture`), https://developer.textkernel.com/Parser/master/data_model/candidate-data-model
10. Textkernel Developer Docs, Parser, «CV anonymization», https://developer.textkernel.com/Parser/master/data_model/cv-anonymization/
11. RChilli Docs, «Configurable Data Fields» («Required candidate image», por defecto `true`), https://docs.rchilli.com/kc/c_RChilli_resume_parser_config_data_field.html
12. RChilli Docs, «Resume Redactor» (`CandidateImage` entre los `maskfields`), https://docs.rchilli.com/kc/Redact_API
13. Affinda Docs, API reference, «Upload a resume for parsing» (`headShot`), https://docs.affinda.com/api-reference/resume-parser/upload-a-resume-for-parsing.md
14. Affinda Docs, «Resume Redactor», https://docs.affinda.com/resumes/resume-redactor.md, y API reference, «Upload a resume for redacting» (`redactHeadshot`), https://docs.affinda.com/api-reference/resume-redactor/upload-a-resume-for-redacting.md

**Productos comparables y otras imágenes**

15. JSON Resume, `schema.json` (`basics.image`), https://raw.githubusercontent.com/jsonresume/resume-schema/master/schema.json
16. Reactive Resume, `packages/schema/src/resume/data.ts` (`pictureSchema`), commit `897bcf8`, https://github.com/reactive-resume/reactive-resume/blob/897bcf8e740a4ee918ac27d0dc17e1edd105446a/packages/schema/src/resume/data.ts
17. Reactive Resume, `packages/api/src/features/storage/service.ts` (`processImageForUpload`), mismo commit, https://github.com/reactive-resume/reactive-resume/blob/897bcf8e740a4ee918ac27d0dc17e1edd105446a/packages/api/src/features/storage/service.ts
18. Reactive Resume, `docs/guides/filling-in-your-details.mdx` («Add a photo»), mismo commit, https://github.com/reactive-resume/reactive-resume/blob/897bcf8e740a4ee918ac27d0dc17e1edd105446a/docs/guides/filling-in-your-details.mdx
19. Reactive Resume, `packages/resume/src/ats/rules.ts` y `catalog.ts` (`PICTURE_PRESENT`) y `apps/web/src/features/resume/editor/check/issues.ts` (texto del hallazgo), mismo commit, https://github.com/reactive-resume/reactive-resume/blob/897bcf8e740a4ee918ac27d0dc17e1edd105446a/packages/resume/src/ats/rules.ts
20. Rezi Docs, «Resume Photo», https://www.rezi.ai/rezi-docs/how-to-add-a-resume-photo
21. resume.io Help, «How do I upload or edit my photo to my resume?», https://help.resume.io/en/articles/3785280
22. Enhancv Help, «How to upload a photo to your resume or hide the photo», http://help.enhancv.com/en/articles/2809420-how-to-upload-a-photo-to-your-resume-or-hide-the-photo
23. MIT Career Advising & Professional Development, «Make your resume ATS-friendly», https://capd.mit.edu/resources/make-your-resume-ats-friendly/

**Motor de PDF y reescalado**

24. Skia, `src/pdf/SkPDFBitmap.cpp` (`do_jpeg`, `do_deflated_image`, `serialize_image`), rama `main` al 2026-11-22, https://github.com/google/skia/blob/main/src/pdf/SkPDFBitmap.cpp
25. sharp, «Output options» (metadatos, `jpeg()`, `png()`, `webp()`), https://sharp.pixelplumbing.com/api-output
26. sharp, «Constructor» (`limitInputPixels`, `failOn`, `autoOrient`), https://sharp.pixelplumbing.com/api-constructor, y «Resizing images» (`fit`, `position`, kernel), https://sharp.pixelplumbing.com/api-resize
27. sharp, «Installation» (binarios precompilados, formatos, Node), https://sharp.pixelplumbing.com/install. `npm view sharp version`: 0.35.5.
28. MDN, «HTMLCanvasElement: toBlob() method», https://developer.mozilla.org/en-US/docs/Web/API/HTMLCanvasElement/toBlob

**EE.UU., Canadá, Reino Unido e Irlanda**

29. U.S. Equal Employment Opportunity Commission, «Prohibited Employment Policies/Practices», sección «Pre-Employment Inquiries (General)», https://www.eeoc.gov/prohibited-employment-policiespractices
30. Title VII of the Civil Rights Act of 1964, texto en el sitio de la EEOC, https://www.eeoc.gov/statutes/title-vii-civil-rights-act-1964
31. Maine CareerCenter (agencia estatal), «Resume Tips», PDF del 2023-08-10, https://www.mainecareercenter.com/docs/rackcards/resume/ResumeTipsEnglish.pdf
32. Gobierno de Canadá, Job Bank, «Write a good resume» (modificada el 2024-05-30), https://www.jobbank.gc.ca/findajob/resources/write-good-resume
33. Ontario Human Rights Commission, *Human Rights at Work*, 2008, tercera edición, IV.4 «Designing application forms», https://www.ohrc.on.ca/en/iv-human-rights-issues-all-stages-employment/4-designing-application-forms
34. Canadian Human Rights Act, art. 3(1) y 8, https://laws-lois.justice.gc.ca/eng/acts/h-6/page-1.html
35. Canadian Human Rights Commission, «A Guide to Screening and Selection in Employment», edición de 1999 en el archivo web de Library and Archives Canada, https://bac-lac.wayback.archive-it.org/web/20061202112755/http://www.chrc-ccdp.ca/publications/screening_employment-en.asp
36. National Careers Service (Reino Unido), «CV sections», https://nationalcareers.service.gov.uk/careers-advice/cv-sections
37. University of Dundee, «CV writing guidance for international students» (actualizada el 2026-09-10), https://www.dundee.ac.uk/guides/cv-writing-guidance-international-students, y University of Warwick, «CVs», https://warwick.ac.uk/services/careers/applications/cvs
38. GOV.UK, «Discrimination: your rights», https://www.gov.uk/discrimination-your-rights, y «Employers: preventing discrimination. Recruitment», https://www.gov.uk/employer-preventing-discrimination/recruitment
39. Comisión Europea, EURES, *Ready to make the move? What you need to know about living and working abroad – and so much more*, 2013, https://op.europa.eu/en/publication-detail/-/publication/45311b18-8edd-4809-8580-48ad02cfb867/language-en. La página de la Oficina de Publicaciones devolvió 403; se leyó la copia de EUR-Lex (172 páginas, «Manuscript completed in May 2013»), https://eur-lex.europa.eu/resource.html?uri=cellar:79d18897-4185-4500-8817-80f8b2c6875f.0001.03/DOC_2&format=PDF. El ISBN 978-92-79-26928-8 no figura en esa copia: **sin verificar**
40. Ídem, reedición de 2021 (Comisión Europea, DG EMPL; PDF alojado por la Autoridad Laboral Europea), ISBN 978-92-9464-141-0, https://www.ela.europa.eu/sites/default/files/2021-05/EURES%20Ready%20to%20make%20the%20move_final_2021.pdf
41. Irlanda, Employment Equality Act 1998, art. 6, texto revisado de la Law Reform Commission, https://revisedacts.lawreform.ie/eli/1998/act/21/section/6/revised/en/html

**Europa continental y Europass**

42. Alemania, Allgemeines Gleichbehandlungsgesetz (AGG), https://www.gesetze-im-internet.de/agg/BJNR189710006.html
43. Bundesagentur für Arbeit (edita la Agentur für Arbeit Ahlen-Münster), «Bewerbungskompass für Arbeitsstellen», edición de mayo de 2026, pp. 6 y 37, https://www.arbeitsagentur.de/vor-ort/datei/bewerbungskompass_arbeit_ba273273.pdf
44. IZA Research Report 44, informe final del piloto «Anonymisierte Bewerbungsverfahren» de la Antidiskriminierungsstelle des Bundes, 2012, https://docs.iza.org/report_pdfs/iza_report_44.pdf
45. Deutscher Bundestag, Wissenschaftliche Dienste, WD 6-3000-089/23 (2024), sobre postulación anonimizada en varios países (fuente secundaria para Países Bajos y Suecia; cierre del informe: 2024-08-06), https://bundestag.de/resource/blob/1022990/b028932704cdb00f2aa3c2c839668110/WD-6-089-23-pdf.pdf
46. Francia, Code du travail, art. L1132-1, en el Code du travail numérique del ministerio (Legifrance devolvió 403), https://code.travail.gouv.fr/code-du-travail/l1132-1
47. Francia, Code du travail, art. L1221-7, https://code.travail.gouv.fr/code-du-travail/l1221-7
48. Conseil d'État, «CV anonyme», 4 nov 2015, https://conseil-etat.fr/actualites/cv-anonyme, y 9 jul 2014, https://www.conseil-etat.fr/actualites/actualites/cv-anonyme2
49. Défenseur des droits, «Guide pour un recrutement sans discrimination», 2019, https://www.defenseurdesdroits.fr/sites/default/files/2023-03/DDD_guide_recrutement-sans-discrimination_20190703.pdf
50. Onisep, «Les 10 questions à se poser avant de rédiger son CV», https://www.onisep.fr/vers-l-emploi/recherche-d-emploi/les-10-questions-a-se-poser-avant-de-rediger-son-cv
51. España, Ley 15/2022, de 12 de julio, integral para la igualdad de trato y la no discriminación, texto consolidado del BOE, https://www.boe.es/buscar/act.php?id=BOE-A-2022-11589
52. Ministerio de Sanidad, Servicios Sociales e Igualdad, nota de prensa del 20 jul 2017 sobre el proyecto de currículum vitae anónimo, https://www.sanidad.gob.es/gabinete/notasPrensa.do?id=4192
53. Arbetsförmedlingen, «Writing a CV», https://arbetsformedlingen.se/other-languages/english-engelska/cv-application-and-interview/writing-a-cv
54. Workindenmark, «A good personal profile counts», https://workindenmark.dk/job-search-in-denmark/your-cv/a-good-personal-profile-counts
55. utdanning.no, «Slik skriver du CV», https://utdanning.no/utdanningsvalg_artikkel_slik_skriver_du_cv. La guía de NAV (https://arbeidsplassen.nav.no/slik-skriver-du-en-god-cv) no menciona la foto.
56. NTNU, servicio de carreras, «Skrive CV», https://www.ntnu.no/karriere/skrive-cv
57. Ciudad de Espoo, «Top 5 job search tips» (2025-08-11), https://www.espoo.fi/en/articles/top-5-job-search-tips-how-stand-out-stack-applications
58. Europass, «Create your Europass CV», sección «Polish and fine-tune», https://europass.europa.eu/en/create-europass-cv
59. Cedefop, «Instructions for using the Europass curriculum vitae» (© 2002-2010), p. 4, copia alojada por el SEAE, https://www.eeas.europa.eu/sites/default/files/europass_cv_instructions.pdf
60. Europass, «Can I upload photos in my Europass profile?», https://europass.europa.eu/en/can-i-upload-photos-my-europass-profile

**Argentina**

61. Argentina.gob.ar, Trabajo, «Preparate» (portal de empleo), https://www.argentina.gob.ar/trabajo/preparate
62. Ministerio de Trabajo, Empleo y Seguridad Social, «Apoyo a la búsqueda de empleo. Material para participantes» (abril de 2010), copia alojada por la UNICEN, https://www.empleo.unicen.edu.ar/usuario/home/img/Apoyo_a_la_Busqueda_de_Empleo_Ministerio_Trabajo_Nacion.pdf
63. Portal de empleo de Córdoba, «Cómo armar tu currículum vitae» (el documento no indica quién lo publica), https://empleo.cordoba.gob.ar/wp-content/uploads/sites/11/2022/08/COMO-ARMAR-TU-CURRICULUM-VITAE-portal-empleo.pdf
64. Ley 20.744 de Contrato de Trabajo, art. 17 y 81, texto actualizado en InfoLEG, https://servicios.infoleg.gob.ar/infolegInternet/anexos/25000-29999/25552/texact.htm
65. CABA, Ley 5.261 contra la discriminación, https://boletinoficial.buenosaires.gob.ar/normativaba/norma/281359
66. CABA, Ley 6.471 de Búsqueda Laboral Equitativa, https://boletinoficial.buenosaires.gob.ar/normativaba/norma/580847
67. HCDN, proyecto 2074-D-2024, «Ley contra la discriminación en el empleo» (reproduce la Recomendación General N.º 6 del INADI), https://www4.hcdn.gob.ar/dependencias/dsecretaria/Periodo2024/PDF2024/TP2024/2074-D-2024.pdf. El texto original de la recomendación está en [130].
68. Decreto 696/2024 (disolución del INADI), B.O. 06/08/2024, https://www.argentina.gob.ar/normativa/nacional/norma-402470/texto
69. HCDN, proyectos 4521-D-2021, 0451-D-2023, 2744-D-2023 y 5204-D-2024, en `https://www4.hcdn.gob.ar/dependencias/dsecretaria/Periodo<año>/PDF<año>/TP<año>/<número>.pdf` (por ejemplo, https://www4.hcdn.gob.ar/dependencias/dsecretaria/Periodo2021/PDF2021/TP2021/4521-D-2021.pdf)
70. H. Cámara de Diputados de Mendoza, expediente E-73516 (2017), https://www.hcdmza.gob.ar/eweb/E-73000/E-73516/E-73516.pdf

**Resto de América Latina**

71. Brasil, Lei 9.029/1995, https://www.planalto.gov.br/ccivil_03/leis/l9029.htm
72. Câmara dos Deputados, PL 187/2021, https://www.camara.leg.br/proposicoesWeb/fichadetramitacao?idProposicao=2268898
73. Univates, Central de Carreiras, «Dicas de currículo» (evidencia débil), https://univates.br/media/servicos/central-de-carreiras/dicas_curriculo.pdf
74. CONAPRED, S. Bornot Crébessac, *La discriminación en las empresas*, 2005, https://www.conapred.gob.mx/wp-content/uploads/2022/07/DiscriminacionenlasEmpresas_2005_Ax.pdf
75. México, Ley Federal del Trabajo, art. 133, fracción I, texto vigente reproducido en una iniciativa del Senado de mayo de 2026 (diputados.gob.mx no respondió), http://sil.gobernacion.gob.mx/Archivos/Documentos/2026/05/asun_5096203_20260525_1779736873.pdf
76. Dirección del Trabajo (Chile), noticia del 07/06/2005 sobre avisos discriminatorios, https://www.dt.gob.cl/portal/1627/w3-article-85036.html
77. Dirección del Trabajo (Chile), Ord. N.º 850/29 del 28/02/2005, https://www.dt.gob.cl/legislacion/1624/w3-article-79169.html
78. Servicio Civil (Chile), «Fundamentos normativos. Código de Buenas Prácticas Laborales», 2009, https://www.serviciocivil.cl/wp-content/uploads/2018/04/2009-Fundamentos-Normativos-Codigo-Buenas-Practicas-Laborales.pdf
79. Biblioteca del Congreso Nacional de Chile, Asesoría Técnica Parlamentaria, «Regulación antidiscriminación en la contratación», 2024, https://obtienearchivo.bcn.cl/obtienearchivo?id=repositorio%2F10221%2F35827%2F1%2FCW_BCN_regulacion_de_ofertas_de_trabajo_derecho_comparado_enero_2024.pdf
80. Función Pública (Colombia), «Formato Único Hoja de Vida, Persona Natural», https://www.funcionpublica.gov.co/documents/d/guest/formato_hoja_de_vida
81. Colombia, Ley 2466 de 2025, https://www.funcionpublica.gov.co/eva/gestornormativo/norma.php?i=260676
82. Congreso Visible (Universidad de los Andes), proyecto «Hojas de vida sin foto ni fecha de nacimiento», archivado en 2002, https://congresovisible.uniandes.edu.co/proyectos-de-ley/ppor-medio-del-cual-se-prohibe-los-requisitos-de-fotografia-y-fecha-de-nacimiento-en-las-hojas-de-vida-o-curriculos-de-aspirantes-a-un-cargo-o-empleo-hojas-de-vida-sin-foto-ni-fecha-de-nacimiento/6537/

**Estudios**

83. López Bóo, F., Rossi, M. A. y Urzúa, S. (2013), «The labor market return to an attractive face: Evidence from a field experiment», *Economics Letters* 118(1): 170-172, https://ideas.repec.org/a/eee/ecolet/v118y2013i1p170-172.html. Texto completo leído en IZA DP 6356, https://repec.iza.org/dp6356.pdf
84. Ruffle, B. J. y Shtudiner, Z. (2015), «Are Good-Looking People More Employable?», *Management Science* 61(8): 1760-1776, https://ideas.repec.org/a/inm/ormnsc/v61y2015i8p1760-1776.html (resumen). Cifras leídas en el documento de trabajo Monaster Center DP 10-06 (2010), copia del Internet Archive, https://web.archive.org/web/20230616124747/https://in.bgu.ac.il/en/humsos/Econ/Workingpapers/1006.pdf
85. Arceo-Gómez, E. O. y Campos-Vázquez, R. M. (2014), «Race and Marriage in the Labor Market: A Discrimination Correspondence Study in a Developing Country», *American Economic Review* 104(5): 376-380, https://ideas.repec.org/a/aea/aecrev/v104y2014i5p376-80.html. Texto completo leído en MPRA Paper 48000, https://mpra.ub.uni-muenchen.de/48000/1/MPRA_paper_48000.pdf
86. Galarza, F. B. y Yamada, G. (2017), «Triple Penalty in Employment Access: The Role of Beauty, Race, and Sex», *Journal of Applied Economics* 20(1): 29-47, https://ucema.edu.ar/publicaciones/download/volume20/galarza.pdf. Antecedente: (2014), «Labor Market Discrimination in Lima, Peru: Evidence from a Field Experiment», *World Development* 58: 83-94, https://ideas.repec.org/a/eee/wdevel/v58y2014icp83-94.html
87. Weichselbaumer, D. (2020), «Multiple Discrimination against Female Immigrants Wearing Headscarves», *ILR Review* 73(3): 600-627, https://ideas.repec.org/a/sae/ilrrev/v73y2020i3p600-627.html (resumen). Cifras leídas en IZA DP 10217, https://docs.iza.org/dp10217.pdf
88. Weichselbaumer, D. y Schuster, J. (2021), «The Effect of Photos and a Local-Sounding Name on Discrimination against Ethnic Minorities in Austria», IZA DP 14495, https://ideas.repec.org/p/iza/izadps/dp14495.html. Texto completo: https://docs.iza.org/dp14495.pdf
89. Fernández-Reino, M. y Rovira, M. (2024), «Do ethnic minorities have incentives to omit photographs from résumés? Experimental evidence from Germany and the Netherlands», *Oxford Review of Economic Policy* 40(3): 579-591, https://doi.org/10.1093/oxrep/grae032. Texto completo en acceso abierto: https://repositori.upf.edu/server/api/core/bitstreams/8fa06109-a998-46fd-890d-2afa1cb02bcc/content
90. Busetta, G., Fiorillo, F. y Visalli, E. (2013), «Searching for a job is a beauty contest», MPRA Paper 49392, https://ideas.repec.org/p/pra/mprapa/49392.html. Texto completo: https://mpra.ub.uni-muenchen.de/49392/2/MPRA_paper_49392.pdf
91. Rich, J. (2018), «Do photos help or hinder field experiments of discrimination?», *International Journal of Manpower* 39(4): 502-518, https://ideas.repec.org/a/eme/ijmpps/ijm-09-2017-0242.html (solo resumen, leído también en https://researchportal.port.ac.uk/en/publications/do-photos-help-or-hinder-field-experiments-of-discrimination/)
92. Behaghel, L., Crépon, B. y Le Barbanchon, T. (2015), «Unintended Effects of Anonymous Résumés», *American Economic Journal: Applied Economics* 7(3): 1-27, https://ideas.repec.org/a/aea/aejapp/v7y2015i3p1-27.html. Cifras leídas en IZA DP 8517 (2014), https://docs.iza.org/dp8517.pdf
93. Åslund, O. y Nordström Skans, O. (2012), «Do Anonymous Job Application Procedures Level the Playing Field?», *ILR Review* 65(1): 82-107, https://doi.org/10.1177/001979391206500105. Leído en el documento de trabajo IFAU 2007:31, https://www.ifau.se/globalassets/pdf/se/2007/wp07-31.pdf

**Otras**

94. Beccar Varela, «Ley N°6471 de la Legislatura de la Ciudad Autónoma de Buenos Aires: Búsqueda Laboral Equitativa», 28 dic 2021 (fuente secundaria, estudio jurídico: la autoridad de aplicación no estaba determinada a esa fecha), https://beccarvarela.com/novedades/ley-n6471-de-la-legislatura-de-la-ciudad-autonoma-de-buenos-aires-busqueda-laboral-equitativa/
95. NASA Image and Video Library, `jsc2003e41874`, «Official Portrait of Astronaut Terrence W. Wilcutt» (19 jun 2003, crédito: NASA), https://images-assets.nasa.gov/image/jsc2003e41874/jsc2003e41874~orig.jpg. Se usó solo como imagen de prueba fuera del repo; no abrí las pautas de uso de medios de NASA.

**Sumadas en la segunda pasada de verificación**

96. Equality and Human Rights Commission, *Equality Act 2010 Employment Statutory Code of Practice*, 2011, ISBN 9780108509735, §16.42 (fotos), §1.12-1.13 (estatus) y §2.2 (características protegidas), https://www.equalityhumanrights.com/sites/default/files/employercode.pdf
97. Framework Committee presidido por la Equality Authority (Irlanda), *Guidelines for Employment Equality Policies in Enterprises*, §4.5, c. 2001 (el año se infiere de la fecha de maquetación), alojado por la IHREC, https://www.ihrec.ie/app/uploads/2014/11/guidelines_for_employment_equality_policies_in_enterprises.pdf
98. Acas, «Following discrimination law» (reclutamiento), https://www.acas.org.uk/recruitment/follow-discrimination-law, y «Checking if you were discriminated against» (actualizada el 2025-11-07), https://www.acas.org.uk/if-an-employer-says-you-cannot-apply-or-rejects-you-for-a-job/checking-if-you-were-discriminated. Ninguna habla de fotos en formularios.
99. EURES, «Living and working conditions: Ireland», sección «Application forms», https://eures.europa.eu/living-and-working/living-and-working-conditions-europe/living-and-working-conditions-ireland_en
100. SEPE, «CV y carta de presentación de España», ficha de 2025, pp. 2 y 4, https://www.sepe.es/SiteSepe/contenidos/personas/encontrar_empleo/encontrar_empleo_europa/pdf/2025/CV-y-CARTAS-de-PRESENTACION/2025_CV_Carta_Espa-a.pdf (que apunte a quien busca empleo en España desde otro país se infiere de la ruta y los metadatos). Versión de 2015: https://www.sepe.es/dam/jcr:4575b82a-3e51-4be7-a81a-41493bd15923/curriespana.pdf
101. werk.nl (UWV), «Profielfoto: met deze tips komt het goed», https://www.werk.nl/nl/werkhoek/profielfoto-tips, y «Cv maken», https://www.werk.nl/nl/solliciteren/cv-maken
102. France Travail, «Les démarches pour poser sa candidature en alternance», https://www.francetravail.fr/actualites/le-dossier/alternance/les-demarches-pour-poser-sa-cand.html, y «Le CV en anglais, étape par étape», https://www.francetravail.fr/candidat/vos-recherches/preparer-votre-candidature/cv-lettre-de-motivation-e-mail/le-cv-en-anglais-etape-par-etape.html. Ficha F33336 de service-public (actualizada el 2026-02-20), leída en https://code.travail.gouv.fr/fiche-service-public/curriculum-vitae-cv-candidature-a-une-offre-demploi
103. Antidiskriminierungsstelle des Bundes, «Fair in den Job! Leitfaden für diskriminierungsfreie Einstellungsverfahren», octubre de 2019, pp. 22 y 25, https://www.antidiskriminierungsstelle.de/SharedDocs/downloads/DE/publikationen/Leitfaeden/leitfaden_fair_in_den_job.pdf?__blob=publicationFile&v=3, y «Leitfaden für Arbeitgeber. Anonymisierte Bewerbungsverfahren», junio de 2014 (la URL viva da 404; copia del Internet Archive), https://web.archive.org/web/20240608120409/https://www.antidiskriminierungsstelle.de/SharedDocs/downloads/DE/publikationen/AnonymBewerbung/leitfaden_anonymisierte_bewerbungsverfahren.pdf?__blob=publicationFile&v=4
104. Suecia, Justitieombudsmannen, decisión del 2018-11-19, dnr 6822-2017, https://www.jo.se/app/uploads/resolve_pdfs/873578_6822-2017webb.pdf, y Diskrimineringslagen (2008:567), traducción del Diskrimineringsombudsmannen, https://www.do.se/choose-language/english/discrimination-act-2008567
105. Dinamarca, Forskelsbehandlingsloven, LBK nr. 399 del 05/04/2024, https://www.retsinformation.dk/eli/lta/2024/399/pdf
106. Noruega, Likestillings- og diskrimineringsloven, §30, https://lovdata.no/dokument/NL/lov/2017-06-16-51
107. Finlandia, Act on the Protection of Privacy in Working Life (759/2004), traducción oficial, https://www.finlex.fi/api/media/statute-foreign-language-translation/688410/mainPdf/main.pdf
108. Lever Help, «Understanding Resume Parsing» (2025-07-23), copia del Internet Archive, https://web.archive.org/web/20250805065307/https://help.lever.co/hc/en-us/articles/20087345054749-Understanding-Resume-Parsing; «Enabling and using the Unbiasify extension», https://web.archive.org/web/20250918094454/https://help.lever.co/hc/en-us/articles/20087291911197-Enabling-and-using-the-Unbiasify-extension; «Screening applicants using Fast Resume Review» (copia del Internet Archive del 2025-09-18); y Lever Developer Documentation, https://hire.lever.co/developer/documentation
109. Ashby Docs, «Candidate profile», https://docs.ashbyhq.com/candidate-profile; «Candidate reviews», https://docs.ashbyhq.com/candidate-reviews; índice del centro de ayuda, https://docs.ashbyhq.com/llms.txt; y API, `candidate.info`, https://developers.ashbyhq.com/reference/candidateinfo.md
110. SmartRecruiters Developers, «Parse a resume», https://developers.smartrecruiters.com/reference/candidatesresumeparse.md, y «Post an application», https://developers.smartrecruiters.com/docs/post-an-application.md; «AI at SmartRecruiters», segunda edición, enero de 2025, https://ta.smartrecruiters.com/rs/664-NIC-529/images/SmartRecruiters-AI-Whitepaper.pdf
111. iCIMS Developer Community, «Person Profile» (`profilepicture`), https://developer-community.icims.com/applications/applicant-tracking/ats-data-models/person-profile, y «Binary Files», https://developer-community.icims.com/applications/applicant-tracking/binary-files
112. DaXtra, «DaXtra Parser Integration Resource» (`-picture`, `-picture_inline`, Styler), https://cvxdemo.daxtra.com/cvx/
113. Oracle Taleo Enterprise 21B, «Candidate Management» (tope de 100 KB y parseo), https://docs.oracle.com/en/cloud/saas/taleo-enterprise/21b/otrec/candidate-management.html; Taleo Enterprise 21D, «Personal Information Masking», https://docs.oracle.com/en/cloud/saas/taleo-enterprise/21d/otcug/c-personalinformationmasking.html; Taleo Business Edition 24A, https://docs.oracle.com/en/cloud/saas/readiness/hcm/24a/tale-24a/24A-tbe-wn-f32282.htm; Oracle Recruiting, «Mask Job Application Grid View Data», https://docs.oracle.com/en/cloud/saas/talent-management/faush/mask-job-application-grid-view-data.html
114. Workable Help, artículo sobre el parseo de CVs (actualizado el 2026-07-06), https://help.workable.com/hc/en-us/articles/115012661408, y artículo sobre fotos de perfil (2026-08-27), https://help.workable.com/hc/en-us/articles/115011872207
115. Teamtailor Support, «Anonymize your candidate profiles in your hiring process», https://support.teamtailor.com/en/articles/3790111-anonymize-your-candidate-profiles-in-your-hiring-process
116. Recruitee Support, «Anonymous candidates», https://support.recruitee.com/en/articles/9207770-anonymous-candidates
117. Galarza, F. B. y Yamada, G. (2019), «Afro-descendants in Peru: Do beauty and race matter in the labor market?», *Review of Development Economics* 23(1): 211-230, https://econpapers.repec.org/RePEc:bla:rdevec:v:23:y:2019:i:1:p:211-230 (solo resumen)
118. Accenture, «What happens to a resume after you click submit» (2022-05-18), https://www.accenture.com/us-en/blogs/blogs-careers/what-happens-to-a-resume-after-you-click-submit, y versión para Argentina, https://www.accenture.com/ar-es/blogs/blogs-careers/what-happens-to-a-resume-after-you-click-submit
119. AT&T, «AI & ATS resume tips» (2025-08-20), https://life.att.jobs/ai-ats-resume-tips/
120. UnitedHealth Group, «Recruiter advice: tips to write a resume that stands out» (2025-04-01), https://www.unitedhealthgroup.com/careers/en/job-seeker-resources/blog/2025-04-01-recruiter-advice-tips-to-write-a-resume-that-stands-out.html
121. Capital One, «6 resume tips from a tech recruiter» (hoy 404; copia del Internet Archive del 2025-11-13), http://web.archive.org/web/20251113205928/https://www.capitalonecareers.com/6-resume-tips-from-a-tech-recruiter-cdev-101
122. Johnson & Johnson, «The 4 most common resume mistakes I see as a recruiter» (2018, revisada en 2024; copia del Internet Archive del 2024-09-03), http://web.archive.org/web/20240903212729/https://www.careers.jnj.com/careers/the-4-most-common-resume-mistakes-i-see-as-a-recruiter
123. Goldman Sachs, «Resume Advice», transcripción de video, https://www.goldmansachs.com/careers/materials/Resume-Advice-Transcript.pdf
124. Philips (EE.UU.), «Think you know how to write the perfect resume?» (2018-04-09), https://www.usa.philips.com/a-w/our-people/life-at-philips/articles/career-advice/think-you-know-how-to-write-the-perfect-resume.cs
125. Microsoft Careers, preguntas frecuentes sobre el uso de IA y el parseo de CVs, https://careers.microsoft.com/v2/global/en/transparency.html
126. Amazon, «Applying at Amazon: 7 tips from recruiters» (2021-01-25), https://www.aboutamazon.com/news/workplace/applying-at-amazon-7-tips-from-recruiters, y Amazon Deutschland, «Tipps von Amazon zum erfolgreichen Lebenslauf» (2022-09-07), https://www.aboutamazon.de/news/arbeiten-bei-amazon/tipps-von-amazon-zum-erfolgreichen-lebenslauf
127. Guías de CV que no mencionan la foto: Google, https://www.google.com/about/careers/applications/how-we-hire/; Meta, https://www.metacareers.com/hiring-process/; IBM, https://www.ibm.com/careers/blog/make-your-resume-stand-out-from-the-pile; Deloitte, https://www.deloitte.com/us/en/careers/join-deloitte/recruiting-tips/make-your-resume-stand-out.html; Cisco, https://blogs.cisco.com/wearecisco/5-resume-dos-and-donts-from-cisco-recruiters; Intel (Internet Archive), http://web.archive.org/web/20191019131231/https://blogs.intel.com/jobs/2015/09/resume-tips-for-students/; Intuit, https://www.intuit.com/blog/innovative-thinking/how-to-get-a-software-engineering-job/; Salesforce, https://www.salesforce.com/blog/top-tech-sales-hiring-tips-from-salesforce-recruiters/; Adobe, https://blog.adobe.com/en/publish/2023/06/08/crafting-the-perfect-resume; Northrop Grumman, https://www.northropgrumman.com/careers/resume-tips-for-veterans-transitioning-to-civilian-careers; JPMorganChase, https://www.jpmorganchase.com/careers/how-we-hire; Nvidia, https://www.nvidia.com/en-us/about-nvidia/careers/how-we-hire/; Red Hat, https://research.redhat.com/blog/2020/03/06/red-hat-internship-101-the-insiders-guide/; KPMG Canadá, https://kpmg.com/ca/en/careers/students/applying-to-kpmg.html
128. Páginas regionales de empleadores en Europa: Bosch, https://www.bosch.de/karriere/faq/; PwC Deutschland, https://jobs.pwc.de/de/de/bewerbungstipps; Deloitte Deutschland, https://job.deloitte.com/bewerbung/faq; Cisco Polonia (2021-06-24), https://gblogs.cisco.com/pl/increasing-your-chances-by-improving-your-resume/; KPMG Portugal (copia del Internet Archive del 2023-05-04), http://web.archive.org/web/20230504003111/https://kpmg.com/pt/en/home/careers/graduates/cv.html
129. Santander, «10 keys to an outstanding CV» (2021-11-29, actualizada el 2026-03-20; página corporativa, no de carreras), https://www.santander.com/en/stories/10-keys-to-an-outstanding-cv
130. INADI, «Recomendación General N.º 6 contra la discriminación en la oferta de empleos» (2009), §1.25 y recomendaciones VII, VIII y XII; sitio retirado, copia del Internet Archive del 2011-02-06, https://web.archive.org/web/20110206135345/http://www.inadi.gob.ar:80/uploads/recomendaciones/rec_gral_empleo.pdf
131. Educ.ar, «Cómo elaborar un curriculum vitae», https://www.educ.ar/recursos/156804/como-elaborar-un-curriculum-vitae; UNCuyo, Portal de Empleo, «Cómo hacer un CV» (2012), https://www.uncuyo.edu.ar/portalempleo/upload/como-hacer-un-cv.pdf; «Talleres TI: herramientas para la búsqueda de empleo» (alojado en argentina.gob.ar, hoy 404; el documento no nombra organismo), https://web.archive.org/web/20241103100955/https://www.argentina.gob.ar/sites/default/files/manual_tti_herramientas_para_la_busqueda_de_empleo.pdf
132. Dirección del Trabajo (Chile), Código del Trabajo, edición actualizada al 2 de noviembre de 2026, art. 2, https://www.dt.gob.cl/legislacion/1624/articles-95516_recurso_1.pdf
133. Senado de Chile, tramitación del boletín 14.900-13, https://tramitacion.senado.cl/wspublico/tramitacion.php?boletin=14900
134. México, Ley Federal del Trabajo, art. 133, texto con última reforma del 30 de septiembre de 2024, Orden Jurídico Nacional, http://www.ordenjuridico.gob.mx/Documentos/Federal/pdf/wo9059.pdf
135. Perú, Ley 26.772 (El Peruano, 17/04/1997), https://www.leyes.congreso.gob.pe/Documentos/Leyes/26772.pdf; reglamento D.S. 002-98-TR en copia no oficial de FAOLEX, https://faolex.fao.org/docs/pdf/per201915.pdf
136. Prefeitura de São Paulo, «Como preparar um currículo» (2009), https://prefeitura.sp.gov.br/web/desenvolvimento/dicas/preparar_um_curriculo; Prefeitura de Londrina, «Conquistando minha vaga», https://repositorio.londrina.pr.gov.br/index.php/menu-trabalho/26930-prefeitura-de-londrina-guia-completo-da-empregabilidade-smter/file
137. Argentina, Ley 27.802 de Modernización Laboral (B.O. 06/03/2026), https://www.boletinoficial.gob.ar/pdf/aviso/primera/339128/20260306; regla de caducidad de proyectos, Ley 13.640 (texto según Ley 23.821), https://servicios.infoleg.gob.ar/infolegInternet/anexos/0-4999/222/norma.htm
138. CABA, Digesto Jurídico consolidado por la Ley 6.764 (2024), anexo con la Ley 6.471, https://documentosboletinoficial.buenosaires.gob.ar/publico/PL-LEY-LCABA-LCBA-6764-24-ANX-11.pdf
139. Greenhouse Support, «MyGreenhouse FAQ for Candidates» (actualizada el 2026-11-02), https://support.greenhouse.io/hc/en-us/articles/43418495049499-MyGreenhouse-FAQ-for-Candidates
