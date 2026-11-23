---
status: accepted
date: 2026-11-22
---

# El PDF lo imprime Chromium headless desde el mismo HTML que muestra la vista previa

El PDF es lo que el usuario envía, y la dirección de diseño pide que «lo que se exporta es lo que se ve». Decidimos que el contenedor `pdf` imprima con Chromium headless (`puppeteer-core` y `chrome-headless-shell`, en una imagen propia) el mismo HTML que el back genera para la vista previa. La evidencia está en la [nota de S2](../research/2026-11-06-s2-vista-previa-y-pdf.md) y su [banco de pruebas](../research/2026-11-06-s2-prototipo/README.md). El equipo aceptó sus recomendaciones el 2026-11-22 y eligió A4 para el tamaño de página, que la nota había dejado abierto.

## Decisiones

1. **Motor e imagen.** El contenedor `pdf` es una imagen propia de `node:24-bookworm-slim`, con `puppeteer-core` y la versión de `chrome-headless-shell` que fija Puppeteer, multiarquitectura y con `tini` como PID 1. La base del Dockerfile y del servicio son los de `pdf-service/` en el banco de pruebas.
   - Imprime con `printBackground`, `preferCSSPageSize`, `tagged` y `outline`.
   - Se lanza con `--font-render-hinting=none`.
2. **Navegador vivo.** El servicio mantiene un navegador y abre un contexto por pedido. Tiene cola acotada, timeout por pedido, límite de 2 MB y reconexión si Chrome se cae. Tarda unos 95 ms por exportación, contra unos 190 ms con un navegador por pedido.
3. **Red y sandbox.**
   - El contenedor `pdf` va en una red `internal` de Compose, solo con `backend`.
   - La página corre sin JavaScript y con todo pedido que no sea `data:` bloqueado.
   - El usuario del contenedor no tiene privilegios.
   - Chrome corre con `--no-sandbox`: su sandbox exige `SYS_ADMIN` o desactivar seccomp, y con las defensas anteriores no compensa.
4. **Tamaño de página: A4 siempre**, en todos los idiomas.
5. **Template en el back**, como `renderCvHead` (CSS, tokens, fuentes y CSP; no depende del contenido) y `renderCvBody`. El PDF es la cáscara más el cuerpo. Sigue las reglas del papel de la nota (§10):
   - ligaduras apagadas;
   - fechas en la línea del título como texto, sin columna a la derecha;
   - sin cortes de línea en palabras con guion, links ni datos de contacto;
   - « · » entre datos de contacto y cada link como texto visible;
   - `break-inside: avoid` en cada entrada, `break-after: avoid` en los títulos, y `orphans` y `widows` en 2;
   - sin `text-wrap: pretty`;
   - Geist embebida;
   - títulos «Resumen» / «Summary».
6. **Tokens del papel** generados desde `docs/design/mocks/tokens.css`. La CI falla si el template se desvía.
7. **Vista previa.**
   - Va en un iframe con `sandbox="allow-same-origin"`, sin `allow-scripts`.
   - La cáscara se carga una vez, y en cada cambio el front reemplaza solo el cuerpo. Viajan 3 a 7 KB en lugar de 125 KB, y se conserva el scroll.
   - El contenido va siempre escapado y con CSP.
   - El papel se escala a la columna con `transform`.
8. **Saltos de página.** La vista previa marca dónde corta el PDF, con un cálculo en el front que usa las mismas reglas del template. Acertó 28 de 28 casos en Chromium y WebKit.
9. **Etiquetado.** El PDF va etiquetado. La CI lo valida con los extractores de texto, no con un chequeo de PDF/UA.
10. **CI del template.** Exporta los CVs de ejemplo y corre los chequeos de parseo (por lo menos pdftotext, pdfminer.six y pdf.js) y la comparación de posiciones de línea con la vista previa, que detecta si Chrome achica la página.

## Opciones consideradas

- **Gotenberg:** mismo PDF y API lista, pero unas 4 veces más lento y con el doble de imagen. Queda como alternativa si mantener el servicio propio se vuelve un costo.
- **Typst o @react-pdf/renderer:** PDFs correctos y más rápidos, pero obligan a un segundo template que deja de ser el HTML de la vista previa. Typst queda como plan B si Chromium da problemas.
- **Imprimir desde el navegador del usuario** (`window.print()`): el PDF dependería del navegador y del diálogo de cada uno, y el back no sabría si se exportó. No entra en el MVP; si se quiere como opción secundaria, antes se mide.
- **Paginar la vista previa con Paged.js:** necesita scripts dentro del iframe, y eso choca con el sandbox sin scripts.

## Consecuencias

- T04 (#20) construye el template, la vista previa con el iframe y las marcas de salto de página. T08 (#24) construye el contenedor `pdf` y su CI.
- DS01 (#70) ajusta el papel del mock: fechas en la línea del título, ligaduras apagadas, sin `text-wrap: pretty`, « · » en el contacto y la marca de salto de página.
- Falta probar en una Mac con Apple Silicon la imagen arm64 de punta a punta y la vista previa en su Chrome. Es parte de T08, con los pasos del README del banco de pruebas.
- Con imágenes de Docker Hub y Chrome for Testing, el contenedor no depende de `ghcr.io`, que falló en Docker Desktop.
- La foto del CV sigue en S4 (#10). Si se admite, se reescala antes de embeberla, porque una foto lleva el PDF de 61 KB a 838 KB.
