import type { ChatGptLoginOutcome } from '@/api/client';
import { LLM_SETTINGS_PATH } from './provider';

export const CHATGPT_LOGIN_PATH = `${LLM_SETTINGS_PATH}/chatgpt/login`;

/** Cómo terminó el inicio de sesión. `not_started`: no se llegó a salir hacia ChatGPT. */
export type LoginResult = ChatGptLoginOutcome | 'not_started';

/** La pantalla, con cómo terminó. Sin `origin`, en la misma dirección. */
export const loginResultUrl = (result: LoginResult, origin = '') => `${origin}${LLM_SETTINGS_PATH}?login=${result}`;

/** 303: el navegador sigue con un GET. Lo que traía la URL no queda en la caché ni viaja como `Referer`. */
export function leaveTo(location: string): Response {
  return new Response(null, {
    status: 303,
    headers: { location, 'cache-control': 'no-store', 'referrer-policy': 'no-referrer' },
  });
}
