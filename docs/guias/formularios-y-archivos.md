# Formularios y archivos en el front

Para hacer un formulario, o subir o bajar un archivo. Las reglas cortas están en [`front/AGENTS.md`](../../front/AGENTS.md).

## Cambiar datos

Una sola vía: una **acción** en `src/<área>/actions.ts` que devuelve un `ActionResult`.

```ts
'use server';

import { refresh } from 'next/cache';
import type { Language } from '@/api/client';
import { serverApi, toResult } from '@/api/server';
import { field } from '@/forms/form-data';

export async function createBaseCv(form: FormData) {
  const result = await toResult(
    serverApi().POST('/api/base-cvs', {
      body: { name: field(form, 'name'), language: field(form, 'language') as Language },
    }),
  );
  if (result.ok) refresh();
  return result;
}
```

- `toResult` nunca tira. Devuelve `{ ok: true, data }` o `{ ok: false, error }`, con el texto general, uno por campo y el `code` del back.
- **Refrescar**: `refresh()` después de salir bien vuelve a renderizar la ruta en la misma respuesta. No hay caché de datos que invalidar, así que no hacen falta `revalidatePath`, `revalidateTag` ni `updateTag`.
- **Ir a otra pantalla**: `redirect()` al final de la acción. Tira un error de Next, que `useActionForm` deja pasar.
- **Validar** lo hace el back (ADR-0005): la acción manda lo que llegó y los errores vuelven por campo.
- Una acción es un `POST` que cualquiera puede mandar: toma del `FormData` solo los campos que espera. Las que editan (`updateJobPosting`, `updateBaseCv`) reciben en su lugar el cambio ya armado, con `changeOf` (`src/forms/change-of.ts`): qué cambió lo sabe el formulario.
- Next despacha las acciones de a una por cliente. Por eso no se usan para leer ni se lanzan en paralelo.

## Formularios

`useActionForm` en un componente `'use client'`. La referencia completa es el formulario de ejemplo de `src/forms/use-action-form.test.tsx`.

```tsx
const form = useActionForm(createBaseCv, { onSuccess: (cv) => router.push(`/base-cvs/${cv.id}`) });

<form onSubmit={form.onSubmit} noValidate>
  <label htmlFor="name">Nombre del CV base</label>
  <input id="name" {...form.field('name')} />
  <InlineError {...form.fieldError('name')} />
  <InlineError>{form.error?.message}</InlineError>
  <Button type="submit" busy={form.pending}>Crear CV base</Button>
</form>
```

- El `name` de cada control es el nombre del campo en la API (`name`, `items.0.title`), así su error cae en su campo.
- **El botón que envía** va con `busy`, no con `disabled`, que le saca el foco. El hook ignora un segundo envío. Si falla, lleva el foco al primer campo con error, salvo que ya se haya seguido en otro.
- **Si crea algo**, `unanswered` dice qué hacer cuando se pierde la respuesta: puede haberse creado, y repetirlo lo duplica. El ejemplo es `src/base-cv/create-base-cv-form.tsx`.
- **Si se puede perder lo escrito**, al lado del formulario va `<UnsavedChangesGuard>` (`src/forms/unsaved-changes-guard.tsx`), que pregunta antes de salir, cerrar o recargar. Con `saving={form.pending}`, si se está guardando espera a que termine; si se elige salir igual, carga la otra página de cero, porque la navegación de Next espera a la acción.
- **Si crea algo y se sale mientras se guarda**, cuando contesta gana la redirección a lo que se creó. No se pierde nada, y se deja así.
- **Editar** es un `PATCH` con solo lo que cambió respecto de lo que se abrió, así una pestaña vieja no revierte lo que corrigió otra. El ejemplo es `src/job-posting/edit-job-posting-form.tsx`.
- El envío va por `onSubmit`, nunca por `<form action>`: React 19 vacía el formulario al terminar la acción, aunque falle.
- Lo tipeado queda después de enviar. Para vaciar el formulario después de guardar, la pantalla le cambia la `key` en `onSuccess`.
- **En un diálogo** (`FormDialog`, `ConfirmDialog`) va `useDialogForm`, y el diálogo recibe el formulario entero en `form`. Con el pedido enviado no se cierra, ni con Escape, porque la acción se haría igual. A los 30 segundos devuelve el control: si la acción se hizo y falta la pantalla nueva, se cierra; si nadie contestó, lo dice y deja cancelar o recargar la página. No deja reintentar, porque Next encola las acciones y se haría dos veces.
- **Si antes hay que esperar algo**, va en `before`, no en la acción: mientras tanto todavía no se envió nada (`waiting`) y el diálogo se puede cancelar. Adentro de la acción, esa espera retendría las demás transiciones de React, también las de navegar. El ejemplo es `src/base-cv/base-cv-dialogs.tsx`.
- Lo que se pierde: con `<form action>`, Next encola un envío hecho antes de hidratar. Con `onSubmit`, un Enter antes de hidratar hace el envío nativo del navegador: un `GET` a la misma URL con los campos en la query. La ventana dura hasta que carga el JS de la página, pero en este producto los campos son datos personales: la pantalla que lo necesite deja el botón de enviar deshabilitado hasta hidratar.

