import { Injectable } from '@nestjs/common';
import { ProblemException } from '../problem/index.js';
import { ChatGptConnectionStore } from './chatgpt/chatgpt-connection.store.js';
import { ChatGptLogin } from './chatgpt/chatgpt-login.service.js';
import { OpenAiAuth } from './chatgpt/openai-auth.js';
import { LlmClient, type LlmCheck, type LlmCredential, type LlmModel } from './llm-client.js';
import { LlmError, problemAfterCheck, type LlmErrorCode } from './llm-error.js';
import type {
  CheckLlmDto,
  LlmCheckDto,
  LlmSettingsDto,
  SavedLlmSettingsDto,
  SaveLlmSettingsDto,
} from './llm-settings.dto.js';
import { LlmSettingsStore, type CheckOutcome, type LlmSettings } from './llm-settings.store.js';

const HINT_LENGTH = 4;

@Injectable()
export class LlmSettingsService {
  constructor(
    private readonly store: LlmSettingsStore,
    private readonly chatGpt: ChatGptConnectionStore,
    private readonly login: ChatGptLogin,
    private readonly auth: OpenAiAuth,
    private readonly llm: LlmClient,
  ) {}

  async find(accountId: string): Promise<LlmSettingsDto | null> {
    const settings = await this.store.find(accountId);
    if (settings?.credential.type === 'chatgpt_plan' && !(await this.chatGpt.read(accountId)).session) {
      // El modelo elegido queda: alcanza con volver a entrar.
      return toDto({ ...settings, lastCheck: { ...settings.lastCheck, problem: 'session_expired' } });
    }
    return settings && toDto(settings);
  }

  /**
   * Prueba antes de guardar, y guarda igual si falla: así la última prueba siempre es de lo guardado. Pero si hay otra
   * conexión activa, que se cerraría al guardar, una prueba que falla no la reemplaza.
   */
  async save(accountId: string, input: SaveLlmSettingsDto): Promise<SavedLlmSettingsDto> {
    return input.provider === 'openai' ? this.savePlan(accountId, input) : this.saveApiKey(accountId, input);
  }

  private async saveApiKey(accountId: string, input: SaveLlmSettingsDto): Promise<SavedLlmSettingsDto> {
    const { revision, settings: saved } = await this.store.read(accountId);
    const credential = credentialOf(accountId, input, saved);
    const { provider, model } = input;
    const checked = await this.llm.check({ provider, credential, model });
    if (checked.error && (await this.chatGpt.read(accountId)).session) throw checked.error;
    const settings = checkedSettings(input, credential, checked, saved?.model);
    const result = await this.store.saveApiKey(accountId, revision, settings, input.apiKey ? credential : undefined);
    // Mientras se esperaba al proveedor, otra pestaña la borró o la cambió.
    if (!result.saved) throw new ProblemException('llm_settings_changed');
    this.login.forget(accountId);
    return {
      settings: toDto(settings),
      ...(result.closed && { chatGptRevoked: await this.auth.revoke(result.closed) }),
    };
  }

  private async savePlan(accountId: string, input: SaveLlmSettingsDto): Promise<SavedLlmSettingsDto> {
    const { revision, settings: saved } = await this.store.read(accountId);
    const credential = credentialOf(accountId, input, saved);
    const connection = await this.chatGpt.read(accountId);
    if (!connection.session || connection.revision === null) throw new LlmError('session_expired');
    const checked = await this.llm.check({ provider: 'openai', credential, model: input.model });
    const replacesKey = saved?.credential.type === 'api_key';
    if (checked.error && (replacesKey || checked.error.code === 'session_expired')) throw checked.error;
    const known = connection.models.find(({ id }) => id === input.model) ?? saved?.model;
    const settings = checkedSettings(input, credential, checked, known);
    settings.lastCheck.problem = problemAfterCheck(planProblem(saved), settings.lastCheck.problem);
    const { saved: isSaved } = await this.store.savePlan(accountId, revision, settings, connection.revision);
    if (!isSaved) throw new ProblemException('llm_settings_changed');
    this.login.forget(accountId);
    return { settings: toDto(settings) };
  }

