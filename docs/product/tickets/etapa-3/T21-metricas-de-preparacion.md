# T21: Métricas de preparación (1 y 2)

| | |
|---|---|
| **Issue** | [#37](https://github.com/Apply-Lane/platform/issues/37) (fuente de verdad) |
| **Etapa** | 3 |
| **Label** | `ready-for-agent` |
| **Docs** | [Etapa 3, métricas](../../features/etapa-3-versiones-postulaciones-metricas.md), [Alcance §5.10](../../alcance-mvp.md#510-métricas-registradas-localmente-desde-el-primer-uso) |
| **Pantallas** | Cuenta, métricas (`d-cuenta`) |

## Parent

#2

## Qué construir

El usuario ve cuánto tarda desde cargar una oferta hasta exportar el CV, y cuántas sugerencias acepta, modifica y rechaza. Crea la vista de métricas que completa T22.

## Incluye

- Vista de métricas.
- Métrica 1: tiempo desde la carga de la oferta hasta la primera exportación de una versión para esa oferta, por oferta y su mediana.
- Métrica 2: sugerencias aceptadas, modificadas y rechazadas, por análisis y acumuladas.

## No incluye

- Métricas 3, 4 y 5 (T22).

## Criterios de aceptación

- [ ] Se calculan localmente con los eventos guardados desde T08 y T11.
- [ ] Con pocos datos se muestran los números crudos, sin conclusiones.
- [ ] Números con cifras tabulares; ningún dato sale de la máquina.
- [ ] Cumple la [definición de terminado](../README.md#definición-de-terminado).

## Cómo probarlo

En Chrome con Responsive Viewer, como dice [cómo probar en Chrome](../README.md#cómo-probar-en-chrome), y además:

1. Cargar dos ofertas, exportar versiones y decidir sugerencias; comparar los números contra lo hecho.
2. Ver la vista en los dos tamaños.

## Skills

- `implement` con el número del ticket: implementa con `tdd` en los límites acordados y cierra con `code-review` contra este ticket.
- `pr` para la descripción del PR.
- `diagnosing-bugs` si algo se rompe y la causa no es obvia.

## Blocked by

- [T08](../etapa-1/T08-exportar-pdf.md): Exportar a PDF con el template fijo
- [T16](../etapa-2/T16-modificar-sugerencia.md): Modificar una sugerencia con la opinión del usuario
