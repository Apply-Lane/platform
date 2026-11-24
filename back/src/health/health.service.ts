import { Injectable, Logger } from '@nestjs/common';
import { PrismaService } from '../prisma/index.js';
import { ProblemException } from '../problem/index.js';

/** Cuánto se espera a la base antes de darla por caída. Menos que el `timeout` del healthcheck de Compose. */
const DATABASE_TIMEOUT_MS = 2000;

@Injectable()
export class HealthService {
  private readonly logger = new Logger('Health');

  constructor(private readonly prisma: PrismaService) {}

  /** Falla con `service_unavailable` si la base no responde a tiempo. */
  async checkDatabase(): Promise<void> {
    let timer: NodeJS.Timeout | undefined;
    const timeout = new Promise<never>((_, reject) => {
      timer = setTimeout(
        () => reject(new Error(`La base no respondió en ${DATABASE_TIMEOUT_MS} ms`)),
        DATABASE_TIMEOUT_MS,
      );
    });
    try {
      await Promise.race([this.prisma.$queryRaw`SELECT 1`, timeout]);
    } catch (error) {
      const cause = (error instanceof Error ? error.message : String(error)).replace(/\s+/g, ' ').trim();
      this.logger.warn('La base no responde', { cause });
      throw new ProblemException('service_unavailable', 'El back no llega a la base de datos.');
    } finally {
      clearTimeout(timer);
    }
  }
}
