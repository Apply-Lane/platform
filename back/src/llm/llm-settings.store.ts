import { Injectable, Logger } from '@nestjs/common';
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

@Injectable()
export class LlmSettingsStore {
  private readonly logger = new Logger('LlmSettings');

  constructor(
    private readonly prisma: PrismaService,
    private readonly cipher: CredentialCipher,
  ) {}

  /** Una credencial que no se puede descifrar (se perdió la clave maestra) cuenta como no configurada. */
  async find(accountId: string): Promise<LlmSettings | null> {
    const row = await this.prisma.llmSettings.findUnique({ where: { accountId } });
    if (!row) return null;
    let credential: LlmCredential;
    try {
      credential = await this.cipher.decrypt(accountId, row.credential);
    } catch {
      this.logger.warn('No se pudo descifrar la credencial del LLM: hay que volver a cargarla', { accountId });
      return null;
    }
    return {
      provider: row.provider,
      model: { id: row.model, name: row.modelName },
      credential,
      lastCheck: { checkedAt: row.checkedAt, problem: row.checkProblem as LlmErrorCode | null },
    };
  }

  async save(accountId: string, { provider, model, credential, lastCheck }: LlmSettings): Promise<void> {
    const data = {
      provider,
      model: model.id,
      modelName: model.name,
      credential: await this.cipher.encrypt(accountId, credential),
      checkedAt: lastCheck.checkedAt,
      checkProblem: lastCheck.problem,
    };
    await this.prisma.llmSettings.upsert({ where: { accountId }, create: { accountId, ...data }, update: data });
  }

  async recordCheck(accountId: string, { checkedAt, problem }: CheckOutcome): Promise<void> {
    await this.prisma.llmSettings.updateMany({ where: { accountId }, data: { checkedAt, checkProblem: problem } });
  }

  async delete(accountId: string): Promise<void> {
    await this.prisma.llmSettings.deleteMany({ where: { accountId } });
  }
}
