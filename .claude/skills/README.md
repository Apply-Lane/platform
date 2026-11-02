# Skills del equipo

Copia de las 27 skills del plugin **mattpocock-skills** (Matt Pocock), versión 1.3.1, tomadas del repositorio https://github.com/mattpocock/skills en el commit `49dd158d1076134a641b33efb035946536778336` el 2026-11-01. Licencia MIT (ver `LICENSE-mattpocock-skills`).

Están acá, y no instaladas como plugin, para que todo el equipo use exactamente las mismas versiones sin instalar nada: Claude Code carga `.claude/skills/<nombre>/SKILL.md` de cualquier clon del repo.

## Cómo se usan

Cada carpeta es una skill: `/grilling`, `/grill-with-docs`, `/domain-modeling`, `/to-tickets`, etc. Las que leen configuración del repo (`to-tickets`, `to-spec`, `triage`, `wayfinder`, `domain-modeling`) la toman de `docs/agents/` y de `GLOSSARY.md`.

## Cómo actualizar

1. Instalar o actualizar el plugin en tu máquina (`/plugin`, marketplace `claude-plugins-official`) para tener la versión nueva en `~/.claude/plugins/cache/claude-plugins-official/mattpocock-skills/<versión>/`.
2. Copiar las carpetas listadas en el `plugin.json` de esa versión sobre `.claude/skills/`, actualizar la versión y el commit en este archivo, y abrir un PR.
3. Volver a desactivar el plugin si quedó habilitado, para no tener las skills duplicadas.

Skills incluidas: ask-matt, diagnosing-bugs, grill-with-docs, triage, improve-codebase-architecture, setup-matt-pocock-skills, tdd, to-spec, to-tickets, wayfinder, implement, implement-spec, prototype, research, domain-modeling, codebase-design, code-review, pr, retro, wizard, grill-me, grilling, handoff, teach, to-questionnaire, wait-what, writing-for-agents.
