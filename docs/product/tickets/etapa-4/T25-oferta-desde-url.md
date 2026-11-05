# T25: Cargar una oferta desde su URL

| | |
|---|---|
| **Issue** | [#41](https://github.com/Apply-Lane/platform/issues/41) (fuente de verdad) |
| **Etapa** | 4 |
| **Label** | `ready-for-agent` |
| **Docs** | [Etapa 4, URL de oferta](../../features/etapa-4-completar-mvp.md) |
| **Pantallas** | Nueva oferta (`d-oferta`) |

## Parent

#2

## Qué construir

El usuario pega la URL de una oferta y la app intenta traer el texto, solo para los sitios que recomendó S9. Si falla, lo dice y deja pegar el texto.

## Incluye

- Campo de URL en «Nueva oferta».
- Traer el texto de los sitios recomendados por S9; extracción igual que T11.
- URL guardada en la oferta aunque el texto se pegue a mano.

## No incluye

- Sitios que S9 descartó o cuyos términos no lo permiten.
- Extensión de navegador (post-MVP).

## Criterios de aceptación

- [ ] Si falla, el mensaje no culpa al usuario y el texto se puede pegar sin perder la URL.
- [ ] Funciona con al menos una oferta real de cada sitio recomendado.
- [ ] Si S9 recomendó no construirlo, este ticket se cierra sin implementar.
- [ ] Cumple la [definición de terminado](../README.md#definición-de-terminado).

## Cómo probarlo

En Chrome con Responsive Viewer, como dice [cómo probar en Chrome](../README.md#cómo-probar-en-chrome), y además:

1. Cargar una oferta de cada sitio recomendado.
2. Pegar una URL de un sitio con login y ver el fallback.

## Skills

- `implement` con el número del ticket: implementa con `tdd` en los límites acordados y cierra con `code-review` contra este ticket.
- `pr` para la descripción del PR.
- `diagnosing-bugs` si algo se rompe y la causa no es obvia.

## Blocked by

- [T11](../etapa-2/T11-cargar-oferta.md): Cargar una oferta pegando el texto
- [S9](../spikes.md)
