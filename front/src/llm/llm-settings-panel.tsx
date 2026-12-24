'use client';

import { useEffect, useState } from 'react';
import type { ChatGptDisconnected, ChatGptStatus, LlmSettings } from '@/api/client';
import type { FormAction } from '@/api/result';
import { ChatGptCard, type ChatGptActions } from './chatgpt-card';
import {
  connectedNotice,
  disconnectNotice,
  expiredNotice,
  failedLoginNotice,
  LlmNotice,
  notRevokedNotice,
  type Notice,
} from './llm-notice';
import { LlmSettingsForm } from './llm-settings-form';
import { LLM_SETTINGS_PATH, planFix } from './provider';
import { SavedLlmSettings } from './saved-llm-settings';

export interface LlmActions extends ChatGptActions {
  remove: FormAction<unknown>;
}

export function LlmSettingsPanel({
  settings,
  chatGpt,
  login,
  actions,
}: {
  settings: LlmSettings | null;
  chatGpt: ChatGptStatus;
  /** Cómo terminó el inicio de sesión del que se vuelve. */
  login?: string;
  actions: LlmActions;
}) {
  const usesKey = settings?.credentialType === 'api_key';
  const usesPlan = settings?.credentialType === 'chatgpt_plan';
  const fix = planFix(settings?.lastCheck.problem?.code);
  const connected = () =>
    connectedNotice({ hasModel: usesPlan, isUsable: usesPlan ? !fix : !planFix(chatGpt.problem?.code) });

  const [deleted, setDeleted] = useState(false);
  const [notice, setNotice] = useState<Notice | undefined>(() =>
    login === 'connected' ? connected() : failedLoginNotice(login),
  );
  // Con una sesión ya abierta, dejar de esperar también puede ser que se canceló en otra pestaña.
  const isAwaitingFirst = chatGpt.waiting && !chatGpt.connected;
  const [wasAwaitingFirst, setWasAwaitingFirst] = useState(isAwaitingFirst);
  if (wasAwaitingFirst !== isAwaitingFirst) {
    setWasAwaitingFirst(isAwaitingFirst);
    if (chatGpt.connected) setNotice(connected());
  }
  // Al recargar, lo que pasó antes ya no es noticia.
  useEffect(() => {
    if (login !== undefined) window.history.replaceState(null, '', LLM_SETTINGS_PATH);
  }, [login]);

  const isEntering = chatGpt.connected || chatGpt.waiting;
  /** Lo que se está haciendo, o lo que se ofrece primero: va antes y lleva el botón principal. */
  const chatGptLeads = !usesKey || isEntering;
  // Un solo botón principal: el de resolver el problema, o el del formulario de lo que se usa.
  const isFixPrimary = fix === 'manage_usage' || (fix !== undefined && !chatGpt.waiting);

  function onDisconnected(result: ChatGptDisconnected) {
    setNotice(disconnectNotice(result));
  }

  const chatGptCard = (
    <ChatGptCard
      key="chatgpt"
      settings={settings}
      chatGpt={chatGpt}
      variant={!chatGptLeads || isFixPrimary ? 'secondary' : 'primary'}
      actions={actions}
      onSaved={() => {
        setDeleted(false);
        setNotice(undefined);
      }}
      onDisconnected={onDisconnected}
      onCancelled={() => setNotice(failedLoginNotice('cancelled'))}
      onExpired={() => setNotice(expiredNotice())}
    />
  );
  return (
    <>
      {notice && <LlmNotice key="notice" notice={notice} />}
      {settings && (
        <SavedLlmSettings
          key="saved"
          settings={settings}
          deleteAction={actions.remove}
          onDeleted={() => setDeleted(true)}
          disconnectAction={actions.disconnect}
          onDisconnected={onDisconnected}
          waitingForLogin={chatGpt.waiting}
        />
      )}
      {chatGptLeads && chatGptCard}
      <LlmSettingsForm
        key="api-key"
        settings={usesKey ? settings : null}
        replacesPlan={usesPlan}
        variant={chatGptLeads ? 'secondary' : 'primary'}
        checkAction={actions.check}
        saveAction={actions.save}
        justDeleted={deleted && !settings}
        onSaved={({ chatGptRevoked }) => {
          setDeleted(false);
          setNotice(chatGptRevoked === false ? notRevokedNotice : undefined);
        }}
      />
      {!chatGptLeads && chatGptCard}
    </>
  );
}
