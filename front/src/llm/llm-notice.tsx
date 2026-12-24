'use client';

import { useEffect, useRef } from 'react';
import type { ChatGptDisconnected } from '@/api/client';
import type { LoginResult } from './chatgpt-login';

export interface Notice {
  text: string;
  isError?: boolean;
}

const LOGIN_NOTICES: Record<Exclude<LoginResult, 'connected'>, Notice> = {
  cancelled: { text: 'No se conectó ChatGPT: el inicio de sesión se canceló. Podés volver a intentar cuando quieras.' },
  plan_not_shared: {
    text: 'Entraste, pero sin darle permiso a Apply Lane para usar tu plan. Volvé a intentar y aceptá ese permiso.',
    isError: true,
  },
  other_account: {
    text: 'Entraste con una cuenta de ChatGPT distinta de la que habías conectado. Volvé a intentar con la misma, o tocá «Usar otra cuenta de ChatGPT».',
    isError: true,
  },
  expired: {
    text: 'Ese inicio de sesión ya no sirve: venció, se canceló o se empezó otro. Volvé a intentar.',
    isError: true,
  },
  unavailable: {
    text: 'No pudimos terminar de conectar ChatGPT porque el servicio no respondió. Probá de nuevo en unos minutos.',
    isError: true,
  },
  failed: { text: 'No pudimos conectar ChatGPT: el inicio de sesión no es válido. Volvé a intentar.', isError: true },
  not_started: {
    text: 'No pudimos abrir el inicio de sesión de ChatGPT. Probá de nuevo en unos segundos.',
    isError: true,
  },
};

export function connectedNotice({ hasModel, isUsable }: { hasModel: boolean; isUsable: boolean }): Notice {
  if (!isUsable) return { text: 'Entraste a ChatGPT, pero todavía no se puede usar tu plan.', isError: true };
  return { text: hasModel ? 'ChatGPT quedó conectado.' : 'ChatGPT quedó conectado. Elegí un modelo y guardalo.' };
}

/** Lo que llega en `?login=` lo puede escribir cualquiera: algo que no se conoce no dice nada. */
export function failedLoginNotice(result: string | undefined): Notice | undefined {
  return result && Object.hasOwn(LOGIN_NOTICES, result) ? LOGIN_NOTICES[result as 'failed'] : undefined;
}

export const expiredNotice = (): Notice => ({
  text: 'Se cortó la conexión con ChatGPT: la sesión venció. Volvé a conectar tu cuenta para seguir.',
  isError: true,
});

const NOT_REVOKED =
  'OpenAI no confirmó la baja: para terminarla, entrá a ChatGPT y quitá Apply Lane desde los ajustes de tu cuenta.';

export function disconnectNotice({ revoked }: ChatGptDisconnected): Notice {
  const text = 'Desconectaste ChatGPT de esta máquina.';
  return revoked ? { text } : { text: `${text} ${NOT_REVOKED}`, isError: true };
}

/** Al reemplazar ChatGPT por una API key. */
export const notRevokedNotice: Notice = {
  text: `Apply Lane ya no usa tu plan de ChatGPT. ${NOT_REVOKED}`,
  isError: true,
};

/** Lo que pasó afuera de un formulario. Toma el foco: lo que se había tocado ya no está en la pantalla. */
export function LlmNotice({ notice }: { notice: Notice }) {
  const element = useRef<HTMLParagraphElement>(null);
  useEffect(() => element.current?.focus(), [notice]);
  return (
    <p
      ref={element}
      tabIndex={-1}
      className={`rounded-r12 border border-border-primary bg-surface-secondary px-200 py-100 body-6 text-pretty focus-ring ${notice.isError ? 'text-text-error' : 'text-text-primary'}`}
    >
      {notice.text}
    </p>
  );
}
