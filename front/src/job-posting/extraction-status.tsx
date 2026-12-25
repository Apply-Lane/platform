import type { LlmProvider } from '@/api/client';
import { LlmButton } from '@/llm/llm-button';
import { PlanFixLink } from '@/llm/plan-fix-link';
import { PROVIDER_NAMES } from '@/llm/provider';
import { InlineError } from '@/ui/inline-error';
import type { ExtractedField, Extraction } from './use-extraction';

const NAMES: Record<ExtractedField, string> = {
  company: 'empresa',
  role: 'puesto',
  location: 'lugar',
  publishedOn: 'fecha de publicación',
};
const list = new Intl.ListFormat('es', { type: 'conjunction' });
const namesOf = (fields: ExtractedField[]) => list.format(fields.map((field) => NAMES[field]));

/** Completa al pegar la oferta; el botón es para reintentar o para un texto que no se pegó. */
export function ExtractionStatus({
  provider,
  extraction,
  disabled,
  onStart,
}: {
  provider: LlmProvider | null;
  extraction: Extraction;
  disabled: boolean;
  onStart: () => void;
}) {
  const filling = extraction.filling.length > 0;
  const { outcome } = extraction;
  return (
    <div className="flex flex-wrap items-center gap-x-200 gap-y-100">
      {/* Con `disabled` perdería el foco al tocarlo. */}
      <LlmButton
        configured={provider !== null}
        variant="secondary"
        disabled={disabled}
        busy={filling}
        onClick={filling ? undefined : onStart}
      >
        Completar datos con {provider ? PROVIDER_NAMES[provider] : 'IA'}
      </LlmButton>
      {provider && (
        <p role="status" className="body-6 text-text-tertiary empty:hidden">
          {statusText(provider, extraction)}
        </p>
      )}
      <InlineError>
        {outcome?.type === 'failed' &&
          `No pudimos completar los datos. ${outcome.message} Podés completarlos a mano y guardar igual.`}
      </InlineError>
      {outcome?.type === 'failed' && <PlanFixLink code={outcome.code} />}
    </div>
  );
}

function statusText(llm: LlmProvider, { filling, outcome }: Extraction): string | null {
  const provider = PROVIDER_NAMES[llm];
  if (filling.length > 0) return `Completando con ${provider}`;
  if (!outcome) {
    return `Al pegar la oferta, ${provider} completa estos datos${llm === 'openai' ? ' con tu plan' : ''}.`;
  }
  if (outcome.type === 'failed') return null;
  if (outcome.type === 'nothing_to_fill') return 'No hay campos vacíos para completar.';
  const { found, missing } = outcome;
  return [
    found.length > 0 && `${provider} completó: ${namesOf(found)}.`,
    missing.length > 0 && `No encontró: ${namesOf(missing)}.`,
  ]
    .filter(Boolean)
    .join(' ');
}
