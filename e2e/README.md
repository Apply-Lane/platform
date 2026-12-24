# Tests de navegador (e2e)

Recorridos de la app como los hace un usuario, con [Playwright](https://playwright.dev/), sobre el stack de producción de Docker Compose (`compose.yaml` + `compose.prod.yaml`). Es un proyecto aparte, con su `package.json`, como `front/` y `back/` (ADR-0004).

## Cómo correrlos

Desde `e2e/`, con Docker y Node 24 (`.nvmrc` de la raíz):

```bash
npm ci
npm run browsers   # una vez: Chromium de Playwright (con --with-deps instala librerías del sistema en Linux)
npm run stack      # levanta el stack, prueba de humo, recorridos y lo baja con sus volúmenes
```

`npm run stack` construye las imágenes, levanta el stack desde cero (sin volúmenes previos), espera a que esté sano, pide la home del front y `/api/health/ready`, comprueba quién llega al servicio `pdf` y a dónde llega él (`scripts/pdf-network.sh`), comprueba que con ese servicio detenido exportar da su error y la app sigue (`scripts/pdf-down.sh`), comprueba que el comando de datos de ejemplo se niega, corre los recorridos y baja todo con `docker compose down --volumes`, pase o falle. Si algo falla, muestra el estado y los logs de los contenedores. Es el mismo comando que corre la CI, en el job «Stack de producción».

- Usa su propio proyecto de Compose, `apply-lane-e2e`: no toca la base de la app ni sus volúmenes. Con `COMPOSE_PROJECT_NAME` usa ese, **y al terminar borra sus volúmenes**. Los puertos son los de siempre: con la app levantada, van otros, `WEB_PORT=3100 API_PORT=3101 DB_PORT=5433 npm run stack`.
- Argumentos para Playwright después de `--`: `npm run stack -- tests/shell.spec.ts --project notebook-dark`.
- `E2E_NO_BUILD=1 npm run stack` usa las imágenes ya construidas.
- Con el stack ya levantado (por ejemplo, el de desarrollo), `npm test` corre solo los recorridos. `E2E_BASE_URL` cambia la dirección de la app (por defecto `http://127.0.0.1:3000`, o el `WEB_PORT` de `.env`).
- Los recorridos que cambian la configuración del LLM (los que usan el fixture de `llm.ts`) corren solo con `npm run stack`, que suma `e2e/compose.yaml`: el back le habla a `fake-anthropic.mjs` en vez de a Claude, y a `fake-openai.mjs` en vez de a OpenAI. Para una oferta de `back/test/fixtures/job-posting/` contesta lo que dice su `replies.json`, y una con `hold-<id>` queda esperando hasta que el test la suelta. Con un stack ya levantado se saltean, porque reemplazan y borran la configuración del LLM de la cuenta. Con `E2E_API_URL` corren, y se niegan si `E2E_ANTHROPIC_API_URL`, el `ANTHROPIC_API_URL` con el que se levantó el back, no es el del proveedor falso, o si no lo son `E2E_OPENAI_AUTH_URL` y `E2E_OPENAI_API_URL`: así ninguno llama a Claude ni a OpenAI de verdad.
- `fake-openai.mjs` tiene además la página donde se entra con ChatGPT, que abre el navegador: publica el puerto 4011 (`E2E_OPENAI_PORT` lo cambia). El recorrido que pasa por ella lo declara con `test.use({ allowedOrigin: OPENAI_URL })`; en los demás, un pedido fuera de la app sigue siendo una falla. Con `llm.openAi(…)` el test hace vencer las sesiones o agota el plan.
- El texto del PDF exportado (`tests/cv-pdf-text.spec.ts`) también necesita `npm run stack`: lo leen pdftotext y pdfminer.six, en el contenedor `text-extractors`.
- `npm run report` abre el último reporte: cada test con su captura, su video y su traza.
- `npm run check`: formato y tipos de este proyecto.

## Qué se prueba en cada corrida

Cada test corre en cuatro proyectos: los dos tamaños del MVP (`notebook`, 1280 × 800, y `desktop`, 1440 × 900) por los dos modos (`dark` y `light`). El modo llega por la cookie `theme`, como si el usuario lo hubiera elegido antes.

En todos los tests, sin escribir nada (fixture automática de `fixtures.ts`):

- **Consola:** falla si hubo un error en la consola o una excepción sin atrapar.
- **Privacidad:** falla si el navegador pidió algo a un host que no es el de la app. El pedido se corta antes de salir.

En cada pantalla recorrida, llamando a `expectScreenOk(page)`:

- Sin scroll horizontal, ni en la página ni en un contenedor.
- Sin fallas de accesibilidad graves según axe (impacto `serious` o `critical`).

Captura y video de cada test se guardan siempre, pase o falle, para usarlos como evidencia en el PR. La traza, en local siempre y en la CI solo de los tests que fallan: los artefactos de un repo privado en plan Free comparten 500 MB. En la CI todo eso sale en el reporte HTML, que se sube como artefacto `e2e-report-attempt-<n>` de la corrida y dura 7 días: se descarga desde el resumen de la corrida en GitHub Actions, se descomprime y se abre con `npx playwright show-report <carpeta>`. Una traza se abre con `npx playwright show-trace <archivo>.zip` o en [trace.playwright.dev](https://trace.playwright.dev/).

## Cómo sumar un recorrido

Cada ticket con pantalla suma o amplía su recorrido.

- **Dónde:** un archivo por área de la app en `tests/`, con el nombre en inglés del glosario: `tests/base-cv.spec.ts`, `tests/job-posting.spec.ts`. Lo que es de toda la app (sidebar, topbar, modo) va en `tests/shell.spec.ts`.
- **Cómo se nombra:** un `test.describe` con el nombre del área y cada `test` con lo que hace el usuario, en español: `test('carga el CV base desde un PDF', …)`.
- **Qué importa:** `test`, `expect` y `expectScreenOk` salen de `../fixtures`, nunca de `@playwright/test`, para que corran los chequeos automáticos y el test reciba su modo.
- **Cómo se busca un elemento:** por rol y nombre accesible (`getByRole('button', { name: 'Nueva oferta' })`), como lo encuentra un lector de pantalla. Sin `data-testid` mientras alcance con el rol.
- **En cada pantalla nueva o estado nuevo** (vacío, error, cargando), `await expectScreenOk(page)`.
- **Base limpia:** cada test arranca con un navegador nuevo, sin cookies ni almacenamiento, y no depende de lo que haya hecho otro: los tests corren en paralelo y en cualquier orden. Lo que necesita (un CV base, una oferta) lo crea el propio test, por la interfaz o por la API, con un nombre único, y busca solo lo suyo; nunca cuenta los elementos de una lista ni da por vacía una pantalla que otro test puede llenar. Si un recorrido necesita la base vacía, lo plantea su ticket. `npm run stack` arranca siempre sin volúmenes previos.
- **Limpieza:** al terminar cada test, `fixtures.ts` borra por la API los CVs base y las ofertas que ese test abrió en el navegador. Lo que se crea sin abrirlo se anota en la fixture `created` (`created.add('base-cvs/<id>')`). Con `E2E_BASE_URL` hace falta también `E2E_API_URL`: sin ella no se borra nada.
- **Esperar a las listas:** `page.goto` vuelve con el skeleton todavía en pantalla. Antes de revisar una pantalla con una lista, `await expectLoaded(page)`.
- **Sin esperas fijas** (`waitForTimeout`): esperar con `expect(...)`, que reintenta hasta que se cumple.
