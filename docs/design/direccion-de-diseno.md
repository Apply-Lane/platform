# Dirección de diseño

| | |
|---|---|
| **Estado** | Vigente. Los valores viven en [`mocks/tokens.css`](mocks/tokens.css) y este documento explica por qué; `DESIGN.md` (raíz, para impeccable) los espeja. Las **pantallas** se iteran en el [archivo de Figma «Apply Lane»](https://www.figma.com/design/RxMwV6UtR7c3IHpFsDGy2u/Apply-lane), que desde el 2026-11-02 es la fuente para proponer y comparar opciones; la galería HTML de `mocks/` queda como herramienta para explorar variantes de pantallas puntuales con la skill `ui-collage`. |
| **Fecha** | 2026-11-02 |
| **Origen** | Issue #2, ítem «dirección de diseño». Referencias aportadas por el equipo en [`referencias/`](referencias/README.md), hoja de variantes en [`variantes/`](variantes/index.html), reglas tomadas de las skills que se listan al final. |
| **Decide** | El equipo. La variante la eligió Facundo el 2026-11-02 sobre tres opciones. |

Vocabulario según [GLOSSARY.md](../../GLOSSARY.md).

## 1. Principios

1. **Es una herramienta de trabajo, no una vidriera.** Quien la usa viene a adaptar un CV o a anotar qué pasó con una postulación. Los controles son los estándar de la web (navegación que se lee como navegación, inputs, tabs, tablas con cabecera); el estilo aporta tipografía, paleta, densidad y un gesto propio, nunca reemplaza un control por un disfraz.
2. **La IA explica, no decora.** Cada sugerencia muestra el original, lo propuesto y el porqué, con sus tres botones. Nada de destellos ni «magia»: una etiqueta «sugerencia» y un diff legible.
3. **Sin puntaje.** Nunca un anillo de porcentaje ni la palabra «score». Si hace falta un número, es «N de M requisitos cubiertos».
4. **El color hace trabajos.** Gris más un acento es el default de la categoría; acá el color también distingue los siete estados de postulación, los cuatro estados de sugerencia y la cobertura de cada requisito, siempre acompañado de forma y texto para no depender solo del color.
5. **Calma por defecto.** Mensajes específicos, sin signos de exclamación, sin palabras de marketing. Español rioplatense en la interfaz.

## 2. Escena y modos

La escena: una persona en su escritorio, a la noche o en una pausa, con una oferta abierta en una pestaña y Apply Lane en otra. Por eso el **modo oscuro es el principal**: el shell se apaga y el CV, que es papel blanco en la vista previa, resalta como documento. El **modo claro** existe desde el día 1 con los mismos tokens (`[data-theme="light"]`) para quien trabaje de día o con pantallas reflejantes; el toggle vive en el menú de cuenta.

La vista previa del CV usa siempre `--surface-paper` (blanco) y `--text-on-paper`, en cualquier modo: lo que se exporta es lo que se ve.

## 3. Variante elegida: «Niebla y coral»

Elegida entre tres ([hoja comparativa](variantes/index.html)). Las tres compartían neutros, escalas y componentes; variaban acento, tipografía y vidrio.

- **A · Niebla y coral** (elegida): Geist, acento coral `#E07A5F`, vidrio fuerte (blur 24 px) en todo lo que flota. La más cercana a las referencias 01, 04 y 09. Riesgo asumido: el coral es cálido y hay que evitar que se lea como alerta; por eso el error es un rojo distinto (`#D9534F`) y el acento nunca aparece en mensajes de error. Geist es una fuente muy usada en interfaces generadas con IA; el equipo lo sabe y la prefirió por legibilidad en tablas densas.
- **B · Grafito y verde** (descartada): Manrope, verde `#4FB37A`, vidrio solo en lo flotante. Descartada porque el acento se confundía con el verde de éxito y de «Oferta recibida».
- **C · Tinta y ámbar** (descartada): Poppins, ámbar `#D9A93D`, vidrio medio. Descartada por el ancho de Poppins en tablas.

## 4. Paleta

Dos capas, como en Figma: **Core Colors** (rampas crudas) y **Color System** (tokens semánticos con modo oscuro y claro). El producto usa solo los semánticos.

| Rol | Token | Oscuro | Claro | Trabajo |
|---|---|---|---|---|
| Fondo de página | `--surface-base` | gris 870 `#181818` | gris 50 | Lo que queda atrás de todo |
| Tarjeta, sidebar | `--surface-primary` | gris 850 `#1F1F1F` | blanco | Superficies de contenido |
| Input, chip, fila | `--surface-secondary` | gris 800 `#272727` | gris 100 | Controles y filas en reposo |
| Vidrio | `--surface-glass` | `rgba(31,31,31,.55)` + blur 24 | `rgba(255,255,255,.55)` + blur 24 | Topbar, menús, paneles flotantes |
| Papel | `--surface-paper` | blanco | blanco | Vista previa del CV |
| Acción principal | `--action-primary` | coral 500 `#E07A5F` | coral 500 | Un botón primario por vista, sugerencia pendiente, ítem activo cuando no alcanza el invertido |
| Texto sobre acento | `--text-on-accent` | negro | negro | El coral no soporta texto blanco a 4,5:1 |
| Ítem activo de navegación | `--surface-inverted` + `--text-inverted` | blanco sobre negro | negro sobre blanco | El elemento seleccionado es el que invierte (referencias 01 y 13) |
| Foco | `--focus-ring` | coral 400 | coral 600 | Anillo de 2 px con offset 2 px, siempre visible |

Tokens que aparecieron al construir los mocks (están al final de `tokens.css`):

| Token | Oscuro | Claro | Por qué |
|---|---|---|---|
| `--text-error` | rojo 300 `#EE8A83` | rojo 700 | `--status-rejected` no llega a 4,5:1 como texto; este sí (6,7:1 y 8:1). Para ayuda de campo inválido y botón de error. |
| `--text-warning` | amarillo 300 `#F0C75E` | amarillo 700 | Aviso junto a un campo que igual se guardó (un mail raro, una sección sin título). El rojo queda para lo que no se guardó. |
| `--text-on-paper-muted` | gris 600 | gris 600 | Contacto y fechas sobre el papel, que es blanco en ambos modos. |
| `--chart-accent` | coral 500 | coral 600 | Barras y líneas de métricas; el coral 500 da 2,95:1 sobre blanco y el 600 pasa 3:1. |
| `--chart-sug-accepted`, `--chart-sug-modified`, `--chart-sug-rejected` | verde 400, amarillo 500, gris 500 | verde 700, amarillo 500, gris 400 | Aceptadas, modificadas y rechazadas en los gráficos de métricas (propuesta del 2026-11-05). En modo claro, los `--sug-*` (verde 700, amarillo 700) quedan muy parecidos entre sí; con estos pasa el chequeo de visión normal y de daltonismo de la skill `dataviz`. Siempre van con el número escrito en el segmento y una leyenda. |

Los grises vienen de la referencia 10 (`#FFFFFF`, `#CCCCCC`, `#7D7D7D`, `#4D4D4D`, `#262626`, `#1A1A1A`) ajustados a los fondos oscuros que permite la skill de elayadesign (`#181818`, `#1F1F1F`, `#272727`, `#313131`).

### Colores de estado

| Estado de postulación | Token | Punto | Además del color |
|---|---|---|---|
| Aplicado | `--status-applied` (azul) | relleno | texto |
| En revisión | `--status-review` (ámbar) | relleno | texto |
| Entrevista | `--status-interview` (violeta) | relleno | texto |
| Oferta recibida | `--status-offer` (verde) | relleno + fondo tintado | único chip con fondo de color |
| Rechazado | `--status-rejected` (rojo) | relleno | texto |
| Sin respuesta | `--status-silent` (gris) | relleno | texto |
| Retirada | `--status-withdrawn` (gris) | anillo vacío | chip sin relleno, borde |

| Estado de sugerencia | Token | Cómo se ve |
|---|---|---|
| pendiente | `--sug-pending` (coral) | propuesta sobre fondo coral tenue con borde |
| aceptada | `--sug-accepted` (verde) | propuesta sobre fondo verde tenue |
| modificada | `--sug-modified` (ámbar) | propuesta sobre fondo ámbar tenue, con la opinión del usuario visible |
| rechazada | `--sug-rejected` (gris) | original intacto, propuesta con borde punteado |

| Requisito | Marca |
|---|---|
| cubierto | tilde en círculo verde tenue, evidencia citada debajo con la sección y el elemento del CV |
| no cubierto | cruz en círculo rojo tenue, texto «No aparece en el CV. La IA va a preguntarte antes de sugerir algo.» |
| heurística | círculo con borde punteado y chip «heurística»; nunca se mezcla con lo verificable |

## 5. Tipografía

- **Una sola familia: Geist**, pesos 400, 500, 600 y 700. Sin itálicas. Sin pesos por encima de bold. **Geist Mono** solo para datos tabulares y claves (API key, ids).
- Tamaños de la escala de Tailwind únicamente (12, 14, 16, 18, 20, 24, 30, 36, 48). Nada entre medio.
- Estilos con nombre, en kebab-case en el CSS: `heading-3` (36/40 semibold) para títulos de página, `heading-5` (24/32) y `heading-6` (20/28) para secciones, `title-1`…`title-4` (medium) para títulos de tarjeta, fila y nav, `body-3` (16/24 regular) para texto corrido, `body-6` (14/20) para metadatos y filas densas, `button-md` (16/24 semibold) y `button-sm` (14/20), `caption-4` (12/16 medium) y `caption-5` para etiquetas y notas.
- `text-wrap: balance` en títulos, `pretty` en párrafos. Números con `font-variant-numeric: tabular-nums` en tablas y métricas.
- Sin guiones dentro del texto corrido (regla de la skill); se reescribe la frase.

## 6. Espaciado, radios y densidad

- **Espaciado**: 0, 2, 4, 8, 12, 16, 24, 32, 40, 48, 64, 80, 96 (`--space-25` … `--space-900`). Botón principal: 8 vertical, 12 horizontal. Tarjeta: 24 de padding. Más aire arriba de un título que abajo.
- **Radios**: 0, 2, 4, 6, 8, 12, 16, 24, full. Tarjeta 16, input 12, fila 12, chip y botón full, contenedor del shell 24. **Regla de anidado**: cuando algo está dentro de otra cosa con un gap menor a 32 px, radio interior = radio exterior − gap, solo si da más de 2 (tarjeta de 16 con padding de 8 → interior 8).
- **Tarjetas de una misma grilla**: mismo ancho y mismo alto, con las acciones alineadas abajo, aunque una tenga menos contenido.
- **Densidad**: media. Filas de 44 px mínimo donde hay interacción; tablas con 12 px de padding vertical. El sidebar expandido mide 240 px y colapsa a un rail de 72 px. Por debajo de 1024 px arranca en rail y se abre encima del contenido; por debajo de 640 px el rail se oculta. El MVP sigue siendo para escritorio: esto es para que una ventana angosta no se rompa.

## 7. Elevación y vidrio

- Superficies **planas** por defecto, separadas por borde de 1 px completo (nunca un borde de un solo lado) o por el cambio de gris.
- El **vidrio** se usa solo donde algo flota sobre contenido que sigue abajo: topbar, menú de cuenta, paneles laterales de detalle, diálogos. Receta: `--surface-glass` + `backdrop-filter: blur(24px) saturate(1.2)` + borde `--border-glass` + `--shadow-float`. La sombra cambia con el modo y no se dibuja detrás del vidrio: si se ve a través, lo oscurece. Nunca como decoración sobre fondo liso, nunca con gradientes.
- **Sombras** solo en lo flotante (`--shadow-float`: desplazada y difusa). Las tarjetas en reposo no tienen sombra.
- El fondo de página es liso. Sin gradientes, sin fotos de fondo (las referencias 07 y 13 las usan; acá no, porque el contenido ya es denso).

## 8. Motion

- Curva única `cubic-bezier(.22, 1, .36, 1)`. 500 ms para cambios de layout (colapsar el sidebar, abrir un panel), 300 ms para color y opacidad (hover, cambio de modo). Nunca menos de 200 ms, nunca la curva por defecto del navegador.
- Se anima solo `transform` y `opacity` (más `backdrop-filter` al abrir vidrio). Nada de animar `width`, `height`, `top` o `left`.
- **Movimiento firma**: al aceptar una sugerencia, el elemento cambia en la vista previa del CV (papel) a la vez que la tarjeta de la sugerencia pasa a «aceptada». Es el único momento con una animación propia: el texto nuevo entra con un fundido de 300 ms y el bloque de la sugerencia se contrae en 500 ms. Nada más se mueve por su cuenta.
- `prefers-reduced-motion`: las duraciones bajan a 1 ms; el resultado se muestra sin transición.

## 9. Íconos

- **Phosphor**, trazo regular (1,5 a 1,75 px a 18 o 20 px), un solo peso en todo el producto. Inline como SVG con `currentColor`. Nunca emoji ni glifos Unicode como íconos.
- Ícono con texto en navegación y botones; ícono solo cuando el control lleva `aria-label` y es reconocible (buscar, colapsar, cuenta).

## 10. Marca

El símbolo es el avatar de la organización en GitHub ([`referencias/logo-org.png`](referencias/logo-org.png)): una «A» triangular redondeada en un solo trazo. Se muestra monocromo, en el color del texto, con el nombre «Apply Lane» debajo en `caption-1` semibold. En el rail queda solo el símbolo. Los mocks usan una aproximación en SVG; hay que pedir el vector original.

## 11. Estados obligatorios

Todo elemento interactivo se entrega con hover, active (`scale(.98)`), focus visible, disabled, loading (skeleton con la forma del layout, nunca spinner), vacío (una vista de «primer uso» con la acción siguiente) y error (inline, junto al campo, diciendo qué falló y qué hacer). Botones deshabilitados: texto `--text-disabled`, y nunca pesan más que activos: el primario pasa a fondo `--surface-tertiary` (nunca el acento apagado), el secundario conserva `--surface-secondary` sin borde, y el que no tiene fondo sigue sin tenerlo. Mientras el botón hace lo suyo («Guardando», «Exportando PDF») el texto va en `--text-tertiary`: dice qué está pasando y tiene que leerse. En la fila de una tabla, el active es el fondo `--surface-secondary-hover`.

Estados propios del producto que tienen que existir en cada pantalla donde aplican:

- **LLM no configurado**: la acción de IA se muestra, deshabilitada, con un link a la configuración. Nada se oculta.
- **Error del proveedor**: qué pasó y qué hacer, en palabras de quien usa la app, y una salida manual (seguir editando sin sugerencias). La causa es la real (clave inválida, demasiados pedidos, sin conexión), pero nunca se muestran el JSON, el código HTTP ni el nombre interno del error.
- **Analizando**: skeleton del análisis, con el texto «Analizando la oferta con Claude» (el proveedor configurado).

## 12. Patrones de interacción

### Shell

Sidebar a la izquierda (referencias 02 y 13): marca arriba, navegación en pills (Inicio, CVs base, Ofertas, Postulaciones, Versiones, Cuenta) con contadores, usuario y proveedor de LLM abajo. Se colapsa a rail de íconos con tooltips. Topbar en pill de vidrio: botón de colapsar, buscador global, acción primaria contextual («Nueva oferta»), avatar que abre el menú de cuenta (referencia 11) con el toggle de modo, métricas, exportar datos y el proveedor de LLM.

### Editor de contenido

Dos columnas: formularios por sección a la izquierda, vista previa en papel a la derecha. Cada sugerencia aparece **sobre el elemento que toca**, dentro de la sección, como tarjeta con etiqueta «sugerencia», ruta del elemento (Experiencia › Empresa › bullet 2), original tachado, propuesta resaltada, el porqué en una línea y los tres botones: **Aceptar** (primario), **Modificar** (secundario; abre un campo «Tu opinión» y la IA ajusta) y **Rechazar** (terciario). Las sugerencias ya decididas quedan colapsadas con su estado, para el historial. Una **pregunta de la IA** se muestra como tarjeta con borde punteado y campo de respuesta; «No lo usé» cierra sin sugerencia.

### Oferta y análisis

Pegar el texto en un área grande; la IA completa empresa, puesto y fecha de publicación en campos editables arriba. El análisis es una lista por categoría (parseo, palabras clave, requisitos, preguntas eliminatorias, heurísticas), cada requisito con su marca y su evidencia. Arriba, «N de M requisitos cubiertos» y el botón «Ver sugerencias en el editor».

### Postulaciones

Tablero con una columna por estado (referencia 07), contadores por columna, tarjetas con empresa, puesto, versión enviada y días desde la postulación. Vista de lista como alternativa. El detalle abre en panel lateral de vidrio (referencia 03): CV enviado inmutable, fechas, tiempo hasta postular, y novedades como lista con columna de fecha (referencia 12).

### Chips de estado

Siempre con punto, color y texto. El cambio de estado es un select estándar, no un drag obligatorio.

## 13. Copy

- Español rioplatense, voseo («Cargá un CV»). Sentence case en títulos y botones.
- Botones con verbo y objeto: «Guardar versión», «Exportar PDF», «Registrar postulación». Nunca «Enviar» ni «OK».
- Mensajes del sistema: qué pasó y qué hacer. «La clave no es válida. Revisá que esté completa y volvé a probar la conexión.» Sin exclamaciones.
- Palabras prohibidas en la interfaz: «score», «puntaje», «optimizá tu carrera», «potenciá», «revoluciona», cualquier cifra sin fuente («el 75 % de los CVs…»).
- Datos de ejemplo en mocks: ficticios y creíbles (nombres completos de Argentina y LATAM, empresas inventadas, números no redondos, fechas variadas). Las pantallas no llevan ninguna marca de «Datos de ejemplo»; el aviso va solo en la portada de la galería.

## 14. Qué tomamos de cada skill y qué descartamos

| Skill | Tomado | Descartado |
|---|---|---|
| `landing-page-design` (elayadesign, MIT) | Toda la Parte B: fuentes permitidas, escala de Tailwind, estilos de texto con nombre, tokens de espaciado, regla de radios anidados, sin bordes de un lado, sin gradientes de fondo, fondos oscuros fijos, íconos Phosphor, curva de motion, estados obligatorios, realismo de contenido, mensajes sin exclamaciones | Toda la Parte A (landing, funnel, SEO) y B5/B11 (hero con gradiente de texto, sección de tagline): no hay landing en el MVP |
| `figma-designer` (elayadesign, MIT) | La estructura de tokens en dos capas (Core Colors, Color System con modos Light y Dark), los nombres de colecciones y text styles, los 5 tipos × 5 estados de botones. `tokens.css` está nombrado para espejarse en Figma. Está adaptada en `.claude/skills/figma-designer/` | La parte de landing (hero con gradiente, tagline) y su tabla genérica de tokens, reemplazada por `tokens.css` |
| `impeccable` (pbakaus, Apache 2.0) | Modo Operate (el mundo presta tipografía, paleta, densidad y un movimiento firma; los controles son estándar), el piso de craft (contraste, profundidad, estados, superficies del navegador), `PRODUCT.md`, el detector, `document` para `DESIGN.md` | La ruleta de direcciones (`concept-seed`): la dirección la fijó el equipo con sus referencias. Comp-led: superficies de trabajo se construyen en código |
| `ui-ux-pro-max` (MIT) | Receta de vidrio (blur 10 a 20 px, relleno 10 a 30 %, borde de 1 px claro), checklist de accesibilidad y estados, guía de errores inline | Su propuesta de sistema (navy, Inter, Minimalism & Swiss): Inter está prohibida por elayadesign y navy no está en las referencias |
| `taste-skill` (Leonxlnx, MIT, 2.5.1) | Como fuente de ideas al arrancar: lo que observa en sitios que funcionan (figma.com, x.ai) y su biblioteca de fragmentos de UI, cards y micro-interacciones. Como segunda pasada sobre cada pantalla: sus criterios de copy (`copy.md`, `copy-voice.md`, `copy-tells.md`), el bloque «One system» de su checklist (un par de botones, un estilo de card, una escala de radios, dos cajas de profundidad como máximo), el de teclado y accesibilidad, el de anchos chicos (390 y 320, targets de 44 px) y su lista «Never» de motion | Su corrida completa, pensada para sitios de empresa: repartir paleta, tipografía y hero (`start.mjs`, `deal.mjs`), copiar su kit (`system.css`, `starter.html`), una sección por pantalla, fotografías, momentos, efectos y el gate. No hay landing en el MVP y la paleta la fijó el equipo |
| `ui-collage` (adaptada al repo) | Estructura de la galería de mocks | Referencias a otros proyectos |

### Cómo se usan juntas `impeccable` y `taste-skill`

Desde el 2026-11-20 las dos se cargan en todo trabajo de diseño sobre una pantalla o un componente, en mocks, en Figma o en `front/`. Las dos son plugins que `.claude/settings.json` activa para el repo.

1. **Este documento y `tokens.css` mandan sobre las dos.** Ninguna cambia paleta, tipografía, radios, espaciado ni íconos. Si una regla de una skill contradice algo escrito acá, se sigue lo escrito acá y se avisa en la respuesta.
2. **`taste-skill` aporta ideas al arrancar.** Está construida mirando sitios que ya funcionan como buen diseño (figma.com y x.ai son su vara, más un estudio de 327 sitios) y trae una biblioteca de fragmentos de UI (`assets/ui`), cards y micro-interacciones. Antes de armar una pantalla o una variante se leen las referencias que toquen (`cards.md`, `motion.md`, `system.md`, `layout-v4.md`) y se anota qué ideas sirven para esa pantalla. Toda idea se traduce a `tokens.css` y a los componentes del repo; de un sitio de referencia se toma el criterio, nunca su código, su copy ni sus imágenes.
3. **`impeccable` conduce.** Las pantallas de Apply Lane son superficies de trabajo (modo Operate). Se corre su `context`, que lee `PRODUCT.md` y `DESIGN.md`, y después el comando que corresponda (`shape`, `critique`, `audit`, `polish`, etc.), con su piso de craft y su detector.
4. **`taste-skill` hace la segunda pasada.** Con la pantalla ya armada, se la revisa contra lo que la tabla de arriba marca como tomado y se corrige lo que aparezca. Sus scripts (`gate.mjs`, `consistency.mjs`, `copy-lint.mjs`) chequean una página de sitio con hero y secciones, y el lint de copy trae listas en inglés: en las pantallas de la app se aplican sus criterios leyendo, no corriendo los scripts.
5. **Si chocan entre sí** en algo que este documento no cubre, en una pantalla de la app gana `impeccable`: las reglas de `taste-skill` están escritas para sitios.
6. La corrida completa de `taste-skill` queda para una página de marketing, que hoy está fuera del alcance.

## 15. Base en Figma

Archivo [«Apply Lane»](https://www.figma.com/design/RxMwV6UtR7c3IHpFsDGy2u/Apply-lane), construido el 2026-11-02 con `figma-designer` y las skills oficiales de Figma, a partir de `tokens.css`. Figma es espejo: si cambia un valor, se cambia primero en `tokens.css` y después acá.

- **Página Foundations**: colecciones `spacing` (13), `radius` (9), `Core Colors` (54 crudos, incluidas las rampas alfa para vidrio y tintes) y `Color System` (54 tokens semánticos, aliases a Core Colors, modos **Dark** y **Light**, scopes por uso y sintaxis de código `var(--…)` con los mismos nombres que `tokens.css`). El effect style `Float` reúne la sombra de `--shadow-float`, con color por modo (`Shadow/Float-Far` y `Shadow/Float-Near`), y el blur del vidrio. 27 text styles en Geist (`Heading`, `Title`, `Body`, `Button`, `Caption`, `Mono`). El frame `Foundations` muestra todo con muestras ligadas a las variables y las dos columnas de modo.
- **Página Components**: `Button` (Type × State, 4 × 5, etiqueta como propiedad), `Chip/Status` (7 estados), `Chip/IA`, `Chip/Tag`, `Nav item` (Expanded y Rail × 3 estados, ícono por `INSTANCE_SWAP`), `Icons` (16 íconos Phosphor como componentes), `Input` (6 estados), `Requirement row` (3 coberturas), `Suggestion card` (4 estados, compuesta con instancias de los botones y chips), `Shell/Sidebar` y `Shell/Topbar`. Todo ligado a `Color System`, `spacing` y `radius`; nada con hex suelto. El frame `Review · Dark | Light` muestra instancias de todo en los dos modos.
- **Página Screens**: las 22 pantallas y estados del MVP, a 1440 × 994 (más el tablero en phone a 390 × 844), armadas con instancias del shell y los componentes y con los mismos datos de ejemplo que los mocks HTML. Están en seis secciones, una por funcionalidad: CVs base (lista, primer uso, importar), Editor (base, modificar sugerencia, pregunta de la IA, guardar como versión, modo claro), Oferta y análisis (nueva oferta, análisis, analizando, sin LLM, error del proveedor), Versiones (lista, historial), Postulaciones (tablero, detalle, registrar, modo claro, phone) y Cuenta (resumen, LLM, métricas). Métricas es la opción B, pasada desde `variantes/metricas/`; la A quedó solo en el mock `d-cuenta.html`. Los componentes locales de pantalla (`Application card`, `Base CV card`, `Version row`) van en una sección aparte. Los modos claros son el mismo frame con el modo Light de `Color System`.
- **Cómo iterar**: duplicar el frame de la pantalla dentro de su sección, nombrarlo con la opción («Tablero · opción B · lista densa») y compararlo al lado del original. Si una opción gana, reemplaza al frame base y, si cambia un token, se actualiza primero `tokens.css`.
- Fuera del alcance de esta base: botones en tamaño `sm`, variantes de tipo Warning, menú de cuenta y paneles laterales como componentes, Code Connect.

## 16. Pendientes

- Vector original del logo.
- Segundo template de CV (el MVP prevé uno o dos; los mocks muestran uno).
- Revisar el acento coral en una sesión larga de uso real: si cansa, el candidato de reemplazo es un coral menos saturado (`#D98A72`), no un cambio de familia.
