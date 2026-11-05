# T18: Registrar una postulación y adjuntar el CV enviado

| | |
|---|---|
| **Etapa** | 3 |
| **Label** | `ready-for-agent` |
| **Docs** | [Etapa 3, postulaciones](../../features/etapa-3-versiones-postulaciones-metricas.md), [ADR-0002](../../../adr/0002-oferta-postulacion-cv-enviado.md) |
| **Pantallas** | Postulaciones (`d-postulaciones`) |

## Parent

#2

## Qué construir

El tablero es un panel de seguimiento: el usuario registra cualquier postulación, desde una oferta guardada o desde el tablero con solo empresa y puesto. Si quiere, adjunta el CV que envió: una versión de CV (se guarda una copia inmutable) o el PDF que mandó. Se guardan la fecha y el tiempo hasta postular.

## Incluye

- Acción «Registrar postulación» desde una oferta guardada y desde una versión.
- «Nueva postulación» desde el tablero con solo empresa y puesto: se crea por debajo una oferta mínima (texto y fecha de publicación opcionales).
- Adjuntar el CV (opcional): elegir una versión de CV o subir un PDF; fecha de postulación (por defecto hoy, editable).
- CV enviado inmutable: copia de la versión o el PDF tal cual, guardado localmente; sin adjunto, «sin CV enviado».
- Tiempo hasta postular en días; «sin dato» si la oferta no tiene fecha de publicación.
- Estado inicial Aplicado.
- Contador de postulaciones en la versión y en la sidebar.

## No incluye

- Tablero (T19).
- Novedades (T20).

## Criterios de aceptación

- [ ] No se puede crear una postulación sin oferta; la oferta puede ser mínima.
- [ ] Se puede crear sin CV; queda marcada «sin CV enviado» en el tablero y en el detalle.
- [ ] Un PDF adjunto se guarda tal cual y se puede descargar igual; no aparece como versión de CV.
- [ ] Un archivo que no es PDF o que pesa más de 5 MB se rechaza con un mensaje claro.
- [ ] A una postulación sin CV se le puede adjuntar uno después, una sola vez; una vez adjunto, no se cambia ni se quita.
- [ ] Editar la versión después no cambia el CV enviado (test automatizado).
- [ ] El tiempo hasta postular se calcula bien y muestra «sin dato» cuando corresponde.
- [ ] No existe el estado «Pendiente de aplicar».
- [ ] Cumple la [definición de terminado](../README.md#definición-de-terminado).

## Cómo probarlo

En Chrome con Responsive Viewer, como dice [cómo probar en Chrome](../README.md#cómo-probar-en-chrome), y además:

1. Registrar una postulación, editar después la versión y confirmar que el CV enviado no cambió.
2. Registrar con una oferta sin fecha de publicación.
3. Desde el tablero, agregar una postulación con solo empresa y puesto, sin CV.
4. Agregar otra adjuntando un PDF y descargarlo desde el detalle.
5. A la postulación sin CV, adjuntarle una versión después y confirmar que ya no deja cambiarla.

## Skills

- `implement` con el número del ticket: implementa con `tdd` en los límites acordados y cierra con `code-review` contra este ticket.
- `tdd`: la inmutabilidad del CV enviado es el invariante del ADR-0002; escribir ese test primero.
- `pr` para la descripción del PR.
- `diagnosing-bugs` si algo se rompe y la causa no es obvia.

## Blocked by

- [T08](../etapa-1/T08-exportar-pdf.md): Exportar a PDF con el template fijo
- [T17](../etapa-3/T17-versiones-de-cv.md): Versiones de CV: lista, etiquetas, edición e historial
