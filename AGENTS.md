# Apply Lane: platform

Plataforma para optimizar, personalizar y gestionar CVs y postulaciones laborales con IA. Hoy el repo tiene solo documentación de producto; no hay código.

## Dónde está cada cosa

- `GLOSSARY.md`: glosario del dominio. Leerlo antes de nombrar cualquier entidad.
- `docs/product/alcance-mvp.md`: alcance vigente del MVP. Donde difiera de la visión, manda el alcance.
- `docs/product/vision.md`: visión del producto (portada del Google Doc original).
- `docs/product/preguntas-abiertas.md`: las preguntas con las que se definió el MVP y su decisión. Una pregunta marcada «abierta» no es una decisión tomada.
- `docs/adr/`: decisiones difíciles de revertir y por qué. Leer las que toquen el área antes de proponer cambios.
- `docs/research/`: notas de investigación con fuentes.

## Convenciones

- Documentación en español. Nombres de entidades, código e identificadores en inglés; el glosario los lista entre paréntesis.
- El trabajo se trackea en GitHub Issues de `Apply-Lane/platform`. Cambios por PR a `main`.
- Las hipótesis en los docs están marcadas como tales. No convertirlas en decisiones sin confirmación del equipo.

## Skills

- Para documentación, glosario, ADRs y tickets se usan las skills de Matt Pocock (`grill-with-docs`, `domain-modeling`, `to-spec`, `to-tickets`, `triage`), copiadas en `.claude/skills/` para que todo el equipo use las mismas versiones sin instalar nada. Procedencia y cómo actualizarlas: `.claude/skills/README.md`.
- No invocar `superpowers` en este repo. Si el equipo lo quiere para la fase de construcción, lo decide al empezar a codear y lo anota acá.
- `.claude/settings.json` (scope proyecto, commiteado) deja desactivados los plugins `mattpocock-skills` y `superpowers` para que no se dupliquen ni se mezclen con las skills del repo. Para cambiarlo, editar ese archivo por PR.

## Agent skills

### Issue tracker

Los issues viven en GitHub Issues de `Apply-Lane/platform` (CLI `gh`). See `docs/agents/issue-tracker.md`.

### Triage labels

Las cinco labels de triage por defecto: `needs-triage`, `needs-info`, `ready-for-agent`, `ready-for-human`, `wontfix`. See `docs/agents/triage-labels.md`.

### Domain docs

Single-context: `GLOSSARY.md` en la raíz y ADRs en `docs/adr/`. See `docs/agents/domain.md`.
