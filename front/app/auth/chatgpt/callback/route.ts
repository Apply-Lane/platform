import { serverApi, toResult } from '@/api/server';
import { leaveTo, loginResultUrl } from '@/llm/chatgpt-login';

export const dynamic = 'force-dynamic';

/**
 * Acá vuelve el navegador desde OpenAI, que deja fija esta ruta con el primer inicio de sesión: no se puede mover. Llega
 * desde otro sitio, así que el back se fía solo del `state`.
 */
export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  const value = (name: string) => searchParams.get(name) ?? undefined;
  const result = await toResult(
    serverApi().POST('/api/llm/chatgpt/login/callback', {
      body: {
        code: value('code'),
        state: value('state'),
        clientId: value('client_id'),
        iss: value('iss'),
        error: value('error'),
      },
    }),
  );
  if (!result.ok) return leaveTo(loginResultUrl('unavailable'));
  const { outcome, origin } = result.data;
  return leaveTo(loginResultUrl(outcome, origin ?? undefined));
}
