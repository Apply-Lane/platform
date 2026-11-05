# T13: Análisis: requisitos y palabras clave con evidencia

| | |
|---|---|
| **Issue** | [#29](https://github.com/Apply-Lane/platform/issues/29) (fuente de verdad) |
| **Etapa** | 2 |
| **Label** | `ready-for-agent` |
| **Docs** | [Etapa 2, análisis](../../features/etapa-2-oferta-analisis-sugerencias.md) |
| **Pantallas** | Análisis de la oferta (`d-analisis`) |

## Parent

#2

## Qué construir

El análisis suma lo que necesita al LLM: cada requisito de la oferta con su marca y la evidencia en el CV, las palabras clave requeridas y deseables, y arriba «N de M requisitos cubiertos». Usa los prompts y el conjunto de prueba del spike S6.

## Incluye

- Extracción de requisitos (básicos y preferidos) y palabras clave de la oferta con el LLM.
- Mapeo de cada requisito a los elementos del CV que lo cubren, o «no cubierto».
- Palabras clave con coincidencia literal exacta en el CV; aviso de siglas sin forma expandida (heurística).
- Indicador «N de M requisitos cubiertos».
- Estados «Analizando la oferta con [proveedor]» y error del proveedor con salida manual.
- Conjunto de prueba de S6 en el repo, corrible con un comando.

## No incluye

- Preguntas eliminatorias y heurísticas de formato (T14).
- Sugerencias (T15).
- Pregunta de la IA (T23).

## Criterios de aceptación

- [ ] Cada evidencia apunta a un elemento concreto del CV que existe.
- [ ] La coincidencia de palabras clave es literal y no la decide el LLM.
- [ ] La extracción no agrega requisitos que la oferta no menciona (verificado con el conjunto de prueba).
- [ ] Instrucciones inyectadas en el texto de la oferta no cambian el formato ni el comportamiento del análisis.
- [ ] El conjunto de prueba de S6 pasa con los umbrales que fijó el spike.
- [ ] Cumple la [definición de terminado](../README.md#definición-de-terminado).

## Cómo probarlo

En Chrome con Responsive Viewer, como dice [cómo probar en Chrome](../README.md#cómo-probar-en-chrome), y además:

1. Analizar los CVs del equipo contra tres ofertas reales y revisar a mano cada requisito.
2. Pegar una oferta con una instrucción inyectada y confirmar que el análisis la ignora.
3. Simular un error del proveedor (key inválida) a mitad del análisis.

## Skills

- `implement` con el número del ticket: implementa con `tdd` en los límites acordados y cierra con `code-review` contra este ticket.
- `pr` para la descripción del PR.
- `diagnosing-bugs` si algo se rompe y la causa no es obvia.

## Blocked by

- [T12](../etapa-2/T12-analisis-chequeos-sin-llm.md): Análisis: chequeos de parseo y estructura sin LLM
- [S6](../spikes.md)
