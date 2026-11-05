# T08: Exportar a PDF con el template fijo

| | |
|---|---|
| **Issue** | [#24](https://github.com/Apply-Lane/platform/issues/24) (fuente de verdad) |
| **Etapa** | 1 |
| **Label** | `ready-for-agent` |
| **Docs** | [Etapa 1, template y exportación a PDF](../../features/etapa-1-cv-base-editor-pdf.md), [Alcance §5.3, parseo](../../alcance-mvp.md#53-análisis) |
| **Pantallas** | Editor de contenido (`d-editor`) |

## Parent

#2

## Qué construir

El usuario exporta su CV a PDF desde el editor y obtiene un archivo igual a la vista previa, legible por un ATS. Suma el contenedor `pdf` al Compose, con la forma que eligió el spike S2.

## Incluye

- Contenedor `pdf` en Compose y en el build de producción.
- Botón «Exportar PDF» en el editor; descarga el archivo con el nombre del usuario y del CV.
- Mismo template que la vista previa.
- Registro de cada exportación con fecha y CV, para la métrica 1.

## No incluye

- Segundo template.
- Exportar a DOCX (post-MVP).
- Mostrar el resultado de los chequeos de parseo (T12).

## Criterios de aceptación

- [ ] El PDF tiene capa de texto, una columna, la tipografía embebida y pesa menos de 2,5 MB con un CV real de dos páginas.
- [ ] Email y teléfono están en el cuerpo, no en encabezado ni pie.
- [ ] El texto extraído del PDF sale en el orden de lectura correcto.
- [ ] Un puesto no queda partido entre páginas de forma que se separe su título de sus bullets.
- [ ] Mientras exporta, el botón muestra el estado de carga; un error se muestra inline con qué hacer.
- [ ] La exportación queda registrada.
- [ ] Cumple la [definición de terminado](../README.md#definición-de-terminado).

## Cómo probarlo

En Chrome con Responsive Viewer, como dice [cómo probar en Chrome](../README.md#cómo-probar-en-chrome), y además:

1. Exportar el CV completo de T06 y compararlo lado a lado con la vista previa.
2. Abrir el PDF en Chrome, seleccionar y copiar texto, y pegarlo para ver el orden.
3. Exportar desde 1280 × 800.

## Skills

- `implement` con el número del ticket: implementa con `tdd` en los límites acordados y cierra con `code-review` contra este ticket.
- `pr` para la descripción del PR.
- `diagnosing-bugs` si algo se rompe y la causa no es obvia.

## Blocked by

- [T04](../etapa-1/T04-editor-contacto-y-resumen.md): Editor: contacto y resumen con vista previa y guardado automático
- [S2](../spikes.md)
