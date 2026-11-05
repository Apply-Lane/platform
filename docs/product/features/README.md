# Funcionalidades del MVP por etapa

Un documento por etapa de la [prioridad de construcción](../alcance-mvp.md#7-prioridad-de-construcción). Cada uno toma las secciones 5.1 a 5.10 del alcance que entran en esa etapa y las baja a user stories y criterios de aceptación. Son la entrada de los tickets.

| Etapa | Documento | Secciones del alcance | Deja usable |
|---|---|---|---|
| 1 | [CV base, editor de contenido y PDF](etapa-1-cv-base-editor-pdf.md) | 5.1, 5.5, 5.8 (dueño y privacidad) | Tener el CV a mano y exportarlo, sin IA |
| 2 | [Oferta, análisis y sugerencias](etapa-2-oferta-analisis-sugerencias.md) | 5.2, 5.3, 5.4, 5.9 (un proveedor) | Adaptar un CV a una oferta con IA, decidiendo cada cambio |
| 3 | [Versiones, postulaciones y métricas](etapa-3-versiones-postulaciones-metricas.md) | 5.6, 5.7, 5.10 | Cerrar el loop: qué CV se envió, qué pasó y qué aprender |
| 4 | [Completar el MVP](etapa-4-completar-mvp.md) | 5.1 (importación), 5.2 (URL), 5.4 (pregunta de la IA), 5.8 (cuenta y exportación), 5.9 (segundo proveedor) | Primer uso sin tipear todo y datos bajo control del usuario |

Las funcionalidades que el equipo propuso después de cerrar el alcance están en [nuevas funcionalidades](nuevas-funcionalidades.md); son post-MVP. Los riesgos técnicos que hay que investigar antes de construir, en los [spikes](../tickets/spikes.md).

## Cómo leerlos

- Vocabulario según [GLOSSARY.md](../../../GLOSSARY.md). Si un doc necesita un término que no está, se agrega al glosario antes, no se inventa acá.
- Donde un doc difiera del [alcance](../alcance-mvp.md), manda el alcance; el doc se corrige.
- Las **hipótesis** y **propuestas a confirmar** están marcadas como tales. No son decisiones hasta que el equipo las confirme.
- Los criterios de aceptación describen comportamiento visible para el usuario. No nombran tecnologías: el stack lo fija el ADR-0004.
- Pantallas: el [archivo de Figma «Apply Lane»](https://www.figma.com/design/RxMwV6UtR7c3IHpFsDGy2u/Apply-lane) es la fuente; los mocks de [`docs/design/mocks/`](../../design/mocks/) y los patrones de la [dirección de diseño](../../design/direccion-de-diseno.md#12-patrones-de-interacción) sirven de referencia.

## Reglas que cruzan todas las etapas

- Todo dato pertenece a la cuenta del usuario desde el primer registro, aunque haya un solo usuario local (§5.8).
- Los datos no salen de la máquina salvo hacia el LLM que el usuario configuró. Sin telemetría ni analytics externos (§5.8).
- Las métricas se registran localmente desde el primer uso (§5.10): cada etapa guarda los eventos que genera aunque la vista de métricas llegue en la etapa 3.
- La IA nunca aplica un cambio sin una decisión del usuario y nunca inventa contenido (§4, anti-objetivo 1).
- CVs y ofertas en español e inglés desde el día 1 (§1).
- Web responsive ([pregunta #22](../preguntas-abiertas.md)): toda pantalla se puede usar desde el celular sin scroll horizontal, con objetivos táctiles cómodos. No hay app mobile en el MVP.
  - **Hipótesis**: en celular, el editor de contenido muestra el formulario y la vista previa en pestañas, no en dos columnas, y el tablero de postulaciones pasa a lista (como el mock `m-postulaciones`). El uso principal en celular es ver postulaciones y cargar novedades.
  - Mientras el MVP corra local en Docker, el celular solo llega a la app si está en la misma red que la computadora. El uso cómodo desde el celular llega con el despliegue.
