# T07: Deshacer y rehacer en el editor

| | |
|---|---|
| **Issue** | [#23](https://github.com/Apply-Lane/platform/issues/23) (fuente de verdad) |
| **Etapa** | 1 |
| **Label** | `ready-for-agent` |
| **Docs** | [Etapa 1, criterios de deshacer y rehacer](../../features/etapa-1-cv-base-editor-pdf.md) |
| **Pantallas** | Editor de contenido (`d-editor`) |

## Parent

#2

## Qué construir

El usuario deshace y rehace sus ediciones en el editor de contenido con los atajos del sistema o con botones, y la vista previa y el guardado automático acompañan.

## Incluye

- Deshacer y rehacer con Cmd/Ctrl+Z y Shift+Cmd/Ctrl+Z, y con botones visibles en el editor.
- Cubre editar texto, agregar, borrar y reordenar elementos y secciones.
- Tipeo de corrido agrupado en un solo paso.
- Historial por CV, que dura mientras el CV está abierto.

## No incluye

- Deshacer una sugerencia aceptada (lo agrega T15).
- Deshacer el borrado de un CV base entero (pide confirmación, no se deshace).
- Historial persistente entre sesiones.

## Criterios de aceptación

- [ ] Deshacer revierte en orden inverso; rehacer repite lo deshecho hasta que hay una edición nueva.
- [ ] Los botones se deshabilitan cuando no hay nada para deshacer o rehacer.
- [ ] Deshacer actualiza la vista previa al instante y el guardado automático guarda el estado resultante.
- [ ] Recargar después de deshacer muestra el estado deshecho, con el historial vacío.
- [ ] Deshacer en un CV no afecta a otro.
- [ ] Cumple la [definición de terminado](../README.md#definición-de-terminado).

## Cómo probarlo

En Chrome con Responsive Viewer, como dice [cómo probar en Chrome](../README.md#cómo-probar-en-chrome), y además:

1. Editar un bullet, agregar otro y reordenar; deshacer tres veces y rehacer dos.
2. Tipear una frase y confirmar que se deshace en un paso.
3. Usar solo los botones, sin atajos.

## Skills

- `implement` con el número del ticket: implementa con `tdd` en los límites acordados y cierra con `code-review` contra este ticket.
- `pr` para la descripción del PR.
- `diagnosing-bugs` si algo se rompe y la causa no es obvia.

## Blocked by

- [T05](../etapa-1/T05-editor-experiencia.md): Editor: experiencia con puestos y bullets
