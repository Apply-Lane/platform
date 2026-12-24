# Apply Lane: platform

Plataforma para optimizar, personalizar y gestionar CVs y postulaciones laborales con IA. Código en dos proyectos independientes (ADR-0004): `front/` (Next) y `back/` (Nest + Prisma), cada uno con su `package.json`. Aparte, `pdf/` es el servicio que imprime HTML en PDF (ADR-0007). El front genera los tipos de la API desde `back/openapi.json`. Cómo levantarlo y correr los chequeos: `README.md`.

## Dónde está cada cosa

- `GLOSSARY.md`: glosario del dominio. Leerlo antes de nombrar cualquier entidad.
- `docs/product/alcance-mvp.md`: alcance vigente del MVP. Donde difiera de la visión, manda el alcance.
- `docs/product/vision.md`: visión del producto (portada del Google Doc original).
- `docs/product/preguntas-abiertas.md`: las preguntas con las que se definió el MVP y su decisión. Una pregunta marcada «abierta» no es una decisión tomada.
- `docs/adr/`: decisiones difíciles de revertir y por qué. Leer las que toquen el área antes de proponer cambios.
- `docs/research/`: notas de investigación con fuentes.
- `back/AGENTS.md`: módulos del back, sus reglas (ADR-0006) y cómo agregar un endpoint. Leerlo antes de tocar `back/`.
- `front/AGENTS.md`: cómo lee y cambia datos el front, dónde va cada cosa y cómo sumar una pantalla. Leerlo antes de tocar `front/`.
- `pdf/AGENTS.md`: qué recibe y qué responde el servicio `pdf`, y cómo se prueba. Leerlo antes de tocar `pdf/`.
- `docs/guias/`: guías para una tarea puntual (formularios, métricas, datos de una cuenta, secciones del CV). `back/AGENTS.md` y `front/AGENTS.md` dicen cuándo leer cada una.
- `docs/design/direccion-de-diseno.md`: dirección de diseño. Los valores están en `docs/design/mocks/tokens.css` (fuente única de tokens). Las pantallas se iteran en el archivo de Figma «Apply Lane» (link en el doc); `docs/design/mocks/` es la galería HTML, útil para explorar variantes de una pantalla puntual; `docs/design/referencias/` las imágenes de referencia del equipo.
- `PRODUCT.md` y `DESIGN.md` (raíz, en inglés): archivos que lee el plugin `impeccable`. Se derivan de los docs en español y del `tokens.css`; si difieren, mandan los docs en español.

## Convenciones

- **Idioma**: todo lo interno del sistema va en inglés: código, identificadores, archivos, rutas del front y del back, parámetros, claves, proyectos de test y artefactos. Los nombres de las entidades salen del glosario, que los lista entre paréntesis. En español queda solo lo que se ve en la página y las explicaciones para el equipo: documentación, comentarios, commits y títulos de los tests.
- **Comentarios en el código**: el código se explica con sus nombres y sus tipos. Un comentario dice solo lo que el código no puede: un porqué que no es obvio, una trampa o una directiva que lee una herramienta. Una o dos líneas; la explicación larga va en la descripción del PR o en un ADR.
- El trabajo se trackea en GitHub Issues de `Apply-Lane/platform`. Cambios por PR a `main`.
- Ramas, commits y títulos de PR siguen un formato que la CI valida en cada PR (`.github/workflows/conventions.yml`). Los PRs se mergean con merge commit, así que cada commit de la rama llega tal cual a `main`.
  - **Rama** ([Conventional Branch](https://conventionalbranch.org/)): `<tipo>/<número de issue>-<slug>`, con tipo `feature` o `feat`, `bugfix` o `fix`, `hotfix`, `release` o `chore`, en minúsculas y con guiones. Ejemplo: `feat/19-cargar-cv-base`. Docs y CI van en `chore/`. Quedan exentas `main` y `dependabot/…`.
  - **Commit y título de PR** ([Conventional Commits](https://www.conventionalcommits.org/es/v1.0.0/)): `tipo(ámbito): descripción`, con tipo `feat`, `fix`, `docs`, `build`, `ci`, `chore`, `refactor`, `test`, `perf` o `style`, ámbito opcional y descripción en español. Commit: `fix(back): la fecha de postulación se guarda en UTC`. Título: `feat(front): cargar el CV base desde un PDF`. Los merge commits quedan exentos.
  - **Comentario de review** ([Conventional Comments](https://conventionalcomments.org/)): `etiqueta (decoración): asunto`, con la skill `conventional-comments`. Ejemplo: `issue (blocking): el endpoint devuelve el CV de otra cuenta`.
- Todo PR que cambie el front o agregue o modifique una vista trae capturas o video del flujo agregado o cambiado en su descripción. Detalle en `docs/product/tickets/README.md`, «Evidencia visual en los PRs».
- En la descripción de un PR, `Closes #n` cierra el issue al mergear y `Refs #n` solo lo enlaza. Usar `Refs` cuando el PR no completa el issue (por ejemplo, la nota de un spike que todavía espera la decisión del equipo).
- Las hipótesis en los docs están marcadas como tales. No convertirlas en decisiones sin confirmación del equipo.

## Skills

- Para documentación, glosario, ADRs y tickets se usan las skills de Matt Pocock (`grill-with-docs`, `domain-modeling`, `to-spec`, `to-tickets`, `triage`), copiadas en `.claude/skills/` para que todo el equipo use las mismas versiones sin instalar nada. Procedencia y cómo actualizarlas: `.claude/skills/README.md`.
- Para la galería de mocks se usa `ui-collage`, también en `.claude/skills/`, escrita para este repo.
- Para editar el archivo de Figma desde Claude se usa `figma-designer`, en `.claude/skills/`, adaptada al repo. Necesita el plugin oficial de Figma (`figma@claude-plugins-official`), que cada uno instala con `/plugin`.
- Para diseñar, rediseñar, revisar o pulir una pantalla o un componente (mocks, Figma o `front/`) se cargan las dos skills de diseño: `impeccable` y `taste-skill:design-taste-frontend`. `taste-skill` aporta ideas al arrancar y hace la segunda pasada, `impeccable` conduce el trabajo; si chocan, mandan `docs/design/direccion-de-diseno.md` y `tokens.css`. El reparto está en ese doc, sección 14, «Cómo se usan juntas `impeccable` y `taste-skill`»: leerlo antes de la primera edición.
- `ui-ux-pro-max` y `landing-page-design` son skills personales de quien las instaló, no del repo. Lo que aportaron está escrito en `docs/design/direccion-de-diseno.md`.
- No invocar `superpowers` en este repo. Si el equipo lo quiere para la fase de construcción, lo decide al empezar a codear y lo anota acá.
- `.claude/settings.json` (scope proyecto, commiteado) deja desactivados los plugins `mattpocock-skills` y `superpowers` para que no se dupliquen ni se mezclen con las skills del repo, y activados `impeccable` y `taste-skill` con sus marketplaces declarados, para que Claude Code ofrezca instalarlos al abrir el repo. Para cambiarlo, editar ese archivo por PR.

## Agent skills

### Issue tracker

Los issues viven en GitHub Issues de `Apply-Lane/platform` (CLI `gh`). See `docs/agents/issue-tracker.md`.

### Triage labels

Las cinco labels de triage por defecto: `needs-triage`, `needs-info`, `ready-for-agent`, `ready-for-human`, `wontfix`. See `docs/agents/triage-labels.md`.

### Domain docs

Single-context: `GLOSSARY.md` en la raíz y ADRs en `docs/adr/`. See `docs/agents/domain.md`.
