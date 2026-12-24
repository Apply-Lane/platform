'use client';

import { useRouter } from 'next/navigation';
import { useEffect, type ReactNode } from 'react';
import type { ChatGptDisconnected, ChatGptStatus, LlmCheck, LlmSettings, SavedLlmSettings } from '@/api/client';
import type { FormAction } from '@/api/result';
import { useActionForm } from '@/forms/use-action-form';
import { Button } from '@/ui/button';
import { InlineError } from '@/ui/inline-error';
import { ChatGptLoginButton } from './chatgpt-login-button';
import { ChatGptModelForm } from './chatgpt-model-form';
import { DisconnectChatGpt } from './disconnect-chatgpt';

const REFRESH_MS = 3000;
const paragraph = 'body-6 max-w-[640px] text-pretty text-text-tertiary';

export interface ChatGptActions {
  check: FormAction<LlmCheck>;
  save: FormAction<SavedLlmSettings>;
  cancelLogin: FormAction<unknown>;
  disconnect: FormAction<ChatGptDisconnected>;
}

/** La cuenta de ChatGPT: entrar, esperar la vuelta y elegir el modelo. */
export function ChatGptCard({
  settings,
  chatGpt,
  variant,
  actions,
  onSaved,
  onDisconnected,
  onCancelled,
}: {
  settings: LlmSettings | null;
  chatGpt: ChatGptStatus;
  variant: 'primary' | 'secondary';
  actions: ChatGptActions;
  onSaved: () => void;
  onDisconnected: (result: ChatGptDisconnected) => void;
  onCancelled: () => void;
}) {
  const inUse = settings?.credentialType === 'chatgpt_plan';
  const usesKey = settings?.credentialType === 'api_key';

  if (chatGpt.waiting)
    return <WaitingForLogin variant={variant} cancelAction={actions.cancelLogin} onCancelled={onCancelled} />;

  if (chatGpt.connected) {
    return (
      <Card
        title={inUse ? 'Cambiar el modelo' : 'Elegir el modelo de ChatGPT'}
        description={
          !inUse && (
            <p className={paragraph}>
              Tu cuenta está conectada. Apply Lane empieza a usar tu plan cuando guardás un modelo.
              {usesKey && ' Hasta entonces sigue con Claude; al guardar, la API key se borra.'}
            </p>
          )
        }
      >
        <ChatGptModelForm
          current={inUse ? settings.model : null}
          chatGpt={chatGpt}
          variant={variant}
          checkAction={actions.check}
          saveAction={actions.save}
          onSaved={onSaved}
        />
        {!inUse && (
          <div>
            <DisconnectChatGpt action={actions.disconnect} onDisconnected={onDisconnected} />
          </div>
        )}
      </Card>
    );
  }

  // Si se venció la sesión en uso, volver a entrar está en la configuración guardada.
  if (inUse) return null;

  return (
    <Card
      title="Usar tu plan de ChatGPT"
      description={
        <p className={paragraph}>
          Entrás con tu cuenta de ChatGPT, sin API key. Necesitás un plan Plus o Pro: lo que pide Apply Lane cuenta para
          el límite de uso de ese plan.
          {usesKey && ' La API key de Claude se sigue usando hasta que elijas un modelo de ChatGPT.'}
        </p>
      }
    >
      <div className="flex flex-wrap gap-100">
        <ChatGptLoginButton variant={variant} />
        {chatGpt.registered && (
          <ChatGptLoginButton variant="secondary" newAccount>
            Usar otra cuenta de ChatGPT
          </ChatGptLoginButton>
        )}
      </div>
    </Card>
  );
}

/** Se ve al volver con «Atrás», o en otra pestaña. */
function WaitingForLogin({
  variant,
  cancelAction,
  onCancelled,
}: {
  variant: 'primary' | 'secondary';
  cancelAction: FormAction<unknown>;
  onCancelled: () => void;
}) {
  const router = useRouter();
  const cancel = useActionForm(cancelAction, { onSuccess: onCancelled });
  useEffect(() => {
    const timer = setInterval(() => {
      if (document.visibilityState === 'visible') router.refresh();
    }, REFRESH_MS);
    return () => clearInterval(timer);
  }, [router]);

  return (
    <Card
      title="Conectar ChatGPT"
      description={
        <p role="status" className={paragraph}>
          Esperando que termines de entrar en la página de ChatGPT. Al volver, esta pantalla se actualiza sola.
        </p>
      }
    >
      <div className="flex flex-wrap items-center gap-100">
        <ChatGptLoginButton variant={variant}>Volver a abrir ChatGPT</ChatGptLoginButton>
        <form onSubmit={cancel.onSubmit} className="flex">
          <Button type="submit" variant="secondary" busy={cancel.pending}>
            {cancel.pending ? 'Cancelando' : 'Cancelar'}
          </Button>
        </form>
        <InlineError>{cancel.error?.message}</InlineError>
      </div>
    </Card>
  );
}

function Card({ title, description, children }: { title: string; description: ReactNode; children: ReactNode }) {
  return (
    <section aria-labelledby="chatgpt" className="flex flex-col gap-200 card">
      <div className="flex flex-col gap-25">
        <h2 id="chatgpt" className="title-2 text-text-primary">
          {title}
        </h2>
        {description}
      </div>
      {children}
    </section>
  );
}
