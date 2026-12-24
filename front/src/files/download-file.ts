import { ApiError } from '@/api/problem';
import { failure, type ActionError } from '@/api/result';

const TIMEOUT_MS = 30_000;

/** Con `fetch` y no con un link, para saber si falló y por qué. Devuelve el error, si lo hubo. */
export async function downloadFile(url: string): Promise<ActionError | undefined> {
  try {
    const response = await fetch(url, { cache: 'no-store', signal: AbortSignal.timeout(TIMEOUT_MS) });
    if (!response.ok) {
      const body: unknown = await response.json().catch(() => undefined);
      return failure(new ApiError(response.status, body)).error;
    }
    save(await response.blob(), fileName(response.headers.get('content-disposition')));
    return undefined;
  } catch (error) {
    return failure(new TypeError('El archivo no terminó de llegar', { cause: error })).error;
  }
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