  async check(accountId: string, input: CheckLlmDto): Promise<LlmCheckDto> {
    const { revision, settings: saved } = await this.store.read(accountId);
    const credential = credentialOf(accountId, input, saved);
    const { provider, model = null } = input;
    const session = credential.type === 'chatgpt_plan' ? (await this.chatGpt.read(accountId)).revision : null;
    const { models, error } = await this.llm.check({ provider, credential, model });
    const outcome: CheckOutcome = { checkedAt: new Date(), problem: error?.code ?? null };
    const isSaved = saved?.provider === provider && saved.model.id === model && isSame(saved.credential, credential);
    const known = credential.type === 'chatgpt_plan' ? planProblem(saved) : null;
    const left = problemAfterCheck(known, outcome.problem);
    if (isSaved)
      await this.store.recordCheck(accountId, revision, { ...outcome, problem: left }, saved.lastCheck.problem);
    if (session) await this.chatGpt.recordModels(accountId, session, { models, problem: outcome.problem });
    return { ...toCheckDto({ ...outcome, problem: outcome.problem ?? left }), models };
  }

  async delete(accountId: string): Promise<void> {
    const settings = await this.store.find(accountId);
    if (settings?.credential.type === 'chatgpt_plan') await this.login.disconnect(accountId);
    else await this.store.deleteApiKey(accountId);
  }
}

/** La key del formulario o, si vino vacía, la que ya está guardada. Con ChatGPT, la cuenta conectada. */
function credentialOf(accountId: string, { provider, apiKey }: CheckLlmDto, saved: LlmSettings | null): LlmCredential {
  if (provider === 'openai') {
    if (!apiKey) return { type: 'chatgpt_plan', accountId };
    throw new ProblemException('validation_failed', 'ChatGPT se usa con la cuenta conectada, sin una API key.', [
      { field: 'apiKey', code: 'invalid', detail: 'El valor no es válido.' },
    ]);
  }
  if (apiKey) return { type: 'api_key', apiKey };
  if (saved?.credential.type === 'api_key') return saved.credential;
  throw new ProblemException('validation_failed', 'Falta la API key.', [
    { field: 'apiKey', code: 'required', detail: 'Falta este campo.' },
  ]);
}

/** Lo último que se supo del plan de ChatGPT, si es lo que se usa. */
const planProblem = (saved: LlmSettings | null): LlmErrorCode | null =>
  saved?.credential.type === 'chatgpt_plan' ? saved.lastCheck.problem : null;

function isSame(saved: LlmCredential, used: LlmCredential): boolean {
  if (saved.type === 'api_key') return used.type === 'api_key' && saved.apiKey === used.apiKey;
  return used.type === 'chatgpt_plan';
}

/** `known` da el nombre del modelo si el proveedor no llegó a mandar la lista. */
function checkedSettings(
  { provider, model }: SaveLlmSettingsDto,
  credential: LlmCredential,
  { models, error }: LlmCheck,
  known?: LlmModel,
): LlmSettings {
  return {
    provider,
    model: [...models, ...(known ? [known] : [])].find(({ id }) => id === model) ?? { id: model, name: model },
    credential,
    lastCheck: { checkedAt: new Date(), problem: error?.code ?? null },
  };
}

function toDto({ provider, model, credential, lastCheck }: LlmSettings): LlmSettingsDto {
  return {
    provider,
    model,
    credentialType: credential.type,
    apiKeyHint: credential.type === 'api_key' ? credential.apiKey.slice(-HINT_LENGTH) : null,
    lastCheck: toCheckDto(lastCheck),
  };
}

function toCheckDto({ checkedAt, problem }: CheckOutcome) {
  return { checkedAt: checkedAt.toISOString(), problem: problem && new LlmError(problem).getResponse() };
}
