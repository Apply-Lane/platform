# T11: Cargar una oferta pegando el texto

| | |
|---|---|
| **Issue** | [#27](https://github.com/Apply-Lane/platform/issues/27) (fuente de verdad) |
| **Etapa** | 2 |
| **Label** | `ready-for-agent` |
| **Docs** | [Etapa 2, ofertas](../../features/etapa-2-oferta-analisis-sugerencias.md), [ADR-0002](../../../adr/0002-oferta-postulacion-cv-enviado.md) |
| **Pantallas** | Nueva oferta (`d-oferta`) |

## Parent

#2

## Qué construir

El usuario pega el texto de una oferta; la IA completa empresa, puesto y fecha de publicación, el usuario corrige y la guarda. Ve sus ofertas guardadas en una lista.

## Incluye

- Pantalla «Nueva oferta» con área grande para pegar el texto y campos editables arriba.
- Extracción de empresa, puesto y fecha de publicación con el LLM.
- Guardar la oferta con su texto original y la fecha y hora de carga (métrica 1).
- Lista de ofertas con empresa, puesto, fecha de publicación y fecha de carga; estado vacío; contador en la sidebar.
- Abrir una oferta guardada.

## No incluye

- Análisis (T12 a T14).
- Cargar desde URL (T25).
- Postular (T18).

## Criterios de aceptación

- [ ] Si la IA no encuentra un dato, el campo queda vacío; nunca se inventa una fecha.
- [ ] El usuario puede guardar aunque la extracción falle, completando a mano.
- [ ] Sin LLM configurado, los campos se completan a mano y se ve el link a la configuración.
- [ ] Una oferta guardada no aparece en postulaciones.
- [ ] Funciona con ofertas en español y en inglés.
- [ ] Mientras extrae, los campos muestran skeleton.
- [ ] Cumple la [definición de terminado](../README.md#definición-de-terminado).

## Cómo probarlo

En Chrome con Responsive Viewer, como dice [cómo probar en Chrome](../README.md#cómo-probar-en-chrome), y además:

1. Pegar una oferta real en español y otra en inglés; corregir un dato y guardar.
2. Pegar una oferta sin fecha de publicación y confirmar que el campo queda vacío.
3. Cargar una oferta desde 1280 × 800.

## Skills

- `implement` con el número del ticket: implementa con `tdd` en los límites acordados y cierra con `code-review` contra este ticket.
- `pr` para la descripción del PR.
- `diagnosing-bugs` si algo se rompe y la causa no es obvia.

## Blocked by

- [T10](../etapa-2/T10-configurar-llm.md): Configurar el LLM y probar la conexión
