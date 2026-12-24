# Alcance del MVP

| | |
|---|---|
| **Estado** | Vigente. Donde difiera de [vision.md](vision.md), manda este documento. |
| **Fecha** | 2026-11-01 |
| **Origen** | Sesión de mapa de visión sobre las 28 [preguntas abiertas](preguntas-abiertas.md). Las decisiones difíciles de revertir están en `docs/adr/`. |
| **Decide** | El equipo (dos personas), juntos. |

Vocabulario según [GLOSSARY.md](../../GLOSSARY.md).

## 1. Para quién y para qué

- **Usuario del MVP**: el propio equipo, usando Apply Lane para sus postulaciones reales. Después, estudiantes y graduados de ingeniería informática o carreras afines de Argentina y LATAM que buscan pasantías y puestos junior o semi-senior; los pasantes son un público central, no un extra. Ampliar a otros perfiles queda para más adelante.
- **Idioma**: CVs y ofertas en español e inglés desde el día 1.
- **Primer hito de éxito**: cada integrante del equipo prepara y registra sus postulaciones reales con Apply Lane, sin volver a herramientas sueltas. Sin fecha externa. Usuarios externos es un hito posterior, sin fecha.
- **Diferencial**: el loop completo (optimizar el CV para una oferta, postular, registrar el resultado, aprender de él) con control total del usuario sobre cada sugerencia. El loop no es exclusivo: Reactive Resume, gratis y MIT, también lo cierra ([nota](../research/2026-11-02-reactive-resume.md), [pregunta #29](preguntas-abiertas.md)). Lo que esa nota no encontró ahí es lo propio: el público (estudiantes y graduados de LATAM que buscan pasantías o puestos junior o semi-senior), modificar una sugerencia además de aceptarla o rechazarla, la detección de preguntas eliminatorias en la oferta, el tiempo hasta postular y las respuestas por versión de CV. Del resto de las herramientas probadas, ninguna cierra el loop: FlowCV limita a un CV gratis y no sigue postulaciones; Teal y Huntr siguen postulaciones pero no optimizan; Jobscan analiza pero no edita.

## 2. Objetivos

1. Reducir el tiempo entre encontrar una oferta y tener un CV adaptado y exportado.
2. Que cada CV adaptado sea mejor para esa oferta sin inventar nada: cada cambio explicable y decidido por el usuario.
3. Tener siempre a mano todos los CVs, versiones, ofertas y postulaciones en un solo lugar.
4. Guardar un historial confiable de qué CV se envió a qué postulación y qué pasó, para mejorar cada vez.
5. Correr en la máquina de cada usuario con su propio LLM, sin infraestructura ni costos compartidos.

## 3. No objetivos del MVP

- No es un job board ni recomienda ofertas.
- No postula automáticamente en nombre del usuario.
- No genera CVs desde cero sin un CV base.
- Sin integraciones (GitHub, email, LinkedIn).
- Sin cover letters.
- Sin diseñador de layout; uno o dos templates fijos.
- Sin exportación a DOCX; solo PDF.
- Sin app mobile, sin extensión de navegador y sin uso desde tablet o celular: el MVP es solo para escritorio. Todo eso es post-MVP (§8, [pregunta #22](preguntas-abiertas.md)).
- Sin login ni multiusuario; sin despliegue en servidor.
- Sin cobro.

## 4. Anti-objetivos

Fracasos aunque el producto funcione:

1. Que la IA invente experiencia, skills o logros que el usuario no tiene.
2. Que el usuario no entienda por qué se le sugiere un cambio.
3. Que se perciba como «otro generador de CVs con IA» en vez de una herramienta para gestionar la búsqueda.
4. Limitar o cobrar por cantidad de CVs o versiones. Nunca.
5. Pedir mucha configuración antes de dar valor: cargar un CV y una oferta tiene que alcanzar para la primera optimización.
6. Perder el historial de qué cambió y por qué entre versiones y postulaciones.

## 5. Funcionalidades del MVP

### 5.1 CVs base

- Varios CVs base por usuario, sin límite. No hay un CV base principal: para cada oferta, el usuario elige con cuál de sus CVs trabajar o importa uno (ajuste del equipo, 2026-11-04). Caso típico: uno en español y otro en inglés, o uno backend y otro data.
- Se guardan como estructura tipada con todo lo que un CV puede tener; los templates solo renderizan ([ADR-0001](../adr/0001-cv-estructurado.md)).
- Foto opcional, apagada por defecto y nunca sugerida por el producto; cada versión de CV puede quitarla. Se agrega después de la etapa 1. Ninguna otra imagen: ni logos, ni íconos, ni barras de skills, ni QR ([pregunta #30](preguntas-abiertas.md), decidida el 2026-11-22 con la [nota del spike S4](../research/2026-11-22-s4-fotos-e-imagenes-en-el-cv.md)).
- Carga: completar en el editor de contenido o importar desde PDF o DOCX con extracción asistida por IA y revisión del usuario antes de guardar. La importación es decisión de Claude para que el primer uso no sea tipear todo; el equipo puede bajarla de prioridad.

### 5.2 Ofertas

- Se cargan pegando el texto. La IA completa empresa, puesto y fecha de publicación desde el texto; el usuario corrige.
- **Supuesto a confirmar en [D02 (#68)](https://github.com/Apply-Lane/platform/issues/68), no decidido:** la oferta tiene además un lugar, opcional, que también completa la IA; la IA completa sola al pegar el texto, sin pisar lo que escribió el usuario; una fecha relativa («hace 3 días») se calcula desde el día de la carga y se marca para revisar, igual que una que la oferta no dice que sea la de publicación, y una ambigua queda vacía.
- Pegar una URL se intenta como atajo sin garantías; si falla, cae a pegar texto.
- Una oferta se puede guardar sin postular. Una oferta guardada no es una postulación ([ADR-0002](../adr/0002-oferta-postulacion-cv-enviado.md)).

### 5.3 Análisis

- Compara un CV (base o versión) con una oferta y reporta hallazgos por categoría, sin puntaje único. Si más adelante se quiere un indicador, será «N de M requisitos cubiertos».
- Qué hacen los ATS de verdad, según [la investigación con fuentes](../research/2026-11-01-filtros-ats.md): ningún ATS consultado rechaza automáticamente por el texto del CV; el rechazo automático viene de las preguntas eliminatorias del formulario. El CV lo filtra el recruiter con búsqueda literal de palabras clave sobre el texto parseado, y los rankings con IA (Workday HiredScore, Greenhouse Talent Matching, Ashby) ordenan por requisito cumplido. El análisis de Apply Lane cubre esas tres cosas más el parseo.
- **Parseo** (verificable con fuente): archivo PDF o DOCX con capa de texto, sin PDF-imagen ni más de 2,5 MB; email y teléfono presentes, únicos y en el cuerpo, no en encabezado, pie o cuadro de texto; sin tablas, cuadros de texto ni columnas que desordenen el texto extraído; títulos de sección estándar; cada empleo con título, empresa y rango de fechas completo y homogéneo; sin gráficos, barras de skills, íconos ni caracteres raros portando información; sin sección de referencias.
- **Palabras clave** (verificable): cobertura literal de los términos de la oferta, los requeridos como obligatorios y los preferidos como deseables, con ortografía exacta y skills como texto plano. Heurística: sigla y forma expandida juntas («K8s (Kubernetes)»).
- **Requisitos** (verificable): cada requisito básico o preferido de la oferta mapeado a elementos concretos del CV, mostrando cuáles no aparecen; años de experiencia computables desde las fechas; brechas mayores a seis meses señaladas; idioma del CV acorde a la búsqueda (inglés para remoto).
- **Preguntas eliminatorias** (verificable): la única vía documentada de rechazo automático. Separadas del CV, el análisis detecta en la oferta autorización de trabajo, ubicación o huso horario, salario y años exigidos, y avisa para responder con consistencia.
- **Heurísticas**, marcadas como tales en el producto: omitir DNI, fecha de nacimiento y estado civil para empleadores de EE.UU.; quitar la foto para empleadores de EE.UU., Canadá, Reino Unido e Irlanda, por la convención de esos mercados y no por el ATS ([pregunta #30](preguntas-abiertas.md)); una sola columna, o barra lateral después del contenido principal; empresas locales con contexto («startup fintech», «S.A.»).
- **Supuestos a confirmar en [D02 (#68)](https://github.com/Apply-Lane/platform/issues/68), no decididos:** los años de experiencia, las brechas y el idioma se muestran como «datos calculados» dentro de Requisitos (pregunta 4); «Volver a analizar» agrega un análisis y conserva el anterior (pregunta 12).
- **Supuesto a confirmar por el equipo, propuesto en el [T12 (#28)](https://github.com/Apply-Lane/platform/issues/28):** el análisis no lee los PDF exportados. La capa de texto, el peso y lo demás que depende solo del template se muestran como «garantizado por el template».
- Nada de «el 75% de los CVs no los ve un humano» en el producto ni en la comunicación: la cifra no tiene fuente verificable.

### 5.4 Sugerencias

- Cada sugerencia apunta a un elemento concreto del CV (un bullet, el resumen, una skill, un título de puesto), nunca a toda la sección.
- Guardrail: la IA solo reformula, reordena, resume o enfatiza contenido que ya está en el CV base. Si la oferta pide algo que el CV no tiene, hace una pregunta al usuario y recién con su respuesta sugiere. Sin respuesta, no hay sugerencia.
- El usuario decide cada una: aceptar, modificar (da su opinión y la IA ajusta) o rechazar. Estados: pendiente, aceptada, modificada, rechazada. Se guardan todas con el texto original, para el historial y para que la IA no insista con lo rechazado.

### 5.5 Editor de contenido y exportación

- Secciones en formularios, vista previa renderizada en vivo, sugerencias sobre el elemento que tocan con sus tres botones. Aceptar se ve al instante en la vista previa.
- Deshacer y rehacer las ediciones en el editor de contenido (agregado por el equipo el 2026-11-04).
- Uno o dos templates fijos. Exportación a PDF.

### 5.6 Versiones de CV

- Toda optimización produce una versión, con etiqueta, empresa y puesto. Una versión se puede reutilizar en otras postulaciones y sigue siendo editable.
- Cada versión conserva su historial: de qué CV base salió, para qué oferta, qué sugerencias se aceptaron, modificaron o rechazaron.

### 5.7 Postulaciones

- Nace cuando el usuario decide aplicar y elige una versión. Guarda el CV enviado inmutable, la fecha, la fecha de publicación de la oferta y el tiempo hasta postular ([ADR-0002](../adr/0002-oferta-postulacion-cv-enviado.md)). La oferta puede ser mínima: empresa y puesto, con el texto y la fecha de publicación opcionales (ajuste del equipo, 2026-11-04).
- Siete estados fijos: Aplicado, En revisión, Entrevista, Oferta recibida, Rechazado, Sin respuesta, Retirada. Los últimos cuatro son finales. Transiciones libres en el MVP.
- Historial de novedades por postulación, cargadas por el usuario.
- Tablero con todas las postulaciones y su estado.

### 5.8 Cuenta y datos

- Todo dato pertenece a un usuario desde el día 1, aunque en el MVP haya uno solo y local. Nada queda «en el aire».
- Vista de cuenta: todo lo que existe (CVs base, versiones, ofertas, postulaciones, configuración, métricas).
- Exportar todos los datos de la cuenta en un archivo. Restaurar desde ese archivo no entra en el MVP (decisión del equipo, 2026-11-04).
- Privacidad en el MVP, tres reglas: los datos no salen de la máquina salvo hacia el LLM que el usuario configuró; sin telemetría ni analytics externos; política de datos formal antes del primer usuario externo, y nunca usar CVs de un usuario para mejorar sugerencias de otro sin consentimiento explícito.
  - **Propuesta, a confirmar con la decisión del spike S9 ([#15](https://github.com/Apply-Lane/platform/issues/15))**: única excepción a la primera regla: cuando el usuario pega la URL de una oferta y pide traerla, la app pide esa página, y solo si es de un sitio de la lista de sitios admitidos. Al sitio solo le llega la URL, sin cookies ni ningún dato de la cuenta. Como en cualquier visita, el sitio ve la dirección IP pública de la máquina ([nota del spike S9](../research/2026-12-02-s9-oferta-desde-url.md), §7).

### 5.9 LLM

- La app corre en la máquina de cada usuario. Cada uno configura su proveedor y API key: Claude, OpenAI u Ollama para modelos locales, detrás de una única interfaz intercambiable ([ADR-0003](../adr/0003-llm-intercambiable-local-first.md)).
- Con OpenAI hay dos formas de conectar: una API key o «Continuar con ChatGPT», que usa la cuota del plan del usuario ([T30 (#167)](https://github.com/Apply-Lane/platform/issues/167); antes de abrir la app a otras personas hay que confirmar la elegibilidad con OpenAI).
- Los prompts y formatos de respuesta funcionan con más de un proveedor.

### 5.10 Métricas (registradas localmente desde el primer uso)

1. Tiempo desde cargar la oferta hasta exportar el CV.
2. Sugerencias aceptadas, modificadas y rechazadas, por análisis y acumuladas.
3. Postulaciones registradas por semana.
4. Respuestas (entrevista, rechazo, sin respuesta) por versión de CV.
5. Tiempo hasta postular (días entre publicación de la oferta y postulación) y su relación con las respuestas.

## 6. Flujo del MVP

1. El usuario carga un CV base (editor o importación) y configura su LLM.
2. Encuentra una oferta afuera y pega el texto. La IA completa empresa, puesto y fecha de publicación. Elige con cuál de sus CVs base trabajar esa oferta.
3. Pide el análisis: ve requisitos cubiertos y no cubiertos con evidencia, y problemas de formato.
4. Revisa sugerencias por elemento en el editor de contenido: acepta, modifica o rechaza. Responde las preguntas de la IA cuando falta información.
5. Guarda el resultado como versión con etiqueta, asociada a empresa y puesto. Exporta a PDF.
6. Aplica afuera y registra la postulación: se guarda el CV enviado y la fecha.
7. Actualiza el estado y las novedades a medida que llegan, hasta cerrarla.
8. Mira las métricas para decidir qué cambiar en la próxima versión.

## 7. Prioridad de construcción

Orden propuesto por Claude para que cada etapa deje algo usable; se traduce a tickets en la fase 3. Cada etapa tiene su doc con user stories y criterios de aceptación en [features/](features/README.md).

1. **CV base estructurado, editor de contenido y exportación a PDF**, sin IA. Ya resuelve «tener el CV a mano».
2. **Oferta, análisis y sugerencias** con aceptar, modificar y rechazar, y la interfaz de LLM con un proveedor. El núcleo del producto.
3. **Versiones, postulaciones, estados y métricas.** Cierra el loop.
4. **Pregunta de la IA, importación de CV desde PDF o DOCX, URL de oferta, vista de cuenta y exportación de datos, segundo proveedor de LLM.**

## 8. Post-MVP, en orden tentativo

1. Integración con GitHub para validar skills declaradas.
2. Uso desde tablet y celular: web responsive y, después, app mobile para seguimiento y novedades de postulaciones (no para editar).
3. Extensión de navegador para capturar ofertas desde donde aparecen.
4. Integración con email para actualizar estados automáticamente.
5. Cover letters con la misma IA y el mismo análisis.
6. Exportación a DOCX.
7. Diseñador de layout y templates personalizables al estilo de FlowCV: galería de diseños, colores, tipografías, columnas y bloques. Cada diseño tiene que seguir pasando los chequeos de parseo de §5.3.
8. Despliegue multiusuario con login (Google y GitHub), política de datos formal y decisión de quién paga el LLM. Si se cobra, por volumen de análisis, nunca por cantidad de CVs.
9. LinkedIn, último: sin API pública de ofertas; sujeto a lo que permita.

Propuestas por el equipo el 2026-11-04, sin orden todavía ([funcionalidades nuevas](features/nuevas-funcionalidades.md)):

- Perfil de búsqueda (pasantía sin experiencia, junior, semi-senior; orientación técnica o social) que adapte el análisis y las sugerencias ([pregunta #31](preguntas-abiertas.md)).
- Panel de oportunidades: cursos, certificaciones, hackatones y actividades que sumen valor al CV según el perfil de búsqueda.
- Búsqueda automática de ofertas según el perfil de búsqueda ([pregunta #32](preguntas-abiertas.md)). Postular por el usuario sigue siendo un no objetivo (§3).

## 9. Pendientes que no bloquean el alcance

- **Chequeos ATS**: incorporar a 5.3 los que la investigación confirme con fuentes.
- **Stack**: decidido en el [ADR-0004](../adr/0004-stack.md). Lo que queda por validar antes de implementar está en los [spikes](https://github.com/Apply-Lane/platform/issues?q=is%3Aissue+label%3Aspike).
- **Dirección de diseño**: el equipo quiere fijar estilo y patrones de UI antes de los mocks.
- **Mocks clickeables** de las pantallas del MVP (lista de CVs, editor con sugerencias, oferta y análisis, tablero) antes de escribir código.
