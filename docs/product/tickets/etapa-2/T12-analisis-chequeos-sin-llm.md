# T12: Análisis: chequeos de parseo y estructura sin LLM

| | |
|---|---|
| **Issue** | [#28](https://github.com/Apply-Lane/platform/issues/28) (fuente de verdad) |
| **Etapa** | 2 |
| **Label** | `ready-for-agent` |
| **Docs** | [Etapa 2, análisis](../../features/etapa-2-oferta-analisis-sugerencias.md), [Investigación de filtros ATS](../../../research/2026-11-01-filtros-ats.md) |
| **Pantallas** | Análisis de la oferta (`d-analisis`) |

## Parent

#2

## Qué construir

El usuario pide el análisis de una oferta contra un CV base y ve la primera parte: los chequeos verificables que salen de la estructura del CV, sin LLM. Crea la pantalla de análisis por categoría que completan T13 y T14.

## Incluye

- Elegir con cuál de los CVs base analizar la oferta (sin uno por defecto; si hay uno solo, ya elegido) y pedir el análisis desde la oferta.
- Pantalla de análisis con lista por categoría.
- Categoría parseo: los chequeos de §5.3 evaluables sobre el CV y el template, uno por uno.
- Años de experiencia calculados desde las fechas, brechas mayores a seis meses, empleos con datos incompletos.
- Aviso si el idioma del CV no coincide con el de la oferta.
- Análisis guardado con la oferta y el CV; se vuelve a ver sin recalcular.
- Tocar una evidencia lleva al elemento en el editor.

## No incluye

- Requisitos y palabras clave (T13).
- Preguntas eliminatorias y heurísticas (T14).
- Sugerencias (T15).

## Criterios de aceptación

- [ ] Los chequeos dan siempre el mismo resultado para el mismo CV, sin llamar al LLM.
- [ ] Ninguna cifra sin fuente ni puntaje único en la pantalla.
- [ ] Cada hallazgo dice qué está mal y qué hacer.
- [ ] Las categorías que faltan (requisitos, eliminatorias) no se muestran vacías ni como error.
- [ ] Cumple la [definición de terminado](../README.md#definición-de-terminado).

## Cómo probarlo

En Chrome con Responsive Viewer, como dice [cómo probar en Chrome](../README.md#cómo-probar-en-chrome), y además:

1. Analizar un CV con una brecha de ocho meses y un puesto sin fecha de fin; ver los dos hallazgos.
2. Tocar un hallazgo y llegar al elemento en el editor.
3. Ver el análisis en los dos tamaños.

## Skills

- `implement` con el número del ticket: implementa con `tdd` en los límites acordados y cierra con `code-review` contra este ticket.
- `tdd`: los chequeos son lógica pura y se prestan a escribir los tests primero.
- `pr` para la descripción del PR.
- `diagnosing-bugs` si algo se rompe y la causa no es obvia.

## Blocked by

- [T06](../etapa-1/T06-editor-otras-secciones.md): Editor: educación, skills, proyectos, idiomas, certificaciones y sección genérica
- [T11](../etapa-2/T11-cargar-oferta.md): Cargar una oferta pegando el texto
