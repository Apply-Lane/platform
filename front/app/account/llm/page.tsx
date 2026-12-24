import { checkLlm, deleteLlmSettings, saveLlmSettings } from '@/llm/actions';
import { LlmPrivacy } from '@/llm/llm-privacy';
import { LlmSettingsPanel } from '@/llm/llm-settings-panel';
import { loadLlmSettings } from '@/llm/load';
import { LoadError } from '@/ui/load-error';

export const metadata = { title: 'LLM · Cuenta · Apply Lane' };
export const dynamic = 'force-dynamic';

export default async function LlmPage() {
  const result = await loadLlmSettings();
  if (!result.ok) return <LoadError message={result.error.message} />;
  return (
    <>
      <LlmSettingsPanel
        settings={result.data.settings}
        checkAction={checkLlm}
        saveAction={saveLlmSettings}
        deleteAction={deleteLlmSettings}
      />
      <LlmPrivacy />
    </>
  );
}
