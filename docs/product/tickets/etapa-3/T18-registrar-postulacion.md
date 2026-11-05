# T18: Registrar una postulación con CV enviado inmutable

| | |
|---|---|
| **Issue** | [#34](https://github.com/Apply-Lane/platform/issues/34) (fuente de verdad) |
| **Etapa** | 3 |
| **Label** | `ready-for-agent` |
| **Docs** | [Etapa 3, postulaciones](../../features/etapa-3-versiones-postulaciones-metricas.md), [ADR-0002](../../../adr/0002-oferta-postulacion-cv-enviado.md) |
| **Pantallas** | Postulaciones (`d-postulaciones`) |

## Parent

#2

## Qué construir

El usuario aplicó afuera y registra la postulación desde una oferta guardada o desde el tablero, eligiendo la versión de CV que envió. Se guarda una copia inmutable (el CV enviado), la fecha y el tiempo hasta postular.

## Incluye

- Acción «Registrar postulación» desde una oferta guardada y desde una versión.
- «Nueva postulación» desde el tablero con empresa y puesto: se crea por debajo una oferta mínima (texto y fecha de publicación opcionales).
- Elegir la versión de CV; fecha de postulación (por defecto hoy, editable).
- CV enviado como copia inmutable de la versión.
- Tiempo hasta postular en días; «sin dato» si la oferta no tiene fecha de publicación.
- Estado inicial Aplicado.
- Contador de postulaciones en la versión y en la sidebar.

## No incluye

- Tablero (T19).
- Novedades (T20).

## Criterios de aceptación

- [ ] No se puede crear una postulación sin versión de CV ni sin oferta; la oferta puede ser mínima.
- [ ] Editar la versión después no cambia el CV enviado (test automatizado).
- [ ] El tiempo hasta postular se calcula bien y muestra «sin dato» cuando corresponde.
- [ ] No existe el estado «Pendiente de aplicar».
- [ ] Cumple la [definición de terminado](../README.md#definición-de-terminado).

## Cómo probarlo

En Chrome con Responsive Viewer, como dice [cómo probar en Chrome](../README.md#cómo-probar-en-chrome), y además:

1. Registrar una postulación, editar después la versión y confirmar que el CV enviado no cambió.
2. Registrar con una oferta sin fecha de publicación.
3. Desde el tablero, agregar una postulación con empresa y puesto, eligiendo la versión.

## Skills

- `implement` con el número del ticket: implementa con `tdd` en los límites acordados y cierra con `code-review` contra este ticket.
- `tdd`: la inmutabilidad del CV enviado es el invariante del ADR-0002; escribir ese test primero.
- `pr` para la descripción del PR.
- `diagnosing-bugs` si algo se rompe y la causa no es obvia.

## Blocked by

- [T08](../etapa-1/T08-exportar-pdf.md): Exportar a PDF con el template fijo
- [T17](../etapa-3/T17-versiones-de-cv.md): Versiones de CV: lista, etiquetas, edición e historial
