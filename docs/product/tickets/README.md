# Cómo se trabajan los tickets

| | |
|---|---|
| **Dónde están los tickets** | En los [issues de GitHub](https://github.com/Apply-Lane/platform/issues) y en el [Project «Apply Lane: MVP»](https://github.com/orgs/Apply-Lane/projects/1). El [plan maestro (#76)](https://github.com/Apply-Lane/platform/issues/76) tiene el mapa, el orden y qué se puede empezar. **Los issues son la fuente de verdad**: lo que cambie se cambia en el issue. |
| **Qué hay acá** | Las reglas que valen para todos los tickets: qué skill usar en cada momento, la definición de terminado, la evidencia visual en los PRs y cómo probar en Chrome. |
| **El desglose original** | Se escribió acá el 2026-11-04, se publicó como issues el 2026-11-05 y se borró del repo el 2026-11-22 para no mantener dos copias. Está en el historial de git. |

Cada ticket es un corte vertical: atraviesa base de datos, backend, frontend y tests, y al terminarlo hay algo que se puede probar en el navegador. Un ticket entra en una sesión de trabajo; si crece, se parte.

## Spikes

Un spike responde una pregunta con evidencia antes de construir. No entrega funcionalidad: entrega una respuesta escrita y, cuando corresponde, un prototipo descartable. Los spikes son los [issues con la label `spike`](https://github.com/Apply-Lane/platform/issues?q=is%3Aissue+label%3Aspike).

- Un ticket bloqueado por un spike no arranca hasta que el spike tenga su respuesta escrita.
- Cada spike tiene un tiempo máximo; si se agota sin respuesta, se escribe lo que se aprendió y el equipo decide si sigue.
- El resultado queda en `docs/research/`, como una nota con fuentes. Si la respuesta es una decisión difícil de revertir, además se escribe un ADR. El prototipo, si hay, no se mergea como código de producto.
- **Fuentes con fecha.** En los spikes sobre modelos, APIs y servicios externos, que cambian rápido, cada dato lleva su fuente y la fecha en que se consultó, y se revisa la información más reciente disponible al hacer el spike. No vale lo que «se sabe» sin fuente.

## Skills del repo

Las skills están en `.claude/skills/` ([procedencia](../../../.claude/skills/README.md)). Cada ticket y cada spike dice cuáles usar; esta es la regla general.

| Momento | Skill | Para qué |
|---|---|---|
| Publicar tickets nuevos como issues | `to-tickets` | Crea un issue por ticket en orden de dependencias, con las dependencias nativas de GitHub y la label de triage. |
| Revisar o completar un issue antes de tomarlo | `triage` | Mueve el issue por las labels de triage y, si le falta algo, lo deja listo para un agente. |
| Hacer un spike de investigación | `research` | Busca en fuentes primarias y deja la nota con fuentes en `docs/research/`. |
| Hacer un spike con prototipo | `prototype` | Prototipo descartable para responder una pregunta de diseño o de lógica. |
| Variantes de una pantalla | `ui-collage` | Galería de mocks HTML con los tokens del repo (spike S3). |
| Una decisión que sale de un spike | `domain-modeling` | Escribe el ADR o suma el término al glosario. |
| Una decisión que el equipo no termina de cerrar | `grilling` o `to-questionnaire` | Entrevista para afinarla, o cuestionario para que la complete el otro integrante. |
| Diseñar un módulo central antes de construirlo | `codebase-design` | Límites e interfaz del módulo (T01, T10). |
| Implementar un ticket | `implement` | Toma el ticket, implementa con `tdd` en los límites acordados y cierra con `code-review` contra el ticket. |
| Escribir la descripción del PR | `pr` | Plantilla de PR del repo. |
| Algo se rompe y la causa no es obvia | `diagnosing-bugs` | Ciclo de diagnóstico. |
| Pasar el trabajo a otra sesión | `handoff` | Documento para que otra persona o agente siga. |
| Revisar la arquitectura cuando ya hay varias etapas | `improve-codebase-architecture` | Busca módulos para profundizar; conviene después de la etapa 2. |

`superpowers` no se usa en este repo (ver `AGENTS.md`).

## Definición de terminado

Vale para todos los tickets. Un ticket está terminado cuando:

1. Cumple todos sus criterios de aceptación y no hace nada de su sección «No incluye».
2. Se levanta con Docker Compose desde cero (sin volúmenes previos) y funciona.
3. Pasan el chequeo de tipos, el lint y los tests automatizados. Cada ticket suma tests de lo que agrega, sobre comportamiento visible (lo que hace la API o la pantalla), no sobre detalles internos.
4. Se probó a mano en Chrome con la extensión **Responsive Viewer**, como se describe abajo.
5. Usa solo los tokens de [`tokens.css`](../../design/mocks/tokens.css) y los estilos de texto de la dirección de diseño; nada de colores o tamaños sueltos.
6. Todo texto visible usa el vocabulario del [glosario](../../../GLOSSARY.md).
7. Se mergea por PR a `main` que referencia el ticket.
8. Si el PR cambia el front o agrega o modifica una vista, trae capturas o video del flujo agregado o cambiado, como dice [evidencia visual en los PRs](#evidencia-visual-en-los-prs).

## Evidencia visual en los PRs

Todo PR que cambie el front (`front/`) o que agregue o modifique una vista incluye en su descripción capturas, video o las dos cosas del flujo agregado o cambiado. Quien revisa tiene que poder ver el cambio sin levantar la app.

- **Captura** para un cambio estático: una pantalla, un estado (vacío, cargando, error, deshabilitado), un componente.
- **Video o GIF** cuando hay interacción: un flujo de varios pasos, una animación, el recorrido con teclado.
- **Antes y después** cuando se modifica una vista que ya existía.
- En 1280 × 800 y en modo oscuro, que es el principal. Se suma el modo claro si el cambio toca colores, y 1440 × 900 si el layout cambia entre los dos tamaños.
- Los archivos se arrastran a la descripción del PR; no se commitean al repo.
- Si el PR lo abre un agente que no puede capturar la pantalla, lo dice en la descripción y la persona que lo acompaña suma la evidencia antes de pedir la revisión.

Un PR que toca `front/` sin efecto visible (un refactor, un test, una dependencia) lo aclara en la sección de evidencia en lugar de adjuntar imágenes, con la frase **Sin cambio visual**.

### El chequeo de la CI

El workflow «Evidencia visual» (`.github/workflows/evidence.yml`) hace cumplir la regla en cada PR:

- Corre solo si el PR cambia archivos de `front/app` o `front/src` que no sean tests (`*.test.ts`, `*.test.tsx`, `src/test-setup.ts`). Un PR que solo cambia tests del front, `back/` o docs no lo dispara.
- Pasa si la descripción trae una imagen (Markdown o `<img>`), un video (`<video>` o un archivo arrastrado, que GitHub deja como un link `github.com/user-attachments/assets/…`) o la frase «Sin cambio visual». Lo que está dentro de un comentario HTML (`<!-- -->`), como las instrucciones de la plantilla, no cuenta.
- Si falla, el mensaje explica la regla y enlaza esta sección. Vuelve a correr al editar la descripción: sumar la captura o la frase alcanza para que pase, sin empujar commits.

El chequeo mira que haya evidencia, no que sea la correcta: eso sigue siendo trabajo de quien revisa.

## Cómo probar en Chrome

Cada ticket trae su sección «Cómo probarlo» con los pasos propios. Además, siempre:

1. Abrir la app en Chrome (última versión estable).
2. Abrir **Responsive Viewer** (extensión de Chrome) con estos dos tamaños a la vez. El MVP es solo para escritorio; tablet y celular son post-MVP:

   | Dispositivo | Ancho × alto |
   |---|---|
   | Notebook | 1280 × 800 |
   | Escritorio | 1440 × 900 |

3. En los dos: el layout coincide con Figma; sin scroll horizontal, nada cortado ni superpuesto, textos legibles.
4. Repetir en modo oscuro (principal) y modo claro.
5. Recorrer con teclado: todo se alcanza con Tab, el foco se ve y Enter o Espacio activan.
6. Revisar los estados obligatorios donde apliquen (§11 de la dirección de diseño): vacío, cargando (skeleton, nunca spinner), error inline, deshabilitado. En los tickets con IA, además: LLM no configurado, error del proveedor y analizando.
7. La consola de Chrome sin errores.

En Responsive Viewer, la interacción en un tamaño se replica en los demás: sirve para recorrer un flujo una sola vez y verlo en los dos.
