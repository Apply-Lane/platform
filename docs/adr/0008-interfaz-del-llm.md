---
status: accepted
date: 2026-12-23
---

# El LLM se usa con una interfaz propia sobre los SDK oficiales, el análisis corre como trabajo y la API key se guarda cifrada

El [ADR-0003](0003-llm-intercambiable-local-first.md) pide una interfaz única para el LLM, y el alcance §5.8 pide que el único pedido hacia afuera sea al proveedor que configuró el usuario. Decidimos implementar la interfaz en el módulo `llm` del back, sobre los SDK oficiales de cada proveedor y sin librerías que los abstraigan. También decidimos que el análisis corra como un trabajo que la pantalla consulta y que la API key se guarde cifrada en la base. La evidencia está en la [nota de S5](../research/2026-12-02-s5-interfaz-del-llm.md) y en su prototipo. El primer proveedor es Claude (nota, §16); este ADR no depende de esa elección.

## 1. `LlmClient`, sobre los SDK oficiales

`LlmClient` es una clase abstracta con dos métodos:

- `generate`: un pedido con el id de la cuenta (`accountId`), su JSON Schema y su `parse`, que devuelve el valor validado, el proveedor, el modelo, los tokens y la duración;
- `check`: prueba una configuración que todavía no se guardó.

La implementación real elige el adaptador en cada llamada, según la configuración de la cuenta del pedido, así que cambiar de proveedor no pide reiniciar. La cuenta va en `generate` y no sale del contexto HTTP, porque el análisis corre como trabajo cuando el pedido ya terminó (§3). Esto cambia la decisión 5 del ADR-0006, que elegía la implementación al armar el módulo. Los adaptadores usan `@anthropic-ai/sdk`, `openai` y `fetch` a `/api/chat` de Ollama. Los tests usan el falso (ADR-0006, decisión 5). El esquema y su DTO de `class-validator` los define el módulo que llama, no `llm`.

Si la salida no pasa `parse`, `generate` reintenta una sola vez y le manda al modelo el error de validación. Repetir el mismo pedido no sirve: en las pruebas falló siempre con el mismo error.

*Descartado: el AI SDK de Vercel* (un modelo pasado como string sale por su gateway, `ai-gateway.vercel.sh`, que es el proveedor global por defecto; además trae Zod como peer y usa un proveedor de la comunidad para Ollama). *Descartado: LangChain* (trae LangSmith, que se prende con una variable de entorno, y baja un tokenizer de `tiktoken.pages.dev`; no valida la salida con JSON Schema plano). Lo que esas librerías unificaban ya lo dan los SDK oficiales (salida estructurada nativa, mismas clases de error, reintentos y `signal`); lo que falta son unas 25 líneas de traducción de errores por proveedor.

## 2. Un solo tipo de error

Cada adaptador traduce lo que tira su SDK a `LlmError`, con un `code` de una lista cerrada (`invalid_credentials`, `quota_exceeded`, `model_not_found`, `rate_limited`, `unavailable`, `unreachable`, `timeout`, `cancelled`, `context_exceeded`, `output_truncated`, `refused`, `invalid_output`, `not_configured`…) y `retryable`. La traducción es por clase, status y código. El texto del mensaje se lee solo en estos casos, en los que el proveedor no da un código que los distinga:

- Anthropic: el 400 por contexto excedido, el 400 por falta de saldo y el 429 por tope de gasto;
- Ollama: el contexto excedido, y el modelo inexistente cuando el error llega sin el status 404.

El mensaje crudo del proveedor no se loguea ni se muestra: el de OpenAI repite parte de la key. Tampoco se copia, ni recortado, a otro campo del error: al log van el status y el código, y si el proveedor no da un código, ese campo queda vacío.

## 3. El análisis corre como trabajo

`POST` crea el análisis en estado `running` y responde enseguida con su id. El análisis corre en el proceso del back, sin cola externa, y se puede cancelar. La pantalla consulta el estado a través del servidor de Next. Al arrancar, el back marca como interrumpidos los trabajos que quedaron corriendo. Sin streaming.

