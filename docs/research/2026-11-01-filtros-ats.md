# Qué filtran realmente los ATS (2025-2026) y qué rompe el parsing de un CV

Fecha de investigación: 2026-11-01. Alcance: documentación oficial de ATS (Greenhouse, Lever, Workday/HiredScore, Ashby, SmartRecruiters, iCIMS, Oracle Taleo/ORC, LinkedIn, Indeed), de parsers (Textkernel, Daxtra, RChilli, Affinda), regulación (NYC LL144, EU AI Act, Argentina) y rastreo del mito del "75%". Lo que no pude verificar contra una fuente primaria está marcado como **sin verificar**. Teamtailor y BambooHR: no encontré documentación oficial sobre reglas de descarte automático; quedan **sin verificar**.

## 1. Resumen en 5 líneas

1. Ningún ATS consultado documenta un rechazo automático basado en el texto del CV: todas las reglas de auto-rechazo (Greenhouse, Ashby, SmartRecruiters, Oracle, iCIMS, Workday, LinkedIn, Indeed) se disparan por respuestas a preguntas del formulario (knockouts), no por el currículum [1][2][16][20][21][22][23][24][27][15].
2. El filtro real sobre el CV lo hace el recruiter con búsqueda de palabras clave/booleana sobre el texto parseado, y en Greenhouse la coincidencia es exacta ("must exactly match") [3][4].
3. Sí existe ranking automático oficial: Workday HiredScore (notas A-D y, desde agosto 2026, evaluación por LLM de cada requisito contra el CV parseado), Greenhouse Talent Matching (categorías Strong/Good/Partial/Limited), Ashby (% de criterios cumplidos), Eightfold (0-5) y LinkedIn Hiring Assistant; todos dicen no rechazar, pero ordenan a quién se mira primero [12][13][5][17][29][25].
4. El parsing se rompe por cosas concretas y documentadas: PDF-imagen, archivo >2,5 MB (Greenhouse), contacto en encabezado/pie/cuadro de texto, tablas, columnas con mal orden de lectura, secciones sin títulos estándar, fechas inconsistentes, gráficos para skills [10][35][32][38].
5. El "75% de los CVs nunca los ve un humano" se remonta a una afirmación comercial de Preptel (2012) sin metodología publicada; la única fuente primaria de 2012 que encontré con el fundador de Preptel no contiene esa cifra [53][54][55]. El dato sólido que existe es otro: >90% de los empleadores que usan un RMS lo usan para hacer un primer corte o rankear (HBS, 2021) [49].

## 2. Qué filtran los ATS realmente

