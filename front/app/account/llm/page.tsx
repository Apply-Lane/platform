import { cancelChatGptLogin, checkLlm, deleteLlmSettings, disconnectChatGpt, saveLlmSettings } from '@/llm/actions';
import { LlmPrivacy } from '@/llm/llm-privacy';
import { LlmSettingsPanel } from '@/llm/llm-settings-panel';
import { loadChatGptStatus, loadLlmSettings } from '@/llm/load';
import { LoadError } from '@/ui/load-error';

export const metadata = { title: 'LLM · Cuenta · Apply Lane' };
export const dynamic = 'force-dynamic';

const actions = {
  check: checkLlm,
  save: saveLlmSettings,
  remove: deleteLlmSettings,
  cancelLogin: cancelChatGptLogin,
  disconnect: disconnectChatGpt,
};

export default async function LlmPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const [{ login }, llm, chatGpt] = await Promise.all([searchParams, loadLlmSettings(), loadChatGptStatus()]);
  if (!llm.ok) return <LoadError message={llm.error.message} />;
  if (!chatGpt.ok) return <LoadError message={chatGpt.error.message} />;
  const { settings } = llm.data;
  return (
    <>
      <LlmSettingsPanel
        settings={settings}
        chatGpt={chatGpt.data}
        login={typeof login === 'string' ? login : undefined}
        actions={actions}
      />
      <LlmPrivacy settings={settings} />
    </>
  );
}
