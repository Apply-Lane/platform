import type { LlmSettings } from '@/api/client';
import { LocalDate } from '@/ui/local-date';
import { loadLlmSettings } from './load';
import { llmName } from './provider';

const line = 'truncate caption-5';

export function LlmStatusLine({ settings }: { settings: LlmSettings | null }) {
  if (!settings) return <span className={`${line} text-text-tertiary`}>LLM sin configurar</span>;
  const { checkedAt, problem } = settings.lastCheck;
  return (
    <>
      <span className={`${line} text-text-tertiary`}>{llmName(settings)}</span>
      <span className={`${line} ${problem ? 'text-text-error' : 'text-text-tertiary'}`}>
        {problem ? 'Falló el ' : 'Probado el '}
        <LocalDate value={checkedAt} format="medium" />
      </span>
    </>
  );
}

/** Si el back no responde, la navegación se muestra sin el estado del LLM. */
export async function CurrentLlmStatus() {
  const result = await loadLlmSettings();
  return result.ok ? <LlmStatusLine settings={result.data.settings} /> : null;
}