| Filtro | Quién lo aplica | Cómo funciona | Fuente |
|---|---|---|---|
| Preguntas knockout (autorización de trabajo, ubicación, licencias, años de experiencia declarados, etc.) | Sistema, con regla configurada por el empleador | Greenhouse: reglas Auto-Reject sobre preguntas Sí/No, single-select y multi-select del job post; hasta 5 preguntas con AND; sólo planes Plus/Pro. Ashby: condiciones sobre preguntas del formulario (Equals, Contains, Similar to…), sólo al enviar la postulación, con email de rechazo diferible en días hábiles. SmartRecruiters: preguntas Sí/No y desplegables marcadas knock-out rechazan al enviar, motivo por defecto "Did not meet screening requirements", email con demora de 1 h / 2 d / 5 d. Oracle ORC/Taleo: "disqualification questions" con puntaje negativo descalifican automáticamente. iCIMS: casilla "DNQ" por respuesta. Workday: datos de cuestionario en "condition rules" para "automatically decline ineligible candidates". LinkedIn: preguntas "Must-have" con archivado automático opcional. Indeed: respuestas que no cumplen una pregunta requerida mandan al postulante a la pestaña "Rejected" (el empleador puede recuperarlo). | [1][2][16][20][21][22][23][15][24][27] |
| Palabras clave / búsqueda booleana sobre el CV | Recruiter (manual) | Greenhouse: Full Text Search con AND/OR/NOT, comillas, paréntesis y comodín `*`; busca en "resumes, notes, or scorecards"; las comillas tipográficas rompen la búsqueda. Talent Filtering: "the keyword from your search must exactly match the keyword in the application"; palabras requeridas = AND, preferidas = OR; busca "the full text of resumes and internal notes". | [3][4] |
| Match de calificaciones del aviso contra el CV (ranking) | Sistema (ordena), recruiter decide | Workday HiredScore: nota A-D según "how well their resumes match the skills and qualifications specified in the job description"; A = todas las básicas + la mayoría de las preferidas; C/D = no cumple básicas. Desde el release del 5-7 ago 2026, un LLM evalúa cada requisito "screenable" contra el CV parseado y muestra una vista Fit & Gap con explicaciones (opt-in). Greenhouse Talent Matching: calibración de 4-6 skills ponderadas + años de experiencia, industria y títulos opcionales; extrae "skills, job titles, years of experience, start/end dates of employment, and company names"; no usa nombre ni contacto; no usa datos del formulario; "does not automatically advance or reject candidates". Ashby: cada criterio -> Meets / Does not meet / undecided, columna "AI Job Criteria Met Percentage" ordenable; sin auto-rechazo. Eightfold: score 0-5 por par candidato-puesto, "rank-list". | [12][13][5][6][17][18][29] |
| Match de skills (Workday nativo) | Sistema | Candidate Skills Match compara skills del CV/postulación con las de la requisición vía Skills Cloud; valores Strong/Good/Fair/Low/Pending/Unable to Score; da más peso a required skills; **devuelve Low o Unable to Score si la postulación o la requisición están en otro idioma que inglés**; no considera recencia ni años totales; Workday anunció que lo retirará. | [14] |
| Filtros configurados en el RMS: brechas laborales, título universitario | Sistema, con criterio del empleador | HBS/Accenture (encuesta a 2.275 ejecutivos en EE.UU., UK y Alemania y 8.720 "hidden workers"): >90% de los empleadores con RMS "relied on it to make a first cut or rank"; ejemplos de filtros: "exclude candidates without college degrees" y rankear negativamente a quienes tienen un período de 6 meses sin empleo; Fuller: "Half the companies in the United States have a filter to exclude applicants" con brechas >6 meses. 88% dijo que candidatos calificados de alta especialización quedan afuera por no coincidir con los criterios exactos (dato citado por HR Dive; no accedí al PDF del informe). | [49][50][51] |
| Campos obligatorios del formulario / CV ilegible | Sistema | Greenhouse: si el parse falla, el CV queda sólo como adjunto y los campos deben cargarse a mano; parse parcial autocompleta mal. Roche: el candidato debe revisar los campos prellenados. | [10][37] |
| Sourcing proactivo (no aplica a quien ya postuló) | Sistema + recruiter | LinkedIn Hiring Assistant: "evaluates candidates' profiles to access how well they align with the role's qualifications"; "No applicant stage movements or disposition actions will be automated" salvo que el cliente lo active. Indeed Smart Sourcing prioriza perfiles activos en los últimos 30 días; es herramienta de sourcing. | [25][26][28] |

Cuota de mercado útil para priorizar: Workday >40% del Fortune 500 (2026) y SuccessFactors 12%; en la base general de Jobscan (13.130 empresas): Greenhouse 19%, Workday 17,5%, Lever 15,6%, iCIMS 14,4% (datos del proveedor, no independientes) [52].

## 3. Qué rompe el parsing de un CV

