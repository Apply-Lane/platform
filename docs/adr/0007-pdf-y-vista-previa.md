---
status: accepted
date: 2026-11-22
---

# El PDF lo imprime Chromium headless desde el mismo HTML que muestra la vista previa

El PDF es lo que el usuario envía, y la dirección de diseño pide que «lo que se exporta es lo que se ve». Decidimos que el contenedor `pdf` imprima con Chromium headless (`puppeteer-core` y `chrome-headless-shell`, en una imagen propia) el mismo HTML que el back genera para la vista previa. La evidencia está en la [nota de S2](../research/2026-11-06-s2-vista-previa-y-pdf.md) y su [banco de pruebas](../research/2026-11-06-s2-prototipo/README.md). El equipo aceptó sus recomendaciones el 2026-11-22 y eligió A4 para el tamaño de página, que la nota había dejado abierto. El 2026-11-23 se ajustaron las decisiones 2, 4, 5, 6, 8 y 10, se sumó la 11 y la sección «Revisar al desplegar», pensando en el despliegue multiusuario (alcance §8, punto 8) y en los templates personalizables (punto 7).

## Decisiones

1. **Motor e imagen.** El contenedor `pdf` es una imagen propia de `node:24-bookworm-slim`, con `puppeteer-core` y la versión de `chrome-headless-shell` que fija Puppeteer, multiarquitectura y con `tini` como PID 1. La base del Dockerfile y del servicio son los de `pdf-service/` en el banco de pruebas.
   - Imprime con `printBackground`, `preferCSSPageSize`, `tagged` y `outline`.
   - Se lanza con `--font-render-hinting=none`.
2. **Navegador vivo.** El servicio mantiene un navegador y abre un contexto por pedido. Tiene cola acotada, timeout por pedido, límite de 2 MB y reconexión si Chrome se cae. Tarda unos 95 ms por exportación, contra unos 190 ms con un navegador por pedido. El producto no trae el `MODE=launch` del banco de pruebas: dos caminos de código duplican las pruebas de robustez por algo que nadie va a cambiar. Si la memoria en reposo (135 a 260 MiB) molesta, se cierra el navegador después de N minutos sin pedidos, y la reconexión ya cubre ese caso.
3. **Red y sandbox.**
   - El contenedor `pdf` va en una red `internal` de Compose, solo con `backend`.
   - La página corre sin JavaScript y con todo pedido que no sea `data:` bloqueado.
   - El usuario del contenedor no tiene privilegios.
   - Chrome corre con `--no-sandbox`: su sandbox exige `SYS_ADMIN` o desactivar seccomp, y con las defensas anteriores no compensa mientras cada uno corre su propia app. Al desplegar se revisa (abajo).
4. **Tamaño de página: A4 siempre**, en todos los idiomas. El tamaño es una constante del template: arma la regla `@page` y publica la altura útil de la página como propiedad CSS, que usa la decisión 8. Nada más lo escribe a mano. Si algún día se suma Carta, es un parámetro del template y una columna con A4 por defecto, una migración que solo agrega.
5. **Template en el módulo `cv` del back**, como `renderCvHead` (CSS, tokens, fuentes y CSP; no depende del contenido) y `renderCvBody`. El PDF es la cáscara más el cuerpo.
   - El módulo `pdf` solo convierte HTML en PDF: no conoce el CV, sus tipos ni sus tablas. Si el template viviera en `pdf`, quedaría el ciclo `cv → pdf → cv` que prohíbe el ADR-0006 (decisión 6).
   - El template tiene una versión: un entero (`CV_TEMPLATE_VERSION`) que se sube cuando cambia su salida, y que cada exportación guarda (ADR-0005, actualización del 2026-11-23). T04 deja la regla en `back/AGENTS.md`. Con varios templates se suma un `templateId`, que solo agrega.
   - Sigue las reglas del papel de la nota (§10):
     - ligaduras apagadas;
     - fechas en la línea del título como texto, sin columna a la derecha;
     - sin cortes de línea en palabras con guion, links ni datos de contacto;
     - « · » entre datos de contacto y cada link como texto visible;
     - `break-inside: avoid` en cada entrada, `break-after: avoid` en los títulos, y `orphans` y `widows` en 2;
     - sin `text-wrap: pretty`;
     - Geist embebida;
     - títulos «Resumen» / «Summary».
