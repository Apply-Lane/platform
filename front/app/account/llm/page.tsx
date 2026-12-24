import { checkLlm, deleteLlmSettings, saveLlmSettings } from '@/llm/actions';
import { LlmSettingsForm } from '@/llm/llm-settings-form';
import { loadLlmSettings } from '@/llm/load';
import { SavedLlmSettings } from '@/llm/saved-llm-settings';
import { LoadError } from '@/ui/load-error';

export const metadata = { title: 'LLM · Cuenta · Apply Lane' };
export const dynamic = 'force-dynamic';

export default async function LlmPage() {
  const result = await loadLlmSettings();
  if (!result.ok) return <LoadError message={result.error.message} />;
  const { settings } = result.data;
  return (
    <>
      {settings && <SavedLlmSettings settings={settings} deleteAction={deleteLlmSettings} />}
      <LlmSettingsForm settings={settings} checkAction={checkLlm} saveAction={saveLlmSettings} />
      <section aria-labelledby="llm-privacy" className="flex flex-col gap-75 card">
        <h2 id="llm-privacy" className="title-2 text-text-primary">
          Qué se le envía a Claude
        </h2>
        <p className="body-6 max-w-[640px] text-text-secondary">
          Tu CV, la oferta y la opinión que escribas sobre una sugerencia, solo cuando usás una función con IA. La API
          key se guarda cifrada en esta máquina y viaja únicamente a Claude.
        </p>
      </section>
    </>
  );
}
