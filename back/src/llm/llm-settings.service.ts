import { Injectable } from '@nestjs/common';
import { ProblemException } from '../problem/index.js';
import { LlmClient, type LlmCredential } from './llm-client.js';
import { LlmError } from './llm-error.js';
import type { CheckLlmDto, LlmCheckDto, LlmSettingsDto, SaveLlmSettingsDto } from './llm-settings.dto.js';
import { LlmSettingsStore, type CheckOutcome, type LlmSettings } from './llm-settings.store.js';

const HINT_LENGTH = 4;

@Injectable()
export class LlmSettingsService {
  constructor(
    private readonly store: LlmSettingsStore,
    private readonly llm: LlmClient,
  ) {}

  async find(accountId: string): Promise<LlmSettingsDto | null> {
    const settings = await this.store.find(accountId);
    return settings && toDto(settings);
  }

  /** Prueba antes de guardar, y guarda igual si falla: así la última prueba siempre es de lo guardado. */
  async save(accountId: string, input: SaveLlmSettingsDto): Promise<LlmSettingsDto> {
    const { revision, settings: saved } = await this.store.read(accountId);
    const credential = credentialOf(input, saved);
    const { provider, model } = input;
    const { models, error } = await this.llm.check({ provider, credential, model });
    const known = models.find(({ id }) => id === model) ?? (saved?.model.id === model ? saved.model : undefined);
    const settings: LlmSettings = {
      provider,
      model: known ?? { id: model, name: model },
      credential,
      lastCheck: { checkedAt: new Date(), problem: error?.code ?? null },
    };
    const written = await this.store.save(accountId, revision, settings, input.apiKey ? credential : undefined);
    // Mientras se esperaba al proveedor, otra pestaña la borró o la cambió.
    if (!written) throw new ProblemException('llm_settings_changed');
    return toDto(settings);
  }

  async check(accountId: string, input: CheckLlmDto): Promise<LlmCheckDto> {
    const { revision, settings: saved } = await this.store.read(accountId);
    const credential = credentialOf(input, saved);
    const { provider, model = null } = input;
    const { models, error } = await this.llm.check({ provider, credential, model });
    const outcome: CheckOutcome = { checkedAt: new Date(), problem: error?.code ?? null };
    const isSaved =
      saved?.provider === provider && saved.model.id === model && saved.credential.apiKey === credential.apiKey;
    if (isSaved) await this.store.recordCheck(accountId, revision, outcome);
    return { ...toCheckDto(outcome), models };
  }

  delete(accountId: string): Promise<void> {
    return this.store.delete(accountId);
  }
}

/** La key del formulario o, si vino vacía, la que ya está guardada. */
function credentialOf({ apiKey }: CheckLlmDto, saved: LlmSettings | null): LlmCredential {
  if (apiKey) return { type: 'api_key', apiKey };
  if (saved) return saved.credential;
  throw new ProblemException('validation_failed', 'Falta la API key.', [
    { field: 'apiKey', code: 'required', detail: 'Falta este campo.' },
  ]);
}

function toDto({ provider, model, credential, lastCheck }: LlmSettings): LlmSettingsDto {
  return { provider, model, apiKeyHint: credential.apiKey.slice(-HINT_LENGTH), lastCheck: toCheckDto(lastCheck) };
}

function toCheckDto({ checkedAt, problem }: CheckOutcome) {
  return { checkedAt: checkedAt.toISOString(), problem: problem && new LlmError(problem).getResponse() };
}