6. **Tokens del papel** generados desde `docs/design/mocks/tokens.css` con `npm run tokens:sync` en `back/`, como hace el front, y commiteados. La CI falla si difieren de `tokens.css`. El contexto de build de `back/` no cambia: no ve `docs/`.
7. **Vista previa.**
   - Va en un iframe con `sandbox="allow-same-origin"`, sin `allow-scripts`.
   - La cáscara se carga una vez, y en cada cambio el front reemplaza solo el cuerpo. Viajan 3 a 7 KB en lugar de 125 KB, y se conserva el scroll.
   - El contenido va siempre escapado y con CSP.
   - El papel se escala a la columna con `transform`.
   - El papel lleva `text-rendering: geometricPrecision`: hace en el navegador del usuario lo que `--font-render-hinting=none` hace en el contenedor (decisión 1). Sin eso, en Linux solo 3 de 150 CVs generados cortan los renglones como el PDF; con eso, los 150.
   - Mientras el usuario escribe no interviene Chromium: el contenedor `pdf` trabaja solo al exportar. Es lo que permite escalar el servicio por exportaciones y no por cambios.
8. **Saltos de página.** La vista previa marca dónde corta el PDF, con un cálculo en el front. Acertó 28 de 28 casos en Chromium y WebKit.
   - El cálculo no repite las reglas del template: recorre el papel por los valores computados de `break-inside`, `break-after`, `orphans` y `widows` (si el navegador no los informa, como Firefox con `orphans` y `widows`, usa el valor inicial de CSS, que es 2), y toma la altura útil que publica el template (decisión 4), porque `@page` no se puede leer desde el documento. Los selectores fijos de `preview/in-page.js` son del prototipo.
   - La CI del template compara los cortes predichos con los del PDF.
   - *Descartado: que el contenedor `pdf` devuelva los cortes* (un render de Chromium por cada cambio lo vuelve el cuello de botella al desplegar: con 8 pedidos simultáneos la mediana ya es de 482 ms).
9. **Etiquetado.** El PDF va etiquetado. La CI lo valida con los extractores de texto, no con un chequeo de PDF/UA.
10. **CI del template.** Exporta los CVs de ejemplo con Chromium real y corre:
    - los chequeos de parseo, por lo menos con pdftotext, pdfminer.six y pdf.js;
    - la comparación de posiciones de línea con la vista previa, que detecta si Chrome achica la página;
    - la comparación de saltos de página de la decisión 8.

    Corre en un job propio, que no es parte de `npm run check`. Es la única excepción a «ningún test llama al contenedor `pdf`» (ADR-0006, decisión 7). El filtro de rutas va dentro del job (por ejemplo, con `dorny/paths-filter`), para que un check requerido no quede pendiente: corre si cambian `back/`, el servicio `pdf`, `docs/design/mocks/tokens.css` o la vista previa del front, y siempre en `main`. Un filtro más fino no se dispararía con cambios del esquema, de los fixtures o de la versión de Chrome que fija Puppeteer.

    Los extractores no son los parsers de los ATS (nota de S2, al principio): que la CI pase dice que siete extractores comunes leen bien el PDF, no que lo lea bien un ATS en particular.
11. **Todo template pasa la CI del template.** La condición para cualquier template, el actual o los personalizables que vengan (alcance §8, punto 7), es pasar los chequeos de la decisión 10, no copiar las reglas de CSS de la decisión 5. Esas reglas son cómo lo logra el template actual. Diseño elige el tratamiento visual dentro de esa condición.

## Opciones consideradas

- **Gotenberg:** mismo PDF y API lista, pero unas 4 veces más lento y con el doble de imagen. Queda como alternativa si mantener el servicio propio se vuelve un costo.
- **Typst o @react-pdf/renderer:** PDFs correctos y más rápidos, pero obligan a un segundo template que deja de ser el HTML de la vista previa. Typst queda como plan B si Chromium da problemas. La CI del template no depende del motor, así que también diría si el cambio sirve.
- **Imprimir desde el navegador del usuario** (`window.print()`): el PDF dependería del navegador y del diálogo de cada uno, y el back no sabría si se exportó. No entra en el MVP; si se quiere como opción secundaria, antes se mide.
- **Paginar la vista previa con Paged.js:** necesita scripts dentro del iframe, y eso choca con el sandbox sin scripts.

## Revisar al desplegar

Lo que hoy alcanza porque cada uno corre su propia app, y cambia con el despliegue multiusuario (alcance §8, punto 8):

- **Sandbox de Chrome.** Con un navegador vivo compartido entre cuentas y sin sandbox, un exploit dentro de una página podría ver el HTML de otros usuarios. Opciones: un perfil de seccomp propio, gVisor o un navegador por cuenta. No `SYS_ADMIN`, que amplía lo que puede hacer un proceso comprometido.
- **Réplicas del servicio `pdf`.** El servicio no guarda estado entre pedidos, así que escala con réplicas. Cuando la cola se llena, responde 503 con `Retry-After`.
- **Dónde se guardan los PDFs.** Pasan de `bytea` a un bucket, detrás del repositorio interno de `cv` (ADR-0005).
- **Exportaciones sin postulación.** Se podan las que no copió ningún CV enviado.

