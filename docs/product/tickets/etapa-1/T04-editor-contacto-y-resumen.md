# T04: Editor: contacto y resumen con vista previa y guardado automático

| | |
|---|---|
| **Issue** | [#20](https://github.com/Apply-Lane/platform/issues/20) (fuente de verdad) |
| **Etapa** | 1 |
| **Label** | `ready-for-agent` |
| **Docs** | [Etapa 1, estructura y editor de contenido](../../features/etapa-1-cv-base-editor-pdf.md), [Dirección de diseño §12, editor](../../../design/direccion-de-diseno.md) |
| **Pantallas** | Editor de contenido (`d-editor`) |

## Parent

#2

## Qué construir

El usuario abre un CV base, completa sus datos de contacto y su resumen en formularios, y ve el CV renderizado con el template al lado, al instante. Los cambios se guardan solos. Establece el patrón del editor que siguen T05 y T06.

## Incluye

- Editor en dos columnas: formulario y vista previa en papel.
- Sección de contacto (nombre, email, teléfono, ubicación, links) y resumen.
- Template fijo renderizando esas secciones en la vista previa, con los títulos en el idioma del CV.
- Guardado automático con indicador de estado (guardando, guardado, error).
- El tipo de campo de texto que eligió el spike S3, para que las sugerencias de la etapa 2 se puedan mostrar como se decidió.

## No incluye

- Experiencia y demás secciones (T05, T06).
- Deshacer y rehacer (T07).
- Exportar a PDF (T08).

## Criterios de aceptación

- [ ] Cada cambio se ve en la vista previa sin acción explícita.
- [ ] Cerrar y reabrir la app muestra el CV como se dejó.
- [ ] Un email o teléfono con formato inválido se marca inline, sin bloquear el guardado del resto.
- [ ] Una sección vacía no aparece en la vista previa.
- [ ] La vista previa siempre es papel blanco, en cualquier modo.
- [ ] Cada elemento (resumen, cada dato de contacto) tiene identidad propia en el esquema.
- [ ] Cumple la [definición de terminado](../README.md#definición-de-terminado).

## Cómo probarlo

En Chrome con Responsive Viewer, como dice [cómo probar en Chrome](../README.md#cómo-probar-en-chrome), y además:

1. Completar contacto y resumen y ver la vista previa en 1440 × 900.
2. En 1280 × 800, comparar contra Figma y usar formulario y vista previa.
3. Cortar la conexión con la API (detener el contenedor `api`) y confirmar que el indicador muestra el error.

## Skills

- `implement` con el número del ticket: implementa con `tdd` en los límites acordados y cierra con `code-review` contra este ticket.
- `pr` para la descripción del PR.
- `diagnosing-bugs` si algo se rompe y la causa no es obvia.

## Blocked by

- [T03](../etapa-1/T03-crear-y-listar-cvs-base.md): Crear y listar CVs base
- [S3](../spikes.md)
