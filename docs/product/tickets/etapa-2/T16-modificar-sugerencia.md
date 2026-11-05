# T16: Modificar una sugerencia con la opinión del usuario

| | |
|---|---|
| **Issue** | [#32](https://github.com/Apply-Lane/platform/issues/32) (fuente de verdad) |
| **Etapa** | 2 |
| **Label** | `ready-for-agent` |
| **Docs** | [Etapa 2, sugerencias](../../features/etapa-2-oferta-analisis-sugerencias.md) |
| **Pantallas** | Editor de contenido con sugerencias (`d-editor`) |

## Parent

#2

## Qué construir

El usuario no está de acuerdo del todo con una sugerencia: escribe su opinión y la IA devuelve una propuesta ajustada sobre el mismo elemento, que vuelve a decidir. Además, un nuevo análisis de la misma oferta no repite lo rechazado.

## Incluye

- Botón «Modificar» que abre el campo «Tu opinión».
- Nueva propuesta de la IA sobre el mismo elemento, con el mismo guardrail.
- Estado «modificada» y registro de la opinión.
- Las sugerencias rechazadas se pasan al LLM para no repetirlas en un nuevo análisis de la misma oferta.

## No incluye

- Edición libre del texto de la sugerencia por el usuario (puede editar el elemento a mano en el formulario).

## Criterios de aceptación

- [ ] La propuesta ajustada respeta la opinión y no agrega contenido nuevo.
- [ ] El usuario puede modificar varias veces; queda el historial de cada ronda.
- [ ] Volver a pedir sugerencias para la misma oferta no repite una rechazada.
- [ ] Error del proveedor al modificar: la sugerencia anterior queda intacta y se puede seguir.
- [ ] Cumple la [definición de terminado](../README.md#definición-de-terminado).

## Cómo probarlo

En Chrome con Responsive Viewer, como dice [cómo probar en Chrome](../README.md#cómo-probar-en-chrome), y además:

1. Modificar una sugerencia pidiendo «más corto» y aceptarla.
2. Rechazar una, volver a pedir sugerencias y confirmar que no vuelve.

## Skills

- `implement` con el número del ticket: implementa con `tdd` en los límites acordados y cierra con `code-review` contra este ticket.
- `pr` para la descripción del PR.
- `diagnosing-bugs` si algo se rompe y la causa no es obvia.

## Blocked by

- [T15](../etapa-2/T15-version-y-sugerencias.md): Versión de CV derivada y sugerencias: aceptar y rechazar
