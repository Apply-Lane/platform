# Spikes antes de implementar

| | |
|---|---|
| **Estado** | Publicados como issues de GitHub el 2026-11-05 (#7 a #16; S11 sin publicar, es post-MVP), ordenados por milestone y con dependencias nativas. **Los issues son la fuente de verdad**: lo que cambie se cambia en el issue. Estos archivos quedan como registro del desglose original y no se actualizan. |
| **Fecha** | 2026-11-04 |
| **Origen** | Lo que el [ADR-0004](../../adr/0004-stack.md) deja sin decidir, los riesgos de las [funcionalidades por etapa](../features/README.md) y las [funcionalidades nuevas](../features/nuevas-funcionalidades.md). |

Un spike responde una pregunta con evidencia antes de construir. No entrega funcionalidad: entrega una respuesta escrita y, cuando corresponde, un prototipo descartable. Cada spike tiene un tiempo máximo; si se agota sin respuesta, se escribe lo que se aprendió y el equipo decide si sigue.

El esqueleto del monorepo en Docker y deshacer y rehacer no llevan spike: el ADR-0004 y la etapa 1 ya los definen, y van directo como tickets de implementación.

## Resumen

| # | Issue | Spike | Bloquea | Bloqueado por | Tiempo |
|---|---|---|---|---|---|
| S1 | [#7](https://github.com/Apply-Lane/platform/issues/7) | Cómo se guarda el CV | Etapa 1 | — | 2 días |
| S2 | [#8](https://github.com/Apply-Lane/platform/issues/8) | Vista previa y PDF desde el mismo template | Exportación a PDF (etapa 1) | S1 | 2 días |
| S3 | [#9](https://github.com/Apply-Lane/platform/issues/9) | Cómo se muestran las sugerencias en el editor | Editor de contenido (etapa 1) y sugerencias (etapa 2) | S1 | 2 días |
| S4 | [#10](https://github.com/Apply-Lane/platform/issues/10) | Fotos e imágenes en el CV | Nada: la foto se suma después de la etapa 1 (T29, [#84](https://github.com/Apply-Lane/platform/issues/84)) | — | 1 día |
| S5 | [#11](https://github.com/Apply-Lane/platform/issues/11) | Interfaz del LLM y primer proveedor | Etapa 2 | — | 2 días |
| S6 | [#12](https://github.com/Apply-Lane/platform/issues/12) | Calidad del análisis y de las sugerencias | Análisis y sugerencias (etapa 2) | S1, S5 | 3 días |
| S7 | [#13](https://github.com/Apply-Lane/platform/issues/13) | Modelos propios: LLM abierto, ajuste fino y análisis visual | Decidir si hay un modelo interno | S5 | 3 días |
| S8 | [#14](https://github.com/Apply-Lane/platform/issues/14) | Importar un CV desde PDF o DOCX | Importación (etapa 4) | S1, S5, S7 | 2 días |
| S9 | [#15](https://github.com/Apply-Lane/platform/issues/15) | Traer una oferta desde su URL | URL de oferta (etapa 4) | — | 1 día |
| S10 | [#16](https://github.com/Apply-Lane/platform/issues/16) | Supabase como destino del despliegue | Despliegue post-MVP | — | 2 días |

S1, S4 y S5 arrancan ya y en paralelo. S9 y S10 no bloquean el MVP: se hacen cuando haya alguien libre.

### Después del MVP

| # | Issue | Spike | Bloquea | Bloqueado por | Tiempo |
|---|---|---|---|---|---|
| S11 | sin publicar | Integraciones: LinkedIn, GitHub y fuentes de oportunidades | [Funcionalidades nuevas](../features/nuevas-funcionalidades.md) | — | 2 días |

No se publica como issue hasta que el equipo retome las funcionalidades post-MVP.

Cada spike dice qué skills del repo usar (ver [skills del repo](README.md#skills-del-repo)). Cada spike deja su resultado en `docs/research/` (una nota con fuentes, como las que ya hay). Si la respuesta es una decisión difícil de revertir, además se escribe un ADR. El prototipo, si hay, no se mergea como código de producto.

**Fuentes con fecha.** Los spikes sobre modelos, APIs y servicios externos (S5, S7, S10 y, después del MVP, S11) cambian rápido: cada dato lleva su fuente y la fecha en que se consultó, y se revisa la información más reciente disponible al hacer el spike. No vale lo que «se sabe» sin fuente.

---

## S1: Cómo se guarda el CV

**Issue:** [#7](https://github.com/Apply-Lane/platform/issues/7)

**Label:** `ready-for-human`

**Skills:** `prototype` para las dos opciones de guardado; `domain-modeling` para escribir el ADR-0005. Al terminar, `pr` para el PR con la nota.

### Parent

#2

### Pregunta

¿El CV se guarda en PostgreSQL como un documento JSON validado por un esquema compartido, o como tablas por sección con Prisma?

### Por qué importa

El ADR-0001 dice que el esquema del CV es la pieza más estable del sistema y que cambiarlo implica migrar los CVs guardados. Todo depende de él: el editor, las sugerencias que apuntan a un elemento, las versiones de CV, el CV enviado inmutable y el respaldo.

### Qué hay que averiguar

- Modelar un CV completo (todas las secciones del ADR-0001 y una sección genérica para las que aparezcan) con las dos opciones.
- Cómo tiene cada elemento del CV una identidad estable para que una sugerencia apunte a él (por ejemplo, el tercer bullet de un puesto) y siga apuntando aunque se reordene.
- Cómo se copia una versión de un CV base y cómo se congela el CV enviado (ADR-0002) en cada opción.
- Cómo se migra un CV guardado cuando cambia el esquema.
- Cómo tipa Prisma un campo JSON y cómo se valida al leer y al escribir.
- Dónde entra una foto, si S4 la admite.
- Referencias: JSON Resume y el esquema de Reactive Resume (`ResumeData`), solo como ideas.

### Criterios de aceptación

- [ ] Esquema del CV en un paquete compartido, con un CV de ejemplo real del equipo en español y otro en inglés que lo validan.
- [ ] Prototipo de las dos opciones con: crear CV base, editar un elemento, derivar una versión, congelar un CV enviado.
- [ ] Comparación escrita: facilidad de migrar, consultas que necesitan las métricas, peso de cada opción.
- [ ] Decisión registrada como ADR-0005.

### Blocked by

None (can start immediately).

---

## S2: Vista previa y PDF desde el mismo template

**Issue:** [#8](https://github.com/Apply-Lane/platform/issues/8)

**Label:** `ready-for-human`

**Skills:** `prototype` para el PDF de prueba; `research` para las alternativas de render. Al terminar, `pr` para el PR con la nota.

### Parent

#2

### Pregunta

¿Renderizar el template HTML con un navegador headless en el contenedor `pdf` da un PDF que cumple los chequeos de parseo de §5.3 y se ve igual que la vista previa?

### Por qué importa

El PDF es lo que el usuario envía. Si un ATS no lo lee bien, el producto lo perjudica. Y si la vista previa y el PDF difieren, el editor miente.

### Qué hay que averiguar

- Generar el PDF desde el template compartido con un navegador headless; tiempo por exportación y peso de la imagen.
- Que el PDF tenga capa de texto, una columna, contacto en el cuerpo y pese menos de 2,5 MB, con la tipografía embebida.
- Que el texto extraído del PDF salga en el orden correcto (probar con al menos dos extractores de texto).
- Alternativas si falla o es muy pesado: una librería que genere PDF desde componentes, o Typst.
- Saltos de página: que un puesto no quede cortado de forma fea.

### Criterios de aceptación

- [ ] Un CV de ejemplo de S1 exportado a PDF desde el contenedor `pdf`, comparado lado a lado con la vista previa.
- [ ] Informe del chequeo de parseo de §5.3 sobre ese PDF: cada punto con su resultado.
- [ ] Tiempo de exportación y tamaño de la imagen medidos.
- [ ] Nota en `docs/research/` con lo elegido.

### Blocked by

- S1

---

## S3: Cómo se muestran las sugerencias en el editor

**Issue:** [#9](https://github.com/Apply-Lane/platform/issues/9)

**Label:** `ready-for-human`

**Skills:** `research` para cómo lo resuelven otros correctores; `ui-collage` para las tres variantes; `prototype` para la prueba técnica del editor. Al terminar, `pr` para el PR con la nota.

### Parent

#2

### Pregunta

¿Las sugerencias se muestran como tarjetas sobre el elemento (lo que hoy dice la [dirección de diseño](../../design/direccion-de-diseno.md#editor-de-contenido)), subrayadas dentro del texto al estilo de un corrector como Grammarly, o una combinación? ¿Qué implica cada opción para el editor?

### Por qué importa

Es la interacción central del producto y la que más tiene que cuidar el anti-objetivo 2 (que el usuario entienda por qué se le sugiere un cambio). Además decide qué tipo de campo de texto tiene el editor desde la etapa 1: un campo simple no puede subrayar partes del texto; un editor de texto enriquecido sí, pero pesa más y complica deshacer y rehacer.

### Qué hay que averiguar

- Cómo lo resuelven correctores y editores conocidos (Grammarly, LanguageTool, el modo de sugerencias de Google Docs, Jobscan, Teal): dónde marcan, cómo muestran el porqué, cómo se acepta.
- Tres variantes: tarjeta sobre el elemento; subrayado en el texto con un panel que se abre al tocarlo; subrayado en la vista previa más tarjeta en el formulario.
- Cómo mostrar qué palabras cambian dentro de un elemento (diferencias resaltadas), aunque la sugerencia reemplace el elemento entero (ADR-0001).
- Qué editor de texto hace falta para subrayar y cómo convive con deshacer, guardado automático y el esquema de S1.
- Accesibilidad: que el subrayado no dependa solo del color y se pueda usar con teclado.

### Criterios de aceptación

- [ ] Las tres variantes prototipadas en la galería de mocks (skill `ui-collage`) o en Figma, con un CV y sugerencias reales.
- [ ] El equipo prueba las tres y elige una.
- [ ] Prueba técnica descartable: el editor elegido subraya una parte de un elemento, se acepta y se deshace.
- [ ] La dirección de diseño (§12) actualizada con lo elegido.

### Blocked by

- S1

---

## S4: Fotos e imágenes en el CV

**Issue:** [#10](https://github.com/Apply-Lane/platform/issues/10)

**Label:** `ready-for-agent`

**Skills:** `research`. Al terminar, `pr` para el PR con la nota.

### Parent

#2

### Pregunta

¿El CV admite foto? Si la admite, ¿cómo afecta a la lectura por los ATS y en qué mercados conviene ponerla o sacarla?

### Por qué importa

Hoy el alcance no lo define: la heurística de §5.3 dice omitir la foto para empleadores de EE.UU., y el chequeo de parseo prohíbe gráficos e íconos que porten información. En Argentina y LATAM la foto es común. Lo decide la [pregunta #30](../preguntas-abiertas.md) y condiciona el template y el esquema del CV.

### Qué hay que averiguar

- Qué hacen con una foto los ATS de la [investigación previa](../../research/2026-11-01-filtros-ats.md) (Workday, Greenhouse, Lever y otros): si la ignoran, si rompe el parseo, si la muestran al recruiter.
- Convenciones en Argentina, LATAM, EE.UU. y Europa, con fuentes.
- Opciones de producto: sin foto; foto opcional con aviso según la oferta; un template con foto y otro sin.
- Otras imágenes (logos de empresas, íconos de contacto): confirmar que se excluyen.

### Criterios de aceptación

- [ ] Nota en `docs/research/` con fuentes, siguiendo el formato de la investigación de ATS.
- [ ] Recomendación para la pregunta #30.

### Blocked by

None (can start immediately).

---

## S5: Interfaz del LLM y primer proveedor

**Issue:** [#11](https://github.com/Apply-Lane/platform/issues/11)

**Label:** `ready-for-human`

**Skills:** `research` para los SDKs y proveedores; `prototype` para la interfaz en Nest; `codebase-design` para la forma de la interfaz. Al terminar, `pr` para el PR con la nota.

### Parent

#2

### Pregunta

¿Qué SDK implementa la interfaz única del LLM (ADR-0003) en Nest, de forma que Claude, OpenAI y Ollama devuelvan respuestas estructuradas que validan contra el mismo esquema? ¿Con qué proveedor arrancamos?

### Por qué importa

El análisis, las sugerencias, la extracción de la oferta y la importación de CV dependen de respuestas estructuradas. Si un proveedor no las devuelve bien, el ADR-0003 no se cumple.

### Qué hay que averiguar

- SDKs que abstraen proveedores y soportan salida estructurada validada por esquema; elegir uno o escribir la interfaz propia sobre los SDK oficiales.
- Con la misma tarea (extraer empresa, puesto y fecha de publicación de una oferta), comparar Claude, OpenAI y un modelo de Ollama corriendo en el host: validez del JSON, latencia, costo por llamada.
- Cómo se guarda la API key en la máquina del usuario y cómo se prueba la conexión.
- Qué features exclusivas de un proveedor hay que evitar.

### Criterios de aceptación

- [ ] Prototipo en Nest con la interfaz y al menos dos proveedores intercambiables por configuración, sin tocar el código que llama.
- [ ] Tabla comparativa con 10 ofertas reales (español e inglés): campos correctos, JSON válido, latencia y costo por proveedor.
- [ ] Recomendación del primer proveedor y del segundo.
- [ ] Nota en `docs/research/` con fuentes y fecha de consulta.

### Blocked by

None (can start immediately).

---

## S6: Calidad del análisis y de las sugerencias

**Issue:** [#12](https://github.com/Apply-Lane/platform/issues/12)

**Label:** `ready-for-human`

**Skills:** `prototype` para correr el conjunto de prueba; `grilling` para que el equipo cierre los umbrales de calidad. Al terminar, `pr` para el PR con la nota.

### Parent

#2

### Pregunta

¿Puede el LLM extraer requisitos y palabras clave de una oferta, mapearlos a elementos del CV con evidencia y proponer sugerencias por elemento sin inventar nada, con calidad suficiente para el equipo y para CVs con poca o ninguna experiencia laboral?

### Por qué importa

Es el núcleo del producto y su anti-objetivo principal: que la IA invente experiencia. Conviene saber antes de construir las pantallas si la calidad alcanza y qué hay que cuidar en los prompts. Los pasantes son público central: un análisis que castiga la falta de experiencia laboral les sirve poco.

### Qué hay que averiguar

- Prompts para extraer requisitos (básicos y preferidos), palabras clave y preguntas eliminatorias de la oferta.
- Prompt para sugerencias que apunten al id de un elemento del CV y solo reformulen, reordenen, resuman o enfaticen.
- Cómo detectar automáticamente una sugerencia que agrega algo que no está en el CV (por ejemplo, una skill o un número nuevo).
- Cómo se comporta el análisis con un CV sin experiencia laboral frente a una pasantía. Adaptarlo a un perfil de búsqueda es post-MVP ([funcionalidades nuevas](../features/nuevas-funcionalidades.md)); acá solo se registra qué pasa hoy, como insumo.
- Inyección de instrucciones: una oferta pegada puede traer texto que intente cambiar el comportamiento de la IA. Probar casos y cómo se mitigan.
- Separar lo que se calcula sin LLM (chequeos de estructura, años, brechas) de lo que necesita LLM.

### Criterios de aceptación

- [ ] Conjunto de prueba: los CVs reales del equipo y al menos un CV sin experiencia laboral, contra al menos 10 ofertas reales (pasantías y puestos junior), en español e inglés.
- [ ] Para cada par, el equipo marca requisitos bien y mal mapeados, y sugerencias útiles, inútiles o inventadas.
- [ ] Cero sugerencias inventadas en el conjunto de prueba, o una lista de los casos y cómo los evita el prompt o un chequeo.
- [ ] Al menos tres ofertas con instrucciones inyectadas, y el resultado de cada una.
- [ ] El conjunto de prueba queda guardado para repetirlo cuando cambien los prompts, el proveedor o el modelo (S7 lo reutiliza).
- [ ] Nota en `docs/research/` con los resultados.

### Blocked by

- S1
- S5

---

## S7: Modelos propios: LLM abierto, ajuste fino y análisis visual

**Issue:** [#13](https://github.com/Apply-Lane/platform/issues/13)

**Label:** `ready-for-human`

**Skills:** `research` (con fuentes y fecha de consulta); `prototype` para correr los modelos en una máquina del equipo. Al terminar, `pr` para el PR con la nota.

### Parent

#2

### Pregunta

¿Le conviene a Apply Lane tener un modelo propio, ya sea un LLM de pesos abiertos (gratuito) corriendo local, uno ajustado por nosotros, o un modelo de análisis visual de documentos? ¿Para qué tareas, cuáles hay disponibles, de quién son y qué cuesta entrenarlos o ajustarlos?

### Por qué importa

El ADR-0003 ya prevé modelos locales con Ollama, pero no dice cuáles ni para qué. Un modelo propio podría bajar el costo a cero y mantener los datos en la máquina, a cambio de calidad y de hardware. Entrenar o ajustar es caro y necesita datos que no podemos tomar de los CVs de los usuarios sin consentimiento (§5.8).

### Para qué podría servir

Hipótesis a validar, no decisiones:

1. **Todo el flujo con IA, local y gratis**: extraer la oferta, analizar y sugerir con un modelo abierto vía Ollama.
2. **Tareas chicas y repetitivas** con un modelo chico (extraer empresa, puesto y fecha; detectar idioma; clasificar requisitos), dejando las sugerencias a un modelo más grande.
3. **Análisis visual de documentos**: leer CVs importados con columnas, tablas, fotos o sin capa de texto (S8), y revisar el PDF exportado como lo vería un parser.
4. **Ajuste fino** de un modelo abierto para redactar sugerencias de CVs técnicos en español e inglés.

### Qué hay que averiguar

- Modelos de pesos abiertos disponibles a la fecha del spike: familia, empresa o laboratorio que lo publica, fecha de publicación, tamaños, licencia (uso comercial) y soporte de español.
- Modelos de visión y de lectura de documentos (incluido OCR) abiertos, con los mismos datos.
- Qué corre en las máquinas del equipo vía Ollama: memoria necesaria y velocidad.
- Ajuste fino: técnicas livianas, costo de GPU alquilada, cuántos ejemplos hacen falta y de dónde salen (CVs propios, sintéticos o públicos con licencia).
- Calidad frente a los proveedores de S5, con el conjunto de prueba de S6.

### Criterios de aceptación

- [ ] Tabla de modelos de texto y de visión con empresa, fecha de publicación, licencia, tamaño, requisitos de hardware y fuente consultada con fecha.
- [ ] Al menos dos modelos abiertos corridos en una máquina del equipo con el conjunto de prueba de S6, comparados con el proveedor elegido en S5.
- [ ] Estimación de costo y datos necesarios para un ajuste fino.
- [ ] Recomendación por tarea (1 a 4): proveedor externo, modelo abierto sin ajustar, modelo ajustado o nada. Si hay cambio de rumbo, ADR.
- [ ] Nota en `docs/research/` con fuentes y fecha de consulta.

### Blocked by

- S5 (la comparación de calidad también usa el conjunto de prueba de S6; la investigación de modelos puede arrancar antes)

---

## S8: Importar un CV desde PDF o DOCX

**Issue:** [#14](https://github.com/Apply-Lane/platform/issues/14)

**Label:** `ready-for-agent`

**Skills:** `research` para las librerías; `prototype` para importar los CVs de prueba. Al terminar, `pr` para el PR con la nota.

### Parent

#2

### Pregunta

¿Cómo se extrae el texto de un CV en PDF o DOCX y se pasa a la estructura tipada con el LLM, y alcanza con librerías de Node o conviene un contenedor en Python?

### Por qué importa

Es la funcionalidad que evita tipear todo el CV en el primer uso (anti-objetivo 5). Es el único caso que el equipo ya identificó donde otro lenguaje podría justificarse.

### Qué hay que averiguar

- Extracción de texto de PDF con capa de texto y de DOCX, en Node y en Python, sobre CVs reales con dos columnas, tablas, fotos y otros formatos difíciles.
- Si un modelo visual de S7 mejora la extracción en los casos difíciles o permite aceptar PDFs sin capa de texto.
- Cómo detectar un PDF sin capa de texto para rechazarlo con un mensaje claro, si no hay modelo visual.
- Calidad de la estructura que devuelve el LLM con el esquema de S1, y que no complete campos que el documento no tiene.

### Criterios de aceptación

- [ ] Al menos 6 CVs reales (incluidos los del equipo) importados con cada opción evaluada, con los errores anotados.
- [ ] Recomendación: Node o un contenedor aparte, con o sin modelo visual, con la razón.
- [ ] Nota en `docs/research/`.

### Blocked by

- S1
- S5
- S7

---

## S9: Traer una oferta desde su URL

**Issue:** [#15](https://github.com/Apply-Lane/platform/issues/15)

**Label:** `ready-for-agent`

**Skills:** `research`. Al terminar, `pr` para el PR con la nota.

### Parent

#2

### Pregunta

¿De qué sitios de ofertas se puede traer el texto con un pedido simple, de cuáles hace falta un navegador headless y de cuáles no se puede o no se debe?

### Por qué importa

El alcance lo define como atajo sin garantías (§5.2). El spike dice si vale la pena construirlo y para qué sitios. Comparte investigación con S11.

### Qué hay que averiguar

- Probar con ofertas reales de LinkedIn, Computrabajo, Bumeran, Get on Board, y de páginas de ATS (Greenhouse, Lever, Workable, Ashby, Workday).
- Qué sitios exponen la oferta en datos estructurados en la página.
- Qué permiten los términos de uso de cada sitio.

### Criterios de aceptación

- [ ] Tabla por sitio: funciona con pedido simple, con navegador headless, o no funciona; y qué dicen sus términos.
- [ ] Recomendación: construirlo o no, y para qué sitios.
- [ ] Nota en `docs/research/` con fuentes.

### Blocked by

None (can start immediately).

---

## S10: Supabase como destino del despliegue

**Issue:** [#16](https://github.com/Apply-Lane/platform/issues/16)

**Label:** `ready-for-human`

**Skills:** `research`; `prototype` para conectar la app a Supabase; `domain-modeling` si se adopta y hay ADR. Al terminar, `pr` para el PR con la nota.

### Parent

#2

### Pregunta

¿Conviene usar Supabase para el despliegue multiusuario (post-MVP), y para qué: solo como PostgreSQL gestionado, o también por su login y su almacenamiento de archivos?

### Por qué importa

El ADR-0004 eligió PostgreSQL para dejar la puerta abierta. Antes de desplegar hay que saber qué cambia, qué cuesta y qué implica para la privacidad.

### Qué hay que averiguar

- Prisma contra Supabase: conexión directa y por el pooler, migraciones, límites de conexiones.
- Seguridad por fila de Supabase frente a acceder solo desde Nest con Prisma, que se saltea esas políticas.
- Supabase local con su CLI (corre en Docker) frente a PostgreSQL pelado.
- Login con Google y GitHub (post-MVP §8) con Supabase frente a hacerlo en Nest.
- Almacenamiento de archivos (fotos del CV si S4 las admite, CVs importados).
- Planes, límites y costos; dónde quedan los datos y qué implica para la política de datos.
- Qué tan fácil es salir de Supabase si no conviene.

### Criterios de aceptación

- [ ] Prototipo: la app apuntando a un proyecto de Supabase, con las migraciones de Prisma aplicadas.
- [ ] Comparación escrita: solo base de datos, base de datos con login, o no usarlo.
- [ ] Si se adopta, ADR que lo registre.
- [ ] Nota en `docs/research/` con fuentes y fecha de consulta.

### Blocked by

None (can start immediately). Necesita el esqueleto del monorepo, que es un ticket de implementación.

---

## S11 (post-MVP): Integraciones: LinkedIn, GitHub y fuentes de oportunidades

**Label:** `ready-for-agent`

**Skills:** `research` (con fuentes y fecha de consulta). Al terminar, `pr` para el PR con la nota.

### Parent

#2

### Pregunta

¿Qué datos se pueden obtener de forma legal y estable de LinkedIn, GitHub y otras fuentes para las [funcionalidades nuevas](../features/nuevas-funcionalidades.md): validar skills, descubrir ofertas, buscar ofertas de forma automática y proponer oportunidades (cursos, certificaciones, hackatones, actividades)?

### Por qué importa

El alcance y la pregunta #7 dicen que LinkedIn no tiene API pública de ofertas y que el scraping viola sus términos. El equipo entiende que podría haberla. Hay que verificarlo con la documentación vigente antes de diseñar la búsqueda automática o el panel de oportunidades.

### Qué hay que averiguar

- LinkedIn: qué APIs existen a la fecha, cuáles son públicas y cuáles exigen ser partner; si alguna permite buscar ofertas, leer el perfil del usuario o postular; qué dicen sus términos sobre automatizar búsquedas y postulaciones.
- GitHub: qué datos del usuario sirven para validar skills (lenguajes, repos, contribuciones) y con qué permisos.
- Otras fuentes de ofertas con API o feed (por ejemplo, portales de empleo de la región y páginas de ATS).
- Fuentes de oportunidades con API o feed: cursos, certificaciones, hackatones, becas y programas de pasantías.
- Qué cuesta cada una y qué límites de uso tiene.

### Criterios de aceptación

- [ ] Tabla por fuente: qué datos da, si es pública, qué permisos pide, límites, costo, qué permiten sus términos, con fuente y fecha de consulta.
- [ ] Respuesta explícita: ¿hay una API pública de LinkedIn que permita buscar ofertas o postular?
- [ ] Recomendación de qué fuentes usar para cada funcionalidad nueva.
- [ ] Nota en `docs/research/` con fuentes.

### Blocked by

None (can start immediately).
