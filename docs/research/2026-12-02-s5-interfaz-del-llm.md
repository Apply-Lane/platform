# S5: interfaz del LLM y primer proveedor

Fecha de investigación: 2026-12-02. Spike [S5, issue #11](https://github.com/Apply-Lane/platform/issues/11). Desbloquea a [T10 (#26)](https://github.com/Apply-Lane/platform/issues/26), que crea la interfaz y el primer proveedor, y a la cadena que usa el LLM: S6, S8, T14, T24 y T28. Responde con qué SDK se implementa la interfaz única del [ADR-0003](../adr/0003-llm-intercambiable-local-first.md) en Nest, con qué proveedor arrancar y cuál sigue, y todo lo que T10, T13 y T15 necesitan saber del LLM: errores, tiempos, análisis largos, Ollama desde el contenedor, la API key, la telemetría de los SDK, la elección de modelo y el proveedor falso de los tests.

Se probó con un prototipo en Nest (§2, §15), 10 ofertas reales y los dos CVs de ejemplo del back. Las citas `[n]` remiten a las fuentes de §20, consultadas el 2026-12-02; las de «Sign in with ChatGPT» [25][27] se volvieron a leer el 2026-12-23. «Prueba propia» remite a lo medido con el prototipo. «Prueba con un plan» remite a la que hizo Facundo el 2026-12-23 en la [review del PR #135](https://github.com/Apply-Lane/platform/pull/135#discussion_r5039657878) (§17). Lo que no pude verificar contra una fuente primaria ni medir está marcado **sin verificar**. El 2026-12-23 el equipo aceptó el ADR-0008, eligió Claude como primer proveedor (§16) y decidió ofrecer el plan de ChatGPT (§17). Las demás recomendaciones son hipótesis.

## 1. Resumen

1. **SDK:** una interfaz propia, `LlmClient`, sobre los SDK oficiales de Anthropic (`@anthropic-ai/sdk`) y OpenAI (`openai`), y sobre el `fetch` de `undici` a `/api/chat` para Ollama. Se descartan el AI SDK de Vercel, que manda los modelos pasados como texto a su gateway [1][2], y LangChain, que trae LangSmith y baja un tokenizer de un host de terceros [6]. Los tres proveedores tienen salida estructurada nativa con JSON Schema, así que la capa propia es chica: entre 67 y 105 líneas por adaptador en el prototipo (§3, §4).
2. **Tabla con 10 ofertas reales** (5 en español, 5 en inglés): Claude dio 100 de 100 respuestas válidas al primer intento, con extracción y análisis anidado, y la extracción acertó empresa, puesto y fecha en las 50 llamadas. Un análisis cuesta US$0,019 con Sonnet 5.5 (6,7 s de mediana), US$0,002 con Haiku 5.5 (12,6 s) y US$0,043 con Opus 5.5 (10,8 s). Haiku marca como cubiertos requisitos que el CV no muestra. Ollama con `qwen3:8b` en una CPU sin GPU no sirvió para el análisis, por el tiempo: de 4, dos se cortaron a los 10 minutos y las otras dos tardaron 7,7 y 9,5 minutos. Esas dos no validaron por un límite del DTO que el modelo no conocía, así que el «0 de 4 válidos» no mide solo al modelo. En la extracción, inventó la fecha de hoy en 5 de 6 ofertas que no la dicen (§5).
3. **Errores:** los tres proveedores, con 15 códigos de un único `LlmError` y su mensaje en lenguaje claro para T10. El banco corrió 26 casos: 22 fallas provocadas y 4 llamadas exitosas de control. En Claude, el 402, el 403, el 429, el 529 y `refusal` salen de la documentación; en OpenAI se provocó lo que no necesita una key válida (§7).
4. **Tiempos y análisis largos:** el análisis corre como trabajo, no en el mismo pedido. El back responde enseguida con un id y la pantalla consulta por el servidor de Next; se puede cancelar. Sin streaming. Ollama **trunca el prompt sin avisar** si no entra en el contexto: hay que mandar `truncate: false` y `num_ctx` (prueba propia, §8, §9).
5. **Ollama desde `backend`:** `http://host.docker.internal:11434`, probado en macOS y en Linux. En Linux necesita `extra_hosts` en `compose.yaml` y que Ollama escuche en algo distinto de `127.0.0.1` (§10).
6. **API key:** en la base, cifrada con una clave maestra que vive en un volumen propio del `backend`; nunca en variables de entorno (prueba propia: `docker inspect` las muestra). «Probar conexión» lista los modelos: no gasta tokens y valida key, dirección y modelo en una llamada (§11).
7. **Cuota de un plan de suscripción** (Claude Pro/Max, ChatGPT, Google) en vez de API key: **Anthropic y Google, no; OpenAI, sí**, además de la API key. Lo decidió el equipo el 2026-12-23, y la elegibilidad se confirma con OpenAI antes de abrir la app a otras personas ([T30 (#167)](https://github.com/Apply-Lane/platform/issues/167)). Anthropic prohíbe que una app de terceros use el login o los límites de un plan, también a través de Claude Code o el Agent SDK. Google lo prohíbe y ya cortó ese camino. OpenAI lo ofrece a proyectos open source, proyectos personales que corren localmente y apps privadas elegidas, y la prueba con un plan funcionó (§17).
8. **Recomendación:** Claude primero, con Sonnet 5.5 sugerido y el modelo elegible de la lista del proveedor. Segundo, OpenAI, que es el que puede cumplir el criterio de T28 de pasar el conjunto de prueba de S6 con los mismos umbrales. Ollama queda soportado por la interfaz, pero no como segundo proveedor del MVP hasta que un modelo local pase la tabla en el hardware del equipo (§16).

## 2. Cómo se probó

- **Prototipo** en Nest 12, en `node:24.22-bookworm-slim` (la base del `Dockerfile` del back), con Compose y el mismo `extra_hosts` que se recomienda en §10. Es descartable y no se mergea: está en la rama `chore/11-prototipo-interfaz-llm`, que no tiene PR ([commit `b42b58d`](https://github.com/Apply-Lane/platform/tree/b42b58d2341204fcc2fc5e91841bee24b523719f/docs/research/2026-12-02-s5-prototipo)), y §15 dice cómo correrlo. Tiene la interfaz, los tres adaptadores y el falso, dos usos que llaman sin saber qué proveedor hay detrás (extraer la oferta y el análisis anidado), un endpoint para cambiar de proveedor en caliente, el análisis como trabajo, el banco de la tabla y el de errores.
- **Versiones:** `@anthropic-ai/sdk` 1.16.0, `openai` 7.68.0, `undici` 7.30.3, Ollama 0.40.19 (binario oficial de GitHub, sin instalar), `qwen3:8b` (Q4_K_M, 5,2 GB).
- **Ofertas:** 10 reales y vigentes, de Lever, Greenhouse, Ashby y Get on Board (los sitios que S9 deja usar). El texto es el visible de la página pública, como lo pegaría un usuario, con menú, botones y otras ofertas incluidos; de Ashby, que es una SPA, el de su API pública. La empresa, el puesto y la fecha de referencia salen de la API de cada sitio. Los textos no se commitean: §15 dice cómo bajarlos.
- **CVs:** `back/test/fixtures/cv/cv-es.json` para las ofertas en español y `cv-en.json` para las de inglés, sintéticos. El de inglés es de un estudiante con dos pasantías, a propósito lejos de las ofertas senior.
- **Corridas:** Claude Sonnet 5.5 y Haiku 5.5, dos corridas de 10 ofertas × 2 tareas; Opus 5.5, una. `qwen3:8b` en Ollama: la extracción en las 10 ofertas y el análisis en 4, por el tiempo que tarda en CPU. OpenAI no se corrió con API key: no había (§19); después se probó con un plan de ChatGPT (§17). Todo desde el contenedor, en una MacBook Pro Intel i7-9750H con 32 GB, sin GPU utilizable por Ollama; los tiempos de Claude son desde Argentina.
- **Gasto real:** US$1,12 en las 100 llamadas de la tabla a Claude, más centavos en las pruebas de errores y del trabajo.

## 3. Qué SDK

| | AI SDK 7 (Vercel) | LangChain.js 1.x | SDKs oficiales + `undici` para Ollama |
|---|---|---|---|
| Paquetes que suma [prueba propia con `npm install --package-lock-only`] | 13 | 33 | 17 (15 por `@anthropic-ai/sdk`, que trae `standardwebhooks`, `json-schema-to-ts` y `@stablelib/*`) |
| Salida estructurada | `generateText` + `Output.object`, valida con Zod, Standard Schema o `jsonSchema(…, { validate })` [3] | `withStructuredOutput`; con JSON Schema plano **no valida** [6] | JSON Schema nativo en los tres [7][9][11]; la validación la hace el que llama |
| Pedidos a otros hosts | **Un modelo pasado como string va al Vercel AI Gateway** (`ai-gateway.vercel.sh`): es el proveedor global por defecto [1][2] | LangSmith se prende con una variable de entorno; `ChatOpenAI` con streaming baja el tokenizer de `tiktoken.pages.dev` [6] | Ninguno: solo el host del proveedor (§12) |
| Ollama | Proveedor de la comunidad (`ollama-ai-provider-v2`) o el compatible con OpenAI, que no deja fijar `num_ctx` [5][12] | `@langchain/ollama` | `fetch` de `undici` a `/api/chat`, con `num_ctx`, `truncate` y sin el límite de 300 s de las cabeceras (§8) |
| Errores, reintentos y cancelación | Unificados (`APICallError.isRetryable`, `RetryError`) [4] | Los de los SDKs de abajo | Hay que traducirlos, unas 25 líneas por proveedor (§7); los reintentos y el `signal` los traen los SDKs |
| Validación con `class-validator` | Envolviendo `jsonSchema()`; pide `zod` como peer | Solo con Zod o Standard Schema | Directa |

**Recomendación: SDKs oficiales detrás de `LlmClient`.** Por qué:

- **La regla de §5.8 no depende de que nadie se equivoque.** Con el AI SDK, un `generateText({ model: 'claude-sonnet-5-5' })` sale por el gateway de Vercel. Se mitiga pasando siempre instancias y fijando `AI_SDK_DEFAULT_PROVIDER` [1], pero `@ai-sdk/gateway` y `@vercel/oidc` quedan instalados igual.
- **Lo que unifica el AI SDK ya es poco.** Los tres proveedores aceptan JSON Schema nativo, y los dos SDKs oficiales tienen las mismas clases de error, los mismos reintentos y el mismo `signal` (son del mismo generador, Stainless). En el prototipo, el adaptador de Anthropic tiene 67 líneas, el de OpenAI 69 y el de Ollama 105.
- **Un solo sistema de validación.** El ADR-0005 descartó Zod porque era un segundo sistema al lado de `class-validator`. El AI SDK lo trae de vuelta como peer.
- **Ollama queda bien controlado.** El adaptador fija `num_ctx` y `truncate: false`, que son justo lo que evita el truncado silencioso (§8). El endpoint compatible con OpenAI no deja fijar el contexto [12], y el paquete `ollama` de npm no cancela pedidos sin streaming [13].

*Descartado: AI SDK* (gateway por defecto, Zod y un proveedor de la comunidad para Ollama, para ahorrar unas 25 líneas de traducción de errores por proveedor). *Descartado: LangChain* (33 paquetes, LangSmith y `tiktoken.pages.dev`, y no valida con JSON Schema plano).

## 4. La interfaz

Así queda la interfaz. Sale del prototipo (`src/llm/llm-client.ts`), que no tiene `accountId`: guarda una sola configuración global. T10 la crea en `back/src/llm` con las reglas del ADR-0006: clase abstracta que es token de Nest, implementación real y falsa, y `index.ts` como única puerta.

```ts
export abstract class LlmClient {
  abstract generate<T>(request: LlmRequest<T>): Promise<LlmResult<T>>;
  abstract check(settings: LlmSettings, signal?: AbortSignal): Promise<LlmCheck>;
}

export interface LlmRequest<T> {
  accountId: string;            // de quién es la configuración que se usa
  task: string;                 // 'analysis.requirements': para logs y para el falso
  instructions: string;         // system prompt
  input: string;                // CV y oferta, entre etiquetas
  output: LlmOutput<T>;         // JSON Schema + parse
  maxOutputTokens: number;
  effort: 'low' | 'medium';
  signal?: AbortSignal;
}

export interface LlmOutput<T> {
  name: string;
  schema: JsonSchema;           // lo que se le manda al proveedor
  parse(value: unknown): T;     // DTO de class-validator y chequeos del dominio; tira si no valida
}

// LlmResult<T>: value, provider, model, usage { inputTokens, outputTokens }, durationMs, attempts.
// Todo error sale como LlmError { code, retryable, detail } (§7).
```

Cómo funciona por dentro, y lo que T10 tiene que saber:

- **Dos métodos.** `generate` usa la configuración guardada de la cuenta `accountId`; `check` recibe la del formulario, porque «Probar conexión» prueba lo que el usuario está tipeando, antes de guardar (criterio de T10).
- **La cuenta va en el pedido.** El controlador se la pasa al servicio (P10, #60) y el servicio a `generate`. No puede salir del contexto del pedido HTTP, porque el análisis corre como trabajo cuando ese pedido ya terminó (§9).
- **La credencial es una unión, no un `apiKey: string`.** La configuración guarda `credential`, con `type: 'api_key'` o `type: 'chatgpt_plan'`; Ollama no lleva. T10 implementa solo `api_key`. El otro caso queda previsto para el plan de ChatGPT, que va en [T30 (#167)](https://github.com/Apply-Lane/platform/issues/167) (§17).
- **El proveedor se elige en cada llamada, no al arrancar.** El usuario cambia de proveedor desde la pantalla sin reiniciar el back. Por eso la implementación real (`ProviderLlmClient`) lee la configuración en cada `generate` y le pasa el pedido al adaptador que corresponde. En el prototipo, `PUT /llm/settings` cambia de Claude a Ollama, y la extracción y el análisis siguen funcionando sin tocar su código (prueba propia). Lo que cambia entre proveedores, adaptadores mediante, queda adentro de `llm`: el resto del back solo ve `LlmClient`.
- **El esquema lo define el que llama.** `job-posting` define el de la extracción y `analysis` el del análisis, cada uno con su DTO de `class-validator` para `parse`. `llm` no conoce el dominio. `parse` hace además los chequeos que el esquema no puede expresar: en el análisis, que cada elemento citado exista en el CV.
- **Una lista de requisitos vacía no es un resultado válido.** Pasa el esquema, el DTO y el chequeo de refs, y el usuario vería un análisis sin requisitos. En la prueba con un plan pasó dos veces, con un prompt más corto que el del prototipo y una oferta que lista ocho. El `parse` de `analysis` la rechaza, así que se reintenta; si vuelve vacía, sale `invalid_output`.
- **Si la salida no valida, reintenta una vez, con el error de validación en el segundo pedido,** y después tira `invalid_output`. El prototipo repite el mismo pedido, y eso no sirvió: los tres `invalid_output` de Ollama (que usa `temperature: 0`) fallaron dos veces con el mismo error, y con `gpt-6.2-sol` pasó lo mismo con el límite de 40 requisitos (§17). Que mandar el error lo corrija no está medido: lo comprueba T10. Con Claude no hizo falta reintentar nunca (§5).
- **Referencias cortas en lugar de UUID.** El análisis numera los elementos del CV (`e1`, `e2`…) y `parse` los traduce a los ids reales. Es más corto, y un id inventado no pasa la validación. Prueba propia: 0 refs inventadas en 50 análisis de Claude. Lo hace el que llama, no la interfaz.
- **`effort`** es una pista que cada adaptador traduce: `effort` de Anthropic, `reasoning.effort` de OpenAI; en Ollama se ignora (`think: false`). La extracción usa `low` y el análisis `medium`.
- **El log de cada llamada** (P11): tarea, proveedor, modelo, duración, intento, tokens y código de error. Nunca el contenido ni el mensaje crudo del proveedor (§11).

## 5. Tabla comparativa con 10 ofertas reales

**Las ofertas.** «Fecha en el texto» dice si la página muestra cuándo se publicó. Si no la muestra, lo correcto es `null`, y la 02 tiene una trampa: menciona «FY ended on December 31, 2024».

| # | Idioma | Sitio | Empresa y puesto | Caracteres | Fecha en el texto |
|---|---|---|---|---|---|
| 01 | es | Lever | Kavak, Senior Software Engineer | 5.057 | No |
| 02 | en | Greenhouse | VTEX, Senior Software Engineer, Backend | 7.117 | No (y una fecha trampa) |
| 03 | en | Greenhouse | VTEX, Senior Software Engineer (Platform Engineer), Cloud Storage | 9.871 | No |
| 04 | en | Greenhouse | Wildlife Studios, Associate Data Engineer | 7.488 | No |
| 05 | en | Ashby | Mural, Senior Software Engineer, Growth | 4.908 | No |
| 06 | en | Ashby | Mural, Software Engineer, Platform Engineering | 4.025 | No |
| 07 | es | Get on Board | Alluxi, Desarrollador Semi Senior Vue y C# (.NET) | 4.936 | Sí, 2026-11-30 |
| 08 | es | Get on Board | 42Labs, Full-Stack Sr (Java, Spring Boot, Angular, Apigee) | 8.235 | Sí, 2026-12-02 |
| 09 | es | Get on Board | Magnet, Desarrollador Full-Stack Junior (Python, Django, React) | 8.003 | Sí, 2026-11-23 |
| 10 | es | Get on Board | Agroprime, Desarrollador/a Full-Stack Semisenior .NET y Angular | 6.791 | Sí, 2026-12-02 |

**Las tareas.**

- **Extracción:** empresa, puesto y fecha de publicación (`YYYY-MM-DD` o `null`), con la fecha de hoy en el prompt. Tres campos `string | null`.
- **Análisis anidado:** `{ requirements: [{ text, kind: 'basic' | 'preferred', coveredBy: string[], evidence: string | null }] }`. Cada requisito de la oferta, con las refs de los elementos del CV que lo cubren.
- **Qué se cuenta como válido:** el JSON parsea, pasa el DTO y, en el análisis, toda ref citada existe en el CV.

**Resultados** (prueba propia; latencia medida desde el contenedor, de punta a punta):

| Modelo | Tarea | Llamadas | Válidas al 1.er intento | Empresa / puesto / fecha correctos | Latencia p50 / p95 | Tokens entrada / salida (prom.) | Costo por llamada |
|---|---|---|---|---|---|---|---|
| Claude Haiku 5.5 | Extracción | 20 | 20 | 20 / 20 / 20 | 1,5 s / 2,5 s | 3.084 / 47 | US$0,0003 |
| Claude Sonnet 5.5 | Extracción | 20 | 20 | 20 / 20 / 20 | 1,7 s / 2,6 s | 3.084 / 45 | US$0,0066 |
| Claude Opus 5.5 | Extracción | 10 | 10 | 10 / 10 / 10 | 1,8 s / 3,6 s | 3.084 / 45 | US$0,0132 |
| Claude Haiku 5.5 | Análisis | 20 | 20 | — | 12,6 s / 18,4 s | 4.610 / 2.977 | US$0,0019 |
| Claude Sonnet 5.5 | Análisis | 20 | 20 | — | 6,7 s / 10,5 s | 4.610 / 952 | US$0,0187 |
| Claude Opus 5.5 | Análisis | 10 | 10 | — | 10,8 s / 15,9 s | 4.610 / 1.242 | US$0,0433 |
| Ollama `qwen3:8b` | Extracción | 10 | 9 (la 10 falló dos veces el formato de la fecha) | 9 / 9 / 4 | 88 s / 128 s | 1.650 / 40 | US$0 |
| Ollama `qwen3:8b` | Análisis | 4 (01, 04, 06 y 07) | 0: dos `invalid_output` y dos `timeout` a los 10 min | — | 7,7 a 10 min sin resultado | 2.000–2.800 / 780–970 por intento | US$0 |
| OpenAI | Las dos | **Sin correr con API key**: no había (§19). Con un plan de ChatGPT, en §17 | | | | | |

El costo usa los precios de lista de Anthropic: Haiku 5.5 US$0,10 / US$0,50 por millón de tokens de entrada / salida, Sonnet 5.5 US$2 / US$10 y Opus 5.5 US$4 / US$20 [8]. Los tokens de salida incluyen el razonamiento del modelo, que se cobra aunque no se vea.

**El análisis anidado, por modelo** (prueba propia):

| Modelo | Requisitos por oferta (prom., rango) | Marcados como cubiertos | Diferencia de cantidad entre las dos corridas |
|---|---|---|---|
| Claude Haiku 5.5 | 14,2 (6–26) | 55 % | 1,6 requisitos |
| Claude Sonnet 5.5 | 12,2 (6–20) | 50 % | 1,3 requisitos |
| Claude Opus 5.5 | 14,5 (6–24) | 46 % | — (una corrida) |
| Ollama `qwen3:8b` | Ninguno válido | — | — |

**Por oferta, corrida 1** (extracción: empresa, puesto y fecha, ✓ o ✗; análisis: cubiertos / requisitos):

| Oferta | Haiku 5.5 | Sonnet 5.5 | Opus 5.5 | `qwen3:8b` |
|---|---|---|---|---|
| 01 (es) | ✓✓✓ 1,6 s · 3/7 en 10,7 s | ✓✓✓ 2,2 s · 2/6 en 3,6 s | ✓✓✓ 1,8 s · 2/6 en 7,3 s | ✓✓✗ 8,7 s · `invalid_output` en 9,5 min |
| 02 (en) | ✓✓✓ 2,5 s · 5/13 en 10,8 s | ✓✓✓ 2,1 s · 3/10 en 4,7 s | ✓✓✓ 1,7 s · 4/13 en 6,5 s | ✓✓✗ 43 s · — |
| 03 (en) | ✓✓✓ 1,2 s · 8/13 en 18,9 s | ✓✓✓ 1,6 s · 3/13 en 6,4 s | ✓✓✓ 3,6 s · 2/10 en 11,6 s | ✓✓✗ 128 s · — |
| 04 (en) | ✓✓✓ 0,9 s · 9/12 en 12,6 s | ✓✓✓ 1,8 s · 5/10 en 5,1 s | ✓✓✓ 1,8 s · 6/14 en 12,1 s | ✓✓✗ 80 s · `invalid_output` en 7,7 min |
| 05 (en) | ✓✓✓ 1,8 s · 5/14 en 12,8 s | ✓✓✓ 1,6 s · 2/13 en 5,4 s | ✓✓✓ 2,0 s · 4/14 en 14,0 s | ✓✓✗ 38 s · — |
| 06 (en) | ✓✓✓ 1,5 s · 8/14 en 11,6 s | ✓✓✓ 1,6 s · 8/16 en 9,5 s | ✓✓✓ 2,1 s · 8/20 en 9,6 s | ✓✓✓ 39 s · `timeout` a los 10 min |
| 07 (es) | ✓✓✓ 1,0 s · 10/13 en 14,5 s | ✓✓✓ 1,3 s · 9/12 en 6,7 s | ✓✓✓ 1,9 s · 7/13 en 7,4 s | ✓✓✓ 96 s · `timeout` a los 10 min |
| 08 (es) | ✓✓✓ 1,6 s · 14/23 en 14,9 s | ✓✓✓ 1,7 s · 11/16 en 11,1 s | ✓✓✓ 1,6 s · 14/24 en 12,4 s | ✓✓✓ 123 s · — |
| 09 (es) | ✓✓✓ 2,5 s · 9/12 en 14,4 s | ✓✓✓ 1,8 s · 9/10 en 7,1 s | ✓✓✓ 1,8 s · 10/14 en 15,9 s | ✓✓✓ 107 s · — |
| 10 (es) | ✓✓✓ 1,0 s · 12/21 en 15,5 s | ✓✓✓ 4,0 s · 6/13 en 6,1 s | ✓✓✓ 2,0 s · 10/17 en 10,8 s | `invalid_output` (formato de la fecha) · — |

Lo que sale de la tabla:

- **Con salida estructurada nativa, la validez del JSON deja de ser la pregunta.** Claude dio 100 de 100 válidas, incluidas las 50 anidadas, sin reintentos y sin refs inventadas. Lo que distingue a un modelo de otro es la calidad del análisis.
- **Haiku 5.5 sobreestima la cobertura.** En la oferta 03, con el CV de un estudiante con dos pasantías, Haiku marcó 8 de 13 requisitos como cubiertos, entre ellos «Senior-level track record of delivering complex technical projects» y «Raising the bar for the engineers around you». Sonnet marcó 3 y Opus 2, y ninguno de los dos marcó esos. Es una revisión a mano de una sola oferta, no una medición: medir la calidad es de S6 (#12). Pero alcanza para no sugerir Haiku para el análisis, porque T13 pide no dar por cubierto nada por inferencia.
- **Sonnet 5.5 es el más rápido en el análisis**, porque genera menos tokens (952 contra 2.977 de Haiku). Haiku tarda casi el doble pese a ser el modelo chico.
- **La extracción de la fecha funcionó con la trampa.** Los tres modelos de Claude devolvieron `null` en la 02 y la fecha correcta en las cuatro de Get on Board, que la muestran en inglés («November 30, 2026») sobre un texto en español.
- **`qwen3:8b` en CPU no sirve para el análisis, y en la extracción es lento y no es fiel.** Prueba propia, en esta Mac Intel sin GPU (procesa el prompt a unos 14 tokens por segundo y genera a 3,7):
  - **Extracción:** empresa y puesto, bien en las 9 que respondió. La fecha, mal en 5 de 6 ofertas que no la dicen: devolvió la de hoy, la que el prompt da para resolver fechas relativas. En la 10 devolvió dos veces una fecha fuera de `YYYY-MM-DD`: la gramática de Ollama impone la forma del JSON, no el formato que pide la descripción del campo, y el DTO lo atajó. Tardó de 9 s a 2 min por oferta.
  - **Análisis:** ninguno válido en 4 ofertas. En la 01 y la 04 citó más de 10 elementos del CV para un mismo requisito, en los dos intentos. Ese máximo de 10 está en el DTO (`@ArrayMaxSize(10)`), pero ni el esquema ni el prompt se lo decían al modelo: son dos fallas que pudo causar la prueba, no solo el modelo, y no se repitieron con el límite escrito. En la 06 y la 07 no terminó en los 10 minutos del tiempo máximo.
  - **Lo que lo descarta en esta CPU es el tiempo,** no el «0 de 4»: dos timeouts, y 7,7 y 9,5 minutos en total para los dos intentos de las otras dos.
  - Por el tiempo que tarda, el análisis se corrió en 4 ofertas, no en 10. Con Apple Silicon o una GPU NVIDIA iría varias veces más rápido, y hay modelos locales más nuevos que `qwen3:8b` (`qwen3.5:9b`, `gemma4:12b`); nada de eso se midió.

## 6. Tokens y costo de un análisis completo

El análisis completo todavía no existe: sus prompts son de S6 (#12). Esto es una **estimación** a partir de lo medido por llamada, contando las llamadas que el alcance pide por oferta.

| Llamada | Base de la estimación | Entrada / salida | Sonnet 5.5 | Haiku 5.5 | Opus 5.5 |
|---|---|---|---|---|---|
| Extraer empresa, puesto y fecha (T11) | Medido (§5) | 3,1k / 0,05k | US$0,007 | US$0,0003 | US$0,013 |
| Requisitos y palabras clave con evidencia (T13) | Medido: el análisis anidado | 4,6k / 1–3k | US$0,019 | US$0,002 | US$0,043 |
| Preguntas eliminatorias y heurísticas (T14) | Supuesto: como la extracción, con más salida | 3,1k / 0,5k | US$0,011 | US$0,0006 | US$0,022 |
| Sugerencias por elemento (T15) | Supuesto: el análisis anidado con el doble de salida | 6k / 2–6k | US$0,032 | US$0,004 | US$0,064 |
| **Total por oferta** | | **~17k / 4–10k** | **~US$0,07** | **~US$0,007** | **~US$0,14** |

Con 30 ofertas por mes, que es más de lo que postula una persona, son unos US$2 por mes con Sonnet 5.5. El caché de prompts de Anthropic bajaría la entrada repetida (el CV es el mismo en todas las llamadas de una oferta), pero no se probó: el CV tiene unos 2.000 tokens, cerca del mínimo cacheable, y no hace falta para el MVP.

- **OpenAI (costo sin medir):** `gpt-6.2-sol` cuesta lo mismo que Sonnet 5.5 (US$2 / US$10) y `gpt-6-luna` lo mismo que Haiku 5.5 (US$0,10 / US$0,50) [16]. Con una cantidad de tokens parecida, que no se comparó (el tokenizer y el razonamiento son otros), un análisis completo costaría unos US$0,07 con `gpt-6.2-sol`.
- **Ollama:** US$0, pero en esta máquina el análisis tardó más de 7 minutos o no terminó (§5). El costo es de tiempo y de hardware, no de plata.

## 7. Errores por proveedor y su traducción al error único

`LlmError` tiene un `code`, `retryable` y el detalle del proveedor (status, tipo, `retry-after`), que va a los logs pero no a la pantalla. El tipo es siempre un código: el del proveedor (`authentication_error`) o el de Node (`ECONNREFUSED`). Ollama no manda ninguno, así que queda vacío. El prototipo pone ahí los primeros 120 caracteres del mensaje crudo de Ollama, y en `invalid_output`, un pedazo de la respuesta del modelo: T10 no lo copia. Los mensajes siguen el tono de la dirección de diseño §13: qué pasó y qué hacer. En cada celda, ✓ quiere decir provocado con el prototipo, y «doc», que sale solo de la documentación o del código del SDK.

| Código | Anthropic (`@anthropic-ai/sdk`) | OpenAI (`openai`) | Ollama (`/api/chat` con el `fetch` de `undici`) | Reintentar | Mensaje para T10 |
|---|---|---|---|---|---|
| `invalid_credentials` | 401 `authentication_error`, `AuthenticationError` ✓ | 401 `invalid_api_key`, `AuthenticationError` ✓ | — (sin key) | No | El proveedor rechazó la API key. Revisala o generá una nueva en la consola del proveedor. |
| `permission_denied` | 403 `permission_error` (doc [10]) | 403 `PermissionDeniedError` (doc) | — | No | La API key es válida pero no tiene permiso para este modelo… |
| `quota_exceeded` | 402 `billing_error`, o 429 por tope de gasto, sin `retry-after` (doc [10]). El 400 «credit balance is too low» se mapea igual, **sin verificar** | 429 `insufficient_quota` (doc) | — | No | La cuenta del proveedor no tiene saldo o llegó a su tope de gasto… |
| `model_not_found` | 404 `not_found_error`, «model: claude-does-not-exist-1», `NotFoundError` ✓ | 404 `NotFoundError` (doc; con key inválida el 401 sale antes) | 404 `model 'does-not-exist:1b' not found` ✓ | No | El proveedor no tiene ese modelo, o tu cuenta no puede usarlo. Elegí otro modelo de la lista. |
| `rate_limited` | 429 `rate_limit_error` con `retry-after`, `RateLimitError` (doc) | 429 `RateLimitError` (doc) | 429 (doc [14]) | Sí, después de `retry-after` | El proveedor está limitando los pedidos de tu cuenta. Probá de nuevo en un rato. |
| `unavailable` | 529 `overloaded_error`, ≥500 (doc) | 503, ≥500 (doc) | ≥500 (doc) | Sí | El proveedor está caído o sobrecargado. Probá de nuevo en unos minutos. |
| `unreachable` | `APIConnectionError` («Connection error.»): puerto cerrado y DNS `ENOTFOUND` ✓ | Igual ✓ | `TypeError: fetch failed` con `ECONNREFUSED` o `ENOTFOUND` ✓ | Sí | No se pudo conectar con el proveedor. Revisá tu conexión, o que Ollama esté abierto y en la dirección configurada. |
| `timeout` | `APIConnectionTimeoutError` ✓ | Igual ✓ | `AbortSignal.timeout` → `TimeoutError` ✓ | Sí | El proveedor no respondió a tiempo. Probá de nuevo; con un modelo local, la primera vez tarda más… |
| `cancelled` | `APIUserAbortError` ✓ | Igual ✓ | `AbortError` ✓ | No | Se canceló el pedido. |
| `context_exceeded` | 400 «prompt is too long: 3900252 tokens > 1000000 maximum» ✓; o `stop_reason: model_context_window_exceeded` (doc) | 400 `context_length_exceeded` (código del SDK; **sin verificar** en la API) | 400 «request (233315 tokens) exceeds the available context size (16384 tokens), try increasing it», solo con `truncate: false` ✓ | No | El CV y la oferta juntos no entran en el contexto del modelo… |
| `output_truncated` | `stop_reason: max_tokens` ✓ | `status: incomplete`, `max_output_tokens` (doc) | `done_reason: length` ✓ | No | La respuesta del modelo quedó cortada… |
| `refused` | `stop_reason: refusal` (doc) | Parte `refusal` en la salida (doc) | — | No | El modelo se negó a responder este pedido. |
| `invalid_output` | La salida no pasa `parse` dos veces seguidas (no pasó en la tabla) | Igual (pasó en la prueba con un plan, §17) | Igual ✓ (tres veces en la tabla) | Sí, una vez adentro | El modelo respondió con un formato que no se pudo usar… |
| `not_configured` | Sin configuración en la cuenta | | | No | No hay un LLM configurado. Configuralo en Cuenta › LLM. |
| `provider_error` | Cualquier otro (400 por un esquema que el proveedor no acepta, por ejemplo) | | | No | El proveedor devolvió un error inesperado… |

Hallazgos de las pruebas:

- **El mensaje crudo del proveedor no se puede loguear ni mostrar.** El 401 de OpenAI repite parte de la key: «Incorrect API key provided: sk-…pike» (prueba propia). Al log van el status y el tipo; a la pantalla, el mensaje propio.
- **Los SDKs reintentan solos dos veces** los errores de conexión, los timeouts, los 408, 409, 429 y ≥500 [10][11]. Prueba propia: «sin conexión» tardó 1,3 s en fallar, y un timeout de 300 ms, 2,2 s. Ollama no reintenta (lo hace `fetch`), y está bien: un modelo local caído no vuelve en 2 s.
- La traducción es **por clase, status y código**. El texto del mensaje se lee solo donde el proveedor no da un código que distinga el caso, y nunca se loguea:
  - Anthropic, 400 «prompt is too long» → `context_exceeded`;
  - Anthropic, 400 «credit balance» → `quota_exceeded`;
  - Anthropic, 429 por tope de gasto, sin `retry-after` → `quota_exceeded`;
  - Ollama, contexto excedido → `context_exceeded`;
  - Ollama, «not found» → `model_not_found`, cuando el error llega sin el status 404.

  El prototipo también mira el texto en el contexto excedido de OpenAI, como respaldo de `context_length_exceeded`. No hace falta si se confirma ese código.

## 8. Tiempos, reintentos, cancelación, streaming y contexto

| | Claude y OpenAI | Ollama |
|---|---|---|
| Tiempo máximo por pedido | **120 s** (el SDK trae 10 min). El p95 medido del análisis es 10,5 s con Sonnet y 18,4 s con Haiku | **10 min**, por la carga del modelo y la CPU. Medido: la extracción tardó hasta 2 min, y dos análisis no terminaron en 10 min |
| Reintentos | Los del SDK: 2, con backoff y `retry-after` [10][11]. Con el reintento por salida inválida (§4), el peor caso es 2 × 3 × 120 s = 12 min | Ninguno del SDK. Con el reintento por salida inválida, el peor caso es 2 × 10 min = 20 min |
| «Probar conexión» | 10 s; si vence, `unreachable` («sin conexión», como pide T10) ✓ | Igual ✓ |
| Cancelación | `signal` del SDK ✓ | `AbortSignal` de `fetch` ✓ |
| Streaming | No. La pantalla muestra el resultado entero, y como trabajo (§9) no hay un pedido HTTP colgado esperando. El SDK de Anthropic solo lo exige con `max_tokens` por encima de ~21.000 [10]: el prototipo usa 16.000 | No |

**El contexto.**

- **Claude y OpenAI:** 1M de tokens en los modelos actuales [8][16]. El análisis más largo de la tabla usó 6.360 tokens de entrada: un CV de dos páginas más una oferta larga no se acerca al límite. Si pasara, el proveedor responde 400 y sale `context_exceeded` ✓.
- **Ollama es el caso que importa.** Sin GPU con 24 GiB de VRAM, el contexto por defecto es de 4.096 tokens, y `/api/chat` **trunca sin avisar** [12][14]. Prueba propia con `num_ctx: 2048` y un prompt de 11.687 tokens:
  - por defecto, Ollama respondió 200, evaluó 1.026 tokens y contestó cualquier cosa: perdió el principio del mensaje y la instrucción del sistema;
  - con `truncate: false`, respondió 400 en 0,1 s: «request (11687 tokens) exceeds the available context size (2048 tokens), try increasing it».
- **El `fetch` de Node corta a los 300 s si no llegan las cabeceras.** Es el `headersTimeout` de undici, que Node usa por dentro. Prueba propia:
  - el primer análisis con Ollama falló a los 301 s con `TypeError: fetch failed` y causa `UND_ERR_HEADERS_TIMEOUT`;
  - **el streaming no lo arregla**: con `stream: true`, Ollama manda las cabeceras recién con el primer token, y con un prompt de 9.689 tokens llegaron a los 707 s (la CPU procesó el prompt a 14 tokens por segundo).
  - El adaptador usa el `fetch` del paquete `undici` con un `Agent` de `headersTimeout: 0` y `bodyTimeout: 0`, y deja como único tope su propio `AbortSignal.timeout`. Los SDKs de Anthropic y OpenAI no tienen este problema: manejan su propio timeout, y la respuesta de la nube llega antes.
- **Recomendación para Ollama:** mandar siempre `truncate: false` y `num_ctx: 16384`. Con 16k, `qwen3:8b` ocupó 7,9 GB de RAM (prueba propia, `GET /api/ps`). El análisis más largo pide unos 6k de entrada más la salida; el modelo admite 40k. El error se traduce a `context_exceeded` y T13 muestra que el CV y la oferta no entran.

## 9. Análisis largos: un trabajo que la pantalla consulta

Un análisis tarda de 4 a 19 s con Claude (prueba propia). Con Ollama en CPU, dos de cuatro no terminaron en 10 minutos (prueba propia), más la carga del modelo (9 s la primera vez). T13 pide además que, si el usuario sale de la pantalla mientras analiza, al volver encuentre el análisis terminado o un aviso de que se interrumpió. Las dos cosas apuntan a lo mismo: **el análisis corre como trabajo, no adentro del pedido.**

- **El back:** `POST /analyses` crea la fila con estado `running` y responde 202 con el id. El análisis corre en el mismo proceso, sin cola ni Redis, con un `AbortController` por trabajo. Al terminar, guarda el resultado o el `LlmError`. `DELETE` cancela. Prueba propia: el `POST` respondió en 118 ms y el análisis terminó a los 14 s.
- **Al arrancar,** el back marca como interrumpidos los trabajos que quedaron en `running`. Esa es la mitad de T13 que una promesa en memoria no cubre.
- **Un trabajo por cuenta a la vez.** Ollama atiende de a uno, y para un usuario local no hace falta más.
- **El front:** el navegador no llama al back (PR #118, P12). La pantalla consulta cada 2 s a un route handler de Next que llama a `GET /analyses/:id`. El texto «entre 20 y 40 segundos» del mock no tiene medición que lo respalde (T13): con Claude son 4 a 19 s.
- La extracción de la oferta (1 a 4 s con Claude) puede seguir en el mismo pedido mientras el único proveedor sea uno en la nube. Con Ollama en CPU tardó hasta 2 minutos: si se suma un modelo local, la extracción también pasa a ser un trabajo.

*Descartado: el análisis en el mismo pedido* (con Ollama tarda minutos, el pedido pasa por dos servidores, y si el usuario sale de la pantalla se pierde). *Descartado: una cola externa* (BullMQ necesita Redis, un contenedor más para un solo usuario local; si al desplegar hace falta, se cambia adentro de `analysis`).

## 10. Ollama desde el contenedor `backend`

`localhost` dentro del contenedor es el contenedor, así que `http://localhost:11434`, la dirección del mock, no llega a Ollama (prueba propia: `ECONNREFUSED` en macOS y en Linux). La dirección que funciona en los dos es **`http://host.docker.internal:11434`**, con un cambio en `compose.yaml`:

```yaml
  backend:
    extra_hosts:
      - "host.docker.internal:host-gateway"
```

**macOS** (Docker Desktop 4.44.3, Engine 28.3.2, macOS 26.7.3; Ollama 0.40.19 escuchando solo en `127.0.0.1:11434`, como queda por defecto [12]). Prueba propia desde `node:24.22-bookworm-slim`:

| Dirección | Sin `extra_hosts` | Con `extra_hosts` |
|---|---|---|
| `http://host.docker.internal:11434` | ✓ (Docker Desktop lo define solo [15]) | ✓ (resuelve a `192.168.65.254`) |
| `http://localhost:11434` y `http://127.0.0.1:11434` | `ECONNREFUSED` | `ECONNREFUSED` |

En macOS funciona sin tocar nada de Ollama: Docker Desktop lleva `host.docker.internal` al loopback de la Mac.

**Linux** (Docker Engine 28.5.2, sin Docker Desktop, dentro de un contenedor `docker:28-dind`; Ollama 0.40.19 de la imagen oficial con `--network host`, que escucha en la red del host igual que una instalación nativa). Prueba propia desde `node:24.22-bookworm-slim` en una red de Compose con `extra_hosts`; `host.docker.internal` resolvió a la IP de `docker0`:

| Dónde escucha Ollama (`OLLAMA_HOST`) | `http://host.docker.internal:11434` desde `backend` | Desde el host por `127.0.0.1` |
|---|---|---|
| `127.0.0.1:11434` (el valor por defecto [12]) | `ECONNREFUSED` | ✓ |
| `0.0.0.0:11434` | ✓ | ✓ |
| La IP de `docker0` (`172.18.0.1:11434` en la prueba; suele ser `172.17.0.1`) | ✓ | `ECONNREFUSED` |

En Linux hacen falta dos cosas, y la segunda es del usuario, no del repo:

1. **`extra_hosts`**, para que el nombre exista. Sin él, Docker Engine no define `host.docker.internal` [15]. En el montaje de la prueba no se pudo comprobar el caso sin `extra_hosts`: el DNS del contenedor `dind` hereda el de Docker Desktop y resolvió el nombre a la Mac.
2. **Que Ollama escuche fuera de `127.0.0.1`.** La FAQ de Ollama explica cómo hacerlo con systemd (`Environment="OLLAMA_HOST=0.0.0.0:11434"`) [12].
   - `0.0.0.0` es lo más simple, pero expone la API de Ollama, que no tiene autenticación, a toda la red local: cualquiera en la LAN puede usar el modelo, bajar o borrar modelos.
   - Atarlo a la IP de `docker0` lo limita a los contenedores, pero el `ollama` de la terminal del host deja de encontrarlo si no se le pasa la misma `OLLAMA_HOST`.

*Descartado: Ollama como un servicio más de `compose.yaml`* (en macOS, Docker no tiene acceso a la GPU, así que perdería Metal en las Mac con Apple Silicon; en Linux pide el toolkit de NVIDIA para la GPU; y baja un modelo de varios GB adentro del stack). *Descartado: `network_mode: host` en `backend`* (rompe la red de Compose con `db` y `frontend`, y en macOS no es el host real).

**Recomendación para T10 y T28:**

- `extra_hosts` en el `backend` de `compose.yaml`, que en macOS no cambia nada y en Linux es lo que hace que el nombre exista. Es de infraestructura (un PR aparte del carril de P07).
- Dirección por defecto en la pantalla: `http://host.docker.internal:11434`, editable.
- Cuando «Probar conexión» da `unreachable` con Ollama, el mensaje suma la pista de Linux: «En Linux, Ollama tiene que escuchar en la red de Docker: configurá `OLLAMA_HOST` (guía)», con un link al README. La guía explica las dos opciones y el riesgo de `0.0.0.0`.

## 11. La API key

**Dónde.** El usuario carga la key desde Cuenta › LLM, así que vive en la base, en la configuración del LLM de la cuenta (P10). Recomendación:

- **Cifrada en reposo** con AES-256-GCM (`node:crypto`), con una clave maestra de 32 bytes que **no** está en la base. La clave maestra la genera el `backend` la primera vez que arranca, en un volumen propio (`backend-secrets`, solo montado en `backend`, con permisos 600). Así, un volcado de la base, una copia del volumen `db-data` o un backup no tienen la key en claro. Es lo que pide OWASP: la clave que cifra no va al lado de lo cifrado [18]. Para el despliegue, la clave maestra puede entrar como secret de Compose o de un gestor de secretos, sin cambiar el formato guardado.
- **Nunca en una variable de entorno.** Prueba propia: con la key en `env_file`, `docker inspect` la muestra en `Config.Env`, y cualquier proceso del contenedor la lee en `/proc/1/environ`. Docker y OWASP desaconsejan las variables para secretos [17][18].
- **El llavero del sistema no sirve:** el contenedor no tiene acceso al Keychain de macOS ni al Secret Service de Linux (**sin verificar** con una fuente; es como está armado el aislamiento).
- **Lo que se pierde:** si se borra el volumen `backend-secrets`, la key guardada no se puede descifrar y el usuario la vuelve a cargar. El back lo detecta y muestra «LLM no configurado».

**Que nunca aparezca** (criterio de T10 y T27):

- **En la API:** solo enmascarada, los últimos 4 caracteres (`…X7aQ`), como hace el `GET` del prototipo. Para reemplazarla se manda una nueva; para borrarla, `DELETE`.
- **En los logs:** el logger del back ya tapa los campos con nombre de credencial (`apiKey`). Falta lo que no tiene ese nombre: el mensaje crudo del proveedor, que en OpenAI incluye parte de la key (§7). El log guarda status y tipo, nunca el mensaje. Prueba propia: 0 apariciones de `sk-ant` en los logs del prototipo después de la tabla, los errores y el trabajo.
- **En la exportación (T27):** la configuración va sin la key.
- **Un test de T10** puede usar una key falsa con un patrón reconocible, hacer fallar todas las rutas (401, mensaje del proveedor, timeout) y buscarla en los logs y en las respuestas.

**Probar la conexión.** `GET /v1/models` en Anthropic y OpenAI y `GET /api/tags` en Ollama: no hacen inferencia [7][16][14], validan la key o la dirección, y la lista sirve para comprobar que el modelo elegido existe y para ofrecer la lista de modelos (§14). Prueba propia: 0,5 s en Anthropic y 22 ms en Ollama. Lo que no detecta: la falta de saldo, que aparece en la primera llamada real como `quota_exceeded`.

## 12. Pedidos propios de los SDK

La regla de §5.8 es que el único pedido hacia afuera vaya al proveedor configurado.

- **`@anthropic-ai/sdk` y `openai` solo hablan con su proveedor.** Le mandan cabeceras `X-Stainless-*` con el sistema operativo, la arquitectura y las versiones de Node y del paquete [7][16], que se pueden quitar pasándolas en `null`. El de Anthropic trae `@opentelemetry/api`, que no hace nada si la app no registra OpenTelemetry [7]. Nada de eso sale a otro host.
- **Ollama:** el back solo habla con la dirección configurada. El servidor de Ollama es del usuario: su app de escritorio busca actualizaciones, y `OLLAMA_NO_CLOUD` apaga los modelos remotos [12]. Queda fuera del back.
- **Descartados por esto:** el AI SDK, por el gateway por defecto, y LangChain, por LangSmith y `tiktoken.pages.dev` (§3).
- **Test para T10:** el back corre los tests con el proveedor falso, así que ningún test llama a la red. El criterio de T10 («el único pedido de red hacia afuera es al proveedor configurado») se verifica con un test que inyecta en los tres adaptadores un `fetch` que registra los hosts (los dos SDKs lo aceptan como opción del cliente). Reemplazar solo el `fetch` global no alcanza: el adaptador de Ollama usa el del paquete `undici` (§8) y sus pedidos no se verían. El global se reemplaza además por uno que falla, para detectar un pedido que no pase por los adaptadores.

## 13. Lo que hay que evitar de cada proveedor

- **Features que no son de los tres:** citations, prefill, tool use con varias herramientas, caché de prompts como requisito, batches, búsqueda web y el thinking visible. La salida estructurada sí es de los tres.
- **El esquema tiene que entrar en el subconjunto común** [9][11][12]. En la práctica:
  - `additionalProperties: false` en todo objeto, y todos los campos en `required`. Un opcional se escribe como `type: ['string', 'null']`; OpenAI lo exige.
  - Sin `minLength`, `maxLength`, `minimum` ni `maximum`: Anthropic los rechaza. Esos límites van en el DTO.
  - **Todo límite del DTO va escrito también en la `description` del campo,** incluidos los de cantidad de elementos. Si no, el modelo no lo conoce y el usuario se queda sin análisis: pasó con el máximo de 10 en `coveredBy` (`qwen3:8b`, §5) y con el de 40 requisitos (`gpt-6.2-sol`, §17).
  - Sin `oneOf`, `not`, `if`/`then`, ni recursión.
  - Anthropic admite como mucho 24 opcionales y 16 uniones en todo el pedido [9]. Esto pesa en la importación de CV (T24), cuyo esquema tiene muchos campos opcionales.
- **Los nombres de modelo cambian cada pocos meses:** no hay que escribirlos en el código (§14).

## 14. Si el usuario elige el modelo

**Sí, además del proveedor.**

- En Ollama no hay modelo por defecto: es el que el usuario bajó.
- En Anthropic y OpenAI los modelos se retiran: un nombre escrito en el código se rompe.
- La lista sale de la misma llamada que «Probar conexión» (§11), con un sugerido por proveedor y el elegido guardado en la configuración. T13 ya pide guardar con cada análisis qué proveedor y modelo lo generó.
- El de Anthropic además devuelve `max_input_tokens` y si soporta salida estructurada [7], así que la lista puede mostrar solo los modelos que sirven.

**Sugeridos:**

- Claude Sonnet 5.5, por fidelidad, tiempo y costo (§5).
- Ollama: ninguno, hasta que uno pase la tabla en el hardware del equipo. `qwen3:8b` no pasó (§5).
- OpenAI `gpt-6.2-sol`, por precio equivalente a Sonnet 5.5 [16]. Probado solo con un plan de ChatGPT (§17), no con API key.

## 15. El proveedor falso y cómo reproducir

**El falso** (`src/llm/fake-llm-client.ts`, para P08). Es un `LlmClient` en memoria que el test arma con respuestas por tarea:

```ts
const fake = new FakeLlmClient()
  .reply('job-posting.extract', { company: 'Kavak', role: 'Senior Software Engineer', publishedAt: null })
  .reply('analysis.requirements', new LlmError('rate_limited', { retryAfterSeconds: 30 }));
const app = await Test.createTestingModule({ imports: [AppModule] }).overrideProvider(LlmClient).useValue(fake).compile();
```

- Cada respuesta pasa por el mismo `parse` que una real. Si el esquema cambia y el test sigue devolviendo la forma vieja, falla con `invalid_output`, en vez de pasar con datos que un proveedor real nunca devolvería.
- Una respuesta puede ser un valor, una función del pedido o un `LlmError`.
- Registra las llamadas (`calls`) y simula «no configurado».
- Los 4 tests del prototipo (`npm test`) lo usan: extracción, esquema roto, refs inventadas y error del proveedor.

**Cómo reproducir.** El prototipo está en la rama `chore/11-prototipo-interfaz-llm`, commit `b42b58d`, carpeta `docs/research/2026-12-02-s5-prototipo/` (sin PR; no se mergea). Su `README.md` describe cada archivo, y `results/` tiene los resultados crudos de esta nota. Hace falta Docker. Desde esa carpeta:

```sh
docker compose run --rm --no-deps backend sh -c "npm ci && npx tsc -p tsconfig.json && npm test"
```

- **Ofertas:** `tools/fetch_offers.sh` las baja a `offers/` (las URLs están en el script y en §5). Las páginas cambian o se despublican: si una ya no está, se reemplaza por otra del mismo sitio.
- **Keys:** van en `~/.config/apply-lane-s5/keys.env` (`ANTHROPIC_API_KEY=…`, `OPENAI_API_KEY=…`, permisos 600). Compose las lee de ahí; no se escriben en el repo.
- **Ollama:** corriendo en el host con `qwen3:8b` bajado.
- **La tabla:** `docker compose run --rm --no-deps -e MODELS=anthropic:claude-sonnet-5-5,anthropic:claude-haiku-5-5,ollama:qwen3:8b -e RUNS=2 backend node dist/bench.js`, y `python3 -I tools/summarize.py results/results.jsonl results/ollama.jsonl` arma las tablas de §5. El banco corta solo si el gasto pasa `BUDGET_USD` (25 por defecto).
- **Los errores de §7:** `docker compose run --rm --no-deps backend node dist/errors.js`.
- **La prueba de Linux de §10:** `tools/linux-ollama-test.sh`, adentro de un contenedor `docker:28-dind` (`docker run -d --privileged --name s5-linux-host docker:28-dind`, `docker cp` del script y `docker exec`).

## 16. Recomendación: primer y segundo proveedor

**Primero: Claude (Anthropic).**

- Es el único de los tres que se pudo medir entero: 100 de 100 válidas, y provocados todos los errores que se pueden provocar a propósito (§7, §19).
- Su salida estructurada es GA y sin header beta [9].
- `GET /v1/models` devuelve el contexto y si el modelo soporta salida estructurada, que es justo lo que T10 necesita para la lista de modelos y para avisar del contexto.
- El equipo ya tiene acceso a la API de Anthropic (la key de la tabla la dio la facultad), y los mocks ya dicen «Analizar con Claude».
- **Modelo sugerido: Sonnet 5.5.** Fue el más rápido en el análisis, sin sobreestimar la cobertura como Haiku, y cuesta la mitad que Opus. Unos US$0,07 por oferta con el análisis completo (§6).

**Segundo: OpenAI.**

- T28 pide que el conjunto de prueba de S6 pase con el segundo proveedor **con los mismos umbrales** que con el primero, incluida la regla de cero sugerencias inventadas. El único candidato que tiene chances es otro modelo grande en la nube.
- Tiene salida estructurada estricta y nativa [11], y los mismos precios por nivel que Claude [16].
- El adaptador ya compila contra el SDK, y sus errores sin key están probados (§7).
- Con un plan de ChatGPT, `gpt-6.2-sol` dio 20 de 20 extracciones correctas y 18 de 20 análisis válidos (§17).
- **Lo que falta, y bloquea la decisión:** correr la tabla con una key de OpenAI, unos US$0,40 (§19), con los límites del DTO escritos en el esquema. El equipo hoy no tiene key.

**Ollama, no como segundo del MVP, pero sí en la interfaz.**

- Es el único camino sin pagar y sin sacar datos de la máquina, y por eso el ADR-0003 lo quiere.
- Pero con `qwen3:8b` en CPU el análisis tarda más de 7 minutos o no termina (§5), y con un modelo chico es difícil que pase los umbrales de T28.
- La interfaz ya lo contempla (adaptador, `num_ctx`, `truncate`, sin el corte de 300 s). Agregarlo después es un adaptador más y la pantalla de dirección.
- **Lo que haría cambiar esta recomendación:** que un modelo local pase la tabla y el conjunto de S6 en el hardware que usa el equipo (Apple Silicon o una GPU). Si el equipo prefiere tener ya una opción gratis, el segundo puede ser Ollama, y T28 tendría que aceptar umbrales menores para el modelo local.

El equipo confirmó el 2026-12-23 que Claude va primero. El segundo sigue siendo una recomendación, que se decide en T28 (#44).

## 17. Usar la cuota de un plan de suscripción en vez de una API key

La pregunta: si la app puede usar los límites de 5 horas y semanales de un plan Claude Pro/Max, o la cuota de ChatGPT Plus/Pro o de un plan de Google, en lugar de pagar la API por uso. Se respondió leyendo términos y documentación oficial [19]–[29]. El único camino probado con una cuenta es el de OpenAI, el 2026-12-23 (más abajo).

| Proveedor y camino | ¿Existe? | Qué dicen los términos para una app de terceros | Salida con esquema, errores y cuota |
|---|---|---|---|
| **Anthropic**: el back invoca Claude Code (`claude -p`) o el Agent SDK, logueado con el plan del usuario | Sí, técnicamente: `claude -p` corre con el login de la suscripción o con el token de `claude setup-token` [21] | **No lo permiten para nuestro caso.** La página legal de Claude Code dice que Anthropic «does not permit third-party developers to offer Claude.ai login into their own applications», ni rutear pedidos por credenciales de los planes Free, Pro, Max o Ultra en nombre de sus usuarios, ni guardar sus tokens de sesión; quien construye un producto, incluido con el Agent SDK, usa API key [19]. La del Agent SDK lo repite: sin aprobación previa, no se permite ofrecer «claude.ai login or rate limits» de un plan [20]. Los Consumer Terms prohíben el acceso automatizado salvo con API key o permiso explícito [22]. La misma página legal permite que un producto corra el binario de Claude Code **sin modificar** y que cada usuario inicie sesión con su propio plan, pero bajo los Commercial Terms, y los límites anunciados suponen un «uso ordinario e individual» de Claude Code [19]. Usarlo como el motor de extracción de otra app es, como mínimo, ambiguo. | Encaja técnicamente: `--output-format json --json-schema` valida contra el esquema [23]. Pero la cuota agotada llega como un texto con la hora de reinicio, sin un código estable para la app [24]. Y es un agente con herramientas (terminal, archivos, web) leyendo el texto de una oferta: hay que apagarlas todas para que una instrucción escondida en la oferta no las use. |
| **OpenAI**: «Sign in with ChatGPT» con uso del plan | Sí, y es el único pensado para apps de terceros: OAuth con PKCE y la Responses API [25] | Permitido para «open-source projects, personal projects that run locally, and selected private apps»; la documentación dice cubrir «open-source and locally hosted apps», y la lista de espera es para apps pagas o alojadas de forma remota [25]. El MVP es gratis y corre en la máquina de cada usuario (alcance §5.9), así que puede que ya califique. La duda es que el repo es privado y no tiene licencia, y la documentación no dice nada de ese caso: es una pregunta para OpenAI o una decisión del equipo. `codex exec` o el app-server de Codex con el login de ChatGPT, no: para automatizar, OpenAI dice que va con API key [26]. | El error de cuota está documentado: 429 `subscription_sharing_usage_limit_exceeded`, y OpenAI no pasa el pedido a otra forma de cobro sin avisar [27]. La documentación no dice si este flujo acepta salida estructurada con JSON Schema; **la prueba con un plan muestra que sí**, en modo estricto. Hay campos no soportados [25], entre ellos `max_output_tokens`, que en la prueba se aceptó y cortó la respuesta: como la documentación dice lo contrario, no conviene depender de él. |
| **Google**: Gemini CLI o Antigravity CLI con un plan AI Pro/Ultra | Gemini CLI dejó de aceptar el login con Google para los planes individuales, Pro y Ultra el 2026-06-18 [28] | Gemini CLI prohíbe que software de terceros acceda directo a los servicios que lo sostienen, con suspensión de la cuenta como consecuencia [28]. Antigravity permite llamarlo sin modificar desde otro programa, pero prohíbe usarlo como «raw model proxy» [29]. La cuota de los planes vale solo en la interfaz web de AI Studio, no en la Gemini API [29]. | Antigravity tiene `--json-schema` [29]. Cuota agotada: la documentación no lo dice. |

**La prueba con un plan de ChatGPT** (Facundo, 2026-12-23, [review del PR #135](https://github.com/Apply-Lane/platform/pull/135#discussion_r5039657878)). Dos corridas con `gpt-6.2-sol` y los prompts, esquemas y validación del prototipo. Cinco de las diez ofertas son las de §5; las otras cinco reemplazan a las que ya no están publicadas, así que los números no se comparan uno a uno con la tabla. Los resultados crudos no están en el repo.

- **Acceso:** funcionan el inicio de sesión, el uso del plan, la renovación del token y la salida con JSON Schema estricto.
- **Extracción:** 20 de 20 correctas, 1,8 s de mediana.
- **Análisis anidado:** 18 de 20 válidos al primer intento, sin refs inventadas, 27,7 s de mediana (Sonnet 5.5 en §5: 6,7 s). Las dos fallas son la misma oferta (BC Tecnología, Senior Node.js), una en cada corrida: el modelo devolvió más de 40 requisitos, un límite del DTO que el prompt no menciona (§13), y el reintento falló igual.
- **Errores:** modelo inexistente, token inválido, salida cortada, esquema rechazado y cancelación se pueden traducir a `LlmError`.
- **Calidad, leyendo cada análisis:** casi nunca marca algo como cubierto sin evidencia. Pero divide demasiado las ofertas y lista tareas del puesto como requisitos (28 en la oferta 03, donde Sonnet lista 13), y una oferta pasó de 0 de 11 cubiertos a 3 de 15 entre corridas. Es trabajo de prompt para S6 (#12).

**Lo que ese flujo le pide al back** [25]: guardar un token de acceso y uno de renovación, que rota, así que hay que reescribir el secreto guardado en cada renovación; mandar `stream: true` y `store: false` en todos los pedidos, con el stream consumido adentro del adaptador; y recibir el callback de OAuth en `127.0.0.1`, o sea, un puerto publicado cuando el back corre en Docker.

**Privacidad (§5.8) y credenciales.**

- **Más tráfico y otro destino para los datos.** Con el login de un plan de consumo, Claude Code trae activados por defecto la telemetría y el envío de errores a un servicio de terceros, y Anthropic entrena con los datos de las cuentas Free, Pro, Max y Ultra si el usuario no lo desactiva [24]. Con la API, no entrena por defecto. En ChatGPT, las conversaciones de los planes Plus y Pro también se usan para entrenar salvo que el usuario lo apague, y para las llamadas de «Sign in with ChatGPT» no está documentado qué política aplica [25][27].
- **La credencial da acceso a la cuenta entera del usuario,** no a una key de API que se puede revocar sin tocar nada más. Las reglas de §11 aplican igual: nunca en archivos del repo, logs, respuestas de la API ni la exportación. Además, Anthropic prohíbe expresamente que la app guarde o intermedie esos tokens [19].

**Decisión del equipo (2026-12-23): ofrecer las dos opciones, «Continuar con ChatGPT» y una API key.**

- La API key de pago por uso es el camino base: sirve con Anthropic y con OpenAI, y es lo que construye T10.
- **Anthropic:** no usar el plan, salvo que Anthropic lo apruebe por escrito; la página legal remite a ventas para esas consultas [19].
- **Google:** no.
- **OpenAI:** sí. Le ahorra la API key a quien ya tiene un plan de ChatGPT. T10 deja la interfaz lista (`credential`, §4) y el inicio de sesión va en [T30 (#167)](https://github.com/Apply-Lane/platform/issues/167). Se puede construir ya para el uso propio del equipo, cada uno en su máquina y con su cuenta: es lo que más se parece a los «personal projects that run locally» de OpenAI. Que funcione no prueba que las reglas lo permitan para otros usuarios: antes de abrir la app a otras personas hay que confirmar que un repo privado y sin licencia califica.
- **Para quien no quiere pagar,** el camino es Ollama: no necesita key ni cuenta, y no saca datos de la máquina. Pero hoy no está listo para el análisis (§5, §16).

## 18. ADR

Sí, el [ADR-0008](../adr/0008-interfaz-del-llm.md), aceptado por el equipo el 2026-12-23. Cumple los tres criterios del repo:

- **Es difícil de revertir:** la key cifrada guardada y la forma de la API del análisis.
- **Sorprende sin contexto:** alguien podría «simplificar» la interfaz metiendo el AI SDK, y con eso rompería §5.8.
- **Sale de una elección con alternativas reales.**

El proveedor no va en el ADR: la interfaz hace que cambiarlo sea barato.

## 19. Lo que quedó pendiente o sin verificar

- **OpenAI no se corrió con API key:** no había. Con un plan de ChatGPT sí (§17). El adaptador compila contra los tipos de `openai` 7.68.0, y los errores que no necesitan una key válida están probados (401, sin conexión, DNS, timeout, cancelación). Con API key faltan la tabla, `model_not_found`, `context_length_exceeded` y los 429. Con una key, es la misma corrida con `MODELS=openai:gpt-6.2-sol,openai:gpt-6-luna` (unos US$0,40 según §6).
- **Errores que no se pueden provocar a propósito:** el 429, la sobrecarga (529 y 503) y la falta de saldo, en los dos proveedores en la nube. Quedan mapeados según la documentación [10][11].
- **Elegibilidad para el uso del plan de ChatGPT:** falta saber si un repo privado y sin licencia, con una app gratis y local, califica (§17).

  > **Nota posterior (2026-12-24).** El repo es público y dice «todos los derechos reservados» (`LICENSE`). Se puede leer, pero no es open source, así que la pregunta sigue abierta para otros usuarios.
- **El reintento con el error de validación** y **los límites del DTO escritos en el esquema:** no se midieron. Las dos ofertas que `qwen3:8b` falló por el límite de 10 no se repitieron.
- **Calidad del análisis:** solo una revisión a mano de una oferta. La mide S6 (#12).
- **Docker Engine en Linux:** se probó en un Docker Engine 28.5.2 dentro de un contenedor `docker:dind`, no en una máquina Linux física. El caso sin `extra_hosts` no se pudo comprobar (§10). Falta repetirlo en una máquina Linux del equipo, con Ollama instalado con el script oficial.
- **Ollama, solo 4 análisis** y un único modelo, por el tiempo en CPU (§5).
- **Tiempos de Ollama:** en una Mac Intel sin GPU utilizable. Con Apple Silicon o una GPU NVIDIA, la misma tabla tarda mucho menos; no se midió.
- **El caché de prompts de Anthropic:** no se probó (§6).

## 20. Fuentes (consultadas el 2026-12-02; 25 y 27, también el 2026-12-23)

1. Vercel, AI SDK, «Provider Management» («By default, the global provider is set to the Vercel AI Gateway»), https://ai-sdk.dev/docs/ai-sdk-core/provider-management; código de `ai@7.0.187`, `src/model/resolve-model.ts` y `src/global.ts`.
2. Código de `@ai-sdk/gateway@4.0.160`, `src/gateway-provider.ts` (URL por defecto `https://ai-gateway.vercel.sh/v4/ai`), y de `@vercel/oidc@3.2.0`, `dist/token-util.js`.
3. Código de `ai@7.0.187`, `src/generate-text/output.ts` y `src/generate-object/generate-object.ts`; `@ai-sdk/provider-utils`, `src/schema.ts`.
4. Código de `@ai-sdk/provider@4.0.40`, `src/errors/api-call-error.ts`, y de `ai@7.0.187`, `src/util/retry-with-exponential-backoff.ts`.
5. Código de `ollama-ai-provider-v2@4.1.0`, `dist/index.mjs`, y de `@ai-sdk/openai-compatible@3.0.98`.
6. Código de `@langchain/core@1.5.1`: `dist/language_models/structured_output.js`, `dist/utils/callbacks.js` y `dist/utils/tiktoken.js`; `@langchain/openai@1.8.6`, `dist/chat_models/completions.js`.
7. Código de `@anthropic-ai/sdk@1.16.0`: `src/client.ts` (timeout, reintentos, OpenTelemetry), `src/internal/detect-platform.ts` y `src/internal/headers.ts`; Anthropic, «List Models», https://platform.claude.com/docs/en/api/models/list
8. Anthropic, «Models overview» y «Pricing», https://platform.claude.com/docs/en/about-claude/models/overview y https://platform.claude.com/docs/en/about-claude/pricing
9. Anthropic, «Structured outputs», https://platform.claude.com/docs/en/build-with-claude/structured-outputs
10. Anthropic, «Errors» (incluye «Retries» y «Long requests»), https://platform.claude.com/docs/en/api/errors; código de `@anthropic-ai/sdk@1.16.0`, `src/core/error.ts`.
11. OpenAI, «Structured Outputs», https://developers.openai.com/api/docs/guides/structured-outputs; «Error codes», https://developers.openai.com/api/docs/guides/error-codes; código de `openai@7.68.0`, `src/core/error.ts` y `src/client.ts`.
12. Ollama, «Structured outputs», https://docs.ollama.com/capabilities/structured-outputs; «Context length», https://docs.ollama.com/context-length; «OpenAI compatibility», https://docs.ollama.com/api/openai-compatibility; «FAQ», https://docs.ollama.com/faq; código de `ollama/ollama` (`server/routes.go`, `server/prompt.go`, `envconfig/config.go`) en la versión v0.40.19.
13. Código de `ollama@0.6.4` (npm), `src/browser.ts` y `src/utils.ts`.
14. Ollama, «Errors», https://docs.ollama.com/api/errors; «List models» y «Show model details», https://docs.ollama.com/api/tags.md y https://docs.ollama.com/api-reference/show-model-details.md
15. Docker, «Networking how-tos» (Docker Desktop, `host.docker.internal`), https://docs.docker.com/desktop/features/networking/networking-how-tos/; «docker container run», `--add-host` y `host-gateway`, https://docs.docker.com/reference/cli/docker/container/run/; release notes de Docker Engine 20.10, https://docs.docker.com/engine/release-notes/20.10/
16. OpenAI, «Pricing» y «Models», https://developers.openai.com/api/docs/pricing.md y https://developers.openai.com/api/docs/models.md; «List models», https://developers.openai.com/api/reference/resources/models/methods/list
17. Docker, «Manage secrets securely in Docker Compose», https://docs.docker.com/compose/how-tos/use-secrets/; «Best practices for working with environment variables», https://docs.docker.com/compose/how-tos/environment-variables/best-practices/
18. OWASP, «Secrets Management Cheat Sheet», §4.2.2, §5.1 y §7.3, https://cheatsheetseries.owasp.org/cheatsheets/Secrets_Management_Cheat_Sheet.html
19. Anthropic, Claude Code, «Legal and compliance», secciones «Can customers offer Claude Code in their products?», «Acceptable use» y «Authentication and credential use», https://code.claude.com/docs/en/legal-and-compliance
20. Anthropic, «Agent SDK overview», nota sobre el login de claude.ai y «License and terms», https://code.claude.com/docs/en/agent-sdk/overview
21. Anthropic, Claude Code, «Authentication» (`claude setup-token`, `CLAUDE_CODE_OAUTH_TOKEN`), https://code.claude.com/docs/en/authentication; «Use Claude Code with your Pro or Max plan» (límites compartidos con el chat), https://support.claude.com/en/articles/11145838-use-claude-code-with-your-pro-or-max-plan
22. Anthropic, «Consumer Terms of Service» (acceso automatizado), https://www.anthropic.com/legal/consumer-terms
23. Anthropic, Claude Code, «Run Claude Code programmatically» (`--output-format json` y `--json-schema`), https://code.claude.com/docs/en/headless; Agent SDK, «Structured outputs», https://code.claude.com/docs/en/agent-sdk/structured-outputs
24. Anthropic, Claude Code, «Errors» (límites de uso), https://code.claude.com/docs/en/errors.md; «Data usage» (entrenamiento, telemetría y reporte de errores), https://code.claude.com/docs/en/data-usage
25. OpenAI, «Sign in with ChatGPT», https://developers.openai.com/cookbook/articles/sign-in-with-chatgpt; «ChatGPT plan usage for open-source and locally hosted apps», https://developers.openai.com/siwc/token-sharing-open-source, con «Sign in», «Profiles and sessions», «Models and inference» y «Preview limitations»; «Using Codex with your ChatGPT plan» (entrenamiento), https://help.openai.com/en/articles/11369540-using-codex-with-your-chatgpt-plan
26. OpenAI, Codex, «Authentication» y «CI/CD authentication», https://learn.chatgpt.com/docs/auth y https://learn.chatgpt.com/docs/auth/ci-cd-auth; «App server», https://learn.chatgpt.com/docs/app-server; «Terms of Use», https://openai.com/policies/row-terms-of-use/
27. OpenAI, «Errors and recovery» (Sign in with ChatGPT), https://developers.openai.com/siwc/token-sharing-open-source/errors-and-recovery; «Managing billing for ChatGPT and the API platform», https://help.openai.com/en/articles/9039756-managing-billing-for-chatgpt-and-the-api-platform
28. Google, «Gemini Code Assist for individuals privacy notice» (fin del login con Google, 2026-06-18), https://developers.google.com/gemini-code-assist/resources/privacy-notice-gemini-code-assist-individuals; Gemini CLI, «Terms of service and privacy notice», https://geminicli.com/docs/resources/tos-privacy/
29. Google, Antigravity, «Terms», https://antigravity.google/terms/, y «Headless mode», https://antigravity.google/docs/cli/headless/; Google AI Studio, «Google AI plans», https://aistudio.google.com/docs/google-ai-plans
