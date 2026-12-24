import { Injectable } from '@nestjs/common';
import { createCipheriv, createDecipheriv, randomBytes } from 'node:crypto';
import type { LlmCredential } from './llm-client.js';
import { MasterKey } from './master-key.js';

const ALGORITHM = 'aes-256-gcm';
const IV_BYTES = 12;
const TAG_BYTES = 16;

/** Guarda `iv | tag | texto cifrado`. La cuenta va autenticada: una fila copiada a otra cuenta no se descifra. */
@Injectable()
export class CredentialCipher {
  constructor(private readonly masterKey: MasterKey) {}

  async encrypt(accountId: string, credential: LlmCredential): Promise<Buffer<ArrayBuffer>> {
    const iv = randomBytes(IV_BYTES);
    const cipher = createCipheriv(ALGORITHM, await this.masterKey.read(), iv, { authTagLength: TAG_BYTES });
    cipher.setAAD(Buffer.from(accountId));
    const encrypted = Buffer.concat([cipher.update(JSON.stringify(credential), 'utf8'), cipher.final()]);
    return Buffer.concat([iv, cipher.getAuthTag(), encrypted]);
  }

  async decrypt(accountId: string, stored: Uint8Array): Promise<LlmCredential> {
    const bytes = Buffer.from(stored);
    const decipher = createDecipheriv(ALGORITHM, await this.masterKey.read(), bytes.subarray(0, IV_BYTES), {
      authTagLength: TAG_BYTES,
    });
    decipher.setAAD(Buffer.from(accountId));
    decipher.setAuthTag(bytes.subarray(IV_BYTES, IV_BYTES + TAG_BYTES));
    const text = Buffer.concat([decipher.update(bytes.subarray(IV_BYTES + TAG_BYTES)), decipher.final()]);
    return JSON.parse(text.toString('utf8')) as LlmCredential;
  }
}
