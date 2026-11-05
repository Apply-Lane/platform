# T06: Editor: educación, skills, proyectos, idiomas, certificaciones y sección genérica

| | |
|---|---|
| **Issue** | [#22](https://github.com/Apply-Lane/platform/issues/22) (fuente de verdad) |
| **Etapa** | 1 |
| **Label** | `ready-for-agent` |
| **Docs** | [Etapa 1, estructura y editor de contenido](../../features/etapa-1-cv-base-editor-pdf.md), [ADR-0001](../../../adr/0001-cv-estructurado.md) |
| **Pantallas** | Editor de contenido (`d-editor`) |

## Parent

#2

## Qué construir

El CV base queda completo: el usuario carga educación, skills, proyectos, idiomas, certificaciones y secciones adicionales (voluntariado, publicaciones), con el mismo patrón que experiencia.

## Incluye

- Educación (institución, título, fechas), skills (como texto plano), proyectos (nombre, descripción, link, bullets), idiomas (idioma y nivel), certificaciones (nombre, emisor, fecha).
- Sección genérica con título libre y elementos, según lo que definió ADR-0005.
- Agregar, reordenar y borrar elementos en cada sección.
- Reordenar secciones enteras en el CV.
- Render de todas en el template.

## No incluye

- Foto (espera la pregunta #30).
- Barras o niveles gráficos de skills (excluidos por el chequeo de parseo).

## Criterios de aceptación

- [ ] Todas las secciones del ADR-0001 se pueden cargar y se ven en la vista previa.
- [ ] Las skills se guardan y muestran como texto plano.
- [ ] Cambiar el orden de las secciones se refleja en la vista previa.
- [ ] Cada elemento tiene identidad propia.
- [ ] Las secciones vacías no aparecen en la vista previa.
- [ ] Cumple la [definición de terminado](../README.md#definición-de-terminado).

## Cómo probarlo

En Chrome con Responsive Viewer, como dice [cómo probar en Chrome](../README.md#cómo-probar-en-chrome), y además:

1. Cargar un CV real del equipo completo, en español y en inglés.
2. Reordenar secciones y recargar.
3. Revisar el editor completo en los dos tamaños.

## Skills

- `implement` con el número del ticket: implementa con `tdd` en los límites acordados y cierra con `code-review` contra este ticket.
- `pr` para la descripción del PR.
- `diagnosing-bugs` si algo se rompe y la causa no es obvia.

## Blocked by

- [T04](../etapa-1/T04-editor-contacto-y-resumen.md): Editor: contacto y resumen con vista previa y guardado automático
