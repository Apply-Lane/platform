# Skills del equipo

Selección de 21 de las 27 skills del plugin **mattpocock-skills** (Matt Pocock), versión 1.3.1, tomadas del repositorio https://github.com/mattpocock/skills en el commit `49dd158d1076134a641b33efb035946536778336` el 2026-11-01. Licencia MIT (ver `LICENSE-mattpocock-skills`). Más `ui-collage`, propia del repo, y `figma-designer`, adaptada de la skill de elayadesign (MIT).

Están acá, y no instaladas como plugin, para que todo el equipo use exactamente las mismas versiones sin instalar nada: Claude Code carga `.claude/skills/<nombre>/SKILL.md` de cualquier clon del repo. Se invocan sin prefijo: `/grilling`, `/to-tickets`.

## Qué hay y para qué sirve

**Definir producto y dominio**

| Skill | Para qué | Cuándo |
|---|---|---|
| `grill-with-docs` | Entrevista por rondas para cerrar decisiones; actualiza `GLOSSARY.md` y escribe ADRs en el camino. Llama a `grilling` y `domain-modeling`. | Al definir alcance, una feature o una decisión difícil. |
| `grilling` | La entrevista sola, sin tocar docs. | Para estresar una idea rápido. |
| `domain-modeling` | Mantener el glosario y los ADRs: desafía términos, propone escenarios límite. | Cada vez que aparece un término nuevo o una decisión difícil de revertir. |
| `research` | Investigar una pregunta en fuentes primarias y dejar una nota con fuentes en `docs/research/`. | Antes de decidir sobre algo que no sabemos (APIs, regulación, cómo hace X otro producto). |
| `to-questionnaire` | Convertir una decisión que no podés cerrar solo en un cuestionario para otra persona. | Para pasarle preguntas al otro integrante de forma asincrónica. |
| `prototype` | Prototipo descartable para contestar una pregunta de diseño (un modelo de estados, una pantalla). | Fase 3: validar flujo y pantallas antes de codear. |

**Pasar de alcance a trabajo**

| Skill | Para qué | Cuándo |
|---|---|---|
| `to-spec` | Sintetizar la conversación en una spec y publicarla como issue de GitHub. | Cuando una discusión ya cerró y hay que dejarla escrita. |
| `to-tickets` | Partir una spec o plan en tickets con sus dependencias, publicados en GitHub Issues. | Fase 3: tickets desde `alcance-mvp.md`. |
| `triage` | Mover issues por los estados de triage (`needs-triage`, `ready-for-agent`, etc.) y dejarlos listos para implementar. | Cuando entren issues o PRs externos. |
| `wayfinder` | Planificar un trabajo grande como un mapa de tickets de decisión en GitHub Issues, y resolverlos uno por uno hasta que el camino esté claro. | Para una feature con muchas incógnitas, antes de `to-tickets`. |
| `setup-matt-pocock-skills` | Reconfigurar tracker, labels y domain docs (`docs/agents/*`). Ya se corrió. | Solo si cambia el tracker. |

**Construir**

| Skill | Para qué | Cuándo |
|---|---|---|
| `implement` | Implementar una pieza de trabajo desde una spec o un ticket, usando `tdd`. | Un ticket a la vez. |
| `implement-spec` | Implementar una spec completa recorriendo sus tickets en un branch de integración. | Una feature entera con varios tickets. |
| `tdd` | Desarrollo guiado por tests, red-green-refactor. | Siempre que se escriba código. |
| `codebase-design` | Vocabulario y criterios para módulos profundos: dónde va una costura, qué se expone. | Al diseñar un módulo o interfaz. |
| `improve-codebase-architecture` | Escanear el código buscando módulos para profundizar, mostrarlo como reporte y entrevistar sobre el elegido. | Cuando haya código y se quiera ordenar antes de seguir. |
| `diagnosing-bugs` | Bucle de diagnóstico para bugs difíciles y regresiones de performance. | Cuando algo falla y no es obvio por qué. |
| `code-review` | Revisar cambios contra los estándares del repo y contra la spec del ticket. | Antes de pedir review o mergear. |
| `pr` | Escribir el cuerpo de un PR. | Al abrir un PR. |

**Trabajo en equipo y agentes**

| Skill | Para qué | Cuándo |
|---|---|---|
| `handoff` | Compactar la conversación en un documento para que otra persona o agente la retome. | Al cortar una sesión a mitad de algo. |
| `writing-for-agents` | Cómo escribir `AGENTS.md`, `CLAUDE.md` y skills para que un agente las siga bien. | Al editar esos archivos o adaptar una skill. |

**Diseño**

| Skill | Para qué | Cuándo |
|---|---|---|
| `ui-collage` | Construir o ampliar la galería de mocks clickeables en `docs/design/mocks/` con los tokens y la dirección de `docs/design/`. No viene del plugin de Matt Pocock: está escrita para este repo. | Fase 3: pantallas nuevas o estados nuevos antes de codear. |
| `figma-designer` | Editar el archivo de Figma «Apply Lane» desde Claude con variables, text styles, auto layout y componentes, espejando `tokens.css`. Adaptada de la skill de elayadesign (MIT): sin la parte de landing y con los tokens del repo. Necesita el plugin oficial de Figma (`figma@claude-plugins-official`, con `/plugin`). | Pantallas, estados o variantes nuevas en Figma. Para editar Figma a mano no hace falta. |

Además de estas dos, para diseñar o revisar pantallas se usan juntos los plugins `impeccable` y `taste-skill`. No están copiados acá: `.claude/settings.json` los activa y declara sus marketplaces. Cómo se reparten: `docs/design/direccion-de-diseno.md`, sección 14.

## Qué se dejó afuera y por qué

Del plugin original se excluyeron `ask-matt` (un índice de skills; esta tabla lo reemplaza), `grill-me` (duplica a `grill-with-docs`), `retro`, `teach`, `wait-what` y `wizard` (para aprovisionar infraestructura y credenciales; vuelve si hace falta al desplegar). Ninguna de las que quedan depende de ellas.

Para sumar una: copiar su carpeta desde `~/.claude/plugins/cache/claude-plugins-official/mattpocock-skills/<versión>/skills/` y agregarla a esta tabla por PR.

## Cómo actualizar

1. Instalar o actualizar el plugin en tu máquina (`/plugin`, marketplace `claude-plugins-official`) para tener la versión nueva en `~/.claude/plugins/cache/claude-plugins-official/mattpocock-skills/<versión>/`.
2. Copiar las carpetas de esta lista sobre `.claude/skills/`, actualizar la versión y el commit en este archivo, y abrir un PR.
3. Volver a desactivar el plugin si quedó habilitado, para no tener las skills duplicadas.
