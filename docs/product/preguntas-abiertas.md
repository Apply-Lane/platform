# Preguntas abiertas

Decisiones pendientes para pasar de la [visión](vision.md) a un alcance de MVP. Cada pregunta trae **por qué importa** y una **hipótesis** escrita por Claude a partir del documento de visión. La hipótesis es un punto de partida para confirmar o corregir, no una decisión del equipo.

**Cómo usar este archivo**

- Contestar en la sesión de mapa de visión (`grill-with-docs`) o directamente en un PR.
- Al decidir, cambiar **Estado** a `decidida` y linkear dónde quedó registrada la decisión (`alcance-mvp.md`, [`GLOSSARY.md`](../../GLOSSARY.md) o un ADR en `docs/adr/`).
- Agregar preguntas nuevas al final del bloque que corresponda, sin renumerar las existentes.

**Las seis que más definen el MVP, en orden:** #1, #5, #7, #10, #12, #15.

## Bloque 1: Para quién y por qué ahora

### 1. ¿Quién es el usuario del MVP?

- **Por qué importa:** define idioma, templates, integraciones, el tono de la IA y contra quién se compite.
- **Hipótesis:** desarrolladores de software junior y semi-senior en Argentina y LATAM que postulan a muchos puestos. La integración con GitHub lo sugiere. Ampliar a cualquier profesional queda para después.
- **Estado:** abierta

### 2. ¿En qué idioma están los CVs y las ofertas?

- **Por qué importa:** impacta los prompts de la IA, los templates, el análisis ATS y las palabras clave.
- **Hipótesis:** español e inglés desde el día 1. Desde LATAM se postula a puestos remotos en inglés con frecuencia.
- **Estado:** abierta

### 3. ¿Qué es éxito a 3 y 6 meses? ¿Hay una fecha o entrega externa?

- **Por qué importa:** ordena prioridades y define cuánto alcance entra en el MVP.
- **Hipótesis:** a 3 meses, el equipo lo usa para postular de verdad; a 6 meses, hay usuarios externos con postulaciones registradas. Si hay demo, inversores o entrega académica, esa fecha manda.
- **Estado:** abierta

### 4. ¿Qué nos diferencia de lo que ya existe?

- **Por qué importa:** Teal, Huntr, Jobscan, Rezi, Kickresume, Simplify y FlowCV cubren partes del problema. Sin un diferencial claro, el producto es «otro generador de CVs con IA».
- **Hipótesis:** el loop cerrado optimizar, postular, registrar el resultado y aprender, más control total del usuario sobre cada sugerencia. Falta saber qué probó el equipo y qué le molestó de cada herramienta.
- **Estado:** abierta

## Bloque 2: Alcance del MVP

Objetivos, no objetivos y anti-objetivos.

### 5. Si solo pudiéramos lanzar una funcionalidad, ¿cuál?

- **Por qué importa:** es el núcleo del MVP; todo lo demás se ordena alrededor.
- **Hipótesis:** 3.1 (optimización con IA con aceptar, modificar y rechazar). El versionado (3.3) sale casi gratis con eso. El seguimiento (3.4) es un CRUD simple. El editor visual (3.2) es lo más caro y FlowCV ya lo resuelve.
- **Estado:** abierta

### 6. ¿El editor visual es parte del MVP?

- **Por qué importa:** un editor tipo FlowCV es un producto en sí mismo; puede consumir la mitad del esfuerzo.
- **Hipótesis:** no. Alcanza con editar por secciones (formularios) y exportar a PDF desde uno o dos templates.
- **Estado:** abierta

### 7. ¿Entra alguna integración en el MVP?

- **Por qué importa:** cada integración suma OAuth, permisos, datos sensibles y riesgo de terceros.
- **Hipótesis:** ninguna en el MVP. Después: GitHub primero (API pública y estable), email segundo (OAuth de Gmail, dato sensible), LinkedIn último (no hay API pública de ofertas y el scraping viola sus términos).
- **Estado:** abierta

### 8. ¿Cómo entra una oferta al sistema?

- **Por qué importa:** es el primer paso del flujo; si es incómodo, nadie llega al análisis.
- **Hipótesis:** pegar el texto de la oferta. Pegar una URL es deseable pero falla en LinkedIn y otros sitios con login. Una extensión de navegador queda para después.
- **Estado:** abierta

### 9. ¿Cuáles son los no objetivos explícitos?

- **Por qué importa:** evita que el alcance crezca sin decidirlo.
- **Hipótesis:** no es un job board; no postula automáticamente en nombre del usuario; no genera CVs desde cero sin un CV base. Cover letters: a decidir, sale casi gratis con la misma IA.
- **Estado:** abierta

### 10. ¿Qué sería un fracaso aunque el producto funcione?

- **Por qué importa:** los anti-objetivos definen guardrails de la IA y del diseño.
- **Hipótesis:** que la IA invente experiencia o skills; que el usuario no entienda por qué se le sugiere algo; que el producto se perciba como «otro generador de CVs con IA».
- **Estado:** abierta

## Bloque 3: Modelo de dominio

Alimenta [`GLOSSARY.md`](../../GLOSSARY.md).

### 11. ¿Un usuario tiene un CV base o varios?

- **Por qué importa:** cambia el modelo de datos y la navegación (por idioma, por perfil backend o data).
- **Hipótesis:** varios, con uno marcado como principal.
- **Estado:** abierta

### 12. ¿Qué pasa si se edita una versión de CV ya usada en una postulación enviada?

