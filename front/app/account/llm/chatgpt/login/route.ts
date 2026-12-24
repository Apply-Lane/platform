import { isForeignRequest, rejectForeign } from '@/api/request-guard';
import { serverApi, toResult } from '@/api/server';
import { leaveTo, loginResultPath } from '@/llm/chatgpt-login';

export const dynamic = 'force-dynamic';

/** Lo envía un formulario y no una acción: sigue en otro sitio, y la URL de OpenAI no pasa por el código de la página. */
export async function POST(request: Request) {
  if (isForeignRequest(request)) return rejectForeign();

  const form = await request.formData();
  const result = await toResult(
    serverApi().POST('/api/llm/chatgpt/login', {
      // El `Host`: detrás de Docker, `request.url` tiene la dirección de adentro.
      body: { origin: `http://${request.headers.get('host')}`, newAccount: form.get('newAccount') === 'true' },
    }),
  );
  return leaveTo(result.ok ? result.data.authorizationUrl : loginResultPath('not_started'));
}
