# Banco de pruebas del spike S8 (#14)

Prototipo descartable de la [nota de S8](../2026-12-24-s8-importar-cv.md). **No es código de producto.** Los CVs son de personas inventadas, y los archivos se generan al correrlo: acá solo hay scripts.

Hace falta Docker, `bash` y Node 24. `pandoc` y `textutil` (macOS) son opcionales: suman los CVs 12 y 13.

```sh
./run.sh /tmp/s8-out            # todo lo que no usa un LLM, unos 20 minutos
BUILD=no ./run.sh /tmp/s8-out   # con las imágenes ya construidas
docker rmi al-s8-lab al-s8-chrome
```

| Carpeta | Qué es |
|---|---|
| `cvs/` | Los seis CVs, con la forma de `CvContentDto` simplificada: sin ids, y las viñetas y habilidades como texto. Son la fuente de los archivos y del resultado esperado. |
| `lab/make_cvs.py`, `make_layers.py`, `other_tools.sh` | Generan los PDF y DOCX sanos, y los casos de «sin capa de texto». |
| `lab/readers.mjs`, `extract.py` | Un lector por librería. `read_pdf.mjs`, `read_docx.mjs` y `text_layer.mjs` son los de la propuesta. |
| `lab/score.py` | Compara lo extraído con lo esperado. |
| `lab/hostile.sh` | Archivos rotos y maliciosos. **Se crean y se abren solo adentro de un contenedor** sin red, con 512 MB y tiempo máximo. `hostile.py` se niega a correr afuera. |
| `lab/isolate.sh`, `shared_container.sh` | La misma lectura en el proceso, en un worker, en un proceso hijo, y como hijo adentro del contenedor `pdf`. |
| `lab/big_healthy.py` | CVs sanos cerca de los topes propuestos: diez páginas densas y una foto de 5 MB. |
| `lab/render.mjs`, `render.py` | Páginas como imagen. |
| `llm/` | La etapa con LLM: esquema, pedido, comparador y ensayo. |

## Etapa con LLM

Usa el `LlmClient` de un back que esté corriendo, con el proveedor y el modelo que tenga configurados. El script nunca lee la credencial. Necesita la salida de `run.sh`.

```sh
llm/rehearse.sh /tmp/s8-out <imagen del back>              # ensayo con un proveedor de mentira, sin red
llm/run-llm.sh /tmp/s8-out <contenedor backend>            # dice cuántos pedidos haría y no manda nada
SEND=yes llm/run-llm.sh /tmp/s8-out <contenedor backend>   # los manda: gasta tokens de esa cuenta
```

`--set all` suma el texto de las librerías de Python, y `--only 01,10` elige archivos. Para ver cada error: `node llm/compare.mjs /tmp/s8-out /tmp/s8-out/replies.jsonl --details`. Mientras corre, no hay que usar la app de ese back: si la cuenta entra con el plan de ChatGPT, dos procesos podrían renovar la misma sesión a la vez.