## Consecuencias

- T04 (#20) construye el template en `cv`, la vista previa con el iframe y las marcas de salto de página. T08 (#24) construye el contenedor `pdf`, el registro de exportaciones y la CI del template.
- DS01 (#70) ajusta el papel del mock: fechas en la línea del título, ligaduras apagadas, sin `text-wrap: pretty`, « · » en el contacto y la marca de salto de página.
- Falta probar en una Mac con Apple Silicon la imagen arm64 de punta a punta y la vista previa en su Chrome. Es parte de T08, con los pasos del README del banco de pruebas.
- Con imágenes de Docker Hub y Chrome for Testing, el contenedor no depende de `ghcr.io`, que falló en Docker Desktop.
- La foto del CV sigue en S4 (#10). Si se admite, se reescala antes de embeberla, porque una foto lleva el PDF de 61 KB a 838 KB.

## Actualización (2026-12-23): el servicio `pdf` construido (T08, primera parte)

- **La imagen arm64 anda de punta a punta en una Mac con Apple Silicon**, con los mismos tests que corren en la CI sobre amd64. Falta la vista previa en el Chrome de esa Mac, que necesita el template de T04.
- **Bloquear los pedidos en Puppeteer no alcanza.** Un `<link rel="prefetch">` sale a la red sin pasar por la intercepción. Chrome corre además con `--host-resolver-rules=MAP * ~NOTFOUND`, que no lo deja abrir conexiones, y la red `internal` queda como tercera barrera.
- **El meta refresh se apaga con `Content-Security-Policy: sandbox`.** Ese refresh podía dejar el PDF en blanco. La cabecera necesita una respuesta HTTP: el servicio contesta él mismo el pedido de una dirección que no existe (`document.invalid`), en lugar de usar `setContent`.
- **El máximo de 15 s por pedido incluye la espera en la cola**, que el banco de pruebas no contaba. No es exacto: con Chrome saturado se midieron hasta 16 s. El back corta a los 20 s, así que el usuario no espera más que eso.
- **El contenedor tiene un tope de 1 GB de memoria.** Un SVG de 2 KB con `<use>` anidados lo llevó a 1,2 GiB en 2,3 s.

## Actualización (2026-12-24): la CI del template (T08, segunda parte)

La decisión 10 pedía un job propio. Los chequeos corren en «Stack de producción», que ya levanta el `pdf` real y ya se dispara con cambios en `back/`, `front/`, `pdf/` y `e2e/`, y siempre en `main`:

- **Parseo** (`e2e/tests/cv-pdf-text.spec.ts`): exporta por la API los CVs de ejemplo y uno de varias páginas, y compara todo el texto con el que tiene que decir, leído por pdftotext, pdfminer.six y pdf.js. La igualdad cubre de una vez lo que falta, lo repetido, el orden, las ligaduras y los caracteres invisibles. Mira también idioma, etiquetado, fuentes embebidas, peso y tamaño de la letra, que cambia si Chrome achica la página.
- **Saltos de página** (`e2e/tests/cv-page-breaks.spec.ts`, T04).

pdftotext y pdfminer.six corren en un contenedor que existe solo en los recorridos (`e2e/text-extractors/`).

## Actualización (2026-12-24): límite conocido de la vista previa en una Mac

En una Mac, la vista previa puede cortar la página en otro lugar que el PDF. **El PDF sale bien**: lo que difiere es la marca de salto que se ve al editar.

- **Causa.** Linux, donde se imprime, redondea el ancho de cada letra, y macOS no. En un renglón se juntan hasta 0,16 px, y una palabra que entra justo baja al siguiente. `text-rendering: geometricPrecision` (decisión 7) no lo cubre.
- **Alcance.** De 150 CVs generados, 41 cortan algún renglón distinto y 3 cambian de página. En Linux coinciden los 150. En Windows no se midió.
- **Lo que no sirvió.** Otras propiedades de texto no cambian nada, y ensanchar el papel solo cambia cuáles difieren.

Salidas posibles, sin decidir:

1. Que los cortes los calcule el contenedor `pdf`, por ejemplo cuando el usuario deja de escribir. Serían exactos, y es lo que la decisión 8 descartó por la carga.
2. Dejarlo así, y que la vista previa diga que el corte es aproximado.
