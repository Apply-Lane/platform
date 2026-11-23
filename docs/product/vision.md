# Visión: plataforma inteligente de gestión de CVs y postulaciones

| | |
|---|---|
| **Fuente** | [Documento original en Google Docs](https://docs.google.com/document/d/18FOeUac_fRDOq0wDrjwpegLrU7ado4vsla70Igt0bco/edit) |
| **Última sincronización** | 2026-11-01 |
| **Estado** | Visión inicial. A partir de esta fecha la fuente de verdad es este archivo; el Google Doc queda como origen histórico. |

Las líneas «Preguntas abiertas de esta sección» apuntan a [preguntas-abiertas.md](preguntas-abiertas.md), donde cada una tiene su decisión. El resultado consolidado es [alcance-mvp.md](alcance-mvp.md): donde este documento y el alcance difieran (por ejemplo, el estado «Pendiente de aplicar» o el editor visual), manda el alcance.

## 1. Problema

El proceso de búsqueda laboral requiere mucho tiempo y esfuerzo, especialmente a la hora de adaptar un CV para cada puesto de trabajo.

**Principales problemas:**

- Personalizar manualmente el CV para cada oferta laboral es un proceso lento y repetitivo.
- Es difícil saber qué aspectos del CV conviene modificar para aumentar las posibilidades de superar los filtros de selección.
- Las diferentes versiones del CV suelen quedar desorganizadas.
- No existe un seguimiento centralizado de todas las postulaciones y sus resultados.

Preguntas abiertas de esta sección: [#1, #4](preguntas-abiertas.md).

## 2. Propuesta de valor

Desarrollar una plataforma que permita **optimizar, personalizar y gestionar CVs y postulaciones laborales mediante inteligencia artificial**, centralizando todo el proceso de búsqueda de trabajo en un mismo lugar.

**Objetivo principal:** reducir el tiempo dedicado a preparar postulaciones y mejorar la calidad de cada CV en función del puesto al que se quiere aplicar.

Preguntas abiertas de esta sección: [#3, #4, #21](preguntas-abiertas.md).

## 3. Funcionalidades principales

### 3.1. Optimización del CV con IA

Un panel donde el usuario pueda cargar su CV genérico y la descripción del puesto al que quiere postularse.

**Funcionamiento:**

1. El usuario carga su CV base.
2. Ingresa la descripción o el enlace de la oferta laboral.
3. La IA analiza ambos documentos e identifica oportunidades de mejora.
4. Se generan sugerencias específicas para cada sección del CV.
5. El usuario puede revisar cada sugerencia y decidir qué hacer:
   - **Aceptar:** aplicar directamente el cambio.
   - **Modificar:** proponer una alternativa o dar su propia opinión para que la IA ajuste la sugerencia.
   - **Rechazar:** mantener el contenido original.

**Análisis ATS (Applicant Tracking System):**

Simular criterios utilizados por los sistemas de filtrado de CVs para identificar:

- Palabras clave relevantes para el puesto.
- Skills y competencias requeridas.
- Compatibilidad entre la experiencia del candidato y los requisitos.
- Problemas de estructura o formato que podrían afectar la lectura automatizada.

Preguntas abiertas de esta sección: [#5, #16, #17, #18, #19](preguntas-abiertas.md).

### 3.2. Editor de CVs

Incorporar un editor visual que permita crear y modificar CVs fácilmente sin depender de herramientas externas.

**Funcionalidades:**

- Edición de secciones del CV.
- Diferentes templates profesionales.
- Aplicación directa de las sugerencias generadas por IA.
- Visualización de los cambios antes de guardarlos.
- Exportación del CV final.

**Referencia:** [FlowCV](https://app.flowcv.com/).

Preguntas abiertas de esta sección: [#6, #15, #24](preguntas-abiertas.md).

### 3.3. Gestión y versionado de CVs

Permitir almacenar y organizar las diferentes versiones de un CV.

**Funcionalidades:**

- Guardar un CV base y múltiples versiones personalizadas.
- Identificar cada versión mediante labels o etiquetas.
- Asociar cada CV con la empresa y el puesto correspondiente.
- Consultar versiones anteriores.
- Reutilizar una versión existente para nuevas postulaciones.

Preguntas abiertas de esta sección: [#11, #12, #15](preguntas-abiertas.md).

### 3.4. Seguimiento de postulaciones

Un dashboard centralizado para gestionar todas las aplicaciones laborales.

**Información por postulación:**

- Empresa.
- Puesto de trabajo.
- Fecha de postulación.
- CV utilizado.
- Estado de la solicitud.
- Historial de respuestas o novedades.

**Posibles estados:**

- Pendiente de aplicar.
- Aplicado.
- En revisión.
- Entrevista.
- Oferta recibida.
- Rechazado.

**Mejora continua con IA:**

Utilizar el historial de postulaciones y sus resultados para identificar patrones y mejorar las recomendaciones futuras. Por ejemplo, analizar qué versiones de CV obtuvieron mejores respuestas y qué características tenían en común.

Preguntas abiertas de esta sección: [#13, #14, #25](preguntas-abiertas.md).

## 4. Integraciones externas

### 4.1. GitHub: validación de habilidades

**Enfocado principalmente en perfiles de desarrollo de software.**

Conectar la cuenta de GitHub para analizar:

- Repositorios y proyectos.
- Lenguajes de programación utilizados.
- Tecnologías y frameworks.
- Experiencia práctica demostrable.

**Objetivo:** contrastar las skills declaradas en el CV con la actividad y los proyectos del usuario, sugiriendo competencias o experiencias que podría incorporar.

Preguntas abiertas de esta sección: [#7, #23](preguntas-abiertas.md).

### 4.2. LinkedIn: descubrimiento de oportunidades

Conectar LinkedIn para identificar ofertas laborales relevantes.

**Posibles funcionalidades:**

- Recomendar puestos de trabajo en función del perfil y los CVs cargados.
- Comparar requisitos de una oferta con las habilidades del usuario.
- Identificar qué versión del CV se adapta mejor a cada puesto.
- Permitir iniciar el proceso de personalización desde una oferta encontrada.

*Integración sujeta a las posibilidades y restricciones de acceso de LinkedIn.*

Preguntas abiertas de esta sección: [#7, #8](preguntas-abiertas.md).

### 4.3. Email: seguimiento automático

Conectar el correo electrónico del usuario para identificar respuestas relacionadas con sus postulaciones.

**Posibles funcionalidades:**

- Detectar confirmaciones de recepción de solicitudes.
- Identificar invitaciones a entrevistas.
- Detectar respuestas positivas y negativas.
- Actualizar automáticamente el estado de una postulación.
- Asociar cada respuesta con la empresa y el puesto correspondiente.

Preguntas abiertas de esta sección: [#7, #20](preguntas-abiertas.md).

## 5. Flujo ideal del usuario

1. **Configuración inicial:** carga su CV genérico y, opcionalmente, conecta GitHub, LinkedIn y su email.
2. **Búsqueda laboral:** encuentra una oferta de trabajo o recibe una recomendación.
3. **Análisis:** la plataforma compara el CV con los requisitos del puesto.
4. **Optimización:** la IA propone modificaciones y el usuario las acepta, ajusta o rechaza.
5. **Personalización:** el usuario revisa el resultado mediante el editor y selecciona un template.
6. **Versionado:** guarda el CV optimizado asociado a la empresa y al puesto.
7. **Postulación:** utiliza la versión generada para aplicar al trabajo.
8. **Seguimiento:** registra y actualiza el estado de la solicitud.
9. **Aprendizaje:** la plataforma analiza los resultados para mejorar futuras recomendaciones.

Preguntas abiertas de esta sección: [#8, #22](preguntas-abiertas.md).

## 6. Visión del producto

La idea no es construir únicamente un generador de CVs con IA, sino una **plataforma integral para gestionar y optimizar el proceso de búsqueda laboral**.

El diferencial estaría en combinar tres capacidades:

- **Personalización inteligente:** adaptar el CV a cada oportunidad con control total del usuario.
- **Centralización:** gestionar CVs, ofertas, postulaciones y respuestas desde un mismo lugar.
- **Mejora continua:** aprovechar el historial de postulaciones para generar recomendaciones cada vez más relevantes.

Preguntas abiertas de esta sección: [#2, #9, #10](preguntas-abiertas.md).

