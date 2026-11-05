# T18: Registrar una postulación, con CV enviado inmutable si eligió versión

| | |
|---|---|
| **Etapa** | 3 |
| **Label** | `ready-for-agent` |
| **Docs** | [Etapa 3, postulaciones](../../features/etapa-3-versiones-postulaciones-metricas.md), [ADR-0002](../../../adr/0002-oferta-postulacion-cv-enviado.md) |
| **Pantallas** | Postulaciones (`d-postulaciones`) |

## Parent

#2

## Qué construir

El usuario aplicó afuera y registra la postulación desde la oferta. Si elige la versión que envió, se guarda una copia inmutable (el CV enviado); si ya se había postulado sin un CV de la app, la registra sin CV. Se guardan la fecha y el tiempo hasta postular.

## Incluye

- Acción «Registrar postulación» desde una oferta guardada y desde una versión.
- Registrar una postulación vieja o hecha por fuera creando en el momento una oferta mínima (empresa y puesto; texto y fecha de publicación opcionales).
- Elegir la versión de CV (opcional); fecha de postulación (por defecto hoy, editable).
- CV enviado como copia inmutable de la versión, cuando se eligió una; si no, la postulación figura como «sin CV enviado».
- Tiempo hasta postular en días; «sin dato» si la oferta no tiene fecha de publicación.
- Estado inicial Aplicado.
- Contador de postulaciones en la versión y en la sidebar.

## No incluye

- Tablero (T19).
- Novedades (T20).

## Criterios de aceptación

- [ ] No se puede crear una postulación sin oferta; la oferta puede ser mínima.
- [ ] Se puede crear sin versión de CV; queda marcada «sin CV enviado» en el tablero y en el detalle.
- [ ] Editar la versión después no cambia el CV enviado (test automatizado).
- [ ] El tiempo hasta postular se calcula bien y muestra «sin dato» cuando corresponde.
- [ ] No existe el estado «Pendiente de aplicar».
- [ ] Cumple la [definición de terminado](../README.md#definición-de-terminado).

## Cómo probarlo

En Chrome con Responsive Viewer, como dice [cómo probar en Chrome](../README.md#cómo-probar-en-chrome), y además:

1. Registrar una postulación, editar después la versión y confirmar que el CV enviado no cambió.
2. Registrar con una oferta sin fecha de publicación.
3. Registrar una postulación vieja con oferta mínima y sin CV.

## Skills

- `implement` con el número del ticket: implementa con `tdd` en los límites acordados y cierra con `code-review` contra este ticket.
- `tdd`: la inmutabilidad del CV enviado es el invariante del ADR-0002; escribir ese test primero.
- `pr` para la descripción del PR.
- `diagnosing-bugs` si algo se rompe y la causa no es obvia.

## Blocked by

- [T08](../etapa-1/T08-exportar-pdf.md): Exportar a PDF con el template fijo
- [T17](../etapa-3/T17-versiones-de-cv.md): Versiones de CV: lista, etiquetas, edición e historial
