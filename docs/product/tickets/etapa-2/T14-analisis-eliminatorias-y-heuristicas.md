# T14: Análisis: preguntas eliminatorias y heurísticas

| | |
|---|---|
| **Issue** | [#30](https://github.com/Apply-Lane/platform/issues/30) (fuente de verdad) |
| **Etapa** | 2 |
| **Label** | `ready-for-agent` |
| **Docs** | [Etapa 2, análisis](../../features/etapa-2-oferta-analisis-sugerencias.md) |
| **Pantallas** | Análisis de la oferta (`d-analisis`) |

## Parent

#2

## Qué construir

El análisis queda completo con las dos últimas categorías: las preguntas eliminatorias que detecta en la oferta, separadas del CV, y las heurísticas marcadas como tales.

## Incluye

- Detección en la oferta de autorización de trabajo, ubicación o huso horario, salario y años exigidos, con aviso para responderlas con consistencia.
- Heurísticas: foto, DNI, fecha de nacimiento o estado civil para empleadores de EE.UU.; una sola columna; contexto de empresas locales.
- Marca visible «heurística» en cada una.

## No incluye

- Responder las preguntas eliminatorias por el usuario.
- Sugerencias sobre heurísticas (T15).

## Criterios de aceptación

- [ ] Las preguntas eliminatorias aparecen en su propia categoría y no cuentan en «N de M requisitos cubiertos».
- [ ] Ninguna heurística se presenta como regla verificable.
- [ ] Una oferta sin preguntas eliminatorias lo dice en lugar de mostrar la categoría vacía.
- [ ] Cumple la [definición de terminado](../README.md#definición-de-terminado).

## Cómo probarlo

En Chrome con Responsive Viewer, como dice [cómo probar en Chrome](../README.md#cómo-probar-en-chrome), y además:

1. Analizar una oferta con requisito de autorización de trabajo en EE.UU. y rango salarial.
2. Analizar un CV con fecha de nacimiento contra una oferta de EE.UU.

## Skills

- `implement` con el número del ticket: implementa con `tdd` en los límites acordados y cierra con `code-review` contra este ticket.
- `pr` para la descripción del PR.
- `diagnosing-bugs` si algo se rompe y la causa no es obvia.

## Blocked by

- [T13](../etapa-2/T13-analisis-requisitos-y-palabras-clave.md): Análisis: requisitos y palabras clave con evidencia
