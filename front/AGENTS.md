<!-- BEGIN:nextjs-agent-rules -->

## This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->

# front/: cómo se leen y se cambian datos

**El navegador nunca llama al back.** Lee y escribe a través del servidor de Next, que habla con `backend` por la red interna de Compose. Todo lo de abajo sale de esa regla.

## Dónde va cada cosa

```text
app/<ruta>/
├── page.tsx         servidor: lee y arma la pantalla
├── loading.tsx      skeleton, solo si el de app/loading.tsx no calca el layout
└── route.ts         solo para bajar archivos y la vista previa del editor (ver «Guardado automático»)
src/<área>/          una por área, con el nombre en inglés de su entidad del glosario,
│                    como los módulos del back: base-cv, job-posting, application, cv-version, account
├── load.ts          lecturas: load*() = read(serverApi().GET(...))
├── actions.ts       'use server': las acciones del área
└── *.tsx            componentes del área con datos (los formularios, 'use client')
src/ui/              componentes sin datos: de src/api importan solo tipos
src/api/             el contrato con el back: client.ts (tipos), server.ts (serverApi, read,
                     toResult, relayDownload), problem.ts (describeError), result.ts (ActionResult)
src/forms/           useActionForm
src/files/           useDownload y el tope de las subidas
```

`src/account-summary.tsx` y `loadLocalAccount` (en `src/api/client.ts`) son anteriores a esta convención: pasan a `src/account/` cuando un ticket toque Cuenta.

## Servidor o cliente

- Por defecto, **servidor**: páginas, lecturas y componentes que solo muestran.
- **`'use client'`** va en el componente más chico que necesita estado, eventos o APIs del navegador: un formulario, un botón que baja un archivo. Recibe los datos por props (serializables) y las acciones importadas de `actions.ts`.
- La regla `apply-lane/client-boundary` (`eslint/client-boundary.js`) marca un archivo `'use client'` que importa `@/api/client`, `@/api/server`, `@/config` u `openapi-fetch` (salvo `import type`) o que lee `process.env`. Lo indirecto lo corta el build: `@/api/client`, `@/api/server` y `@/config` importan `server-only`, y `openapi-fetch` solo se importa desde `@/api/client`.

## Leer

- `page.tsx` es `async` y hace `const x = await loadX()`. `loadX` está en `src/<área>/load.ts` y es `read(serverApi().GET(...))`. `serverApi` pide sin caché, así que cada visita lee del back.
- La página lleva `export const dynamic = 'force-dynamic'`, como `app/cuenta/page.tsx`: `next build` no tiene back.
- **Mientras carga**, se ve `app/loading.tsx`: skeleton dentro del shell, nunca spinner. Una pantalla con otro layout tiene su `loading.tsx` hecho con `Skeleton`. Una parte que tarda más que el resto va en `<Suspense fallback={...}>` con `Skeleton`.
- **Si falla**, `read` tira y se ve `app/error.tsx`, que ofrece reintentar. Si el back responde 404, se ve `app/not-found.tsx`.

## Cambiar datos

Una sola vía: una **acción** en `src/<área>/actions.ts` que devuelve un `ActionResult`.

```ts
'use server';

import { refresh } from 'next/cache';
import { serverApi, toResult } from '@/api/server';

export async function createBaseCv(form: FormData) {
  const result = await toResult(serverApi().POST('/api/base-cvs', { body: { name: String(form.get('name') ?? '') } }));
  if (result.ok) refresh();
  return result;
}
```

- `toResult` nunca tira. Devuelve `{ ok: true, data }` o `{ ok: false, error }`, con el texto general, uno por campo y el `code` del back.
- **Refrescar**: `refresh()` después de salir bien vuelve a renderizar la ruta en la misma respuesta. No hay caché de datos que invalidar, así que no hacen falta `revalidatePath`, `revalidateTag` ni `updateTag`.
- **Ir a otra pantalla**: `redirect()` al final de la acción. Tira un error de Next, que `useActionForm` deja pasar.
- **Validar** lo hace el back (ADR-0005): la acción manda lo que llegó y los errores vuelven por campo.
- Una acción es un `POST` que cualquiera puede mandar: toma del `FormData` solo los campos que espera.
- Next despacha las acciones de a una por cliente. Por eso no se usan para leer ni se lanzan en paralelo.

## Formularios

`useActionForm` en un componente `'use client'`. La referencia completa es el formulario de ejemplo de `src/forms/use-action-form.test.tsx`.

```tsx
const form = useActionForm(createBaseCv, { onSuccess: (cv) => router.push(`/cvs-base/${cv.id}`) });

<form onSubmit={form.onSubmit} noValidate>
  <label htmlFor="name">Nombre del CV base</label>
  <input id="name" {...form.field('name')} />
  <InlineError {...form.fieldError('name')} />
  <InlineError>{form.error?.message}</InlineError>
  <Button type="submit" disabled={form.pending}>Crear CV base</Button>
</form>
```

- El `name` de cada control es el nombre del campo en la API (`name`, `items.0.title`), así su error cae en su campo.
- El envío va por `onSubmit`, nunca por `<form action>`: React 19 vacía el formulario al terminar la acción, aunque falle.
- Lo tipeado queda después de enviar. Para vaciar el formulario después de guardar, la pantalla le cambia la `key` en `onSuccess`.
- Lo que se pierde: con `<form action>`, Next encola un envío hecho antes de hidratar. Con `onSubmit`, un Enter antes de hidratar hace el envío nativo del navegador: un `GET` a la misma URL con los campos en la query. La ventana dura hasta que carga el JS de la página, pero en este producto los campos son datos personales: la pantalla que lo necesite deja el botón de enviar deshabilitado hasta hidratar.

