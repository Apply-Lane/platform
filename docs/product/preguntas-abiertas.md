# Preguntas abiertas

Decisiones pendientes para pasar de la [visión](vision.md) a un alcance de MVP. Cada pregunta trae **por qué importa** y una **hipótesis** escrita por Claude a partir del documento de visión. La hipótesis es un punto de partida para confirmar o corregir, no una decisión del equipo.

**Cómo usar este archivo**

- Contestar en la sesión de mapa de visión (`grill-with-docs`) o directamente en un PR.
- Al decidir, cambiar **Estado** a `decidida` y linkear dónde quedó registrada la decisión (`alcance-mvp.md`, [`GLOSSARY.md`](../../GLOSSARY.md) o un ADR en `docs/adr/`).
- Agregar preguntas nuevas al final del bloque que corresponda, sin renumerar las existentes.

**Las seis que más definen el MVP, en orden:** #1, #5, #7, #10, #12, #15.

**Estado al 2026-11-01:** las 28 preguntas quedaron decididas en la sesión de mapa de visión. El resultado consolidado está en [alcance-mvp.md](alcance-mvp.md); las decisiones difíciles de revertir, en `docs/adr/`. Este archivo queda como registro de por qué se decidió cada cosa y para sumar preguntas nuevas.

**Estado al 2026-11-03:** #29 decidida: construimos propio.

**Estado al 2026-11-04:** #30 abierta. #31 y #32, funcionalidades nuevas propuestas por el equipo, decididas como post-MVP (la postulación automática de #32 sigue abierta).

**Estado al 2026-11-22:** #30 decidida: foto opcional, después de la etapa 1, y ninguna otra imagen.

## Bloque 1: Para quién y por qué ahora

### 1. ¿Quién es el usuario del MVP?

- **Por qué importa:** define idioma, templates, integraciones, el tono de la IA y contra quién se compite.
- **Hipótesis:** desarrolladores de software junior y semi-senior en Argentina y LATAM que postulan a muchos puestos. La integración con GitHub lo sugiere. Ampliar a cualquier profesional queda para después.
- **Estado:** decidida (ronda 1): desarrolladores de software junior y semi-senior de Argentina y LATAM. Ampliar a otros perfiles queda para después. Ajuste (2026-11-02, fase de diseño): el público se precisa como estudiantes y graduados de ingeniería informática o carreras afines (lo que estudia el equipo), y se suman las pasantías como público central: están en el mismo momento de búsqueda y suelen tener menos CV armado.

### 2. ¿En qué idioma están los CVs y las ofertas?

- **Por qué importa:** impacta los prompts de la IA, los templates, el análisis ATS y las palabras clave.
- **Hipótesis:** español e inglés desde el día 1. Desde LATAM se postula a puestos remotos en inglés con frecuencia.
- **Estado:** decidida (ronda 2): español e inglés desde el MVP.

### 3. ¿Qué es éxito a 3 y 6 meses? ¿Hay una fecha o entrega externa?

- **Por qué importa:** ordena prioridades y define cuánto alcance entra en el MVP.
- **Hipótesis:** a 3 meses, el equipo lo usa para postular de verdad; a 6 meses, hay usuarios externos con postulaciones registradas. Si hay demo, inversores o entrega académica, esa fecha manda.
- **Estado:** decidida (ronda 1): primer hito, que el equipo use la plataforma para sus propias postulaciones reales. Sin fecha externa. Usuarios externos es un hito posterior, sin fecha.

### 4. ¿Qué nos diferencia de lo que ya existe?

