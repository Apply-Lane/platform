---
name: figma-designer
description: "Diseñar en el archivo de Figma «Apply Lane» con variables, text styles, auto layout y componentes reales, espejando docs/design/mocks/tokens.css y la dirección de docs/design/. Usar siempre que se cree, edite o revise algo en Figma a través del MCP de Figma: pantallas, estados, variantes de una pantalla, componentes, tokens. Usarla aunque no se nombre la skill, con pedidos como «armá esta pantalla en Figma», «agregá un estado», «hacé una opción B del tablero» o un link de figma.com. Cargarla antes de escribir código de use_figma."
---

# Diseñar en Figma para Apply Lane

Reglas para trabajar en el archivo de Figma «Apply Lane». Se suman a las skills oficiales de Figma, no las reemplazan.

Adaptada de la skill `figma-designer` de elayadesign (licencia MIT): se quitaron las partes de landing y la referencia genérica de tokens, que acá viene de `tokens.css`.

## 0. Requisitos

- **Plugin oficial de Figma** (`figma@claude-plugins-official`, se instala con `/plugin`), con la sesión iniciada en una cuenta con acceso al archivo. Sin el plugin no hay MCP y esta skill no sirve; para editar a mano no hace falta nada de esto.
- **Cargar `figma-use` antes de cualquier llamada a `use_figma`.** Tiene las reglas de la Plugin API (rangos de color, carga de fuentes, sizing). Para pantallas completas cargar también `figma-generate-design`; para componentes y variables, `figma-generate-library`.

## 1. Fuentes, antes de tocar el archivo

