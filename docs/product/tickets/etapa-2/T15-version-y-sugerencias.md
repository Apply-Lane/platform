# T15: Versión de CV derivada y sugerencias: aceptar y rechazar

| | |
|---|---|
| **Issue** | [#31](https://github.com/Apply-Lane/platform/issues/31) (fuente de verdad) |
| **Etapa** | 2 |
| **Label** | `ready-for-agent` |
| **Docs** | [Etapa 2, sugerencias](../../features/etapa-2-oferta-analisis-sugerencias.md), [Dirección de diseño §12, editor](../../../design/direccion-de-diseno.md) |
| **Pantallas** | Editor de contenido con sugerencias (`d-editor`) |

## Parent

#2

## Qué construir

Desde el análisis, el usuario pide sugerencias: se crea una versión de CV derivada del CV base y asociada a la oferta, y el editor muestra cada sugerencia sobre el elemento que toca, como decidió el spike S3. El usuario acepta o rechaza cada una y ve el cambio al instante.

## Incluye

- Botón «Ver sugerencias en el editor» en el análisis.
- Creación de la versión de CV derivada; el CV base no cambia.
- Generación de sugerencias por elemento con el LLM, con los prompts de S6.
- Presentación de cada sugerencia según S3: ruta del elemento, original, propuesta, porqué en una línea.
- Aceptar y rechazar; estados pendiente, aceptada y rechazada guardados con el texto original y la fecha.
- Sugerencias decididas colapsadas con su estado.
- Deshacer después de aceptar vuelve al original y la sugerencia a pendiente.

## No incluye

- Modificar (T16).
- Etiquetas, lista e historial de versiones (T17).
- Pregunta de la IA (T23).

## Criterios de aceptación

- [ ] Cada sugerencia apunta a un único elemento, nunca a una sección.
- [ ] Aceptar reemplaza el elemento y la vista previa lo refleja al instante.
- [ ] Ninguna sugerencia se aplica sin decisión del usuario.
- [ ] Ninguna sugerencia agrega experiencia, skills, empresas, fechas o números que no estén en el CV (chequeo automático del spike S6 y conjunto de prueba).
- [ ] Un requisito no cubierto no genera sugerencia.
- [ ] El CV base queda idéntico después de aceptar sugerencias.
- [ ] Cada decisión queda registrada para la métrica 2; deshacer una aceptación no cuenta como decisión.
- [ ] Cumple la [definición de terminado](../README.md#definición-de-terminado).

## Cómo probarlo

En Chrome con Responsive Viewer, como dice [cómo probar en Chrome](../README.md#cómo-probar-en-chrome), y además:

1. Pedir sugerencias, aceptar dos, rechazar una y deshacer una aceptación.
2. Abrir el CV base y confirmar que no cambió.
3. Decidir sugerencias en 1280 × 800.

## Skills

- `implement` con el número del ticket: implementa con `tdd` en los límites acordados y cierra con `code-review` contra este ticket.
- `pr` para la descripción del PR.
- `diagnosing-bugs` si algo se rompe y la causa no es obvia.

## Blocked by

- [T07](../etapa-1/T07-deshacer-y-rehacer.md): Deshacer y rehacer en el editor
- [T13](../etapa-2/T13-analisis-requisitos-y-palabras-clave.md): Análisis: requisitos y palabras clave con evidencia
