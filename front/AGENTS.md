<!-- BEGIN:nextjs-agent-rules -->

## This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->

# front/: cómo se leen y se cambian datos

**El navegador nunca llama al back.** Lee y escribe a través del servidor de Next, que habla con `backend` por la red interna de Compose. Todo lo de abajo sale de esa regla.

Guías, para leer solo cuando toca:

- [Formularios y archivos](../docs/guias/formularios-y-archivos.md): antes de hacer un formulario o una acción, o de subir o bajar un archivo.
- [Guardado automático](../docs/guias/guardado-automatico.md): antes de tocar cómo guarda o previsualiza el editor de CV.
- [Sumar una sección al CV](../docs/guias/secciones-del-cv.md): antes de hacer editable una sección del CV.

## Dónde va cada cosa

```text
app/<ruta>/
├── page.tsx         servidor: lee y arma la pantalla
├── loading.tsx      skeleton, solo si el de app/loading.tsx no calca el layout
└── route.ts         solo para bajar archivos, lo del editor (vista previa, guardado y exportación), lo que espera al LLM y el inicio de sesión de ChatGPT
src/<área>/          una por área, con el nombre en inglés de su entidad: base-cv, job-posting,
│                    application, cv-version, account, llm
├── load.ts          lecturas: load*() = read(serverApi().GET(...))
├── actions.ts       'use server': las acciones del área
└── *.tsx            componentes del área con datos
src/cv-editor/       el editor de un CV: documento, guardado, secciones y vista previa
src/ui/              componentes sin datos: de src/api importan solo tipos
src/api/             el contrato con el back
```

## Reglas

- **Servidor por defecto.** `'use client'` va en el componente más chico que necesita estado, eventos o APIs del navegador, y recibe los datos por props. De `@/api/client`, `@/api/server` y `@/config` importa solo tipos; lo verifican `apply-lane/client-boundary` y `server-only`.
- **Leer**: `await loadX()` en `page.tsx`, con `export const dynamic = 'force-dynamic'`, porque `next build` no tiene back. Si falla se ve `app/error.tsx`; con un 404, `app/not-found.tsx`.
- **Carga**: skeleton dentro del shell, nunca spinner. Una parte que tarda más que el resto va en `<Suspense>` con `Skeleton`.
- **Cambiar datos**: con una acción que devuelve `toResult(serverApi().POST(...))` y llama a `refresh()` si salió bien. No hay caché que invalidar. Una acción es un `POST` que cualquiera puede mandar: toma del `FormData` solo los campos que espera. Hay tres excepciones, con un `route.ts`: el [guardado automático](../docs/guias/guardado-automatico.md) del editor, lo que espera al LLM y el inicio de sesión de ChatGPT, que sigue en otro sitio (más abajo).
- **Validar** lo hace el back; los errores vuelven por campo.
- **Acciones que usan el LLM**: el botón va con `LlmButton` (`src/llm/llm-button.tsx`), que sin configurar queda deshabilitado con el link a Cuenta › LLM. Si se puede leer sin botón, alcanza con `LlmNotConfigured`. La página le pasa `configured` con `loadLlmSettings()`.
- **Si falla por el plan de ChatGPT** (sesión vencida, sin cuota), al lado del error va `PlanFixLink` (`src/llm/plan-fix-link.tsx`) con el `code`: abre donde se resuelve en otra pestaña, para no perder lo que no se guardó.
- **Esperar al LLM sin trabar la pantalla**: un `route.ts`, no una acción. Next despacha las acciones de a una, y guardar esperaría al LLM. Empieza con `rejectForeignRequest` (`src/api/request-guard.ts`), corta el pedido al back con `cancelledBy(request.signal)`, se la pasa también a `toResult` para no registrar el corte como falla, y responde un `ActionResult`. El ejemplo es `app/job-postings/extraction/route.ts`.
- **Entrar con ChatGPT**: `app/account/llm/chatgpt/login/` sale hacia OpenAI y `app/auth/chatgpt/callback/` recibe la vuelta. **La ruta del callback no se puede mover**: OpenAI la deja fija para cada instalación (ADR-0008, actualización del 2026-12-24). Lo que trae su URL va solo al back, y de ahí se sigue siempre en `http://localhost`, con el mismo puerto.
- **Secretos en un formulario** (la API key): el botón de enviar queda deshabilitado hasta hidratar, y ninguna acción devuelve el valor. `next.config.ts` apaga el log de las acciones, que en desarrollo imprime sus argumentos.
- **Formularios**: `useActionForm` con `onSubmit`. `<form action>` vacía lo tipeado aunque la acción falle.
- **Rutas**: en inglés e iguales al recurso del back: `/job-postings` lee `/api/job-postings`. Crear es `/<recurso>/new`.
- **Diálogos y menús**: `FormDialog` (con campos), `ConfirmDialog` (algo que no se deshace) y `useMenu` (`src/ui/`). Si el diálogo envía algo, va con `useDialogForm`: `docs/guias/formularios-y-archivos.md`. Si la acción saca de la pantalla lo que tenía el foco, el foco va a lo que queda en su lugar, como en `src/base-cv/base-cv-list.tsx`.
- **Volver con «Atrás»**: Next muestra la página como se cargó. Lo que cambia una acción ya llega con `refresh()`, pero el guardado del editor no es una acción: una página que muestre datos de un CV pone `<RefreshAfterEdits loadedAt={requestedAt()} />` (`src/cv-editor/refresh-after-edits.tsx`), con `requestedAt()` antes de leer.
- **Título de la pestaña**: `metadata` con «<pantalla> · Apply Lane». Si la página es de un recurso, `generateMetadata` con su nombre, y `loadX()` va con `cache()` para leerlo una sola vez.
- **Quién puede abrir la app**: `proxy.ts` atiende solo a `localhost`, y `next.config.ts` no deja mostrarla adentro de otro sitio.
- **Fechas**: un instante va con `<LocalDate>`, un día (`YYYY-MM-DD`) con `<CalendarDate>` y un mes (`YYYY-MM`) con `<CalendarMonth>` (`src/ui/local-date.tsx`). Con `<LocalDate>`, un día sale como el anterior. El lint no ve `toLocaleString`, que en el servidor sale en UTC: tampoco se usa.
- **Anchos**: dentro de `main`, el layout responde al ancho del contenido (`@min-[640px]:`), porque la sidebar lo cambia sin cambiar la ventana. Las superficies usan `card` y los títulos, `PageHeader`. Una pantalla nueva se suma a `e2e/tests/responsive.spec.ts`.

## Sumar una pantalla

1. **Endpoint** en el back, con `npm run api:sync` (`back/AGENTS.md`, «Agregar un endpoint»).
2. **Lectura**: `loadX()` en `src/<área>/load.ts`.
3. **Página**: `app/<ruta>/page.tsx`, y su `loading.tsx` si el skeleton genérico no calca el layout.
4. **Acción** en `src/<área>/actions.ts` y **formulario** en `src/<área>/`, como el de `src/forms/use-action-form.test.tsx`.
5. **Tests** del componente con una acción falsa que devuelve un `ActionResult`. El pedido al back lo cubre el chequeo de tipos.
6. **Evidencia** visual en el PR (`docs/product/tickets/README.md`).

Terminado cuando `npm run check` y `npm run build` pasan en `front/`.
