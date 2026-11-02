---
name: ui-collage
description: Explorar variantes de una pantalla puntual de Apply Lane como mocks HTML clickeables (una galería index.html con frames de dispositivo que embeben pantallas independientes), con los tokens y la dirección de docs/design/. Las pantallas aprobadas viven en Figma; esta skill se usa cuando se pida «variantes de la pantalla X», «collage», «galería de pantallas», «prototipo clickeable» o «mocks de la feature Y», y lo elegido se pasa después a Figma.
---

# Galería de mocks de Apply Lane

Una galería `index.html` que muestra pantallas reales, una al lado de la otra, cada una dentro de un marco de dispositivo. Cada pantalla es su propio archivo HTML: se abre sola («abrir»), se navega con clics y se captura. La galería del MVP completo está en `docs/design/mocks/`; para explorar variantes de una pantalla puntual, crear una galería nueva en `docs/design/variantes/<pantalla>/` con la misma estructura, reutilizando `tokens.css`, `ui.css`, `app.js` y `data.js` de `mocks/`. Lo que el equipo elija se pasa al archivo de Figma, que es donde viven las pantallas aprobadas.

## 1. Insumos, antes de dibujar

- **Qué mockear**: las funcionalidades de `docs/product/alcance-mvp.md` §5 y el flujo de §6. Si el pedido viene por tickets, leer cada issue con `gh issue view N -R Apply-Lane/platform` (si `gh` falla por red dentro del sandbox, correrlo fuera con permiso): los criterios de aceptación y las preguntas abiertas deciden qué muestra cada pantalla. Agrupar lo relacionado en una sección.
- **Qué ya existe**: hoy el repo no tiene código, así que todo es nuevo. Cuando lo haya, mockear solo lo nuevo y marcar lo construido con la etiqueta «existe».
- **Lenguaje visual**: `docs/design/mocks/tokens.css` y `docs/design/direccion-de-diseno.md` son la única fuente de colores, tipografía, radios, espaciado y motion. Nunca inventar un valor: si falta un token, agregarlo a `tokens.css` y anotarlo en el doc de dirección.
- **Vocabulario**: `GLOSSARY.md`. Los siete estados de postulación y los cuatro estados de sugerencia van con sus nombres exactos.
- **Dispositivos**: desktop 1440 por defecto (el MVP es web, sin app mobile). Phone 390 solo para validar que el responsive no rompe.
- **Modo**: oscuro por defecto (`:root`), claro con `data-theme="light"` en `<html>`. Una o dos pantallas de la galería en claro para validar los tokens.
- **Copy y datos**: español rioplatense, sin inglés filtrado. Datos ficticios pero creíbles: devs junior y semi-senior de Argentina y LATAM, empresas inventadas que suenen a empresas reales, fechas variadas y números no redondos. Mensajes del sistema calmos y específicos, sin signos de exclamación.

## 2. Estructura de archivos

```
docs/design/mocks/
  index.html     galería: header + nav + una <section> por funcionalidad
  tokens.css     tokens (:root oscuro, [data-theme="light"] claro), fuentes vía @import
  ui.css         componentes en CSS plano (card, btn, chip, tabs, table, note, empty, skeleton…)
  app.js         compartido: íconos inline, shell (sidebar colapsable a rail, topbar, menú de
                 cuenta con toggle de modo), tabs/toggles/data-href, avisa su alto a la
                 galería (postMessage)
  data.js        todos los datos de ejemplo (window.AL = {...}); el copy se edita solo acá
  d-*.html       pantallas desktop (1440 × 994)
  m-*.html       pantallas phone (390 × 844)
  img/           imágenes locales (descargadas, nunca hotlinkeadas)
  shoot.sh       capturas con Chrome headless → shots/vN/*.png (shots/ no se commitea)
```

Cada pantalla es un documento completo (`<!doctype html>`, charset, viewport, `tokens.css`, `ui.css`, `data.js`, `app.js`). Declara el shell con atributos del body (`data-active`, `data-title`, `data-sub`, `class="m"` para phone) y pone el contenido en `#page` (y las acciones del header en `#act`). **Los estados viven en query params** (`?estado=error`, `?vista=tablero`, `?dialogo=1`), así un archivo cubre varios frames.

## 3. La galería (`index.html`)