## Archivos

- **Subir**: el archivo va en el formulario, `<input type="file" {...form.field('file')} />`. La acción se lo reenvía al back como multipart, con el `FormData` como `body` de `serverApi().POST(...)`. `useActionForm` no manda un formulario cuyos archivos juntos pesen más de `MAX_UPLOAD_BYTES` (`src/files/upload.ts`), y el campo del archivo que hace pasar el tope lo dice. `next.config.ts` fija con ese valor el tope del cuerpo de las acciones. El valor es una **hipótesis** hasta S8 (#14), y el back aplica después sus propios límites.
- **Bajar**: un `route.ts` con `GET` que responde `relayDownload(serverApi().GET(..., { parseAs: 'stream' }))`. En el navegador, `downloadFile()` (`src/files/download-file.ts`) con la URL de ese route handler. Si antes hay que crear el archivo, eso es otro pedido: `src/cv-editor/export/exporter.ts` exporta con un `POST` y después baja el PDF.
- Un route handler no tiene el chequeo de origen (CSRF) que Next hace en las acciones. El que gasta tokens del usuario o cambia algo empieza con `rejectForeignRequest` (`src/api/request-guard.ts`). La excepción es la vuelta de ChatGPT, `app/auth/chatgpt/callback/`: el navegador llega desde OpenAI, así que siempre es un pedido de otro sitio. La protege el `state`, que sale de un inicio de sesión empezado en la app y sirve una vez.

## Lo de Next 16 que afecta esta convención

Sale de `node_modules/next/dist/docs/`:

- **`refresh()`** de `next/cache` es nueva y solo funciona en acciones. `revalidateTag` ahora pide un perfil y no actualiza en la misma respuesta; `updateTag` es la nueva para ver lo que uno acaba de escribir. Acá no hay caché, así que alcanza con `refresh()`.
- **Despacho de a una acción por cliente.** Por eso el guardado automático y la vista previa no usan acciones.
- **`error.tsx` recibe `retry`**, estable desde 16.3, que vuelve a pedir los datos. `reset` solo vuelve a renderizar. Para que una parte falle sin tirar la página, está `catchError` de `next/error`.
- **El cuerpo de una acción tiene tope**: 1 MB si no se configura `experimental.serverActions.bodySizeLimit`, y cuenta lo que agrega multipart.
- **Una acción que llama a `redirect()`** rechaza su promesa en el cliente con un error de Next (lo dice el código de Next, `router-reducer/reducers/server-action-reducer.js`). Por eso `useActionForm` lo relanza con `unstable_rethrow`.
- **`dynamic = 'force-dynamic'`** existe mientras no se active Cache Components (`cacheComponents`), que lo elimina.
- `cookies()`, `headers()`, `params` y `searchParams` son solo asincrónicos.
