# Apply Lane: platform

Plataforma para optimizar, personalizar y gestionar CVs y postulaciones laborales con IA. Hoy el repo tiene solo documentación de producto; no hay código.

## Dónde está cada cosa

- `GLOSSARY.md`: glosario del dominio. Leerlo antes de nombrar cualquier entidad.
- `docs/product/vision.md`: visión del producto (portada del Google Doc original).
- `docs/product/preguntas-abiertas.md`: decisiones pendientes con hipótesis. Nada marcado «abierta» es una decisión tomada.
- `docs/adr/`: decisiones difíciles de revertir. Se crea con el primer ADR.

## Convenciones

- Documentación en español. Nombres de entidades, código e identificadores en inglés; el glosario los lista entre paréntesis.
- El trabajo se trackea en GitHub Issues de `Apply-Lane/platform`. Cambios por PR a `main`.
- Las hipótesis en los docs están marcadas como tales. No convertirlas en decisiones sin confirmación del equipo.

## Skills

- Para documentación, glosario, ADRs y tickets se usa `mattpocock-skills` (`grill-with-docs`, `domain-modeling`, `to-spec`, `to-tickets`).
- No invocar `superpowers` en este repo. Si el equipo lo quiere para la fase de construcción, lo decide al empezar a codear y lo anota acá.

## Agent skills

### Issue tracker

Los issues viven en GitHub Issues de `Apply-Lane/platform` (CLI `gh`). See `docs/agents/issue-tracker.md`.

### Triage labels

Las cinco labels de triage por defecto: `needs-triage`, `needs-info`, `ready-for-agent`, `ready-for-human`, `wontfix`. See `docs/agents/triage-labels.md`.

### Domain docs

Single-context: `GLOSSARY.md` en la raíz y ADRs en `docs/adr/`. See `docs/agents/domain.md`.
