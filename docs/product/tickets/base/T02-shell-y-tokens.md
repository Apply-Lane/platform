# T02: Shell de la app con tokens y navegación responsive

| | |
|---|---|
| **Etapa** | Base |
| **Label** | `ready-for-agent` |
| **Docs** | [Dirección de diseño §2, §4 a §12](../../../design/direccion-de-diseno.md) |
| **Pantallas** | Shell de todas las pantallas (Figma «Apply Lane») |

## Parent

#2

## Qué construir

La app tiene su estructura visual: sidebar con la navegación (Inicio, CVs base, Ofertas, Postulaciones, Versiones, Cuenta), topbar con la acción primaria y el menú de cuenta con el cambio de modo oscuro y claro. Funciona en celular, tablet y escritorio. Las secciones todavía muestran su estado vacío.

## Incluye

- Tokens de `tokens.css` cargados en Tailwind; estilos de texto con nombre de la dirección de diseño; tipografía Geist.
- Sidebar con navegación en pills; se colapsa a rail de íconos con tooltips en escritorio. En celular, la navegación que muestre Figma.
- Topbar con botón de colapsar, acción primaria contextual y avatar con menú de cuenta.
- Modo oscuro por defecto y modo claro, con el toggle en el menú de cuenta; la elección se recuerda.
- Página de estado vacío para cada sección, con la acción siguiente.
- Íconos Phosphor.

## No incluye

- El buscador global (sin ticket en el MVP; se agrega cuando haya qué buscar).
- Contadores reales en la navegación (los suma cada ticket de su sección).
- Contenido de las secciones.

## Criterios de aceptación

- [ ] Las seis secciones se navegan desde la sidebar y cada una muestra su estado vacío.
- [ ] La sidebar se colapsa y se expande en escritorio; en 360 y 390 px de ancho la navegación es un menú que no tapa el contenido de forma permanente.
- [ ] El cambio de modo aplica a toda la app al instante y persiste al recargar.
- [ ] Ningún color, tamaño de texto o radio está escrito a mano fuera de los tokens.
- [ ] La navegación se recorre entera con teclado y el foco se ve en los dos modos.
- [ ] El contraste de texto cumple WCAG AA en los dos modos.
- [ ] Cumple la [definición de terminado](../README.md#definición-de-terminado).

## Cómo probarlo

En Chrome con Responsive Viewer, como dice [cómo probar en Chrome](../README.md#cómo-probar-en-chrome), y además:

1. Recorrer las seis secciones en Responsive Viewer con los cinco tamaños.
2. Cambiar de modo y recargar.
3. Recorrer la navegación solo con Tab y Enter.
4. Comparar contra el shell de Figma en 1440 × 900 y en su versión mobile en 390 × 844.

## Skills

- `implement` con el número del ticket: implementa con `tdd` en los límites acordados y cierra con `code-review` contra este ticket.
- `pr` para la descripción del PR.
- `diagnosing-bugs` si algo se rompe y la causa no es obvia.

## Blocked by

- [T01](../base/T01-esqueleto-monorepo.md): Esqueleto del monorepo en Docker
