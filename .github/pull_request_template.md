<!--
Título: «tipo(ámbito): descripción» en español (Conventional Commits). Ejemplo: «feat(front): cargar el CV base desde un PDF». Formato y tipos: AGENTS.md, «Convenciones».
Enlazar el ticket: «Closes #n» cierra el issue al mergear; «Refs #n» solo lo enlaza.
Usar «Refs» cuando el PR no completa el issue (por ejemplo, la nota de un spike que espera la decisión del equipo).
Estructura y ejemplos de cada sección: skill `pr` (.claude/skills/pr/SKILL.md).
-->

Closes #

## Summary

<!-- La vista más chica que deje claro el cambio: diagrama, árbol de componentes, diff resumido. -->

## Evidence

<!--
Obligatorio si el PR cambia el front o agrega o modifica una vista: capturas o video del flujo agregado o cambiado.
- Captura para un cambio estático; video o GIF cuando hay interacción; antes y después si la vista ya existía.
- En 1280 × 800 y modo oscuro. Modo claro si el cambio toca colores.
- Arrastrar los archivos acá; no commitearlos.
- Si el cambio en front/ no tiene efecto visible, escribir «Sin cambio visual» en lugar de adjuntar imágenes.
La CI lo verifica (workflow «Evidencia visual»): sin capturas, video ni esa frase, falla. Escrito acá, dentro del comentario, no cuenta.
Detalle: docs/product/tickets/README.md, «Evidencia visual en los PRs».
Para el resto: el test que antes fallaba y ahora pasa, o la salida que lo muestra.
-->

- **Before:**
  **After:**

## Merge Danger

**Door:** <!-- one-way o two-way -->

**Blast Radius:**
