# T17: Versiones de CV: lista, etiquetas, edición e historial

| | |
|---|---|
| **Issue** | [#33](https://github.com/Apply-Lane/platform/issues/33) (fuente de verdad) |
| **Etapa** | 3 |
| **Label** | `ready-for-agent` |
| **Docs** | [Etapa 3, versiones de CV](../../features/etapa-3-versiones-postulaciones-metricas.md) |
| **Pantallas** | Versiones (`d-versiones`) |

## Parent

#2

## Qué construir

El usuario ve todas sus versiones de CV con CV base de origen, empresa, puesto y etiquetas; las etiqueta, las edita y exporta como un CV base, y ve el historial de cada una.

## Incluye

- Sección Versiones con lista, filtro por etiqueta y contador en la sidebar.
- Etiquetas de texto libre en cada versión.
- Editar y exportar una versión con el mismo editor y template.
- Historial: CV base de origen, oferta, y cada sugerencia con original, propuesta y decisión.
- Cantidad de postulaciones en que se usó (en cero hasta T18).

## No incluye

- Postular con la versión (T18).
- Borrar versiones usadas en postulaciones.

## Criterios de aceptación

- [ ] Las versiones creadas en T15 aparecen con su historial completo.
- [ ] Editar una versión no cambia su CV base.
- [ ] No hay límite de versiones.
- [ ] El filtro por etiqueta funciona con varias etiquetas.
- [ ] Cumple la [definición de terminado](../README.md#definición-de-terminado).

## Cómo probarlo

En Chrome con Responsive Viewer, como dice [cómo probar en Chrome](../README.md#cómo-probar-en-chrome), y además:

1. Etiquetar dos versiones y filtrar.
2. Editar una versión y confirmar que el CV base no cambió.
3. Ver el historial en 1280 × 800.

## Skills

- `implement` con el número del ticket: implementa con `tdd` en los límites acordados y cierra con `code-review` contra este ticket.
- `domain-modeling`: si el historial necesita un término nuevo, agregarlo al glosario antes.
- `pr` para la descripción del PR.
- `diagnosing-bugs` si algo se rompe y la causa no es obvia.

## Blocked by

- [T15](../etapa-2/T15-version-y-sugerencias.md): Versión de CV derivada y sugerencias: aceptar y rechazar
