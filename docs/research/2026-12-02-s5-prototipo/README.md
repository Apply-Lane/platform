# Prototipo del spike S5 (#11): interfaz del LLM

Prototipo descartable de la [nota de S5](https://github.com/Apply-Lane/platform/blob/main/docs/research/2026-12-02-s5-interfaz-del-llm.md). **No es código de producto**, `back/` no lo importa y esta rama no se mergea: queda como evidencia y como punto de partida para T10 (#26).

## Qué hay

| Archivo | Qué es |
|---|---|
| `src/llm/llm-client.ts` | La interfaz: `LlmClient` (`generate`, `check`), `LlmRequest`, `LlmOutput`, `LlmResult`, `LlmError` con sus 15 códigos y los mensajes para la pantalla. |
| `src/llm/provider-llm-client.ts` | La implementación real: elige el adaptador en cada llamada según la configuración, valida con `parse`, reintenta una vez si la salida no valida y loguea sin contenido. `LlmSettingsStore` guarda la configuración en memoria y la devuelve con la key enmascarada. |
| `src/llm/anthropic.adapter.ts`, `openai.adapter.ts`, `ollama.adapter.ts` | Los adaptadores, con la traducción de errores de cada SDK. |
| `src/llm/fake-llm-client.ts`, `src/fake.test.ts` | El proveedor falso y 4 tests que lo usan (P08). |
| `src/job-posting/extract-job-posting.ts`, `src/analysis/match-requirements.ts` | Los dos usos: extraer empresa, puesto y fecha, y el análisis anidado (requisitos con los elementos del CV que los cubren). No saben qué proveedor hay detrás. |
| `src/app.ts`, `src/main.ts` | Servidor HTTP: `PUT /llm/settings`, `POST /llm/check`, `POST /job-postings/extract` y el análisis como trabajo (`POST /analyses`, `GET` y `DELETE /analyses/:id`). |
| `src/bench.ts` | La tabla de §5 de la nota. |
| `src/errors.ts` | Los errores de §7. |
| `tools/fetch_offers.sh`, `tools/build_offers.py`, `tools/pagetext.py` | Bajan las 10 ofertas y extraen el texto visible de cada página. |
| `tools/summarize.py` | Arma las tablas a partir de los resultados. |
| `tools/linux-ollama-test.sh` | La prueba de Ollama desde un contenedor en Linux (§10). |
| `results/` | Los resultados de la corrida de la nota (JSONL) y el resumen. |
| `fixtures/` | Copia de `back/test/fixtures/cv/` (CVs sintéticos). |

## Cómo correrlo

Hace falta Docker. Todo corre en `node:24.22-bookworm-slim`, la base del back.

```sh
docker compose run --rm --no-deps backend sh -c "npm ci && npx tsc -p tsconfig.json && npm test"
```

**Las ofertas** no se commitean, porque son textos de terceros. `tools/fetch_offers.sh` las baja a `offers/`. Las páginas cambian o se despublican: si una ya no está, reemplazala por otra del mismo sitio.

**Las keys** se leen de `~/.config/apply-lane-s5/keys.env`, con `ANTHROPIC_API_KEY=…` y `OPENAI_API_KEY=…` (permisos 600). Nunca van en el repo ni en la línea de comandos.

**Ollama** tiene que estar corriendo en el host con `qwen3:8b` bajado. En Linux, además, tiene que escuchar fuera de `127.0.0.1` (§10 de la nota).

```sh
# La tabla: corta sola si el gasto pasa BUDGET_USD (25 por defecto)
docker compose run --rm --no-deps -e MODELS=anthropic:claude-sonnet-5-5,anthropic:claude-haiku-5-5 -e RUNS=2 backend node dist/bench.js
docker compose run --rm --no-deps -e MODELS=ollama:qwen3:8b -e RESULTS=/results/ollama.jsonl backend node dist/bench.js
python3 -I tools/summarize.py results/results.jsonl results/ollama.jsonl

# Los errores (SCENARIOS filtra por prefijo: anthropic, openai, ollama)
docker compose run --rm --no-deps backend node dist/errors.js

# El servidor, con el análisis como trabajo
LLM_PROVIDER=anthropic LLM_MODEL=claude-sonnet-5-5 docker compose up backend
```

**La prueba de Linux:**

```sh
docker run -d --privileged --name s5-linux-host docker:28-dind
docker cp tools/linux-ollama-test.sh s5-linux-host:/t.sh
docker exec s5-linux-host sh -c "docker pull -q node:24.22-bookworm-slim && docker pull -q ollama/ollama:0.40.19 && sh /t.sh"
```
