# Etapa 1: CV base, editor de contenido y exportación a PDF

| | |
|---|---|
| **Estado** | Borrador para revisar en equipo. |
| **Fecha** | 2026-11-03 |
| **Alcance** | [§5.1](../alcance-mvp.md#51-cvs-base) sin importación, [§5.5](../alcance-mvp.md#55-editor-de-contenido-y-exportación), [§5.8](../alcance-mvp.md#58-cuenta-y-datos) en lo que toca a dueño de los datos y privacidad. |
| **ADRs** | [ADR-0001](../../adr/0001-cv-estructurado.md) (CV como estructura tipada), [ADR-0003](../../adr/0003-llm-intercambiable-local-first.md) (local-first). |
| **Pantallas** | Lista de CVs base (`d-cvs`), editor de contenido (`d-editor`). |

## Qué entrega

El usuario carga sus CVs base en el editor de contenido, los ve renderizados en vivo y los exporta a PDF. Sin IA. Al terminar la etapa ya resuelve «tener el CV a mano» y reemplaza al editor de documentos con el que hoy arma su CV.

## Fuera de esta etapa

- Importar un CV desde PDF o DOCX (etapa 4).
- Sugerencias, análisis y LLM (etapa 2).
- Versiones de CV (etapa 3).
- Diseñador de layout, exportación a DOCX (fuera del MVP).

## User stories

1. Como usuario, quiero crear un CV base completando formularios por sección, para no tener que pelearme con el formato.
2. Como usuario, quiero tener varios CVs base sin límite (por ejemplo, uno en español y otro en inglés, o uno backend y otro data), para partir del más cercano a cada búsqueda.
3. Como usuario, quiero marcar uno de mis CVs base como principal, para que sea el que la app propone por defecto.
4. Como usuario, quiero ver la lista de mis CVs base con su nombre, idioma y fecha de última edición, para encontrar el que busco.
5. Como usuario, quiero cargar mis datos de contacto, resumen, experiencia (con puestos y bullets), educación, skills, proyectos, idiomas y certificaciones, para que el CV tenga todo lo que un CV puede tener.
6. Como usuario, quiero agregar, editar, reordenar y borrar elementos dentro de cada sección (un puesto, un bullet, una skill), para darle al CV el orden que quiero.
7. Como usuario, quiero ver la vista previa renderizada al lado del formulario mientras edito, para saber cómo va a quedar sin exportar.
8. Como usuario, quiero exportar un CV a PDF con el template fijo, para enviarlo a una postulación.
9. Como usuario, quiero que el PDF exportado sea legible por un ATS (texto seleccionable, una columna, títulos de sección estándar), para que el formato no me perjudique.
10. Como usuario, quiero duplicar un CV base, para crear otro (por ejemplo, la versión en inglés) sin empezar de cero.
11. Como usuario, quiero que mis cambios se guarden solos, para no perder trabajo si cierro la app.
12. Como usuario, quiero que mis CVs se guarden solo en mi máquina, para no depender de un servidor ni exponer mis datos.
13. Como usuario, quiero que los títulos de sección del PDF salgan en el idioma del CV, para que un CV en inglés no tenga «Experiencia».
14. Como usuario, quiero deshacer y rehacer mis ediciones en el editor de contenido, para probar cambios sin miedo a perder lo que tenía.

## Criterios de aceptación

### CVs base

- [ ] Se puede crear, renombrar, duplicar y borrar un CV base. Borrar pide confirmación.
- [ ] No hay límite de cantidad de CVs base, ni mensajes que sugieran uno (anti-objetivo 4).
- [ ] Exactamente un CV base es el principal cuando hay al menos uno. El primero que se crea queda como principal; marcar otro desmarca el anterior; borrar el principal pide elegir otro o marca el más reciente.
- [ ] Cada CV base tiene un idioma (español o inglés) elegido al crearlo y editable.
- [ ] La lista de CVs base muestra nombre, idioma, marca de principal y fecha de última edición, y tiene estado vacío con la acción de crear el primero.

### Estructura y editor de contenido

- [ ] El CV se guarda como estructura tipada (ADR-0001): contacto, resumen, experiencia, educación, skills, proyectos, idiomas y certificaciones. Ninguna sección es texto libre sin estructura.
- [ ] Cada elemento del CV (bullet, resumen, skill, título o fechas de un puesto) es editable por separado y tiene identidad propia, para que una sugerencia futura pueda apuntar a él.
- [ ] Dentro de cada sección se pueden agregar, reordenar y borrar elementos.
- [ ] Cada empleo tiene título, empresa y rango de fechas; las fechas se cargan en un formato homogéneo y admiten «actual».
- [ ] La vista previa se actualiza al instante al editar, sin acción explícita.
- [ ] Los cambios se guardan automáticamente; al reabrir la app el CV está como se dejó.
- [ ] Deshacer y rehacer funcionan con los atajos estándar del sistema (Cmd/Ctrl+Z y Shift+Cmd/Ctrl+Z) y con botones visibles en el editor.
- [ ] Deshacer cubre editar texto, agregar, borrar y reordenar elementos, en el orden inverso en que se hicieron; rehacer repite lo deshecho hasta que se hace una edición nueva.
- [ ] Tipear de corrido en un campo se deshace como un solo paso, no letra por letra.
- [ ] Deshacer y rehacer actualizan la vista previa al instante y el guardado automático guarda el estado resultante.
- [ ] El historial es por CV: deshacer en un CV no afecta a otro.
- [ ] El historial dura mientras el CV está abierto: al cerrarlo o recargar la app se pierde, y el CV queda en su último estado guardado.
- [ ] Una sección vacía no aparece en la vista previa ni en el PDF.

### Template y exportación a PDF

- [ ] Hay un template fijo (el alcance permite hasta dos). Cambiar de template nunca modifica el contenido.
- [ ] La vista previa y el PDF muestran lo mismo.
- [ ] El PDF tiene capa de texto, pesa menos de 2,5 MB y cumple los chequeos de parseo de §5.3: una columna, sin tablas ni cuadros de texto, email y teléfono en el cuerpo (no en encabezado ni pie), títulos de sección estándar, sin gráficos ni íconos portando información.
- [ ] Los títulos de sección salen en el idioma del CV.
- [ ] El nombre del archivo exportado incluye el nombre del usuario y el del CV.

### Cuenta, datos y privacidad

- [ ] Todo CV base pertenece a la cuenta del usuario local desde que se crea; no hay datos sin dueño.
- [ ] Los datos se guardan en la máquina del usuario. La app no hace pedidos de red en esta etapa.
- [ ] Sin telemetría ni analytics externos.
- [ ] Cada exportación a PDF queda registrada con fecha y CV exportado, para la métrica 1 de §5.10.

## Hipótesis y propuestas a confirmar

- **Propuesta aceptada por el equipo (2026-11-04)**: el historial de deshacer dura mientras el CV está abierto y se pierde al cerrarlo o recargar la app. Persistirlo entre sesiones agrega complejidad sin un caso claro.
- **Propuesta**: borrar un CV base entero no se deshace; pide confirmación antes.
- **Propuesta aceptada por el equipo (2026-11-04)**: el idioma del CV base define el idioma de los títulos de sección del template. El alcance pide español e inglés pero no dice cómo se elige.
- **Propuesta**: borrar el CV base principal marca como principal el más reciente, sin preguntar. Alternativa: pedir que el usuario elija.
- **Propuesta**: secciones adicionales «que aparezcan» (ADR-0001), como voluntariado o publicaciones, se modelan como una sección genérica con título y elementos. A decidir al definir el esquema.