## Guardado automático (T04)

**Decisión de P12, a revisar en T04.** El editor manda muchos cambios chicos.

- **Guardar** es una acción, como cualquier cambio: manda el documento entero con la `revision` que leyó y devuelve la nueva con los avisos (ADR-0005, decisión 9 y actualización del 2026-11-23). Sin `refresh()`: el editor ya tiene el documento, y volver a renderizar la ruta pediría el CV entero en cada guardado.
- **Cuándo**: el cliente espera una pausa al tipear (del orden de un segundo; el valor lo ajusta T04) y tiene como mucho un guardado en vuelo. Si hubo cambios mientras viajaba, al volver manda el documento más reciente, una sola vez. Next despacha las acciones de a una: un guardado por tecla haría una cola de guardados viejos y demoraría las demás acciones de la pantalla.
- **Errores**: con `error.code === 'conflict'` deja de guardar y avisa que el CV cambió en otra pestaña. Con cualquier otro, el indicador muestra `error.message` y se reintenta.
- **Vista previa**: no espera al guardado ni va por una acción. En cada cambio, un route handler (`POST`, con el documento sin guardar) le pide el cuerpo del papel al back y cancela el pedido anterior. Así se cumple el ADR-0007 (decisión 7): la vista previa cambia con cada cambio, reemplazando solo el cuerpo y sin Chromium. Por una acción, cada actualización esperaría al guardado en vuelo.
- Descartado: guardar por un route handler, que no tiene cola. Sería una segunda vía para cambiar datos, sin el chequeo de origen que Next hace en las acciones, y la cola ya no molesta si el cliente junta los cambios.
- Descartado: que el guardado devuelva el cuerpo renderizado. Es un pedido menos, pero ata la vista previa al ritmo del guardado y a sus errores.

## Archivos

- **Subir**: el archivo va en el formulario, `<input type="file" {...form.field('file')} />`. La acción se lo reenvía al back como multipart, con el `FormData` como `body` de `serverApi().POST(...)`. `useActionForm` no manda un formulario cuyos archivos juntos pesen más de `MAX_UPLOAD_BYTES` (`src/files/upload.ts`), y el campo del archivo que hace pasar el tope lo dice. `next.config.ts` fija con ese valor el tope del cuerpo de las acciones. El valor es una **hipótesis** hasta S8 (#14), y el back aplica después sus propios límites.
- **Bajar**: un `route.ts` con `GET` que responde `relayDownload(serverApi().GET(..., { parseAs: 'stream' }))`. En el navegador, `useDownload()` con la URL de ese route handler: estado mientras baja, error inline y un solo pedido por doble clic.
- Un route handler no tiene el chequeo de origen (CSRF) que Next hace en las acciones. Si uno tiene que cambiar algo además de bajar el archivo, ese ticket lo resuelve.

## Fechas

Toda fecha visible va con `<LocalDate value={iso} />` (`src/ui/local-date.tsx`), en la zona horaria del usuario y en español. El lint marca `Intl.DateTimeFormat`, `toLocaleDateString` y `toLocaleTimeString` fuera de `LocalDate`. No ve `toLocaleString` (también lo tiene un número), que con una fecha en el servidor repite el error de B01 (sale en UTC): tampoco se usa.

## Sumar una pantalla con lectura y acción

1. **Endpoint**: en el back, con `npm run api:sync` (`back/AGENTS.md`, «Agregar un endpoint»).
2. **Lectura**: `loadX()` en `src/<área>/load.ts`.
3. **Página**: `app/<ruta>/page.tsx` con `dynamic = 'force-dynamic'`, que lee con `await loadX()` y pasa los datos por props. Su `loading.tsx`, si el skeleton genérico no calca el layout.
4. **Acción**: en `src/<área>/actions.ts`, con `toResult` y `refresh()`.
5. **Formulario**: componente `'use client'` en `src/<área>/` con `useActionForm`, como el de ejemplo.
6. **Tests**: el componente con una acción falsa que devuelve un `ActionResult`, como `src/forms/use-action-form.test.tsx`. El pedido al back lo cubre el chequeo de tipos de `openapi-fetch`.
7. **Evidencia** visual en el PR (`docs/product/tickets/README.md`).

Terminado cuando `npm run check` y `npm run build` pasan en `front/`.

## Lo de Next 16 que afecta esta convención

Sale de `node_modules/next/dist/docs/`:

- **`refresh()`** de `next/cache` es nueva y solo funciona en acciones. `revalidateTag` ahora pide un perfil y no actualiza en la misma respuesta; `updateTag` es la nueva para ver lo que uno acaba de escribir. Acá no hay caché, así que alcanza con `refresh()`.
- **Despacho de a una acción por cliente.** Es lo que decide el guardado automático y la vista previa.
- **`error.tsx` recibe `retry`**, estable desde 16.3, que vuelve a pedir los datos. `reset` solo vuelve a renderizar. Para que una parte falle sin tirar la página, está `catchError` de `next/error`.
- **El cuerpo de una acción tiene tope**: 1 MB si no se configura `experimental.serverActions.bodySizeLimit`, y cuenta lo que agrega multipart.
- **Una acción que llama a `redirect()`** rechaza su promesa en el cliente con un error de Next (lo dice el código de Next, `router-reducer/reducers/server-action-reducer.js`). Por eso `useActionForm` lo relanza con `unstable_rethrow`.
- **`dynamic = 'force-dynamic'`** existe mientras no se active Cache Components (`cacheComponents`), que lo elimina.
- `cookies()`, `headers()`, `params` y `searchParams` son solo asincrónicos.
