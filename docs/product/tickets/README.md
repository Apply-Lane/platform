# Tickets del MVP

| | |
|---|---|
| **Estado** | Borrador para revisar en equipo. Después del merge se publican como issues de GitHub, sub-issues de #2, en orden de dependencias (bloqueantes primero), con las dependencias como relaciones nativas de GitHub. |
| **Fecha** | 2026-11-04 |
| **Fuentes** | [Funcionalidades por etapa](../features/README.md), [ADR-0004](../../adr/0004-stack.md), [dirección de diseño](../../design/direccion-de-diseno.md). |

Cada ticket es un corte vertical: atraviesa base de datos, backend, frontend y tests, y al terminarlo hay algo que se puede probar en el navegador. Un ticket entra en una sesión de trabajo; si crece, se parte.

Los [spikes](spikes.md) van antes: un ticket bloqueado por un spike no arranca hasta que el spike tenga su respuesta escrita.

## Mapa

```text
Base     T01 esqueleto ── T02 shell
                              │
Etapa 1  S1 ──────────── T03 CVs base ── T04 contacto y resumen ─┬─ T05 experiencia ── T07 deshacer
         S3 ─────────────────────────────┘                       ├─ T06 otras secciones
         S2 ────────────────────────────────────── T08 PDF ──────┘
                                         T09 duplicar y borrar (tras T03)
Etapa 2  S5 ── T10 LLM ── T11 ofertas ── T12 chequeos sin LLM ── T13 requisitos ── T14 eliminatorias
         S6 ─────────────────────────────────────────────────────┘        │
                                         T15 versión y sugerencias ── T16 modificar
Etapa 3  T17 versiones ── T18 registrar postulación ── T19 tablero ── T20 novedades ── T22 métricas de resultados
                                                        T21 métricas de preparación (tras T08, T16)
Etapa 4  T23 pregunta de la IA · T24 importar CV · T25 URL de oferta · T26 cuenta · T27 exportar y restaurar · T28 segundo proveedor
```

## Índice

| # | Ticket | Etapa | Bloqueado por |
|---|---|---|---|
| [T01](base/T01-esqueleto-monorepo.md) | Esqueleto del monorepo en Docker | Base | — |
| [T02](base/T02-shell-y-tokens.md) | Shell de la app con tokens y navegación responsive | Base | T01 |
| [T03](etapa-1/T03-crear-y-listar-cvs-base.md) | Crear y listar CVs base | 1 | T02, S1 |
| [T04](etapa-1/T04-editor-contacto-y-resumen.md) | Editor: contacto y resumen con vista previa y guardado automático | 1 | T03, S3 |
| [T05](etapa-1/T05-editor-experiencia.md) | Editor: experiencia con puestos y bullets | 1 | T04 |
| [T06](etapa-1/T06-editor-otras-secciones.md) | Editor: educación, skills, proyectos, idiomas, certificaciones y sección genérica | 1 | T04 |
| [T07](etapa-1/T07-deshacer-y-rehacer.md) | Deshacer y rehacer en el editor | 1 | T05 |
| [T08](etapa-1/T08-exportar-pdf.md) | Exportar a PDF con el template fijo | 1 | T04, S2 |
| [T09](etapa-1/T09-duplicar-renombrar-borrar-cv-base.md) | Duplicar, renombrar y borrar CVs base | 1 | T03 |
| [T10](etapa-2/T10-configurar-llm.md) | Configurar el LLM y probar la conexión | 2 | T02, S5 |
| [T11](etapa-2/T11-cargar-oferta.md) | Cargar una oferta pegando el texto | 2 | T10 |
| [T12](etapa-2/T12-analisis-chequeos-sin-llm.md) | Análisis: chequeos de parseo y estructura sin LLM | 2 | T06, T11 |
| [T13](etapa-2/T13-analisis-requisitos-y-palabras-clave.md) | Análisis: requisitos y palabras clave con evidencia | 2 | T12, S6 |
| [T14](etapa-2/T14-analisis-eliminatorias-y-heuristicas.md) | Análisis: preguntas eliminatorias y heurísticas | 2 | T13 |
| [T15](etapa-2/T15-version-y-sugerencias.md) | Versión de CV derivada y sugerencias: aceptar y rechazar | 2 | T07, T13 |
| [T16](etapa-2/T16-modificar-sugerencia.md) | Modificar una sugerencia con la opinión del usuario | 2 | T15 |
| [T17](etapa-3/T17-versiones-de-cv.md) | Versiones de CV: lista, etiquetas, edición e historial | 3 | T15 |
| [T18](etapa-3/T18-registrar-postulacion.md) | Registrar una postulación con CV enviado inmutable | 3 | T08, T17 |
| [T19](etapa-3/T19-tablero-de-postulaciones.md) | Tablero y lista de postulaciones con cambio de estado | 3 | T18 |
| [T20](etapa-3/T20-detalle-y-novedades.md) | Detalle de postulación y novedades | 3 | T19 |
| [T21](etapa-3/T21-metricas-de-preparacion.md) | Métricas de preparación (1 y 2) | 3 | T08, T16 |
| [T22](etapa-3/T22-metricas-de-resultados.md) | Métricas de resultados (3, 4 y 5) | 3 | T20, T21 |
| [T23](etapa-4/T23-pregunta-de-la-ia.md) | Pregunta de la IA | 4 | T16 |
| [T24](etapa-4/T24-importar-cv.md) | Importar un CV desde PDF o DOCX | 4 | T06, S8 |
| [T25](etapa-4/T25-oferta-desde-url.md) | Cargar una oferta desde su URL | 4 | T11, S9 |
| [T26](etapa-4/T26-vista-de-cuenta.md) | Vista de cuenta | 4 | T22 |
| [T27](etapa-4/T27-exportar-y-restaurar-datos.md) | Exportar y restaurar los datos de la cuenta | 4 | T20 |
| [T28](etapa-4/T28-segundo-proveedor-llm.md) | Segundo proveedor de LLM | 4 | T16, S5 |