| Problema | Efecto documentado | Fuente |
|---|---|---|
| Archivo >2,5 MB (p. ej., por imágenes de alta calidad) | Greenhouse: "can't parse resumes larger than 2.5MB" aunque acepta subir hasta 100 MB (.doc, .docx, .pdf, .rtf, .txt). | [9][10] |
| CV subido como imagen / PDF escaneado | Greenhouse lo lista como causa de parse fallido; RChilli: evitar escaneados (dependen de OCR de terceros); en Textkernel el OCR es un add-on, no parte del motor base. | [10][35][33] |
| Nombre y contacto en encabezado, pie o cuadro de texto | Greenhouse: causa de parse fallido. RChilli: los parsers saltean header/footer en .doc/.docx. Roche: "Information in the header and footer sometimes gets dropped by the ATS completely". | [10][35][37] |
| Tablas y cuadros de texto | Greenhouse: "Complex resumes with tables, headers, and footers". RChilli: información paralela en tablas no se parsea bien. Roche: evitar ambos. | [10][35][37] |
| Columnas / barra lateral | Greenhouse: "Resumes that have a columned layout". Textkernel: el render top-down/left-to-right mezcla columnas; ~10-15% de los CVs usan columnas; con su clasificador pasaron de 62% a 90% de CVs bien renderizados (es decir, aún falla ~10%). Prueba de Resumap (36 layouts × Zoho, Workable, Textkernel): "The column count didn't predict the outcome; the emission order did"; una barra lateral intercalada con la columna principal rompe la segmentación de empleos. | [10][32][38] |
| Secciones sin títulos estándar o formatos distintos por sección | Greenhouse: "Resumes without clear sections and differing formats throughout each section". RChilli: títulos inusuales o combinados ("Awards, Training") no se reconocen; no anidar títulos dentro de una sección. Roche: usar Education / Work Experience / Technical Skills. | [10][35][37] |
| Fechas incompletas o inconsistentes; rango partido en dos líneas | RChilli: un año suelto no vale como período; rango en una sola línea; mismo formato en todo el CV. | [35] |
| Entrada de empleo sin título o sin empresa identificable | Greenhouse: "Resumes with incomplete job titles"; "Company names that don't include identifying words such as Inc., Co., LTD, or LLC". RChilli: título + empresa + fechas en la misma línea, misma estructura en cada empleo. | [10][35] |
| Gráficos, fotos, word art, barras de skills, íconos | Greenhouse: causa de parse fallido. Roche: evitar logos, imágenes, gráficos; skills en gráficos no tienen texto. RChilli: nombre/contacto dentro de una imagen no se extrae. | [10][37][35] |
| Letras espaciadas ("D E S A R R O L L A D O R"), caracteres no reconocidos | Greenhouse: "A resume with spaces between the letters"; "characters that aren't recognized by our text parsing technology". Resumap: Workable leyó "M.Eng" como "N.Eng" (glifo). | [10][11][38] |
| Contacto ausente o duplicado | Textkernel Resume Quality: código 441 "Neither an email address nor a phone number was found" (fatal); 211 sin email; 132/133 múltiples emails/teléfonos. | [31] |
| Sección de referencias | Textkernel código 111: "A references section was found. Resumes don't need one". | [31] |
| Palabras clave hipervinculadas, fuentes raras, errores de ortografía | Roche: no hipervincular títulos/logros; fuentes que requieren descarga pueden parsear mal; errores de ortografía hacen fallar el keyword matching. (Guía de empleador, no de parser.) | [37] |
| PDF vs DOCX | Lever acepta Word/.docx, PDF, RTF, WordPerfect, HTML y ODF (página oficial; renderiza del lado cliente, texto tomado del fragmento indexado). Textkernel y Workday Skills Match aceptan PDF y DOCX. RChilli: los problemas de columnas/basura se dan "sólo en PDF"; Roche recomienda .docx. Conclusión: PDF con capa de texto es seguro; el riesgo es el layout, no la extensión. | [19][30][14][35][37] |
| Idioma | Workday Candidate Skills Match no puntúa si el CV no está en inglés; Textkernel parsea en 29 idiomas. | [14][30][33] |

Textkernel advierte que su salida "Resume Quality" no indica fallo del parser y que no debe mostrarse a candidatos sin un flujo de mejora bien diseñado; es justamente el flujo que Apply Lane construiría [31].

### Títulos de sección estándar (agregado el 2026-12-24, T12, #28)

Ninguna fuente publica una lista cerrada de títulos. Lo que documentan:

- Textkernel, código 151 de Resume Quality: cada sección tiene que llevar un encabezado claro y de uso común; el 325 es una sección sin encabezado [31].
- Los tipos de sección que reconoce Textkernel: experiencia, educación, skills, resumen, objetivo, idiomas, certificaciones, licencias, cursos, publicaciones (artículos, libros, papers), charlas, patentes, asociaciones profesionales, intereses y referencias, entre otros [57].
- RChilli: un encabezado que junta temas («Professional affiliations, community service, awards, training») no se reconoce, y uno inusual tampoco [35]. De ahí sale también el voluntariado, que Textkernel no lista. Las actividades extracurriculares y la investigación no las lista ninguna: son criterio propio.

**Criterio propio:** qué palabras cuentan como título de cada tema, en español y en inglés (`back/src/analysis/section-titles.ts`). Un título que falta en la lista se marca como «no es habitual»: si aparece uno que sí lo es, se agrega ahí. «Perfil y objetivo» pasa como un solo tema, aunque Textkernel los reconozca por separado: los dos van arriba del CV y dicen lo mismo en pocas líneas (provisorio, a confirmar por el equipo).

### Qué sostiene cada fuente que muestra el análisis (abiertas el 2026-12-24, T12, #28)

Son las de `front/src/analysis/sources.ts`. Al cambiar una fila del análisis, su fuente tiene que seguir diciendo lo mismo.