- **Archivo**: [«Apply Lane»](https://www.figma.com/design/RxMwV6UtR7c3IHpFsDGy2u/Apply-lane), file key `RxMwV6UtR7c3IHpFsDGy2u`. Tres páginas: `Foundations`, `Components`, `Screens`. Qué tiene cada una: `docs/design/direccion-de-diseno.md` §15.
- **Valores**: `docs/design/mocks/tokens.css` es la fuente única. **Figma es espejo**: si hace falta un color, espacio, radio o estilo nuevo, primero se agrega a `tokens.css` y se anota en `direccion-de-diseno.md`, después se crea en Figma con el mismo nombre (la code syntax de cada variable es `var(--nombre)` igual que en el CSS). Nunca inventar un valor solo en Figma.
- **Por qué de cada valor y patrones de cada pantalla**: `docs/design/direccion-de-diseno.md` (paleta §4, tipografía §5, espaciado y radios §6, vidrio §7, motion §8, íconos §9, estados obligatorios §11, patrones §12, copy §13).
- **Vocabulario**: `GLOSSARY.md`. Los siete estados de postulación y los cuatro estados de sugerencia van con sus nombres exactos.
- **Qué pantallas existen**: `docs/product/alcance-mvp.md` §5 y §6. Si el pedido viene de un ticket, leerlo con `gh issue view N -R Apply-Lane/platform`.

## 2. Flujo

1. **Mirar el archivo primero.** Listar colecciones de variables, text styles y componentes locales, y buscar con `search_design_system`. Las foundations y los componentes base ya existen: reutilizar, no recrear.
2. **Pantalla nueva**: dentro de la sección de su funcionalidad en `Screens`, armada con instancias del shell (`Shell/Sidebar`, `Shell/Topbar`) y de los componentes. Desktop 1440 × 994; phone 390 × 844 solo para validar el responsive.
3. **Variante de una pantalla**: duplicar el frame dentro de su sección, nombrarlo con la opción («Tablero · opción B · lista densa») y ponerlo al lado del original. Si una opción gana, reemplaza al frame base.
4. **Modo claro**: el mismo frame con el modo `Light` de `Color System`, nunca un segundo juego de colores.
5. **De a una sección por vez.** Nunca una pantalla entera en una pasada. Captura después de cada sección y se corrige antes de seguir.
6. **Auto layout en todo** frame con hijos. Padding y gap ligados a variables de `spacing`.
7. **Ligar, no tipear.** Todo fill, stroke, radio, padding y gap ligado a una variable; todo texto con un text style. Los diseños se ligan solo a `Color System`, nunca a `Core Colors` directo.
8. **Chequeo final** con la lista de §10; corregir cada falla y después reportar qué se hizo y qué quedó afuera.

## 3. Tipografía

- **Geist** en todo el archivo, pesos 400 a 700. **Geist Mono** solo para datos tabulares y claves. Geist usa `SemiBold` como nombre de estilo; confirmar con `figma.listAvailableFontsAsync()` antes de cargar.
- Sin itálicas. Sin pesos por encima de bold.
- Tamaños de la escala de Tailwind únicamente: 12, 14, 16, 18, 20, 24, 30, 36, 48. Si un valor cae entre dos, bajar al escalón inferior con su interlineado.
- Text styles en carpetas: `Heading`, `Title`, `Body`, `Button`, `Caption`, `Mono` (27 en total, con los nombres de `direccion-de-diseno.md` §5). Todo texto usa uno; cambiar el peso de un texto con estilo lo desengancha. Si hace falta uno nuevo, el número siguiente de su carpeta sobre un escalón de la escala, nunca un nombre nuevo.
- Copy: sin guiones dentro del texto corrido, sentence case en títulos y botones, títulos cortados a mano en puntos con sentido (nunca una palabra sola en la última línea).

## 4. Espaciado y radios

- Solo las variables `spacing`: 0, 2, 4, 8, 12, 16, 24, 32, 40, 48, 64, 80, 96, con scope `GAP`. Si un valor cae entre dos, al más cercano.
- Botón principal: 8 vertical, 12 horizontal. Tarjeta: 24 de padding.
- Solo las variables `radius`: 0, 2, 4, 6, 8, 12, 16, 24, full, con scope `CORNER_RADIUS`, ligadas en cada esquina. Tarjeta 16, input y fila 12, chip y botón full, contenedor del shell 24.
- **Regla de anidado**: si algo está dentro de otra cosa con un gap menor a 32, `radio interior = radio exterior − gap`, solo si da más de 2. Revisarla en cada frame anidado.

## 5. Color

- **Dos capas.** `Core Colors` con las rampas crudas (incluidas las rampas alfa para vidrio y tintes: una alias no puede agregar opacidad, así que la transparencia vive en la variable cruda). `Color System` con modos `Dark` y `Light`, donde cada valor es un alias a una Core Color, nunca un hex.
- Nombres por rol, nunca por color (`Surface/Primary`, no `Surface/Gris 850`). Scopes por uso: fills de frame y forma para superficies, `TEXT_FILL` para texto, `STROKE_COLOR` para bordes; nunca `ALL_SCOPES`.
- **Fondos oscuros permitidos**: `#000000`, `#181818`, `#1F1F1F`, `#272727`, `#313131`.
- **Sin gradientes**, ni en fondos, ni en botones, ni en texto.
- **Un solo acento**: el coral. Nunca en mensajes de error, que usan el rojo.
- **Bordes completos o nada.** Nunca un borde de un solo lado; para dividir filas, un rectángulo de 1 px con un token de borde.
- **Vidrio** solo en lo que flota (topbar, menús, paneles laterales, diálogos), con la receta de `direccion-de-diseno.md` §7: relleno translúcido de la rampa alfa, blur 24, borde de 1 px y sombra flotante. Las tarjetas en reposo no tienen sombra.
- La vista previa del CV es papel blanco en los dos modos.

## 6. Contraste y accesibilidad

- Texto corrido: al menos **4,5:1** contra su fondo. Texto grande (24 o más, o 18 bold) y partes de UI (íconos, bordes de input, anillo de foco): al menos **3:1**.
- Nunca el color solo para indicar un estado: siempre con punto, ícono, texto o forma. Los chips de estado llevan punto, color y texto.
- Si el acento no llega al contraste con texto blanco, se usa `text-on-accent` (negro), como ya está en los botones.
- Áreas táctiles de 44 × 44 en los frames phone.

## 7. Íconos

- **Phosphor**, trazo regular, un solo peso en todo el archivo. Ya están como componentes en `Components / Icons`; si falta uno, importarlo como SVG (`createNodeFromSvg`), recolorearlo con un token `Icon/*` y sumarlo a ese set. Nunca redibujar un ícono con primitivas ni usar emoji.

## 8. Componentes y estados

- Lo que se usa más de una vez es componente, con el texto expuesto como propiedad.
- **Interactivos**: variantes Default, Hover, Pressed, Focus y Disabled. Inputs además Error y Filled. El foco es un anillo visible de 2 px por fuera, no solo un cambio de color.
- **Botones**: un component set `Type × State`. Hoy son 4 tipos (sin Warning, que quedó fuera del alcance de la base); fills ligados a `Action/*`, bordes a `Border/*`, etiquetas a `Text/*`. Deshabilitado: superficie terciaria y texto deshabilitado, nunca el acento apagado.
- **Vistas de datos**: Loading (skeleton con la forma del layout, nunca spinner), Empty (vista de primer uso con la acción siguiente) y Error (inline, qué falló y qué hacer).
- **Estados propios del producto** donde apliquen: LLM no configurado, error del proveedor y analizando (`direccion-de-diseno.md` §11).

## 9. Motion (solo prototipo)

- Smart Animate con la curva `0.22, 1, 0.36, 1`: 500 ms para cambios de layout, 300 ms para color y opacidad. Nunca los presets lineales o ease de Figma.

## 10. Contenido y orden del archivo

- **Copy real** en español rioplatense con voseo, nunca placeholder. Datos ficticios y creíbles: nombres completos de Argentina y LATAM, empresas inventadas, números no redondos, fechas variadas. Los mismos datos que los mocks HTML cuando la pantalla ya existe ahí.
- Palabras prohibidas: «score», «puntaje», «potenciá», «revoluciona», cifras sin fuente (lista completa en `direccion-de-diseno.md` §13).
- Toda capa con nombre (`Postulaciones / Tarjeta / Oferta recibida`), nunca `Frame 427` o `Group 3`.
- Frames nuevos en espacio libre del canvas, nunca encima de otro trabajo. No borrar ni mover capas existentes salvo que se pida.

## 11. Checklist (antes de reportar)

- [ ] Todo texto usa un text style de Geist sobre la escala
- [ ] Todo padding y gap ligado a `spacing`
- [ ] Todo radio ligado a `radius`, y los anidados siguen la fórmula
- [ ] Todo fill y stroke ligado a `Color System` (nunca un hex suelto ni una Core Color), y la pantalla funciona en `Dark` y en `Light`
- [ ] Ningún valor existe en Figma sin estar antes en `tokens.css`
- [ ] Contraste 4,5:1 en texto corrido y 3:1 en texto grande y partes de UI
- [ ] Sin gradientes, sin bordes de un lado, sin itálicas, vidrio solo en lo que flota
- [ ] Componentes interactivos con todas sus variantes de estado; vistas de datos con loading, vacío y error
- [ ] Íconos Phosphor de un solo peso
- [ ] Copy real en rioplatense, sin palabras prohibidas, sin capas llamadas `Frame` o `Group`
