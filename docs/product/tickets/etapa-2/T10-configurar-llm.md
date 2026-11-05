# T10: Configurar el LLM y probar la conexión

| | |
|---|---|
| **Issue** | [#26](https://github.com/Apply-Lane/platform/issues/26) (fuente de verdad) |
| **Etapa** | 2 |
| **Label** | `ready-for-agent` |
| **Docs** | [Etapa 2, configuración del LLM](../../features/etapa-2-oferta-analisis-sugerencias.md), [ADR-0003](../../../adr/0003-llm-intercambiable-local-first.md) |
| **Pantallas** | Cuenta (`d-cuenta`), menú de cuenta |

## Parent

#2

## Qué construir

El usuario configura el primer proveedor de LLM (el que recomendó S5) con su API key o la dirección de su modelo local, y prueba que funcione. Crea la interfaz única del LLM en Nest que usan todos los tickets con IA.

## Incluye

- Interfaz única del LLM en el backend, con salida estructurada validada por esquema.
- Implementación del primer proveedor.
- Pantalla de configuración: proveedor, API key o dirección del modelo, botón «Probar conexión».
- API key guardada solo en la máquina del usuario, nunca devuelta completa a la interfaz.
- Proveedor configurado visible abajo en la sidebar.
- Estado «LLM no configurado» reutilizable para las acciones de IA.

## No incluye

- Segundo proveedor (T28).
- Cualquier funcionalidad de IA (T11 en adelante).

## Criterios de aceptación

- [ ] «Probar conexión» confirma o muestra el error real del proveedor (key inválida, sin conexión, modelo no encontrado) en lenguaje claro.
- [ ] La API key se muestra enmascarada y se puede reemplazar o borrar.
- [ ] El código que use el LLM no conoce al proveedor: un test con un proveedor falso cubre la interfaz.
- [ ] Sin LLM configurado, todo lo de la etapa 1 sigue funcionando.
- [ ] El único pedido de red hacia afuera es al proveedor configurado.
- [ ] Cumple la [definición de terminado](../README.md#definición-de-terminado).

## Cómo probarlo

En Chrome con Responsive Viewer, como dice [cómo probar en Chrome](../README.md#cómo-probar-en-chrome), y además:

1. Configurar con una key válida y probar; reemplazarla por una inválida y probar.
2. En la pestaña Network de Chrome, confirmar que la key no viaja al frontend.
3. Ver la pantalla en los dos tamaños.

## Skills

- `implement` con el número del ticket: implementa con `tdd` en los límites acordados y cierra con `code-review` contra este ticket.
- `codebase-design`: la interfaz del LLM es un módulo profundo que usan muchos tickets; diseñarla antes de implementarla.
- `pr` para la descripción del PR.
- `diagnosing-bugs` si algo se rompe y la causa no es obvia.

## Blocked by

- [T02](../base/T02-shell-y-tokens.md): Shell de la app con tokens y navegación responsive
- [S5](../spikes.md)