| Fila | Fuente | Qué dice |
|---|---|---|
| Email y teléfono | Textkernel, códigos 132, 133, 211, 212 y 441 [31] | Tiene que haber uno de cada uno, y uno solo. |
| Títulos de sección | Textkernel, mensaje del 151 [31]; RChilli [35] | «Every section should have a clear, unambiguous, commonly-used header»; «Never combine several topics or sections», «Unusual heading». |
| Datos de cada puesto | Textkernel, 221, 222, 224 y 225 [31]; RChilli [35] | Puestos sin título, empresa, inicio o fin; «Improper or incomplete date formatted», con «2011» como ejemplo. |
| Caracteres del texto | Greenhouse [10] y [11] | «A resume with spaces between the letters»; «characters that aren't recognized by our text parsing technology». |
| Referencias | Textkernel, 111 [31] | «A resume does not need to include a references section». |
| Texto seleccionable | Greenhouse [10]; RChilli [35] | «uploaded as an image»; un escaneado depende de un OCR de terceros. |
| Peso del archivo | Greenhouse [10] | «can't parse resumes larger than 2.5MB». |
| Lugar del contacto | Greenhouse [10]; RChilli [35]; Roche [37] | En encabezado, pie o cuadro de texto se puede perder. |
| Una sola columna | Greenhouse [10]; Textkernel [32] | «Resumes that have a columned layout»; las columnas mezclan el orden del texto. |
| Formato de las fechas | RChilli [35] | El rango en un solo renglón. |
| Sin gráficos | Greenhouse [10]; Roche [37] | «graphics, photos, or word art»; «Graphics, graphs, or other visuals». |
| Años de experiencia | Greenhouse [6] | Los extrae del CV, junto con las fechas de cada puesto. |
| Brechas | Harvard Gazette [50] | Cerca de la mitad de las empresas de EE.UU. filtra una brecha de más de seis meses, según un coautor del informe. |
| Idioma | Workday [14] | Con el CV o la búsqueda en otro idioma que el inglés, el puntaje es bajo o no se calcula. |

Greenhouse [10] habla de «incomplete job titles» y «clear sections», pero no de fechas que faltan ni de títulos de sección habituales: por eso no figura en esas dos filas.

## 4. Ranking e IA en ATS: qué existe oficialmente

- **Workday HiredScore**: notas A-D en Spotlight; A exige todas las calificaciones básicas, la mayoría de las preferidas y un promedio de match sobre un umbral [12]. Release 2026-08: evaluación LLM de cada requisito contra experiencia, educación, skills, idiomas, certificaciones y resumen parseados; vista Fit & Gap con explicaciones; opt-in por cliente [13]. Pfizer publicó un resumen de auditoría de sesgo de "HiredScore Grade system" bajo LL144 (mayo 2026); no pude leer el PDF [56].
- **Workday Candidate Skills Match**: ML sobre Skills Cloud; sólo inglés; en vías de retiro [14].
- **Greenhouse**: "Greenhouse never uses AI to rate candidates or auto-reject applications" (ene 2025) [8]; sin embargo Talent Matching (add-on Real Talent) sí produce match categories y "match scores" a partir de skills, títulos, años, fechas y empresas, con embeddings para sinónimos ("web developer" ≈ "software developer"), auditorías de sesgo por WardenAI y opt-out del candidato si el cliente lo habilita [5][6][7]. Keyword suggestions genera términos de búsqueda desde el aviso [7].
- **Ashby**: AI-Assisted Application Review evalúa criterios definidos por el empleador (Meets/Does not meet/undecided) con razonamiento visible; sin score global salvo "% criterios cumplidos"; disponible en todos los planes; aviso legal de procesamiento automatizado y opt-out configurables [17][18].
- **Eightfold**: match score 0-5 por par candidato-puesto, usado como rank-list; inputs: títulos, experiencia, educación, skills y texto del aviso vs CV/postulación/ATS/HRIS; explica relevancia de skills, experiencia y título [29].
- **LinkedIn**: Hiring Assistant evalúa perfiles (y CVs del ATS en RSC+) contra calificaciones; "does not make autonomous or automatic decisions"; revisiones de equidad por modelo; no usa nombre, edad ni identidad de género [25][26].
- **Indeed**: en el flujo de postulación documenta sólo ordenamiento por preguntas requeridas/preferidas; Smart Sourcing es matching para sourcing [27][28].

