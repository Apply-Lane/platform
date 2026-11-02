---
status: accepted
date: 2026-11-01
---

# El CV se guarda como estructura tipada, no como documento

La IA sugiere cambios por sección y por bullet, el usuario los acepta o rechaza uno por uno, y el análisis ATS evalúa requisitos contra partes concretas del CV. Nada de eso funciona sobre un documento libre (texto, Markdown o DOCX): habría que adivinar dónde aplicar cada cambio. Decidimos guardar el CV como una estructura tipada con todo lo que un CV puede tener (datos de contacto, resumen, experiencia con puestos y bullets, educación, skills, proyectos, idiomas, certificaciones y las secciones que aparezcan) y que los templates solo rendericen esa estructura a PDF. El contenido y el diseño quedan separados: cambiar de template nunca toca el contenido.

## Opciones consideradas

- **Documento libre (Markdown o editor rich-text)**: más fácil de arrancar e importar, pero las sugerencias no tienen a qué apuntar y el export depende del formato de origen. Rechazada.
- **Híbrido (estructura para encabezados, texto libre por sección)**: deja la granularidad por bullet fuera del alcance de la IA. Rechazada.

## Consecuencias

- Importar un CV existente (PDF o DOCX) requiere un paso de extracción a la estructura, con revisión del usuario.
- Cada sugerencia referencia un elemento de la estructura (por ejemplo, el tercer bullet de un puesto), y aceptar es reemplazar ese elemento.
- El esquema de la estructura es la pieza más estable del sistema; cambiarlo implica migrar los CVs guardados.
