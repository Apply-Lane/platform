'use client';

import { useEffect, useState, type ReactNode } from 'react';
import { Button } from '@/ui/button';
import { CHATGPT_LOGIN_PATH } from './chatgpt-login';

/** Un formulario que sale de la app: anda también antes de hidratar. */
export function ChatGptLoginButton({
  children = 'Continuar con ChatGPT',
  variant,
  newAccount = false,
}: {
  children?: ReactNode;
  variant: 'primary' | 'secondary';
  newAccount?: boolean;
}) {
  const [leaving, setLeaving] = useState(false);
  // Con «Atrás», el navegador puede mostrar la página como había quedado.
  useEffect(() => {
    const onPageShow = () => setLeaving(false);
    window.addEventListener('pageshow', onPageShow);
    return () => window.removeEventListener('pageshow', onPageShow);
  }, []);

  return (
    <form
      method="post"
      action={CHATGPT_LOGIN_PATH}
      className="flex"
      onSubmit={(event) => (leaving ? event.preventDefault() : setLeaving(true))}
    >
      {newAccount && <input type="hidden" name="newAccount" value="true" />}
      <Button type="submit" variant={variant} busy={leaving}>
        {leaving ? 'Abriendo ChatGPT' : children}
      </Button>
    </form>
  );
}
