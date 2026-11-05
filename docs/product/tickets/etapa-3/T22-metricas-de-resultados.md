# T22: Métricas de resultados (3, 4 y 5)

| | |
|---|---|
| **Etapa** | 3 |
| **Label** | `ready-for-agent` |
| **Docs** | [Etapa 3, métricas](../../features/etapa-3-versiones-postulaciones-metricas.md) |
| **Pantallas** | Cuenta, métricas (`d-cuenta`) |

## Parent

#2

## Qué construir

La vista de métricas suma los resultados: postulaciones por semana, respuestas por versión de CV y tiempo hasta postular frente a las respuestas.

## Incluye

- Métrica 3: postulaciones registradas por semana.
- Métrica 4: por versión, cuántas postulaciones llegaron a Entrevista, Rechazado o Sin respuesta (alguna vez, decisión de la etapa 3). Solo cuentan las postulaciones con una versión de CV adjunta; dice cuántas quedaron afuera (sin CV o con PDF).
- Métrica 5: tiempo hasta postular por postulación y su relación con las respuestas; excluye «sin dato».

## No incluye

- Mejora continua automática de sugerencias.

## Criterios de aceptación

- [ ] Una postulación que pasó por Entrevista y terminó en Rechazado cuenta en los dos.
- [ ] Las postulaciones sin fecha de publicación no entran en la métrica 5 y se dice cuántas quedaron afuera.
- [ ] Los gráficos tienen alternativa en tabla para lectores de pantalla.
- [ ] Cumple la [definición de terminado](../README.md#definición-de-terminado).

## Cómo probarlo

En Chrome con Responsive Viewer, como dice [cómo probar en Chrome](../README.md#cómo-probar-en-chrome), y además:

1. Armar un conjunto de postulaciones con estados conocidos y verificar cada número a mano.
2. Ver los gráficos en 1280 × 800 sin scroll horizontal.

## Skills

- `implement` con el número del ticket: implementa con `tdd` en los límites acordados y cierra con `code-review` contra este ticket.
- `pr` para la descripción del PR.
- `diagnosing-bugs` si algo se rompe y la causa no es obvia.

## Blocked by

- [T20](../etapa-3/T20-detalle-y-novedades.md): Detalle de postulación y novedades
- [T21](../etapa-3/T21-metricas-de-preparacion.md): Métricas de preparación (1 y 2)