**Regulación que toca esto.** NYC Local Law 144: prohíbe usar un AEDT sin auditoría de sesgo independiente del último año (tasas de selección e impact ratios por sexo, raza/etnia e intersección), con resumen público y aviso a candidatos residentes en NYC con 10 días hábiles de anticipación; vigente desde el 5 de julio de 2023 [39][40]. La auditoría del Contralor del Estado de NY (2 dic 2025) calificó el sistema de aplicación de DCWP como "ineffective"; DCWP aceptó la mayoría de las recomendaciones (no pude abrir el informe; cita tomada de los fragmentos indexados de osc.ny.gov) [41]. EU AI Act: Anexo III 4(a) clasifica como alto riesgo los sistemas "to analyse and filter job applications, and to evaluate candidates" [44][43]; según la Comisión, las obligaciones para Anexo III se postergaron al 2 de diciembre de 2027 por el AI Omnibus (en vigor 27 jul 2026) [42]. Argentina: no hay ley específica; Ley 25.326 art. 20 sólo veda que decisiones judiciales o actos administrativos se funden únicamente en tratamiento automatizado que perfile a la persona [45]; Ley 23.592 cubre actos discriminatorios por raza, religión, nacionalidad, ideología, opinión política o gremial, sexo, posición económica, condición social o caracteres físicos [46]; la AAIP creó por Res. 161/2023 un programa de transparencia y datos personales en IA, con guía preliminar 2024 no vinculante [47]; hay proyectos (p. ej., 3540-D-2025, transparencia algorítmica y revisión humana) sin sanción [48].

## 5. Mitos con evidencia en contra

1. **"El 75% de los CVs son rechazados por el ATS antes de que los vea un humano."** El rastreo disponible lo atribuye a Preptel, un servicio de optimización de CVs que cerró en 2013; HiringThing lo ubica vía un artículo de CNBC (2019) que cita a Preptel, y la consultora Christine Assaf no encontró "study, survey, or context" [53][54]. La entrevista de CIO (29 feb 2012) al fundador de Preptel, Jon Ciampi, incluye otras cifras del proveedor (90% de precisión en keywords, 50% de entrevistas) pero ninguna sobre "75% nunca vistos" [55]. Origen exacto en prensa (WSJ ene 2012 se cita a menudo): **sin verificar**. El contra-dato "92% de recruiters confirman que el ATS no auto-rechaza" proviene de un comunicado de un proveedor que no pude abrir: **sin verificar**, no usar.
2. **"El ATS te rechaza solo por el CV."** Todas las reglas de auto-rechazo documentadas operan sobre respuestas del formulario [1][2][16][20][21][22][23][24][27][15]. Greenhouse declara que su IA no califica ni rechaza [8]; Ashby: "No scoring or ranking is involved. No decisions are made for me" [18]; LinkedIn: sin movimientos de etapa automáticos por defecto [25]. Lo que sí pasa: ranking (HiredScore, Eightfold, Talent Matching) + búsqueda exacta de keywords + atención finita del recruiter; HBS muestra que >90% de los usuarios de RMS lo usan para el primer corte [49]. El efecto práctico es parecido a un filtro, pero el mecanismo es otro y se ataca distinto (keywords exactas, requisitos explícitos, knockouts).
3. **"Hay un puntaje ATS universal."** Cada producto puntúa distinto (A-D, 0-5, Strong/Good/Partial/Limited, % de criterios) y sobre criterios que configura cada empleador [12][29][5][17]. Resumap: "'ATS-friendly' is not one property. It's a per-parser, per-field property" [38]. Un "score ATS" de terceros no es el del empleador.
4. **"Dos columnas = rechazo seguro" / "PDF no se lee".** Textkernel detecta columnas (90% bien renderizados) y la prueba independiente muestra layouts de dos columnas con 22/22 campos correctos; el problema es el orden de emisión del texto [32][38]. PDF es formato aceptado por Greenhouse, Lever, Textkernel y Workday [9][19][30][14]. El riesgo real: PDF-imagen, columnas intercaladas y contacto en header [10].
5. **"La ortografía y los sinónimos no importan porque la IA entiende."** En Greenhouse Talent Filtering la coincidencia es exacta [4]; Talent Matching usa embeddings para sinónimos, pero sólo si el cliente paga el add-on [5][6]. Hay que cubrir el término literal del aviso.

## 6. Implicancias para el análisis ATS de Apply Lane

Checks **verificables con fuente** (implementar primero):

