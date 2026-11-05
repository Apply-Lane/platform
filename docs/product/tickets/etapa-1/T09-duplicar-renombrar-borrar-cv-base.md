# T09: Duplicar, renombrar y borrar CVs base

| | |
|---|---|
| **Issue** | [#25](https://github.com/Apply-Lane/platform/issues/25) (fuente de verdad) |
| **Etapa** | 1 |
| **Label** | `ready-for-agent` |
| **Docs** | [Etapa 1, CVs base](../../features/etapa-1-cv-base-editor-pdf.md) |
| **Pantallas** | Lista de CVs base (`d-cvs`) |

## Parent

#2

## Qué construir

El usuario administra sus CVs base desde la lista: duplica uno para crear otro (por ejemplo, la versión en inglés), lo renombra o lo borra.

## Incluye

- Duplicar un CV base con todo su contenido, con nombre «(copia)» editable.
- Renombrar y cambiar el idioma.
- Borrar con confirmación.

## No incluye

- Deshacer el borrado.
- Borrar versiones de CV (etapa 3).

## Criterios de aceptación

- [ ] El duplicado es independiente: editar uno no cambia el otro, y sus elementos tienen identidades nuevas.
- [ ] Borrar pide confirmación nombrando el CV.
- [ ] Borrar un CV base no borra sus versiones de CV ni los CVs enviados que salieron de él.
- [ ] Las acciones están en un menú por tarjeta, accesible con teclado.
- [ ] Cumple la [definición de terminado](../README.md#definición-de-terminado).

## Cómo probarlo

En Chrome con Responsive Viewer, como dice [cómo probar en Chrome](../README.md#cómo-probar-en-chrome), y además:

1. Duplicar, editar el duplicado y confirmar que el original no cambió.
2. Borrar un CV base y confirmar que desaparece de la lista.
3. Usar el menú de tarjeta solo con teclado.

## Skills

- `implement` con el número del ticket: implementa con `tdd` en los límites acordados y cierra con `code-review` contra este ticket.
- `pr` para la descripción del PR.
- `diagnosing-bugs` si algo se rompe y la causa no es obvia.

## Blocked by

- [T03](../etapa-1/T03-crear-y-listar-cvs-base.md): Crear y listar CVs base
