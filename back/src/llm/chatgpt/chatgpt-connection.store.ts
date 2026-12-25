import { Injectable, Logger } from '@nestjs/common';
import { randomUUID } from 'node:crypto';
import { Prisma, PrismaService } from '../../prisma/index.js';
import { CredentialCipher } from '../credential-cipher.js';
import type { LlmModel } from '../llm-client.js';
import type { LlmErrorCode } from '../llm-error.js';
import type { ChatGptSession } from './openai-auth.js';

export interface ChatGptConnection {
  /** `null` si la cuenta nunca empezó a entrar. */
  revision: string | null;
  clientId: string | null;
  subjectHash: string | null;
  session: ChatGptSession | null;
  models: LlmModel[];
  problem: LlmErrorCode | null;
  lastModel: string | null;
}

const NONE: ChatGptConnection = {
  revision: null,
  clientId: null,
  subjectHash: null,
  session: null,
  models: [],
  problem: null,
  lastModel: null,
};

const CLOSED = { session: null, loginId: null, models: [], checkProblem: null };

/** Con qué se entra. Sobrevive a desconectar. */
export interface Registration {
  clientId: string | null;
  hostId: string;
  subjectHash: string | null;
  askConsent: boolean;
}

type Transaction = Prisma.TransactionClient;

/** El registro de la app en ChatGPT y la sesión de la cuenta, cifrada. */
@Injectable()
export class ChatGptConnectionStore {
  private readonly logger = new Logger('ChatGptConnection');

  constructor(
    private readonly prisma: PrismaService,
    private readonly cipher: CredentialCipher,
  ) {}

  async read(accountId: string): Promise<ChatGptConnection> {
    const row = await this.prisma.chatGptConnection.findUnique({ where: { accountId } });
    if (!row) return NONE;
    return {
      revision: row.revision,
      clientId: row.clientId,
      subjectHash: row.subjectHash,
      session: await this.decrypt(accountId, row.session),
      models: row.models as unknown as LlmModel[],
      problem: row.checkProblem as LlmErrorCode | null,
      lastModel: row.lastModel,
    };
  }

  /** Desde acá, solo `loginId` puede guardar una sesión. Devuelve con qué registro se entra. */
  async startLogin(accountId: string, loginId: string): Promise<Registration> {
    const { clientId, hostId, subjectHash, askConsent } = await this.prisma.chatGptConnection.upsert({
      where: { accountId },
      create: { accountId, loginId },
      update: { loginId },
    });
    return { clientId, hostId, subjectHash, askConsent };
  }

  async cancelLogin(accountId: string, loginId?: string): Promise<void> {
    await this.prisma.chatGptConnection.updateMany({ where: { accountId, loginId }, data: { loginId: null } });
  }

  /** Antes de canjear el código: si el canje falla, el próximo intento usa este registro y no crea otro. */
  async keepRegistration(accountId: string, loginId: string, clientId: string): Promise<void> {
    await this.prisma.chatGptConnection.updateMany({
      where: { accountId, loginId, clientId: null },
      data: { clientId },
    });
  }

  async forgetRegistration(accountId: string, clientId: string): Promise<void> {
    await this.prisma.chatGptConnection.updateMany({
      where: { accountId, clientId },
      data: { clientId: null, subjectHash: null, askConsent: false },
    });
  }

  /** Con ese registro falta el permiso para usar el plan: el próximo inicio de sesión lo vuelve a pedir. */
  async askConsent(accountId: string, clientId?: string): Promise<void> {
    await this.prisma.chatGptConnection.updateMany({ where: { accountId, clientId }, data: { askConsent: true } });
  }

  /** Guarda la sesión si ese inicio de sesión sigue siendo el que se espera. Devuelve también la que reemplazó. */
  async openSession(
    accountId: string,
    loginId: string,
    session: ChatGptSession,
    subjectHash: string,
  ): Promise<{ opened: boolean; replaced: ChatGptSession | null }> {
    const encrypted = await this.cipher.encrypt(accountId, session);
    return this.prisma.$transaction(async (tx) => {
      const replaced = await this.lockSession(tx, accountId);
      const previous = await tx.chatGptConnection.findUnique({ where: { accountId } });
      const { count } = await tx.chatGptConnection.updateMany({
        where: { accountId, loginId },
        data: {
          clientId: session.clientId,
          subjectHash,
          askConsent: false,
          ...(previous?.subjectHash !== subjectHash && { models: [] }),
          session: encrypted,
          loginId: null,
          revision: randomUUID(),
        },
      });
      return count > 0 ? { opened: true, replaced } : { opened: false, replaced: null };
    });
  }

  /** Solo si la sesión sigue abierta: `revision` cambia al entrar y al salir. Devuelve si guardó. */
  async renewSession(accountId: string, revision: string, session: ChatGptSession | null): Promise<boolean> {
    const { count } = await this.prisma.chatGptConnection.updateMany({
      where: { accountId, revision },
      data: { session: session && (await this.cipher.encrypt(accountId, session)) },
    });
    return count > 0;
  }

  /** Borra la sesión y deja sin efecto un inicio de sesión a medias. Devuelve la que había, para revocarla. */
  async close(tx: Transaction, accountId: string): Promise<ChatGptSession | null> {
    const session = await this.lockSession(tx, accountId);
    await tx.chatGptConnection.updateMany({ where: { accountId }, data: { ...CLOSED, revision: randomUUID() } });
    return session;
  }

  /** Anota el modelo elegido si la sesión con la que se probó sigue abierta. */
  async chooseModel(tx: Transaction, accountId: string, revision: string, model: string): Promise<boolean> {
    const { count } = await tx.chatGptConnection.updateMany({
      where: { accountId, revision, session: { not: null } },
      data: { lastModel: model, loginId: null },
    });
    return count > 0;
  }

  /** Con una falla quedan los modelos de antes: siguen siendo los del plan. */
  async recordModels(
    accountId: string,
    revision: string | null,
    { models, problem }: { models: LlmModel[]; problem: LlmErrorCode | null },
  ): Promise<void> {
    if (revision === null) return;
    await this.prisma.chatGptConnection.updateMany({
      where: { accountId, revision },
      data: {
        checkProblem: problem,
        ...(models.length > 0 && { models: models as unknown as Prisma.InputJsonValue }),
      },
    });
  }

  /** Con la fila tomada, una renovación en curso no puede guardar entre esta lectura y lo que sigue. */
  private async lockSession(tx: Transaction, accountId: string): Promise<ChatGptSession | null> {
    const [row] = await tx.$queryRaw<{ session: Uint8Array | null }[]>`
      SELECT session FROM chatgpt_connections WHERE account_id = ${accountId}::uuid FOR UPDATE`;
    return this.decrypt(accountId, row?.session ?? null);
  }

  /** Una sesión que no se puede descifrar (se perdió la clave maestra) cuenta como cerrada. */
  private async decrypt(accountId: string, stored: Uint8Array | null): Promise<ChatGptSession | null> {
    if (!stored) return null;
    try {
      return await this.cipher.decrypt<ChatGptSession>(accountId, stored);
    } catch {
      this.logger.warn('No se pudo descifrar la sesión de ChatGPT: hay que volver a entrar', { accountId });
      return null;
    }
  }
}