1. Archivo: PDF o DOCX con capa de texto; rechazar PDF-imagen; advertir si pesa >2,5 MB o contiene imágenes grandes [9][10][35].
2. Contacto (email + teléfono) presente, único, en el cuerpo del documento, no en header/footer/cuadro de texto ni dentro de una imagen [10][31][35][37].
3. Detectar tablas, cuadros de texto y columnas; si hay columnas, verificar que el orden de lectura del texto extraído no intercale secciones (simular extracción y comparar con la secuencia esperada) [10][32][38].
4. Títulos de sección estándar y reconocibles (Experience/Experiencia, Education/Educación, Skills), sin títulos combinados ni anidados; formato homogéneo entre entradas [10][35][37].
5. Cada empleo con título, empresa y rango de fechas completo en una línea, mismo formato de fecha en todo el CV; alertar años sueltos o rangos partidos [10][35].
6. Sin gráficos, fotos, barras de skills, íconos ni word art portando información; sin letras espaciadas ni caracteres exóticos (viñetas raras, emojis) [10][11][37].
7. Sin sección de referencias; número de empleos razonable (<30) [31].
8. Cobertura de keywords del aviso con coincidencia literal (términos requeridos = AND, preferidos = OR), ortografía exacta, skills como texto plano [3][4][37].
9. Requisitos "básicos" y "preferidos" del aviso mapeados explícitamente a líneas del CV (lógica de HiredScore y Ashby); mostrar cuáles no aparecen (Fit & Gap propio) [12][13][17].
10. Años de experiencia y fechas computables a partir de las entradas (lo extraen Talent Matching y Eightfold); señalar brechas >6 meses porque son un filtro configurado por cerca de la mitad de los empleadores en EE.UU., y la ausencia de título universitario como riesgo en empleadores que filtran por grado [6][29][49][50].
11. Idioma: para búsquedas en inglés/remotas, CV en inglés (Workday Skills Match no puntúa otros idiomas; búsqueda por keywords exige el término tal cual) [14][4].
12. Coaching de knockouts separado del CV: autorización de trabajo, ubicación/huso horario, salario, años declarados; responder con honestidad y consistencia con el CV, porque son la única vía documentada de rechazo automático [1][2][16][20][24][27].

**Heurísticas razonables** (sin fuente que las valide directamente; marcar así en el producto):

13. Incluir sigla y forma expandida de tecnologías (p. ej., "K8s (Kubernetes)") para cubrir búsquedas exactas distintas.
14. En CVs argentinos para empleadores de EE.UU., omitir foto, DNI, fecha de nacimiento y estado civil (RChilli desaconseja datos personales; Roche desaconseja foto en EE.UU.; Greenhouse ofrece anonimización) [35][37][7].
15. Identificar empresas con sufijo o contexto ("S.A.", "SRL", "startup de fintech") por analogía con la regla de Greenhouse sobre "Inc./LLC" [10].
16. Preferir una columna; si se usa barra lateral, colocarla después del contenido principal en el orden del texto [38].
17. No ofrecer un "puntaje ATS" único; reportar hallazgos por categoría (parseo, keywords, requisitos, knockouts), siguiendo la advertencia de Textkernel sobre mostrar diagnósticos sin contexto [31][38].

## 7. Fuentes (consultadas el 2026-11-01)

