import type { LlmSettings } from '@/api/client';
import { describeError } from '@/api/problem';
import type { FormAction } from '@/api/result';
import { LocalDate } from '@/ui/local-date';
import { DeleteLlmSettings } from './delete-llm-settings';
import { llmName } from './provider';

const row = '@min-[640px]:contents';
const term = 'body-6 text-text-tertiary';
const detail = 'body-6 min-w-0 wrap-break-word text-text-primary';

export function SavedLlmSettings({
  settings,
  deleteAction,
  onDeleted,
}: {
  settings: LlmSettings;
  deleteAction: FormAction<unknown>;
  onDeleted: () => void;
}) {
  const { checkedAt, problem } = settings.lastCheck;
  return (
    <section aria-labelledby="saved-llm" className="flex flex-col gap-200 card">
      <h2 id="saved-llm" className="title-2 text-text-primary">
        LLM configurado
      </h2>
      <dl className="grid gap-x-300 gap-y-100 @min-[640px]:grid-cols-[max-content_1fr]">
        <div className={row}>
          <dt className={term}>Modelo</dt>
          <dd className={detail}>{llmName(settings)}</dd>
        </div>
        <div className={row}>
          <dt className={term}>API key</dt>
          <dd className={`${detail} font-mono`}>••••{settings.apiKeyHint}</dd>
        </div>
        <div className={row}>
          <dt className={term}>Última prueba</dt>
          <dd className={detail}>
            {problem ? (
              <span className="text-text-error">
                La prueba del <LocalDate value={checkedAt} /> falló. {describeError(problem).message}
              </span>
            ) : (
              <span>
                La conexión funcionó el <LocalDate value={checkedAt} />.
              </span>
            )}
          </dd>
        </div>
      </dl>
      <div>
        <DeleteLlmSettings action={deleteAction} onDeleted={onDeleted} />
      </div>
    </section>
  );
}
