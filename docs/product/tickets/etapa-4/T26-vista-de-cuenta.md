# T26: Vista de cuenta

| | |
|---|---|
| **Issue** | [#42](https://github.com/Apply-Lane/platform/issues/42) (fuente de verdad) |
| **Etapa** | 4 |
| **Label** | `ready-for-agent` |
| **Docs** | [Etapa 4, cuenta y datos](../../features/etapa-4-completar-mvp.md) |
| **Pantallas** | Cuenta (`d-cuenta`) |

## Parent

#2

## Qué construir

El usuario ve en un solo lugar todo lo que hay en su cuenta: cantidades y acceso a CVs base, versiones, ofertas, postulaciones, configuración del LLM y métricas.

## Incluye

- Sección Cuenta con cantidades y links a cada parte.
- Acceso a la configuración del LLM (T10) y a las métricas (T21, T22).
- Texto que explica dónde se guardan los datos y que no salen de la máquina salvo hacia el LLM.

## No incluye

- Exportar los datos (T27).
- Borrar la cuenta entera.

## Criterios de aceptación

- [ ] Las cantidades coinciden con lo que hay en cada sección.
- [ ] Cada cantidad lleva a su sección.
- [ ] Cumple la [definición de terminado](../README.md#definición-de-terminado).

## Cómo probarlo

En Chrome con Responsive Viewer, como dice [cómo probar en Chrome](../README.md#cómo-probar-en-chrome), y además:

1. Comparar cada cantidad con su sección.
2. Ver la cuenta en los dos tamaños.

## Skills

- `implement` con el número del ticket: implementa con `tdd` en los límites acordados y cierra con `code-review` contra este ticket.
- `pr` para la descripción del PR.
- `diagnosing-bugs` si algo se rompe y la causa no es obvia.

## Blocked by

- [T22](../etapa-3/T22-metricas-de-resultados.md): Métricas de resultados (3, 4 y 5)
