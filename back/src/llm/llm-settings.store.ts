import { Injectable, Logger } from '@nestjs/common';
import { randomUUID } from 'node:crypto';
import { Prisma, PrismaService } from '../prisma/index.js';
import { ChatGptConnectionStore } from './chatgpt/chatgpt-connection.store.js';
import type { ChatGptSession } from './chatgpt/openai-auth.js';
import { CredentialCipher } from './credential-cipher.js';
import type { LlmCredential, LlmModel, LlmProvider } from './llm-client.js';
import type { LlmErrorCode } from './llm-error.js';

export interface CheckOutcome {
  checkedAt: Date;
  problem: LlmErrorCode | null;
}

export interface LlmSettings {
  provider: LlmProvider;
  model: LlmModel;
  credential: LlmCredential;
  lastCheck: CheckOutcome;
}

/** `revision` es `null` si la cuenta no tiene una fila; `settings` también, si no se puede descifrar. */
export interface StoredLlmSettings {
  revision: string | null;
  settings: LlmSettings | null;
}

/** `closed` es la sesión de ChatGPT que se dejó de usar, para revocarla. */
export type SaveResult = { saved: true; closed: ChatGptSession | null } | { saved: false };

class Conflict extends Error {}

@Injectable()
export class LlmSettingsStore {
  private readonly logger = new Logger('LlmSettings');

  constructor(
    private readonly prisma: PrismaService,
    private readonly cipher: CredentialCipher,
    private readonly chatGpt: ChatGptConnectionStore,
  ) {}

  /** Una credencial que no se puede descifrar (se perdió la clave maestra) cuenta como no configurada. */
  async find(accountId: string): Promise<LlmSettings | null> {
    return (await this.read(accountId)).settings;
  }

  async read(accountId: string): Promise<StoredLlmSettings> {
    const row = await this.prisma.llmSettings.findUnique({ where: { accountId } });
    if (!row) return { revision: null, settings: null };
    const { revision } = row;
    let credential: LlmCredential;
    try {
      credential =
        row.credentialType === 'chatgpt_plan'
          ? { type: 'chatgpt_plan', accountId }
          : await this.cipher.decrypt(accountId, row.credential!);
    } catch {
      this.logger.warn('No se pudo descifrar la credencial del LLM: hay que volver a cargarla', { accountId });
      return { revision, settings: null };
    }
    return {
      revision,
      settings: {
        provider: row.provider,
        model: { id: row.model, name: row.modelName },
        credential,
        lastCheck: { checkedAt: row.checkedAt, problem: row.checkProblem as LlmErrorCode | null },
      },
    };
  }

  /**
   * Guarda una API key solo si la fila sigue siendo la que se leyó con esa `revision`. Sin `newCredential` queda la que
   * está. Hay una sola conexión activa: en la misma transacción se cierra la sesión de ChatGPT.
   */
  async saveApiKey(
    accountId: string,
    revision: string | null,
    settings: Omit<LlmSettings, 'credential'>,
    newCredential?: LlmCredential,
  ): Promise<SaveResult> {
    const credential = newCredential && (await this.cipher.encrypt(accountId, newCredential));
    if (revision === null && !credential) throw new Error('La primera configuración necesita una credencial');
    return this.saving(async (tx) => {
      await this.write(tx, accountId, revision, { ...toRow(settings), credentialType: 'api_key', credential });
      return this.chatGpt.close(tx, accountId);
    });
  }

  /** Lo mismo con el plan de ChatGPT, si la sesión con la que se probó sigue abierta. Borra la API key que hubiera. */
  async savePlan(
    accountId: string,
    revision: string | null,
    settings: Omit<LlmSettings, 'credential'>,
    sessionRevision: string,
  ): Promise<SaveResult> {
    return this.saving(async (tx) => {
      await this.write(tx, accountId, revision, {
        ...toRow(settings),
        credentialType: 'chatgpt_plan',
        credential: null,
      });
      const isOpen = await this.chatGpt.chooseModel(tx, accountId, sessionRevision, settings.model.id);
      if (!isOpen) throw new Conflict();
      return null;
    });
  }

  /** Con `known`, solo si es el problema que sigue anotado: un pedido pudo encontrar otro mientras se probaba. */
  async recordCheck(
    accountId: string,
    revision: string | null,
    { checkedAt, problem }: CheckOutcome,
    known?: LlmErrorCode | null,
  ): Promise<void> {
    if (revision === null) return;
    await this.prisma.llmSettings.updateMany({
      where: { accountId, revision, checkProblem: known },
      data: { checkedAt, checkProblem: problem },
    });
  }

  async deleteApiKey(accountId: string): Promise<void> {
    await this.prisma.llmSettings.deleteMany({ where: { accountId, credentialType: 'api_key' } });
  }

  async deletePlan(tx: Prisma.TransactionClient, accountId: string): Promise<void> {
    await tx.llmSettings.deleteMany({ where: { accountId, credentialType: 'chatgpt_plan' } });
  }

  private async saving(write: (tx: Prisma.TransactionClient) => Promise<ChatGptSession | null>): Promise<SaveResult> {
    try {
      return { saved: true, closed: await this.prisma.$transaction(write) };
    } catch (error) {
      if (error instanceof Conflict) return { saved: false };
      throw error;
    }
  }

  private async write(
    tx: Prisma.TransactionClient,
    accountId: string,
    revision: string | null,
    data: Omit<Prisma.LlmSettingsUncheckedCreateInput, 'accountId'>,
  ): Promise<void> {
    const { count } =
      revision === null
        ? await tx.llmSettings.createMany({ data: { accountId, ...data }, skipDuplicates: true })
        : await tx.llmSettings.updateMany({ where: { accountId, revision }, data });
    if (count === 0) throw new Conflict();
  }
}

function toRow({ provider, model, lastCheck }: Omit<LlmSettings, 'credential'>) {
  return {
    provider,
    model: model.id,
    modelName: model.name,
    checkedAt: lastCheck.checkedAt,
    checkProblem: lastCheck.problem,
    revision: randomUUID(),
  };
}