*Descartado: resolverlo en el mismo pedido* (con un modelo local en CPU tarda varios minutos, y T13 pide encontrarlo terminado o interrumpido al volver a la pantalla). *Descartado: una cola con Redis* (un contenedor más para un solo usuario local).

## 4. La API key, cifrada en la base

La key se guarda con la configuración del LLM de la cuenta, cifrada con AES-256-GCM. La clave maestra la genera el `backend` en su primer arranque, en un volumen propio que solo monta `backend`, y no está en la base. Nunca entra como variable de entorno, nunca sale completa por la API y no va en la exportación de datos (T27). Si se pierde la clave maestra, el usuario vuelve a cargar la key.

La configuración no asume que la credencial es una API key: guarda `credential`, una unión con `type: 'api_key'` o `type: 'chatgpt_plan'`, cifrada igual en los dos casos. T10 construye solo `api_key`. El equipo decidió el 2026-12-23 ofrecer también el plan de ChatGPT (nota, §17), en [T30 (#167)](https://github.com/Apply-Lane/platform/issues/167). Se construye para el uso propio del equipo; antes de abrir la app a otras personas hay que confirmar con OpenAI que Apply Lane califica. Ese camino necesita tokens que rotan, y por eso reescribir el secreto en cada renovación; `stream: true`, consumido adentro del adaptador; y un callback de OAuth en `127.0.0.1`, con un puerto publicado.

*Descartado: variable de entorno* (`docker inspect` la muestra y no se puede cargar desde la pantalla). *Descartado: en claro en la base* (queda en cualquier volcado o copia del volumen de la base). *Descartado: el llavero del sistema* (el contenedor no llega a él).

## 5. Ollama

El back llega al Ollama del host por `http://host.docker.internal:11434`, con `extra_hosts: ["host.docker.internal:host-gateway"]` en el `backend` de `compose.yaml`. En Linux, además, Ollama tiene que escuchar fuera de `127.0.0.1`, y eso lo configura el usuario. Cada pedido manda:

- `truncate: false`, porque por defecto Ollama trunca sin avisar el prompt que no entra en el contexto;
- `num_ctx`, porque el contexto por defecto, 4.096 tokens sin una GPU grande, no alcanza para el análisis;
- y se hace con un `fetch` sin el límite de 300 s de undici para las cabeceras, que corta un análisis largo en CPU.

## Consecuencias

- T10 (#26) crea `back/src/llm` con esta forma. El prototipo de S5 sirve de punto de partida: no es código de producto.
- `compose.yaml` suma `extra_hosts` y el volumen de la clave maestra.
- El back suma `@anthropic-ai/sdk`, `openai` y `undici` (este último, solo por Ollama).
- Los esquemas de salida respetan el subconjunto común de JSON Schema de los tres proveedores. En la práctica: `additionalProperties: false`, todo en `required`, opcionales como unión con `null`, sin límites numéricos ni de largo, y no más de 24 opcionales ni 16 uniones por pedido (Anthropic). Los límites van en el DTO, y cada uno se escribe también en la `description` del campo: un límite que el modelo no conoce termina en `invalid_output`.
- El modelo lo elige el usuario de la lista que da el proveedor; ningún nombre de modelo queda fijo en el código.

## Actualización (2026-12-23): los topes de gasto de Anthropic

Al construir T10 (#26). Donde §2 dice otra cosa, manda esta actualización.

- **El tope mensual del nivel de la cuenta llega como 429 con un código,** `enforced_spend_limit_reached` en `error.details.error_code`. Se reconoce por ese código y no por el texto.
- **El límite de gasto que se pone el propio usuario llega como 400, sin un código que lo distinga.** Su mensaje empieza con «You have reached your specified API usage limits» (o «…workspace API usage limits»). Es otro de los casos en que se lee el texto, junto con el contexto excedido y la falta de saldo.
- Los dos son `quota_exceeded`.

Fuente: Anthropic, «Rate limits», secciones «Reaching your spend cap» y «Setting your own spend limit», https://platform.claude.com/docs/en/api/rate-limits, consultada el 2026-12-23.