**Sin ticket todavía**: la foto en el CV espera la [pregunta #30](../preguntas-abiertas.md) (spike S4). Las [funcionalidades nuevas](../features/nuevas-funcionalidades.md) son post-MVP.

## Skills del repo

Las skills están en `.claude/skills/` ([procedencia](../../../.claude/skills/README.md)). Cada ticket y cada spike dice cuáles usar; esta es la regla general.

| Momento | Skill | Para qué |
|---|---|---|
| Publicar estos borradores como issues | `to-tickets` | Crea un issue por ticket en orden de dependencias, como sub-issue de #2, con las dependencias nativas de GitHub y la label de triage. |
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

## Cómo probar en Chrome

Cada ticket trae su sección «Cómo probarlo» con los pasos propios. Además, siempre:

1. Abrir la app en Chrome (última versión estable).
2. Abrir **Responsive Viewer** (extensión de Chrome) con estos cinco tamaños a la vez:

   | Dispositivo | Ancho × alto |
   |---|---|
   | Android chico | 360 × 800 |
   | iPhone | 390 × 844 |
   | Tablet | 768 × 1024 |
   | Notebook | 1280 × 800 |
   | Escritorio | 1440 × 900 |

3. En los cinco: el layout coincide con Figma (versión mobile en 360 y 390, escritorio en 1280 y 1440); sin scroll horizontal, nada cortado ni superpuesto, botones de al menos 44 × 44 px en los tamaños de celular, textos legibles.
4. Repetir en modo oscuro (principal) y modo claro.
5. Recorrer con teclado: todo se alcanza con Tab, el foco se ve y Enter o Espacio activan.
6. Revisar los estados obligatorios donde apliquen (§11 de la dirección de diseño): vacío, cargando (skeleton, nunca spinner), error inline, deshabilitado. En los tickets con IA, además: LLM no configurado, error del proveedor y analizando.
7. La consola de Chrome sin errores.

En Responsive Viewer, la interacción en un tamaño se replica en los demás: sirve para recorrer un flujo una sola vez y verlo en los cinco.
