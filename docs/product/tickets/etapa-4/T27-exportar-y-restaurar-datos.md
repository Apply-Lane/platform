# T27: Exportar y restaurar los datos de la cuenta

| | |
|---|---|
| **Etapa** | 4 |
| **Label** | `ready-for-agent` |
| **Docs** | [Etapa 4, cuenta y datos](../../features/etapa-4-completar-mvp.md) |
| **Pantallas** | Cuenta (`d-cuenta`) |

## Parent

#2

## Qué construir

El usuario descarga un archivo con todos los datos de su cuenta y lo puede volver a cargar para recuperarlos, en la misma máquina o en otra.

## Incluye

- Exportar un único archivo en un formato abierto y documentado, con versión del esquema.
- Restaurar desde ese archivo, con confirmación si la cuenta tiene datos y explicación de qué pasa con los existentes.
- La API key no se incluye salvo pedido explícito.

## No incluye

- Respaldos automáticos programados.
- Sincronización entre máquinas.

## Criterios de aceptación

- [ ] Exportar y restaurar en una instalación limpia deja todo igual, incluidos los CVs enviados intactos (test automatizado de ida y vuelta).
- [ ] Un archivo inválido o de otra versión del esquema se rechaza con un mensaje claro, sin tocar los datos.
- [ ] El formato queda documentado en el repo.
- [ ] Cumple la [definición de terminado](../README.md#definición-de-terminado).

## Cómo probarlo

En Chrome con Responsive Viewer, como dice [cómo probar en Chrome](../README.md#cómo-probar-en-chrome), y además:

1. Exportar, levantar la app desde cero con volúmenes nuevos y restaurar.
2. Intentar restaurar un archivo modificado a mano.

## Skills

- `implement` con el número del ticket: implementa con `tdd` en los límites acordados y cierra con `code-review` contra este ticket.
- `tdd`: empezar por el test de ida y vuelta.
- `pr` para la descripción del PR.
- `diagnosing-bugs` si algo se rompe y la causa no es obvia.

## Blocked by

- [T20](../etapa-3/T20-detalle-y-novedades.md): Detalle de postulación y novedades
