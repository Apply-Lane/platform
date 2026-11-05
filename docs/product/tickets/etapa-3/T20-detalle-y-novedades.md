# T20: Detalle de postulación y novedades

| | |
|---|---|
| **Issue** | [#36](https://github.com/Apply-Lane/platform/issues/36) (fuente de verdad) |
| **Etapa** | 3 |
| **Label** | `ready-for-agent` |
| **Docs** | [Etapa 3, postulaciones](../../features/etapa-3-versiones-postulaciones-metricas.md) |
| **Pantallas** | Detalle de postulación (panel lateral en `d-postulaciones`) |

## Parent

#2

## Qué construir

El usuario abre una postulación y ve el CV enviado, las fechas, el tiempo hasta postular y sus novedades; carga novedades nuevas con fecha.

## Incluye

- Panel lateral de detalle.
- CV enviado en vista de solo lectura y exportable a PDF.
- Novedades con fecha y texto, en orden cronológico, junto con los cambios de estado.
- Cargar, editar y borrar una novedad.

## No incluye

- Novedades desde el email (post-MVP).

## Criterios de aceptación

- [ ] El CV enviado no se puede editar desde ningún lado.
- [ ] Las novedades se ordenan por su fecha, no por la de carga.
- [ ] El panel se cierra con Escape y devuelve el foco a la tarjeta.
- [ ] Cumple la [definición de terminado](../README.md#definición-de-terminado).

## Cómo probarlo

En Chrome con Responsive Viewer, como dice [cómo probar en Chrome](../README.md#cómo-probar-en-chrome), y además:

1. Cargar tres novedades con fechas desordenadas y ver el orden.
2. Exportar el CV enviado y compararlo con el que se registró.
3. Abrir el detalle en 1280 × 800.

## Skills

- `implement` con el número del ticket: implementa con `tdd` en los límites acordados y cierra con `code-review` contra este ticket.
- `pr` para la descripción del PR.
- `diagnosing-bugs` si algo se rompe y la causa no es obvia.

## Blocked by

- [T19](../etapa-3/T19-tablero-de-postulaciones.md): Tablero y lista de postulaciones con cambio de estado
