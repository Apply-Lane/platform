# T27: Exportar los datos de la cuenta

| | |
|---|---|
| **Issue** | [#43](https://github.com/Apply-Lane/platform/issues/43) (fuente de verdad) |
| **Etapa** | 4 |
| **Label** | `ready-for-agent` |
| **Docs** | [Etapa 4, cuenta y datos](../../features/etapa-4-completar-mvp.md) |
| **Pantallas** | Cuenta (`d-cuenta`) |

## Parent

#2

## Qué construir

El usuario descarga un archivo con todos los datos de su cuenta, para tener una copia propia de todo lo que guardó.

## Incluye

- Exportar un único archivo en un formato abierto y documentado, con versión del esquema.
- La API key no se incluye salvo pedido explícito.

## No incluye

- Restaurar desde el archivo (fuera del MVP, decisión del equipo).
- Respaldos automáticos programados.
- Sincronización entre máquinas.

## Criterios de aceptación

- [ ] El archivo incluye todos los datos de la cuenta, con los CVs enviados tal como se guardaron (test automatizado que compara el archivo con la base).
- [ ] La exportación no modifica ningún dato.
- [ ] El formato queda documentado en el repo.
- [ ] Cumple la [definición de terminado](../README.md#definición-de-terminado).

## Cómo probarlo

En Chrome con Responsive Viewer, como dice [cómo probar en Chrome](../README.md#cómo-probar-en-chrome), y además:

1. Exportar una cuenta con CVs, versiones, ofertas y postulaciones, y revisar que el archivo tenga todo.
2. Abrir el archivo exportado y confirmar que se lee sin la app.

## Skills

- `implement` con el número del ticket: implementa con `tdd` en los límites acordados y cierra con `code-review` contra este ticket.
- `tdd`: empezar por el test que compara el archivo con la base.
- `pr` para la descripción del PR.
- `diagnosing-bugs` si algo se rompe y la causa no es obvia.

## Blocked by

- [T20](../etapa-3/T20-detalle-y-novedades.md): Detalle de postulación y novedades