1. Greenhouse Support, "Application rules overview", https://support.greenhouse.io/hc/en-us/articles/203105595-Application-rules-overview
2. Greenhouse Support, "Auto-reject", https://support.greenhouse.io/hc/en-us/articles/360000653472-Auto-reject
3. Greenhouse Support, "Search candidates using Boolean queries", https://support.greenhouse.io/hc/en-us/articles/202360199-Search-candidates-using-Boolean-queries
4. Greenhouse Support, "Talent Filtering keyword search", https://support.greenhouse.io/hc/en-us/articles/27104809835291
5. Greenhouse Support, "Talent Matching", https://support.greenhouse.io/hc/en-us/articles/41396009937307-Talent-Matching
6. Greenhouse Support, "Talent Matching – Data Processing FAQ", https://support.greenhouse.io/hc/en-us/articles/41131616864283-Talent-Matching-Data-Processing-FAQ
7. Greenhouse Support, "Greenhouse AI features", https://support.greenhouse.io/hc/en-us/articles/33043749845403-Greenhouse-AI-features
8. Greenhouse (my.greenhouse.com), "How does Greenhouse use AI? Here's everything candidates need to know", 8 ene 2025, https://my.greenhouse.com/blogs/how-does-greenhouse-use-ai-heres-everything-candidates-need-to-know
9. Greenhouse Support, "Supported formats for resumes, cover letters and other candidate uploads", https://support.greenhouse.io/hc/en-us/articles/360052218132
10. Greenhouse Support, "Unsuccessful resume parse", https://support.greenhouse.io/hc/en-us/articles/200989175-Unsuccessful-resume-parse
11. Greenhouse Support, "Why didn't the candidate's resume import correctly?", https://support.greenhouse.io/hc/en-us/articles/200721684-Why-didn-t-the-candidate-s-resume-import-correctly
12. Workday Documentation, HiredScore, "Reference: Candidate Grades", https://doc.workday.com/hiredscore/en-us/workday-hiredscore/recruiter-productivity-/reference--candidate-grades.html
13. Workday Documentation, HiredScore Release Notes, 5 ago 2026, https://doc.workday.com/hiredscore/en-us/workday-hiredscore/hiredscore-release-notes/2026/august/wednesday--5th-august.html.html
14. Workday Administrator Guide, "Candidate Skills Match", https://doc.workday.com/admin-guide/en-us/human-capital-management/recruiting/candidates/candidate-skills-match/bmj1604095304483.html
15. Workday Administrator Guide, "Review the Responses to a Questionnaire", https://doc.workday.com/admin-guide/en-us/manage-workday/business-processes/questionnaires/questionnaire-video-examples/collect-information-from-job-applicants/review-the-responses-to-a-questionnaire.html
16. Ashby Docs, "Auto Reject Applications", https://docs.ashbyhq.com/auto-reject-applications
17. Ashby Docs, "AI-Assisted Application Review", https://docs.ashbyhq.com/ai-assisted-application-review
18. Ashby Blog, "Reviewing 1500 resumes in 6 hours with AI-Assisted Application Review", 10 sep 2024, https://www.ashbyhq.com/blog/recruiting/ai-assisted-application-review-in-practice
19. Lever Help Center, "Understanding Resume Parsing" (la página renderiza del lado cliente; lista de formatos tomada del fragmento indexado de la página oficial), https://help.lever.co/hc/en-us/articles/20087345054749
20. SAP Learning (SmartRecruiters for SAP SuccessFactors Academy), "Creating Rejection Screening Questions", https://learning.sap.com/courses/smartrecruiters-for-sap-successfactors-academy/creating-rejection-screening-questions_ed2425b9-fd44-4e3d-ab8b-e96adca1c225
21. Oracle Recruiting Cloud, "Guidelines for Scoring Questions", https://docs.oracle.com/en/cloud/saas/talent-management/faimh/guidelines-for-scoring-questions.html
22. Oracle Taleo Enterprise 23C, "Create Disqualification Question in Library", https://docs.oracle.com/en/cloud/saas/taleo-enterprise/23c/otfru/t-createdusqualificationquestioninlibrary.html
23. iCIMS Knowledge Base, "Adding a Question to the Screening Questions Library" (acceso directo devolvió 401; contenido tomado del fragmento indexado), https://community.icims.com/articles/Knowledge/Adding-a-Question-to-the-Screening-Questions-Library
24. LinkedIn Help, "Add screening questions to your job post", https://www.linkedin.com/help/linkedin/answer/a519651
25. LinkedIn, "AI Transparency in Hiring Solutions", https://business.linkedin.com/hire/ai-transparency/hire
26. LinkedIn, "Meet Hiring Assistant", https://business.linkedin.com/hire/hiring-assistant
27. Indeed for Employers, "Assess Applicant Qualifications with Screener Questions on Indeed", https://www.indeed.com/hire/resources/howtohub/how-to-use-screener-questions-on-indeed?hl=en
28. Indeed Newsroom, "Indeed launches AI-powered Smart Sourcing…", 2 abr 2024, https://www.indeed.com/news/releases/indeed-launches-ai-powered-smart-sourcing-to-make-hiring-faster-by-matching-and-connecting-people-with-relevant-jobs
29. Eightfold AI, "Eightfold Matching Model", https://eightfold.ai/?p=9853
30. Textkernel Developer Docs, Resume Parser v9 "Specs", https://developer.textkernel.com/tx-platform/v9/resume-parser/overview/specs/
31. Textkernel Developer Docs, Resume Parser v10 "Parser output" (sección Resume Quality), https://developer.textkernel.com/tx-platform/v10/resume-parser/overview/parser-output
32. Textkernel Blog, "Improving extraction from column resumes", https://textkernel.com/learn-support/blog/improving-extraction-from-column-resumes
33. Textkernel, página de producto "Parser", https://www.textkernel.com/products-solutions/parser/
34. Daxtra, "The Ultimate Guide to CV/Resume Parsing", https://info.daxtra.com/the-ultimate-guide-to-cv-resume-parsing
35. RChilli, "Tips for Creating Electronic Resumes", https://www.rchilli.com/tips-for-creating-electronics-resumes (el artículo equivalente del help center devolvió 403)
36. Affinda Docs, "NextGen Resume Parser Product Guide" (lista de formatos tomada del fragmento indexado), https://docs.affinda.com/page/resume-parser-product-guide
37. Roche Careers, "Resume Parsing FAQ", https://careers.roche.com/global/en/resume-parsing-faq
38. Resumap (DEV Community), "We ran the same resume through 4 real ATS parsers in 36 layouts" (fuente secundaria, prueba empírica), https://dev.to/resumap/we-ran-the-same-resume-through-4-real-ats-parsers-in-36-layouts-same-text-different-parses-3mfc
39. NYC Department of Consumer and Worker Protection, "Automated Employment Decision Tools (AEDT)", https://www.nyc.gov/site/dca/about/automated-employment-decision-tools.page
40. NYC DCWP, "Automated Employment Decision Tools: Frequently Asked Questions", https://www.nyc.gov/site/dca/businesses/faq-automated-employment-decision-tools.page
41. Office of the New York State Comptroller, Audit 2024-N-6 "Enforcement of Local Law 144 – Automated Employment Decision Tools", 2 dic 2025 (página y PDF devolvieron 403; hallazgos tomados de fragmentos indexados de osc.ny.gov), https://www.osc.ny.gov/state-agencies/audits/2025/12/02/enforcement-local-law-144-automated-employment-decision-tools
42. European Commission, "AI Act – Regulatory framework on AI" (actualizada 19 oct 2026), https://digital-strategy.ec.europa.eu/en/policies/regulatory-framework-ai
43. European Commission, AI Act Service Desk, "Employment", https://ai-act-service-desk.ec.europa.eu/en/node/464
44. Texto del Anexo III del Reglamento (UE) 2024/1689 (espejo no oficial del texto legal), https://artificialintelligenceact.eu/annex/3/
45. Ley 25.326 de Protección de los Datos Personales, InfoLEG, http://servicios.infoleg.gob.ar/infolegInternet/anexos/60000-64999/64790/norma.htm
46. Ley 23.592 (actos discriminatorios), InfoLEG, http://servicios.infoleg.gob.ar/infolegInternet/anexos/20000-24999/20465/texact.htm
47. AAIP, Resolución 161/2023, Boletín Oficial 4 sep 2023, https://www.boletinoficial.gob.ar/detalleAviso/primera/293363/20230904
48. HCDN, Proyecto 3540-D-2025 (modificación Ley 25.326, transparencia algorítmica) (contenido tomado del fragmento indexado), https://www4.hcdn.gob.ar/dependencias/dsecretaria/Periodo2025/PDF2025/TP2025/3540-D-2025.pdf
49. HBS Working Knowledge, "How to Tap the Talent Automated HR Platforms Miss", 5 nov 2021, https://www.library.hbs.edu/working-knowledge/how-to-tap-the-talent-automated-hr-platforms-miss
50. Harvard Gazette, "New study says 'hidden workers' are being excluded", 15 sep 2021, https://news.harvard.edu/gazette/story/2021/09/new-study-says-hidden-workers-are-being-excluded/
51. HR Dive, "Report: Applicant tracking systems may exclude whole segments of candidates", 15 sep 2021 (secundaria, cita el informe HBS/Accenture), https://www.hrdive.com/news/report-applicant-tracking-systems-may-exclude-whole-segments-of-candidates/606614/
52. Jobscan, "Fortune 500 companies' use of applicant tracking systems", 20 ago 2026 (datos del proveedor), https://www.jobscan.co/blog/fortune-500-use-applicant-tracking-systems/
53. HiringThing, "Applicant Tracking System Myths", 10 ene 2022 (modificado 2026; proveedor de ATS), https://www.hiringthing.com/blog/applicant-tracking-system-myths
54. The Interview Guys, "The ATS Resume Rejection Myth" (secundaria), https://blog.theinterviewguys.com/?p=1967
55. CIO, Meridith Levinson, "New Job Search Service Helps Job Seekers Penetrate Applicant Tracking Systems", 29 feb 2012, https://www.cio.com/article/284417/careers-staffing-new-job-search-service-helps-job-seekers-penetrate-applicant-tracking-systems.html
56. Pfizer, "Bias Audit Summary of the HiredScore Grade System", may 2026 (PDF no legible en esta sesión; sólo fragmento indexado), https://cdn.pfizer.com/pfizercom/2026-05/Pfizer-Bias-Audit-Summary-of-the-Hired-Score-Grade-System29MAY26.pdf
57. Textkernel Developer Docs, Resume Parser v9 "Parser output" (tipos de sección; consultada el 2026-12-24), https://developer.textkernel.com/tx-platform/v9/resume-parser/overview/parser-output/
