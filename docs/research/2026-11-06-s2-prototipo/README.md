# Banco de pruebas del spike S2 (#8)

Prototipo descartable de la [nota de S2](../2026-11-06-s2-vista-previa-y-pdf.md). **No es código de producto**: sirve para reproducir las mediciones y como punto de partida para T04 (template y vista previa) y T08 (exportar PDF). No trae datos personales; los CVs reales del equipo se pasan como un directorio aparte, fuera del repo.

Todo corre en Docker. En el host hace falta Docker, `bash`, `curl`, `node` (solo para generar los fixtures) y `python3` (solo para `bench-service.sh`).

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

## Datos personales

- Los CVs reales no se copian a esta carpeta.
- Los PDFs, HTML y textos extraídos de esos CVs quedan en el directorio de salida, que tiene que estar fuera del repo.
- Los fixtures sintéticos usan personas y empresas inventadas y el dominio reservado `example.com`.
