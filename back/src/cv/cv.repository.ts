import { Injectable } from '@nestjs/common';
import { isDeepStrictEqual } from 'node:util';
import type { Language } from '../language/index.js';
import { ProblemException, type FieldProblemDto } from '../problem/index.js';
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
        ...contentColumns(content),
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

  /** Guarda solo si `revision` es la última. Si no, y alguien guardó otra cosa, tira `conflict`. */
  async saveBaseContent(accountId: string, id: string, input: { revision: number; content: CvContentDto }) {
    const { content, problems } = validateCvContent(input.content);
    if (!content) throw invalidContent(problems);
    const [saved] = await this.prisma.cv.updateManyAndReturn({
      where: { id, accountId, kind: 'BASE', revision: input.revision },
      data: { ...contentColumns(content), revision: { increment: 1 } },
      select: { revision: true, updatedAt: true },
    });
    if (saved) return { ...saved, content };

    const current = await this.findBase(accountId, id);
    // El mismo documento otra vez: el guardado había entrado y se perdió la respuesta. Más adelante que la revisión
    // siguiente hubo otro cambio, que puede ser el idioma.
    if (current.revision === input.revision + 1 && isDeepStrictEqual(current.content, content)) return current;
    throw new ProblemException('conflict', `El CV cambió: va por la revisión ${current.revision}.`);
  }

  /** Cambia solo lo que viene. El idioma cambia el papel y sube la `revision`; el nombre no. */
  async updateBase(accountId: string, id: string, { name, language }: { name?: string; language?: Language }) {
    const where = { id, accountId, kind: 'BASE' } as const;
    return this.prisma.$transaction(async (tx) => {
      if (name !== undefined) await tx.cv.updateMany({ where: { ...where, name: { not: name } }, data: { name } });
      if (language !== undefined) {
        await tx.cv.updateMany({
          where: { ...where, language: { not: language } },
          data: { language, revision: { increment: 1 } },
        });
      }
      return tx.cv.findUniqueOrThrow({ where, select: SUMMARY });
    });
  }

  /** Borra el CV y lo que cuelga de él en este módulo. Lo de otro módulo lo resuelve el `onDelete` de su tabla. */
  async deleteBase(accountId: string, id: string): Promise<void> {
    await this.prisma.$transaction(async (tx) => {
      // Una exportación en curso espera acá y después no encuentra el CV: no queda entre los dos borrados.
      await tx.$queryRaw`SELECT 1 FROM cv WHERE id = ${id}::uuid AND account_id = ${accountId}::uuid FOR UPDATE`;
      await tx.cvExport.deleteMany({ where: { accountId, cv: { id, accountId, kind: 'BASE' } } });
      await tx.cv.delete({ where: { id, accountId, kind: 'BASE' } });
    });
  }

  /** Borra solo si nadie lo cambió desde que se leyó y nunca se exportó. */
  async deleteBaseIfUnchanged(
    accountId: string,
    { id, name, language, revision }: { id: string; name: string; language: Language; revision: number },
  ): Promise<boolean> {
    const { count } = await this.prisma.cv.deleteMany({
      where: { id, accountId, kind: 'BASE', name, language, revision, exports: { none: {} } },
    });
    return count > 0;
  }
}

function contentColumns(content: CvContentDto) {
  return { content: content as unknown as Prisma.InputJsonObject, schemaVersion: content.schemaVersion };
}

function invalidContent(problems: FieldProblemDto[]): ProblemException {
  const errors = problems.map((problem) => ({ ...problem, field: `content.${problem.field}` }));
  return new ProblemException('validation_failed', undefined, errors);
}

function validContent(raw: unknown): CvContentDto {
  const { content, problems } = validateCvContent(raw);
  if (!content) {
    throw new Error(`El contenido del CV no cumple el esquema: ${problems.map(({ field }) => field).join(', ')}`);
  }
  return content;
}
