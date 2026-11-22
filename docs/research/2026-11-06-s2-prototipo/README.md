# Banco de pruebas del spike S2 (#8)

Prototipo descartable de la [nota de S2](../2026-11-06-s2-vista-previa-y-pdf.md). **No es código de producto**: sirve para reproducir las mediciones y como punto de partida para T04 (template y vista previa) y T08 (exportar PDF). No trae datos personales; los CVs reales del equipo se pasan como un directorio aparte, fuera del repo.

Todo corre en Docker. En el host hace falta Docker, `bash`, `curl`, `node` (para generar los fixtures y, opcionalmente, para medir el Chrome instalado) y `python3` (solo para `bench-service.sh`).

## Qué hay

| Carpeta | Qué es |
|---|---|
| `template/render-cv-html.mjs` | El template: `renderCvHead`, `renderCvBody` y `renderCvHtml`. Variantes `v0` (papel del mock), `v1`, `v1r` y `v2` (la recomendada). Escapa todo dato y pone una CSP. |
| `fixtures/` | CVs sintéticos (`build-synthetic.mjs` los genera): uno largo en español, uno junior en inglés y uno hostil para la prueba de seguridad. |
| `pdf-service/` | El contenedor `pdf`: `puppeteer-core` + `chrome-headless-shell`, multiarquitectura, con `tini`. `POST /pdf` con el HTML devuelve el PDF; `GET /healthz`. Variables en la cabecera de `server.mjs`. |
| `tools/node/` | Render de todas las variantes, lo que esperan los chequeos, el barrido de saltos de página, extracción con pdf.js y `paper-tokens.mjs` (tokens del papel desde `docs/design/mocks/tokens.css`). |
| `tools/py/` | `check.py` (chequeos de §5.3 con 7 extractores, tal cual y con NFKC), `summarize.py` y `pdf_lines.py`. |
| `tools/*.sh` | `export-all.sh`, `check-all.sh`, `service-tests.sh` (robustez del contenedor) y `bench-service.sh` (tiempos). |
| `preview/` | Laboratorio de la vista previa con Playwright en Chromium, Firefox y WebKit: líneas, saltos de página, estrategias de actualización, transporte y seguridad. |
| `alternatives/` | Typst, @react-pdf/renderer y Gotenberg con el mismo diseño, y `bench.sh` para medirlos en las mismas condiciones. |
| `run.sh` | El experimento completo de punta a punta. |

## Cómo correrlo

```sh
./run.sh /tmp/s2-out                          # solo CVs sintéticos
./run.sh /tmp/s2-out ~/cvs-reales-json        # además, CVs reales (JSON con la forma de fixtures/*.json)
```

Los resultados quedan en `/tmp/s2-out`:

- `checks/summary.tsv`: una fila por PDF.
- `checks/*.json`: el detalle por extractor.
- `preview-summary.txt` y `preview-*.json`.

Para comparar con los PDFs originales de los CVs reales, se copian a `<out>/orig/<nombre del json>.pdf` antes de correr.

Por separado, porque miden tiempos o levantan contenedores propios:

```sh
tools/service-tests.sh /tmp/s2-out/html/sintetico-es-largo.v2.A4.html
tools/bench-service.sh /tmp/s2-out/html/sintetico-en-junior.v2.A4.html /tmp/s2-out/html/sintetico-es-largo.v2.A4.html
alternatives/bench.sh fixtures /tmp/s2-out/alt 10
```

`bench-service.sh` y `alternatives/bench.sh` hay que correrlos con la máquina quieta: si algo más usa Docker al mismo tiempo, los tiempos no sirven.

## Vista previa en el Chrome instalado

El laboratorio de `preview/` corre por defecto dentro de Docker, con los navegadores de Playwright en Linux. Para medir el navegador que usa de verdad cada uno, se corre en el host con `LAB_ENGINES=chrome-del-sistema`, que usa el Google Chrome instalado. Necesita las salidas de un `run.sh` previo (`html/` y `pdf/*.lines.json`).

```sh
cd preview && npm install
LAB_ENGINES=chrome-del-sistema OUT_JSON=/tmp/s2-out/mac-lines.json  node lab.mjs lines  /tmp/s2-out
LAB_ENGINES=chrome-del-sistema OUT_JSON=/tmp/s2-out/mac-breaks.json node lab.mjs breaks /tmp/s2-out
PREFIX=mac node summarize.mjs /tmp/s2-out
```

Motores disponibles en `LAB_ENGINES`, separados por coma:

- `chromium`;
- `chromium-sin-hinting`;
- `firefox`;
- `webkit`: el motor de Safari, después de `npx playwright install webkit`;
- `chrome-del-sistema`.

## Probar en una Mac con Apple Silicon

Es lo que falta de la nota (§5.1, §8.4, §12 punto 12). En una Mac Intel, el Chrome del sistema ya dio 18 de 18 documentos con todas las líneas iguales y 28 de 28 saltos de página. Hace falta Docker Desktop, Node 20 o más y Google Chrome.

1. **La imagen `pdf` en arm64.** En Apple Silicon, `docker build` construye arm64 sin pedirlo.

   ```sh
   ./run.sh /tmp/s2-out
   docker image inspect s2-pdf --format '{{.Architecture}}'      # esperado: arm64
   docker run --rm --entrypoint cat s2-pdf /app/chrome-path      # esperado: …chrome-headless-shell-linux-arm64/…
   ```

2. **Los chequeos de parseo.** En `/tmp/s2-out/checks/summary.tsv`, las filas `.v2.` tienen que dar `0/7` en todas las columnas de fallas y `–` en «raros», como en la nota (§3). El PDF lo genera otro binario de Chrome (arm64), así que cualquier diferencia es un hallazgo.

   ```sh
   awk -F'\t' '$1 ~ /\.v2\./' /tmp/s2-out/checks/summary.tsv | column -t
   ```

3. **La vista previa contra el PDF.** Arriba se compara la vista previa en Chromium, Firefox y WebKit (dentro de Docker, en arm64) con el PDF. Después, en el Chrome de la Mac, con los comandos de «Vista previa en el Chrome instalado». Lo esperado es lo mismo que en la Mac Intel: todas las líneas iguales con Δy de 1 pt como máximo, y 28 de 28 saltos.

   ```sh
   cat /tmp/s2-out/preview-summary.txt
   ```

4. **Tiempos**, con la máquina quieta:

   ```sh
   tools/bench-service.sh /tmp/s2-out/html/sintetico-en-junior.v2.A4.html /tmp/s2-out/html/sintetico-es-largo.v2.A4.html
   ```

5. **Reportar** en un comentario del issue #8: modelo de la Mac, versión de macOS, de Chrome y de Docker, y lo que dieron los pasos 1 a 4 (`summary.tsv` de las filas v2, `preview-summary.txt`, `mac-summary.txt` y la salida del bench). Con eso se actualizan §5.1, §8.4 y §12 de la nota.

## Datos personales

- Los CVs reales no se copian a esta carpeta.
- Los PDFs, HTML y textos extraídos de esos CVs quedan en el directorio de salida, que tiene que estar fuera del repo.
- Los fixtures sintéticos usan personas y empresas inventadas y el dominio reservado `example.com`.
