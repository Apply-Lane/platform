import { Injectable, Logger } from '@nestjs/common';
import { createHash } from 'node:crypto';
import { MetricsService } from '../metrics/index.js';
import { PdfClient } from '../pdf/index.js';
import { Prisma, PrismaService } from '../prisma/index.js';
import { ProblemException } from '../problem/index.js';
import type { CvContentDto } from './cv-content.dto.js';
import type { CvExportDto } from './cv-export.dto.js';
import { CvRepository } from './cv.repository.js';
import { exportFileName } from './export-file-name.js';
import { CV_TEMPLATE_VERSION, renderCvDocument } from './template/index.js';

@Injectable()
export class CvExportService {
  private readonly logger = new Logger('CvExport');

  constructor(
    private readonly prisma: PrismaService,
    private readonly cvs: CvRepository,
    private readonly pdf: PdfClient,
    private readonly metrics: MetricsService,
  ) {}

  async exportBase(accountId: string, cvId: string, revision: number): Promise<CvExportDto> {
    const cv = await this.cvs.findBase(accountId, cvId);
    if (cv.revision !== revision) {
      throw new ProblemException('conflict', `El CV cambió: va por la revisión ${cv.revision}.`);
    }
    const key = { cvId, revision, templateVersion: CV_TEMPLATE_VERSION };
    const row =
      (await this.prisma.cvExport.findUnique(summaryOf(accountId, key))) ?? (await this.print(accountId, key, cv));
    return { ...row, createdAt: row.createdAt.toISOString() };
  }

  async findFile(accountId: string, id: string): Promise<{ pdf: Uint8Array; fileName: string }> {
    const { pdf, content, cv } = await this.prisma.cvExport.findUniqueOrThrow({
      where: { id, accountId },
      select: { pdf: true, content: true, cv: { select: { name: true } } },
    });
    const { contact } = content as unknown as CvContentDto;
    return { pdf, fileName: exportFileName(contact.fullName, cv.name) };
  }

  private async print(accountId: string, key: ExportKey, { content, language }: PrintableCv) {
    const startedAt = performance.now();
    // El nombre del CV es del usuario y no sale en el papel: tampoco como título del PDF.
    const pdf = await this.pdf.print(renderCvDocument(content, language, content.contact.fullName.trim() || 'CV'));
    // Dos pedidos a la vez imprimen los dos, y queda una sola fila: la del que llegó primero.
    const { count } = await this.prisma.cvExport
      .createMany({
        data: {
          ...key,
          accountId,
          content: content as unknown as Prisma.InputJsonObject,
          schemaVersion: content.schemaVersion,
          contentSha256: sha256(canonicalJson(content)),
          pdf,
          pdfSha256: sha256(pdf),
        },
        skipDuplicates: true,
      })
      .catch(cvGone);
    const row = await this.prisma.cvExport.findUniqueOrThrow(summaryOf(accountId, key));
    if (count === 0) return row;
    await this.metrics.record(accountId, { type: 'cv.exported', cvId: key.cvId, data: { exportId: row.id } });
    this.logger.log('CV exportado', {
      exportId: row.id,
      cvId: key.cvId,
      revision: key.revision,
      bytes: pdf.byteLength,
      durationMs: Math.round(performance.now() - startedAt),
    });
    return row;
  }
}

/** La clave foránea falla si el CV se borró mientras se imprimía. */
function cvGone(error: unknown): never {
  if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2003') {
    throw new ProblemException('not_found');
  }
  throw error;
}

interface ExportKey {
  cvId: string;
  revision: number;
  templateVersion: number;
}

function summaryOf(accountId: string, key: ExportKey) {
  return {
    where: { accountId, cvId_revision_templateVersion: key },
    select: { id: true, revision: true, createdAt: true },
  };
}

type PrintableCv = Awaited<ReturnType<CvRepository['findBase']>>;

function sha256(data: string | Uint8Array): string {
  return createHash('sha256').update(data).digest('hex');
}

/** Con las claves en orden: PostgreSQL no conserva el que tenían, y el hash se tiene que poder repetir. */
function canonicalJson(value: unknown): string {
  return JSON.stringify(value, (_key, item: unknown) =>
    item !== null && typeof item === 'object' && !Array.isArray(item)
      ? Object.fromEntries(Object.entries(item).sort(([a], [b]) => (a < b ? -1 : 1)))
      : item,
  );
}
