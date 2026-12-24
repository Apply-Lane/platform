import { Injectable, Logger } from '@nestjs/common';
import { randomUUID } from 'node:crypto';
import { PrismaService } from '../prisma/index.js';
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

@Injectable()
export class LlmSettingsStore {
  private readonly logger = new Logger('LlmSettings');

  constructor(
    private readonly prisma: PrismaService,
    private readonly cipher: CredentialCipher,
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
      credential = await this.cipher.decrypt(accountId, row.credential);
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
   * Guarda solo si la fila sigue siendo la que se leyó con esa `revision`, y devuelve si guardó. Sin `newCredential`
   * queda la que está.
   */
  async save(
    accountId: string,
    revision: string | null,
    { provider, model, lastCheck }: Omit<LlmSettings, 'credential'>,
    newCredential?: LlmCredential,
  ): Promise<boolean> {
    const data = {
      provider,
      model: model.id,
      modelName: model.name,
      checkedAt: lastCheck.checkedAt,
      checkProblem: lastCheck.problem,
      revision: randomUUID(),
    };
    const credential = newCredential && (await this.cipher.encrypt(accountId, newCredential));
    if (revision !== null) {
      const { count } = await this.prisma.llmSettings.updateMany({
        where: { accountId, revision },
        data: { ...data, credential },
      });
      return count > 0;
    }
    if (!credential) throw new Error('La primera configuración necesita una credencial');
    const { count } = await this.prisma.llmSettings.createMany({
      data: { accountId, ...data, credential },
      skipDuplicates: true,
    });
    return count > 0;
  }

  async recordCheck(accountId: string, revision: string | null, { checkedAt, problem }: CheckOutcome): Promise<void> {
    if (revision === null) return;
    await this.prisma.llmSettings.updateMany({
      where: { accountId, revision },
      data: { checkedAt, checkProblem: problem },
    });
  }

  async delete(accountId: string): Promise<void> {
    await this.prisma.llmSettings.deleteMany({ where: { accountId } });
  }
}