- **Por qué importa:** Teal, Huntr, Jobscan, Rezi, Kickresume, Simplify y FlowCV cubren partes del problema. Sin un diferencial claro, el producto es «otro generador de CVs con IA».
- **Hipótesis:** el loop cerrado optimizar, postular, registrar el resultado y aprender, más control total del usuario sobre cada sugerencia. Falta saber qué probó el equipo y qué le molestó de cada herramienta.
- **Estado:** decidida (ronda 1): el diferencial es el loop completo (optimizar, postular, registrar el resultado, aprender) con control del usuario sobre cada sugerencia. Dolores con FlowCV: un solo CV gratis, seguimiento disperso, nunca tener el CV a mano, adaptarlo a mano cada vez, sin historial de cambios.

### 29. ¿Construimos de cero, partimos de un fork de Reactive Resume o contribuimos a él?

- **Por qué importa:** [Reactive Resume](https://github.com/reactive-resume/reactive-resume) v6 es gratis, MIT y ya cierra el loop que #4 tomó como diferencial: adapta el CV a una oferta con IA, guarda el CV enviado, sigue la postulación y compara resultados de CVs adaptados contra genéricos. Coincide con los ADR 0001 a 0003 y difiere en el ADR-0002 y en el puntaje. Condiciona el ADR-0004 (stack) y la redacción del diferencial en alcance-mvp.md §1. Comparación con fuentes: [docs/research/2026-11-02-reactive-resume.md](../research/2026-11-02-reactive-resume.md).
- **Hipótesis:** antes de escribir código, cada integrante usa Reactive Resume una o dos semanas para sus postulaciones reales (es el primer hito de éxito, #3). Si cubre el loop, lo que queda propio (público LATAM, detección de preguntas eliminatorias, tiempo hasta postular, respuestas por versión, local sin cuenta) alcanza para un fork o para contribuir, no para un producto nuevo. Si no lo cubre, lo que falle define el diferencial concreto.
- **Estado:** decidida (2026-11-03): no hacemos fork ni contribuimos a Reactive Resume; construimos propio. Puede servir de referencia para ideas puntuales, no como base de código. El stack queda en el ADR-0004. Falta ajustar la redacción del diferencial en alcance-mvp.md §1, que hoy dice que ninguna herramienta probada cierra el loop.

## Bloque 2: Alcance del MVP

Objetivos, no objetivos y anti-objetivos.

### 5. Si solo pudiéramos lanzar una funcionalidad, ¿cuál?

- **Por qué importa:** es el núcleo del MVP; todo lo demás se ordena alrededor.
- **Hipótesis:** 3.1 (optimización con IA con aceptar, modificar y rechazar). El versionado (3.3) sale casi gratis con eso. El seguimiento (3.4) es un CRUD simple. El editor visual (3.2) es lo más caro y FlowCV ya lo resuelve.
- **Estado:** decidida (ronda 1): optimización del CV con IA con aceptar, modificar y rechazar. El versionado sale de ahí; el seguimiento se suma rápido; el editor visual no es núcleo.

### 6. ¿El editor visual es parte del MVP?

- **Por qué importa:** un editor tipo FlowCV es un producto en sí mismo; puede consumir la mitad del esfuerzo.
- **Hipótesis:** no. Alcanza con editar por secciones (formularios) y exportar a PDF desde uno o dos templates.
- **Estado:** decidida (ronda 3): entra el editor de contenido (secciones en formularios, vista previa renderizada en vivo, sugerencias sobre la sección con aceptar, modificar y rechazar). El diseñador de layout (bloques, columnas, colores, tipografías) queda post-MVP; mientras tanto, uno o dos templates fijos.

### 7. ¿Entra alguna integración en el MVP?

- **Por qué importa:** cada integración suma OAuth, permisos, datos sensibles y riesgo de terceros.
- **Hipótesis:** ninguna en el MVP. Después: GitHub primero (API pública y estable), email segundo (OAuth de Gmail, dato sensible), LinkedIn último (no hay API pública de ofertas y el scraping viola sus términos).
- **Estado:** decidida (ronda 2): ninguna integración en el MVP. Después: GitHub, email, LinkedIn, en ese orden.

### 8. ¿Cómo entra una oferta al sistema?

- **Por qué importa:** es el primer paso del flujo; si es incómodo, nadie llega al análisis.
- **Hipótesis:** pegar el texto de la oferta. Pegar una URL es deseable pero falla en LinkedIn y otros sitios con login. Una extensión de navegador queda para después.
- **Estado:** decidida (ronda 3): pegar el texto de la oferta; la IA completa empresa y puesto desde el texto. Pegar URL se intenta como atajo sin garantías y cae a pegar texto si falla. Iterar después.

### 9. ¿Cuáles son los no objetivos explícitos?

- **Por qué importa:** evita que el alcance crezca sin decidirlo.
- **Hipótesis:** no es un job board; no postula automáticamente en nombre del usuario; no genera CVs desde cero sin un CV base. Cover letters: a decidir, sale casi gratis con la misma IA.
- **Estado:** decidida (ronda 2): no es un job board, no postula automáticamente, no genera CVs sin CV base. Cover letters fuera del MVP, candidata post-MVP.

### 10. ¿Qué sería un fracaso aunque el producto funcione?

- **Por qué importa:** los anti-objetivos definen guardrails de la IA y del diseño.
- **Hipótesis:** que la IA invente experiencia o skills; que el usuario no entienda por qué se le sugiere algo; que el producto se perciba como «otro generador de CVs con IA».
- **Estado:** decidida (ronda 1): seis anti-objetivos (ver alcance-mvp.md): inventar experiencia o skills; sugerencias inexplicables; percibirse como «otro generador de CVs con IA»; limitar o cobrar por cantidad de CVs; fricción de configuración antes del primer valor; perder el historial de qué cambió y por qué.

### 30. ¿El CV admite foto u otras imágenes?

- **Por qué importa:** en Argentina y LATAM la foto es habitual; para empleadores de EE.UU. se recomienda omitirla (heurística de §5.3), y el chequeo de parseo excluye gráficos e íconos que porten información. Condiciona el esquema del CV, el template y el análisis.
- **Hipótesis:** foto opcional en el CV base; el análisis avisa cuando conviene sacarla según la oferta (por ejemplo, empleador de EE.UU.). Ninguna otra imagen (logos, íconos de contacto, barras de skills). A validar con el spike S4 ([#10](https://github.com/Apply-Lane/platform/issues/10)).
- **Estado:** decidida (2026-11-22), con la [nota del spike S4](../research/2026-11-22-s4-fotos-e-imagenes-en-el-cv.md): el CV admite una foto opcional y ninguna otra imagen. La foto está apagada por defecto y el producto nunca la sugiere; vive en el CV base y cada versión de CV puede quitarla; no entra en la etapa 1. El análisis avisa que conviene quitarla solo cuando la oferta es de EE.UU., Canadá, Reino Unido o Irlanda, y lo dice por la convención del mercado, no por el ATS: en la prueba de la nota la foto no cambió lo que leyeron los parsers. Toda foto pasa por un reescalado en el servidor que le saca los metadatos. Quedó registrada en [alcance-mvp.md](alcance-mvp.md), §5.1 y §5.3; el ticket es el [T29](https://github.com/Apply-Lane/platform/issues/84).

### 32. ¿La plataforma busca ofertas y postula por el usuario?

- **Por qué importa:** el equipo propuso (2026-11-04) automatizar la búsqueda de trabajo y que la plataforma la haga por el usuario. Hoy es un no objetivo del MVP: «No postula automáticamente en nombre del usuario» (§3), y las ofertas recomendadas dependen de LinkedIn, que según la pregunta #7 no tiene API pública de ofertas. Postular solo también choca con el control del usuario sobre lo que se envía.
- **Hipótesis:** separar dos cosas. **Búsqueda automática** (la plataforma encuentra ofertas según el perfil de búsqueda y las propone): post-MVP, junto con las recomendaciones de oferta. **Postulación automática** (la plataforma envía la postulación): sigue fuera, salvo que el equipo lo reabra; si se reabre, siempre con confirmación del usuario por postulación. Qué fuentes lo permiten lo responde el spike S11.
- **Estado:** decidida en parte (2026-11-04): la búsqueda automática es post-MVP. Si además postula por el usuario sigue abierta, y el MVP no lo hace (§3).

## Bloque 3: Modelo de dominio

Alimenta [`GLOSSARY.md`](../../GLOSSARY.md).

### 11. ¿Un usuario tiene un CV base o varios?

- **Por qué importa:** cambia el modelo de datos y la navegación (por idioma, por perfil backend o data).
- **Hipótesis:** varios, con uno marcado como principal.
- **Estado:** decidida (ronda 2): varios CVs base por usuario, sin límite, uno marcado como principal. Ajuste (2026-11-04): se quita el CV base principal. Cada oferta se trabaja con un CV distinto, así que un principal por defecto llevaría a usar el mismo para todas; para cada oferta el usuario elige uno de sus CVs base o importa uno.

### 12. ¿Qué pasa si se edita una versión de CV ya usada en una postulación enviada?

- **Por qué importa:** la visión dice que una versión se reutiliza. Si se edita, el historial deja de reflejar lo que se envió.
- **Hipótesis:** la postulación guarda un snapshot inmutable del CV enviado. La versión sigue siendo editable para postulaciones futuras.
- **Estado:** decidida (ronda 2): la postulación guarda un CV enviado inmutable; la versión sigue editable para postulaciones futuras. Registrado en docs/adr/0002-oferta-postulacion-cv-enviado.md.

### 13. ¿Qué es una postulación antes de aplicar?

- **Por qué importa:** el estado «Pendiente de aplicar» sugiere que una oferta guardada ya es una postulación. Si no, son dos entidades.
- **Hipótesis:** Oferta y Postulación son entidades distintas. La postulación nace cuando el usuario decide aplicar y elige una versión de CV.
- **Estado:** decidida (ronda 2): Oferta y Postulación son entidades distintas. La postulación nace al decidir aplicar con una versión de CV. Desaparece el estado «Pendiente de aplicar»; una oferta sin postular es una oferta guardada. Registrado en docs/adr/0002-oferta-postulacion-cv-enviado.md.

### 14. ¿Los estados de postulación son fijos o personalizables? ¿Hay transiciones válidas?

- **Por qué importa:** define el tablero de seguimiento, las métricas y lo que la integración de email puede actualizar.
- **Hipótesis:** fijos en el MVP, los seis de la visión más «Sin respuesta». Transiciones libres al principio; se restringen cuando haya datos.
- **Estado:** decidida (ronda 3): siete estados fijos: Aplicado, En revisión, Entrevista, Oferta recibida, Rechazado, Sin respuesta, Retirada. Los últimos cuatro son finales. Transiciones libres en el MVP. Además se registra la fecha de publicación de la oferta para medir el tiempo hasta postular.

### 15. ¿Cómo se representa un CV internamente?

- **Por qué importa:** es la decisión técnica más importante. Define el editor, cómo la IA sugiere por sección, la exportación y el análisis ATS. Candidata a primer ADR.
- **Hipótesis:** estructura tipada (datos personales, resumen, experiencia, educación, skills, proyectos) y los templates solo renderizan. Un documento libre haría imposible sugerir por sección.
- **Estado:** decidida (ronda 3): estructura tipada con todo lo que un CV puede tener; los templates solo renderizan. Registrado en docs/adr/0001-cv-estructurado.md.

### 16. ¿Cuál es la granularidad de una sugerencia y qué estados tiene?

- **Por qué importa:** por sección, por bullet o por frase cambia la UI y los prompts. Guardar las rechazadas habilita el aprendizaje.
- **Hipótesis:** por bullet o campo dentro de una sección. Estados: pendiente, aceptada, modificada, rechazada. Se guardan todas.
- **Estado:** decidida (ronda 4): cada sugerencia apunta a un elemento concreto de la estructura (un bullet, el resumen, una skill, un título de puesto), nunca a toda la sección. Estados: pendiente, aceptada, modificada, rechazada. Se guardan todas, con el texto original.

## Bloque 4: Comportamiento de la IA

### 17. ¿Qué puede y qué no puede hacer la IA con el contenido?

- **Por qué importa:** es el guardrail principal contra inventar experiencia (ver #10).
- **Hipótesis:** solo reformular, reordenar y enfatizar lo que ya está en el CV base o en evidencia conectada (GitHub). Si falta algo, pregunta al usuario en vez de inventarlo.
- **Estado:** decidida (ronda 2): la IA solo reformula, reordena, resume o enfatiza contenido del CV base. Si la oferta pide algo que el CV no tiene, hace una pregunta al usuario y sugiere solo con su respuesta.

### 18. ¿Cómo se presenta el resultado del análisis ATS?

- **Por qué importa:** un número 0-100 inventa precisión; una lista explicable genera confianza.
- **Hipótesis:** lista de palabras clave faltantes y cobertura por requisito, sin número mágico.
- **Estado:** decidida (ronda 2): lista explicable por requisito (cubierto o no, con evidencia) más problemas de formato, sin puntaje. Los chequeos concretos, con fuente, están en alcance-mvp.md 5.3, a partir de docs/research/2026-11-01-filtros-ats.md.

### 19. ¿Qué proveedor de LLM y quién paga el costo?

- **Por qué importa:** impacta límites por usuario, modelo de negocio y privacidad.
- **Hipótesis:** Claude vía API. En el MVP sin límite, midiendo el costo por análisis desde el día 1.
- **Estado:** decidida (ronda 3): la app corre en la máquina de cada uno con sus datos locales; cada uno configura su proveedor de LLM y API key (Claude, OpenAI u Ollama) detrás de una interfaz única e intercambiable. Registrado en docs/adr/0003-llm-intercambiable-local-first.md.

### 20. ¿Qué política de privacidad y retención de datos tenemos?

- **Por qué importa:** los CVs son datos personales. Hay que decidir si se guardan prompts y respuestas, por cuánto tiempo, dónde se hostea y si la «mejora continua» usa datos agregados.
- **Hipótesis:** política mínima escrita antes del primer usuario externo; nada de usar CVs de un usuario para mejorar sugerencias de otro sin consentimiento explícito.
- **Estado:** decidida (ronda 4): tres reglas en el MVP: los datos no salen de la máquina salvo hacia el LLM configurado; sin telemetría ni analytics externos; política formal antes del primer usuario externo, y nunca usar CVs de un usuario para mejorar sugerencias de otro sin consentimiento explícito.

### 31. ¿El usuario elige un perfil de búsqueda (pasantía sin experiencia, junior, semi-senior) que adapte el análisis?

- **Por qué importa:** los pasantes son público central (#1). Un análisis que exige experiencia laboral les descuenta lo que todavía no pueden tener y no pone en valor lo que sí tienen: proyectos, formación, actividades y un perfil más técnico o más social. Propuesto por el equipo el 2026-11-04.
- **Hipótesis:** entra en el MVP, en la etapa 2, porque cambia el análisis y las sugerencias desde la primera oferta. El perfil de búsqueda vive en la cuenta, con valor por CV base si hace falta. Con «pasantía sin experiencia», la falta de experiencia laboral no cuenta como requisito no cubierto salvo que la oferta la exija, y el análisis pone el foco en proyectos, educación y skills. Detalle en [funcionalidades nuevas](features/nuevas-funcionalidades.md).
- **Estado:** decidida (2026-11-04): post-MVP, no entra en ninguna etapa del MVP. Quedan por definir los detalles (perfil de la cuenta o de cada CV base, opciones de orientación) cuando se retome.

## Bloque 5: Producto y negocio

### 21. ¿Modelo de negocio: gratis, freemium o pago?

- **Por qué importa:** define límites de uso y qué se mide.
- **Hipótesis:** gratis en el MVP; freemium por cantidad de análisis después.
- **Estado:** decidida (ronda 2): gratis en el MVP; nunca límite por cantidad de CVs ni versiones; si algún día se cobra, por volumen de análisis con IA. El MVP corre local con el LLM de cada uno; la escala se ve después (detalle en #19).

### 22. ¿Qué plataforma: web, mobile, extensión de navegador?

- **Por qué importa:** el flujo «encuentro una oferta» pasa en el navegador; una extensión podría ser el mejor canal de entrada.
- **Hipótesis:** web responsive en el MVP; extensión de navegador como primer canal post-MVP.
- **Estado:** decidida (ronda 2): web responsive en el MVP. Post-MVP: app mobile para seguimiento y novedades de postulaciones; extensión de navegador para capturar ofertas. Ajuste (2026-11-04): el MVP es web solo para escritorio; usarla desde tablet o celular también pasa a post-MVP.

### 23. ¿Cómo se autentica el usuario?

- **Por qué importa:** GitHub login habilita la integración de skills sin un segundo OAuth.
- **Hipótesis:** Google para todos y GitHub como opción.
- **Estado:** decidida (ronda 4): sin login ni multiusuario en el MVP; Google y GitHub cuando se despliegue. Condición del equipo: todo dato pertenece a un Usuario desde el día 1, hay una vista de cuenta que muestra todo lo que existe, y los datos se pueden exportar y respaldar para no perderlos.

### 24. ¿Qué formatos de exportación?

- **Por qué importa:** muchos ATS piden DOCX; PDF es el estándar para enviar.
- **Hipótesis:** PDF en el MVP; DOCX después.
- **Estado:** decidida (ronda 3): solo PDF en el MVP; DOCX post-MVP.

## Bloque 6: Métricas

### 25. ¿Qué medimos desde el día 1?

- **Por qué importa:** la «mejora continua» de la visión no existe sin datos de resultado por versión de CV.
- **Hipótesis:** tiempo para preparar una postulación; porcentaje de sugerencias aceptadas, modificadas y rechazadas; tasa de respuesta por versión de CV; postulaciones registradas por usuario por semana.
- **Estado:** decidida (ronda 2): tiempo desde cargar la oferta hasta exportar el CV; sugerencias aceptadas, modificadas y rechazadas; postulaciones registradas por semana; respuestas (entrevista, rechazo, sin respuesta) por versión de CV. Se suma (ronda 3) el tiempo hasta postular: días entre la publicación de la oferta y la postulación.

## Bloque 7: Equipo y forma de trabajo

### 26. ¿Quién decide producto, quién diseña y quién codea?

- **Por qué importa:** define quién contesta estas preguntas y si alguien necesita leer la doc fuera de GitHub.
- **Hipótesis:** sin hipótesis; lo define el equipo.
- **Estado:** decidida (ronda 1): dos personas, ambos usan GitHub y deciden todo juntos. La documentación vive solo en el repo.

### 27. ¿El stack está decidido?

- **Por qué importa:** no es documentación de producto, pero condiciona #15 y #19. Se registra como ADR cuando se decida.
- **Hipótesis:** no está decidido.
- **Estado:** decidida (ronda 1): el stack se decide después de cerrar el alcance y se registra como ADR.

### 28. ¿Hay mocks o diseño de pantallas?

- **Por qué importa:** con mocks se validan #6, #8 y #18 antes de codear.
- **Hipótesis:** no hay. Cuando haya alcance, se arman mocks clickeables de las pantallas del MVP.
- **Estado:** decidida (ronda 4): sí a mocks clickeables de las pantallas del MVP (skill ui-collage), precedidos por una dirección de diseño (estilo y patrones de UI) que el equipo quiere fijar desde el principio.
