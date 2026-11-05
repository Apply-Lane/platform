# T05: Editor: experiencia con puestos y bullets

| | |
|---|---|
| **Issue** | [#21](https://github.com/Apply-Lane/platform/issues/21) (fuente de verdad) |
| **Etapa** | 1 |
| **Label** | `ready-for-agent` |
| **Docs** | [Etapa 1, estructura y editor de contenido](../../features/etapa-1-cv-base-editor-pdf.md) |
| **Pantallas** | Editor de contenido (`d-editor`) |

## Parent

#2

## Qué construir

El usuario carga su experiencia: puestos con título, empresa, rango de fechas y bullets. Agrega, edita, reordena y borra puestos y bullets, y lo ve en la vista previa.

## Incluye

- Sección de experiencia con puestos (título, empresa, ubicación, fecha de inicio, fecha de fin o «actual») y bullets por puesto.
- Agregar, reordenar y borrar puestos y bullets, con teclado y con arrastre opcional.
- Fechas en un formato homogéneo (mes y año).
- Render de la sección en el template.

## No incluye

- Otras secciones (T06).
- Cálculo de años de experiencia (T12).

## Criterios de aceptación

- [ ] Cada puesto y cada bullet tiene identidad propia que se conserva al reordenar.
- [ ] Reordenar funciona con botones o teclado, no solo arrastrando.
- [ ] Una fecha de fin anterior a la de inicio se marca inline.
- [ ] «Actual» se muestra en el idioma del CV («Actualidad» o «Present»).
- [ ] Borrar un puesto con bullets pide confirmación.
- [ ] Cumple la [definición de terminado](../README.md#definición-de-terminado).

## Cómo probarlo

En Chrome con Responsive Viewer, como dice [cómo probar en Chrome](../README.md#cómo-probar-en-chrome), y además:

1. Cargar tres puestos con varios bullets, reordenarlos y recargar.
2. Reordenar solo con teclado.
3. En 1280 × 800, cargar un puesto completo sin scroll horizontal.

## Skills

- `implement` con el número del ticket: implementa con `tdd` en los límites acordados y cierra con `code-review` contra este ticket.
- `pr` para la descripción del PR.
- `diagnosing-bugs` si algo se rompe y la causa no es obvia.

## Blocked by

- [T04](../etapa-1/T04-editor-contacto-y-resumen.md): Editor: contacto y resumen con vista previa y guardado automático
