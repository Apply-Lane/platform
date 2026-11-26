'use client';

import { useRef, useState } from 'react';
import { ApiError } from '@/api/problem';
import { failure, type ActionError } from '@/api/result';

export interface Download {
  /** Baja el archivo de `url`, un route handler de `app/`. Mientras hay una descarga en curso, no hace nada. */
  download: (url: string) => void;
  /** Hay una descarga en curso: el botón va con `disabled={pending}`. */
  pending: boolean;
  /** El error de la última descarga: `message` va en un `<InlineError>` junto al botón. */
  error: ActionError | undefined;
}

/**
 * Descarga de un archivo que pasa por el servidor de Next (el route handler
 * responde con `relayDownload`). Con `fetch` y no con un link, para mostrar el
 * estado mientras baja y el error inline si falla. El archivo se guarda con el
 * nombre que manda el servidor en `Content-Disposition`.
 */
export function useDownload(): Download {
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<ActionError>();
  const busy = useRef(false);

  async function run(url: string) {
    try {
      const response = await fetch(url, { cache: 'no-store' });
      if (!response.ok) {
        const body: unknown = await response.json().catch(() => undefined);
        setError(failure(new ApiError(response.status, body)).error);
        return;
      }
      save(await response.blob(), fileName(response.headers.get('content-disposition')));
    } catch (thrown) {
      setError(failure(thrown).error);
    } finally {
      busy.current = false;
      setPending(false);
    }
  }

  function download(url: string) {
    if (busy.current) return;
    busy.current = true;
    setPending(true);
    setError(undefined);
    void run(url);
  }

  return { download, pending, error };
}

/** El nombre según `Content-Disposition`: `filename*` (UTF-8, con tildes) y si no, `filename`. */
function fileName(disposition: string | null): string {
  const encoded = disposition?.match(/filename\*=UTF-8''([^;]+)/i)?.[1];
  if (encoded) {
    try {
      return decodeURIComponent(encoded);
    } catch {
      // Mal codificado: queda `filename`.
    }
  }
  return disposition?.match(/filename="([^"]+)"/i)?.[1] ?? 'descarga';
}

function save(blob: Blob, name: string) {
  const href = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = href;
  link.download = name;
  link.click();
  // El navegador lee el blob después del clic, así que se libera más tarde.
  setTimeout(() => URL.revokeObjectURL(href), 60_000);
}
