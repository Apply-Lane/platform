import { Injectable } from '@nestjs/common';
import type { Language } from '../language/index.js';
import { PrismaService, type Prisma } from '../prisma/index.js';
import type { CvContentDto } from './cv-content.dto.js';
import { validateCvContent } from './cv-content.js';

const SUMMARY = { id: true, name: true, language: true, updatedAt: true } as const;

/** El único lugar que lee y escribe el contenido de un CV, siempre validado (ADR-0005). */
@Injectable()
export class CvRepository {
  constructor(private readonly prisma: PrismaService) {}

  async createBase(accountId: string, input: { id?: string; name: string; language: Language; content: CvContentDto }) {
    const content = validContent(input.content);
    const row = await this.prisma.cv.create({
      data: {
        id: input.id,
        accountId,
        kind: 'BASE',
        name: input.name,
        language: input.language,
        content: content as unknown as Prisma.InputJsonObject,
        schemaVersion: content.schemaVersion,
      },
    });
    return { ...row, content };
  }

  listBase(accountId: string) {
    return this.prisma.cv.findMany({
      where: { accountId, kind: 'BASE' },
      orderBy: [{ updatedAt: 'desc' }, { id: 'asc' }],
      select: SUMMARY,
    });
  }

  async findBase(accountId: string, id: string) {
    const row = await this.prisma.cv.findUniqueOrThrow({ where: { id, accountId, kind: 'BASE' } });
    return { ...row, content: validContent(row.content) };
  }

  async deleteBase(accountId: string, id: string): Promise<void> {
    await this.prisma.cv.delete({ where: { id, accountId, kind: 'BASE' } });
  }
}

function validContent(raw: unknown): CvContentDto {
  const { content, problems } = validateCvContent(raw);
  if (!content) {
    throw new Error(`El contenido del CV no cumple el esquema: ${problems.map(({ field }) => field).join(', ')}`);
  }
  return content;
}
