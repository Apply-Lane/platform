# T24: Importar un CV desde PDF o DOCX

| | |
|---|---|
| **Issue** | [#40](https://github.com/Apply-Lane/platform/issues/40) (fuente de verdad) |
| **Etapa** | 4 |
| **Label** | `ready-for-agent` |
| **Docs** | [Etapa 4, importación de CV](../../features/etapa-4-completar-mvp.md) |
| **Pantallas** | Lista de CVs base (`d-cvs`), editor de contenido |

## Parent

#2

## Qué construir

El usuario sube su CV en PDF o DOCX; la app extrae el contenido a la estructura del CV con el enfoque que eligió S8, y el usuario lo revisa en el editor antes de guardarlo como CV base.

## Incluye

- Subir PDF o DOCX desde la lista de CVs base.
- Extracción de texto y paso a la estructura con el LLM (y contenedor aparte si S8 lo recomendó).
- Revisión en el editor con lo extraído marcado como pendiente de confirmar.
- Rechazo de PDF sin capa de texto con mensaje claro (salvo que S8 haya sumado un modelo visual).

## No incluye

- Importar desde LinkedIn o JSON Resume.
- Importar fotos (pregunta #30).

## Criterios de aceptación

- [ ] Nada se guarda como CV base sin confirmación del usuario.
- [ ] La extracción no completa campos que el documento no tiene.
- [ ] Los 6 CVs de prueba de S8 se importan con los errores dentro de lo que aceptó el spike.
- [ ] El archivo solo sale de la máquina hacia el LLM configurado.
- [ ] Cumple la [definición de terminado](../README.md#definición-de-terminado).

## Cómo probarlo

En Chrome con Responsive Viewer, como dice [cómo probar en Chrome](../README.md#cómo-probar-en-chrome), y además:

1. Importar un CV de dos columnas en PDF y uno en DOCX y revisar cada sección.
2. Subir un PDF escaneado y ver el mensaje.

## Skills

- `implement` con el número del ticket: implementa con `tdd` en los límites acordados y cierra con `code-review` contra este ticket.
- `pr` para la descripción del PR.
- `diagnosing-bugs` si algo se rompe y la causa no es obvia.

## Blocked by

- [T06](../etapa-1/T06-editor-otras-secciones.md): Editor: educación, skills, proyectos, idiomas, certificaciones y sección genérica
- [S8](../spikes.md)