- **Por qué importa:** la visión dice que una versión se reutiliza. Si se edita, el historial deja de reflejar lo que se envió.
- **Hipótesis:** la postulación guarda un snapshot inmutable del CV enviado. La versión sigue siendo editable para postulaciones futuras.
- **Estado:** abierta

### 13. ¿Qué es una postulación antes de aplicar?

- **Por qué importa:** el estado «Pendiente de aplicar» sugiere que una oferta guardada ya es una postulación. Si no, son dos entidades.
- **Hipótesis:** Oferta y Postulación son entidades distintas. La postulación nace cuando el usuario decide aplicar y elige una versión de CV.
- **Estado:** abierta

### 14. ¿Los estados de postulación son fijos o personalizables? ¿Hay transiciones válidas?

- **Por qué importa:** define el tablero de seguimiento, las métricas y lo que la integración de email puede actualizar.
- **Hipótesis:** fijos en el MVP, los seis de la visión más «Sin respuesta». Transiciones libres al principio; se restringen cuando haya datos.
- **Estado:** abierta

### 15. ¿Cómo se representa un CV internamente?

- **Por qué importa:** es la decisión técnica más importante. Define el editor, cómo la IA sugiere por sección, la exportación y el análisis ATS. Candidata a primer ADR.
- **Hipótesis:** estructura tipada (datos personales, resumen, experiencia, educación, skills, proyectos) y los templates solo renderizan. Un documento libre haría imposible sugerir por sección.
- **Estado:** abierta

### 16. ¿Cuál es la granularidad de una sugerencia y qué estados tiene?

- **Por qué importa:** por sección, por bullet o por frase cambia la UI y los prompts. Guardar las rechazadas habilita el aprendizaje.
- **Hipótesis:** por bullet o campo dentro de una sección. Estados: pendiente, aceptada, modificada, rechazada. Se guardan todas.
- **Estado:** abierta

## Bloque 4: Comportamiento de la IA

### 17. ¿Qué puede y qué no puede hacer la IA con el contenido?

- **Por qué importa:** es el guardrail principal contra inventar experiencia (ver #10).
- **Hipótesis:** solo reformular, reordenar y enfatizar lo que ya está en el CV base o en evidencia conectada (GitHub). Si falta algo, pregunta al usuario en vez de inventarlo.
- **Estado:** abierta

### 18. ¿Cómo se presenta el resultado del análisis ATS?

- **Por qué importa:** un número 0-100 inventa precisión; una lista explicable genera confianza.
- **Hipótesis:** lista de palabras clave faltantes y cobertura por requisito, sin número mágico.
- **Estado:** abierta

### 19. ¿Qué proveedor de LLM y quién paga el costo?

- **Por qué importa:** impacta límites por usuario, modelo de negocio y privacidad.
- **Hipótesis:** Claude vía API. En el MVP sin límite, midiendo el costo por análisis desde el día 1.
- **Estado:** abierta

### 20. ¿Qué política de privacidad y retención de datos tenemos?

- **Por qué importa:** los CVs son datos personales. Hay que decidir si se guardan prompts y respuestas, por cuánto tiempo, dónde se hostea y si la «mejora continua» usa datos agregados.
- **Hipótesis:** política mínima escrita antes del primer usuario externo; nada de usar CVs de un usuario para mejorar sugerencias de otro sin consentimiento explícito.
- **Estado:** abierta

## Bloque 5: Producto y negocio

### 21. ¿Modelo de negocio: gratis, freemium o pago?

- **Por qué importa:** define límites de uso y qué se mide.
- **Hipótesis:** gratis en el MVP; freemium por cantidad de análisis después.
- **Estado:** abierta

### 22. ¿Qué plataforma: web, mobile, extensión de navegador?

- **Por qué importa:** el flujo «encuentro una oferta» pasa en el navegador; una extensión podría ser el mejor canal de entrada.
- **Hipótesis:** web responsive en el MVP; extensión de navegador como primer canal post-MVP.
- **Estado:** abierta

### 23. ¿Cómo se autentica el usuario?

- **Por qué importa:** GitHub login habilita la integración de skills sin un segundo OAuth.
- **Hipótesis:** Google para todos y GitHub como opción.
- **Estado:** abierta

### 24. ¿Qué formatos de exportación?

- **Por qué importa:** muchos ATS piden DOCX; PDF es el estándar para enviar.
- **Hipótesis:** PDF en el MVP; DOCX después.
- **Estado:** abierta

## Bloque 6: Métricas

### 25. ¿Qué medimos desde el día 1?

- **Por qué importa:** la «mejora continua» de la visión no existe sin datos de resultado por versión de CV.
- **Hipótesis:** tiempo para preparar una postulación; porcentaje de sugerencias aceptadas, modificadas y rechazadas; tasa de respuesta por versión de CV; postulaciones registradas por usuario por semana.
- **Estado:** abierta

## Bloque 7: Equipo y forma de trabajo

### 26. ¿Quién decide producto, quién diseña y quién codea?

- **Por qué importa:** define quién contesta estas preguntas y si alguien necesita leer la doc fuera de GitHub.
- **Hipótesis:** sin hipótesis; lo define el equipo.
- **Estado:** abierta

### 27. ¿El stack está decidido?

- **Por qué importa:** no es documentación de producto, pero condiciona #15 y #19. Se registra como ADR cuando se decida.
- **Hipótesis:** no está decidido.
- **Estado:** abierta

### 28. ¿Hay mocks o diseño de pantallas?

- **Por qué importa:** con mocks se validan #6, #8 y #18 antes de codear.
- **Hipótesis:** no hay. Cuando haya alcance, se arman mocks clickeables de las pantallas del MVP.
- **Estado:** abierta
