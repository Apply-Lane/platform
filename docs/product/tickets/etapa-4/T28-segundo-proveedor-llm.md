# T28: Segundo proveedor de LLM

| | |
|---|---|
| **Issue** | [#44](https://github.com/Apply-Lane/platform/issues/44) (fuente de verdad) |
| **Etapa** | 4 |
| **Label** | `ready-for-agent` |
| **Docs** | [Etapa 4, segundo proveedor](../../features/etapa-4-completar-mvp.md), [ADR-0003](../../../adr/0003-llm-intercambiable-local-first.md) |
| **Pantallas** | Configuración del LLM |

## Parent

#2

## Qué construir

El usuario elige entre dos proveedores de LLM (el segundo que recomendó S5) y todo lo que usa IA funciona igual con los dos.

## Incluye

- Implementación del segundo proveedor detrás de la interfaz de T10.
- Elegir proveedor en la configuración.
- Conjunto de prueba de S6 corriendo con los dos proveedores.

## No incluye

- Más de dos proveedores.
- Elegir proveedor por tarea.

## Criterios de aceptación

- [ ] Extracción de oferta, análisis, sugerencias, modificar y, si existen, pregunta de la IA e importación funcionan con los dos.
- [ ] Mismos prompts y formatos de respuesta; sin features exclusivas de un proveedor.
- [ ] Cambiar de proveedor no modifica datos guardados.
- [ ] Cumple la [definición de terminado](../README.md#definición-de-terminado).

## Cómo probarlo

En Chrome con Responsive Viewer, como dice [cómo probar en Chrome](../README.md#cómo-probar-en-chrome), y además:

1. Hacer el flujo completo (oferta, análisis, sugerencias) con cada proveedor.
2. Cambiar de proveedor a mitad de una versión y seguir.

## Skills

- `implement` con el número del ticket: implementa con `tdd` en los límites acordados y cierra con `code-review` contra este ticket.
- `pr` para la descripción del PR.
- `diagnosing-bugs` si algo se rompe y la causa no es obvia.

## Blocked by

- [T16](../etapa-2/T16-modificar-sugerencia.md): Modificar una sugerencia con la opinión del usuario
- [S5](../spikes.md)
