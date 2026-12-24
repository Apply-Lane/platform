import { Injectable, Logger, type OnModuleInit } from '@nestjs/common';
import { randomBytes, randomUUID } from 'node:crypto';
import { chown, link, mkdir, readFile, stat, unlink, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { AppConfig } from '../config/index.js';

const KEY_BYTES = 32;
const FILE_NAME = 'master.key';

/** La clave que cifra las credenciales. Vive en un archivo propio y nunca en la base (ADR-0008 §4). */
@Injectable()
export class MasterKey implements OnModuleInit {
  private readonly logger = new Logger('MasterKey');
  private readonly file: string;

  constructor(config: AppConfig) {
    this.file = path.resolve(config.secretsDir, FILE_NAME);
  }

  /** Sin la clave no se puede configurar el LLM, pero el resto de la app funciona: no impide arrancar. */
  async onModuleInit() {
    try {
      await this.read();
    } catch (error) {
      this.logger.error('No se pudo leer ni crear la clave maestra', { file: this.file, code: errorCode(error) });
    }
  }

  async read(): Promise<Buffer> {
    const key = (await this.readFile()) ?? (await this.create());
    // Un archivo dañado no se pisa: puede ser la única copia de la clave.
    if (key.length !== KEY_BYTES) throw new Error(`La clave maestra no mide ${KEY_BYTES} bytes`);
    return key;
  }

  private async readFile(): Promise<Buffer | null> {
    try {
      return await readFile(this.file);
    } catch (error) {
      if (errorCode(error) === 'ENOENT') return null;
      throw error;
    }
  }

  /** `link` falla si el archivo ya existe: dos arranques a la vez se quedan con la misma clave, siempre completa. */
  private async create(): Promise<Buffer> {
    const folder = path.dirname(this.file);
    await mkdir(folder, { recursive: true, mode: 0o700 });
    const draft = `${this.file}.${randomUUID()}`;
    await writeFile(draft, randomBytes(KEY_BYTES), { mode: 0o600, flag: 'wx' });
    try {
      // La imagen de desarrollo corre como root y la de producción no: las dos comparten el volumen.
      if (process.getuid?.() === 0) {
        const { uid, gid } = await stat(folder);
        await chown(draft, uid, gid);
      }
      await link(draft, this.file);
    } catch (error) {
      if (errorCode(error) !== 'EEXIST') throw error;
    } finally {
      await unlink(draft);
    }
    return readFile(this.file);
  }
}

function errorCode(error: unknown): unknown {
  return error instanceof Error && 'code' in error ? error.code : undefined;
}
