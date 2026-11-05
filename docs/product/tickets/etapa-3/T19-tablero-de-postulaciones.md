# T19: Tablero y lista de postulaciones con cambio de estado

| | |
|---|---|
| **Etapa** | 3 |
| **Label** | `ready-for-agent` |
| **Docs** | [Etapa 3, postulaciones](../../features/etapa-3-versiones-postulaciones-metricas.md), [Dirección de diseño §12, postulaciones y chips](../../../design/direccion-de-diseno.md) |
| **Pantallas** | Postulaciones (`d-postulaciones`, `m-postulaciones`) |

## Parent

#2

## Qué construir

El usuario ve todas sus postulaciones en un tablero con una columna por estado, o como lista, y cambia el estado de cada una.

## Incluye

- Tablero con los siete estados fijos y contador por columna; los cuatro finales diferenciados.
- Tarjeta con empresa, puesto, versión enviada y días desde la postulación.
- Vista de lista alternativa; en celular, el layout de la pantalla mobile de postulaciones en Figma (mock de referencia: `m-postulaciones`).
- Cambio de estado con select estándar; arrastre opcional en escritorio.
- Chips de estado con punto, color y texto.
- Cada cambio de estado queda en el historial con fecha.

## No incluye

- Detalle y novedades (T20).
- Cambios de estado automáticos.

## Criterios de aceptación

- [ ] Las transiciones entre estados son libres.
- [ ] El estado se puede cambiar sin arrastrar, con teclado y en celular.
- [ ] El chip nunca depende solo del color.
- [ ] El tablero con muchas postulaciones mantiene el scroll por columna sin romper el layout.
- [ ] Cumple la [definición de terminado](../README.md#definición-de-terminado).

## Cómo probarlo

En Chrome con Responsive Viewer, como dice [cómo probar en Chrome](../README.md#cómo-probar-en-chrome), y además:

1. Crear cinco postulaciones y moverlas por varios estados con el select.
2. Ver el tablero en 1440 × 900 y la lista en 360 × 800.
3. Cambiar un estado solo con teclado.

## Skills

- `implement` con el número del ticket: implementa con `tdd` en los límites acordados y cierra con `code-review` contra este ticket.
- `pr` para la descripción del PR.
- `diagnosing-bugs` si algo se rompe y la causa no es obvia.

## Blocked by

- [T18](../etapa-3/T18-registrar-postulacion.md): Registrar una postulación con CV enviado inmutable
