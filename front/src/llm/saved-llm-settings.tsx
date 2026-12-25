import type { ReactNode } from 'react';
import type { ChatGptDisconnected, LlmSettings } from '@/api/client';
import { describeError } from '@/api/problem';
import type { FormAction } from '@/api/result';
import { ButtonLink } from '@/ui/button';
import { LocalDate } from '@/ui/local-date';
import { ChatGptLoginButton } from './chatgpt-login-button';
import { DeleteLlmSettings } from './delete-llm-settings';
import { DisconnectChatGpt } from './disconnect-chatgpt';
import { CHATGPT_USAGE_URL, llmName, planFix } from './provider';

export function SavedLlmSettings({
  settings,
  deleteAction,
  onDeleted,
  disconnectAction,
  onDisconnected,
  waitingForLogin,
}: {
  settings: LlmSettings;
  deleteAction: FormAction<unknown>;
  onDeleted: () => void;
  disconnectAction: FormAction<ChatGptDisconnected>;
  onDisconnected: (result: ChatGptDisconnected) => void;
  /** Ya se está volviendo a entrar: los botones para eso están en otra tarjeta. */
  waitingForLogin: boolean;
}) {
  const { checkedAt, problem } = settings.lastCheck;
  const usesPlan = settings.credentialType === 'chatgpt_plan';
  const fix = planFix(problem?.code);
  return (
    <section aria-labelledby="saved-llm" className="flex flex-col gap-200 card">
      <h2 id="saved-llm" className="title-2 text-text-primary">
        LLM configurado
      </h2>
      <dl className="grid gap-x-300 gap-y-100 @min-[640px]:grid-cols-[max-content_1fr]">
        <Row term="Modelo">{llmName(settings)}</Row>
        {usesPlan ? (
          <Row term="Conexión">Usa tu plan de ChatGPT</Row>
        ) : (
          <Row term="API key">
            <span className="font-mono">••••{settings.apiKeyHint}</span>
          </Row>
        )}
        <Row term={fix ? 'Problema' : 'Última prueba'}>
          {problem ? (
            <span className="text-text-error">
              {!fix && (
                <>
                  La prueba del <LocalDate value={checkedAt} /> falló.{' '}
                </>
              )}
              {describeError(problem).message}
            </span>
          ) : (
            <span>
              La conexión funcionó el <LocalDate value={checkedAt} />.
            </span>
          )}
        </Row>
      </dl>
      {(fix === 'manage_usage' || fix === 'change_account') && (
        <p className="body-6 max-w-[640px] text-pretty text-text-tertiary">
          Este aviso se va cuando un pedido sale bien. Si algo cambió en tu plan, probá con «Completar datos con
          ChatGPT» en una oferta.
        </p>
      )}
      <div className="flex flex-wrap gap-100">
        {usesPlan ? (
          <>
            {fix === 'reconnect' && !waitingForLogin && (
              <ChatGptLoginButton variant="primary">Volver a conectar ChatGPT</ChatGptLoginButton>
            )}
            {(fix === 'reconnect' || fix === 'change_account') && !waitingForLogin && (
              <ChatGptLoginButton variant={fix === 'change_account' ? 'primary' : 'secondary'} newAccount>
                Usar otra cuenta de ChatGPT
              </ChatGptLoginButton>
            )}
            {(!fix || fix === 'manage_usage') && (
              <ButtonLink
                variant={fix ? 'primary' : 'secondary'}
                href={CHATGPT_USAGE_URL}
                target="_blank"
                rel="noreferrer"
              >
                Administrar uso en ChatGPT
              </ButtonLink>
            )}
            <DisconnectChatGpt action={disconnectAction} onDisconnected={onDisconnected} />
          </>
        ) : (
          <DeleteLlmSettings action={deleteAction} onDeleted={onDeleted} />
        )}
      </div>
    </section>
  );
}

function Row({ term, children }: { term: string; children: ReactNode }) {
  return (
    <div className="@min-[640px]:contents">
      <dt className="body-6 text-text-tertiary">{term}</dt>
      <dd className="min-w-0 body-6 wrap-break-word text-text-primary">{children}</dd>
    </div>
  );
}
