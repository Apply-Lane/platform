# T23: Pregunta de la IA

| | |
|---|---|
| **Issue** | [#39](https://github.com/Apply-Lane/platform/issues/39) (fuente de verdad) |
| **Etapa** | 4 |
| **Label** | `ready-for-agent` |
| **Docs** | [Etapa 4, pregunta de la IA](../../features/etapa-4-completar-mvp.md) |
| **Pantallas** | Editor de contenido con pregunta de la IA (`d-editor`) |

## Parent

#2

## Qué construir

Cuando un requisito de la oferta no tiene evidencia en el CV, la IA le pregunta al usuario. Con su respuesta propone una sugerencia basada solo en lo que dijo; con «No lo usé», no hay sugerencia.

## Incluye

- Generación de preguntas durante el análisis, asociadas a requisitos no cubiertos.
- Tarjeta de pregunta (borde punteado) con campo de respuesta y «No lo usé».
- Sugerencia a partir de la respuesta, con el flujo de aceptar, modificar o rechazar.
- Pregunta y respuesta en el historial de la versión.

## No incluye

- Guardar las respuestas para reutilizarlas en otras ofertas.

## Criterios de aceptación

- [ ] La sugerencia usa solo la respuesta y el CV; el conjunto de prueba de S6 con preguntas no tiene contenido inventado.
- [ ] Sin respuesta o con «No lo usé» no hay sugerencia.
- [ ] La pregunta se distingue visualmente de una sugerencia sin depender solo del color.
- [ ] Cumple la [definición de terminado](../README.md#definición-de-terminado).

## Cómo probarlo

En Chrome con Responsive Viewer, como dice [cómo probar en Chrome](../README.md#cómo-probar-en-chrome), y además:

1. Analizar una oferta que pide una skill ausente, responder y aceptar la sugerencia.
2. Responder «No lo usé» en otra y confirmar que no aparece sugerencia.

## Skills

- `implement` con el número del ticket: implementa con `tdd` en los límites acordados y cierra con `code-review` contra este ticket.
- `pr` para la descripción del PR.
- `diagnosing-bugs` si algo se rompe y la causa no es obvia.

## Blocked by

- [T16](../etapa-2/T16-modificar-sugerencia.md): Modificar una sugerencia con la opinión del usuario