- Header: wordmark Apply Lane, título «Pantallas del MVP · propuesta de UI v1», una explicación corta, una pill «Datos de ejemplo, nada es real» y una nav de pills a cada sección.
- Cada sección: `h2` «N · Título» + chips con la sección del alcance (§5.x) o los issues (#N); un párrafo que describe el comportamiento (las reglas, no los píxeles); estados extra como links inline; y una lista `data-frames`, una línea por frame: `kind|src|caption|note` (`d` = laptop, `m` = phone).
- El script convierte cada línea en:
  - phone: `.phone` (bisel negro de 410 px, radio 52) › `iframe` 390 × 844
  - laptop: `.desk` (bisel de 864 px con 3 puntos) › `.vp` 840 × 580 › `iframe` 1440 × 994 con `transform: scale(.5834)`
  - `figcaption`: caption + link «abrir» + nota.
- Query params de la galería: `?full=1` (los iframes crecen al alto de su contenido vía postMessage), `?s=<sección>` (solo esa sección), `?bare=1` (sin header ni footer), `?measure=1` (escribe `H=<px>` en el title para shoot.sh).

Renderer mínimo:

```js
const parse = s => s.trim().split('\n').map(l => l.trim().split('|'));
document.querySelectorAll('[data-frames]').forEach(el => {
  el.innerHTML = parse(el.dataset.frames).map(([k, src, t, d]) => k === 'm'
    ? `<figure><div class="phone"><iframe src="${src}" title="${t}"></iframe></div><figcaption>${t} <a href="${src}" target="_blank">abrir</a><small>${d||''}</small></figcaption></figure>`
    : `<figure><div class="desk"><div class="vp"><iframe src="${src}" title="${t}"></iframe></div></div><figcaption>${t} <a href="${src}" target="_blank">abrir</a><small>${d||''}</small></figcaption></figure>`).join('');
});
```

## 4. Reglas de contenido

- 2 a 4 frames por sección. A lo largo de la galería tienen que aparecer los estados vacío (primer uso), cargando (skeleton con la forma del layout, no spinner), error y límite.
- **IA, según el alcance**: toda sugerencia apunta a un elemento concreto del CV y lleva sus tres botones (aceptar, modificar, rechazar) y se ve en sus cuatro estados (pendiente, aceptada, modificada, rechazada). La pregunta de la IA aparece cuando falta información. Los estados «LLM no configurado» y «error del proveedor» existen y ofrecen una salida manual. El análisis lista requisitos cubiertos y no cubiertos con evidencia; las heurísticas van marcadas como tales. Nunca un puntaje ni la palabra «score».
- Controles estándar (modo Operate de impeccable): la navegación se lee como navegación, los inputs como inputs, las tablas con cabeceras. El mundo visual aporta tipografía, paleta, densidad y un movimiento firma; no reemplaza los controles.
- Marcar lo nuevo con «Nuevo» o un punto, y lo ya construido con «existe».
- Íconos como SVG inline (paths de Phosphor en `app.js`), no sprite externo: `<use>` desde otro archivo falla en `file://`.

## 5. Capturas y QA

`shoot.sh vN`: para cada sección mide el alto (`?s=X&bare=1&full=1&measure=1` con `--dump-dom`) y captura a ese alto, más una `0-galeria.png` general. Chrome en `/Applications/Google Chrome.app/Contents/MacOS/Google Chrome` con `--headless=new --hide-scrollbars --allow-file-access-from-files --virtual-time-budget=15000`.
**Mirar cada PNG** (herramienta Read) y corregir overflow, textos cortados, iframes o imágenes rotas y copy en inglés antes de terminar. Probar por `file://` y por `python3 -m http.server`. Si el plugin impeccable está instalado, correr `impeccable detect --json` sobre la carpeta y corregir lo mecánico.

## 6. Entrega

Reportar la carpeta, las pantallas por sección, el PNG general y cada supuesto tomado donde el alcance o los issues eran ambiguos; eso es lo que el equipo revisa. Los mocks van al repo por PR (sin `shots/`). Para compartir con alguien sin acceso al repo, copiar la carpeta al scratchpad y publicar `index.html` como Artifact con el resto en `files`; arranca privado.

## Delegación

Es largo (≈30 min, más de 100 llamadas a herramientas). Correrlo como subagente en background con un prompt que diga: la lista de secciones y frames, los documentos a leer (`docs/design/direccion-de-diseno.md`, `docs/design/mocks/tokens.css`, `GLOSSARY.md`, `docs/product/alcance-mvp.md` §5-6), la carpeta de salida, la regla «no commitear ni publicar» y el formato de reporte de la sección 6.
