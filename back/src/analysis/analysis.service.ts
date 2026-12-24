import { Injectable } from '@nestjs/common';
import { BaseCvService, type BaseCvDto } from '../cv/index.js';
import { JobPostingService, type JobPostingDto } from '../job-posting/index.js';
import { Prisma, PrismaService } from '../prisma/index.js';
import { ProblemException } from '../problem/index.js';
import type { AnalysisResult } from './analysis-result.dto.js';
import type { AnalysisDto, AnalysisSummaryDto, CreateAnalysisDto } from './analysis.dto.js';
import { analyzeCv } from './analyze-cv.js';
import { elementIds } from './cv-location.js';

const SUMMARY = { id: true, jobPostingId: true, cvId: true, analyzedOn: true, createdAt: true } as const;
const NEWEST_FIRST = [{ createdAt: 'desc' }, { id: 'asc' }] as const;

@Injectable()
export class AnalysisService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly baseCvs: BaseCvService,
    private readonly jobPostings: JobPostingService,
  ) {}

  async create(accountId: string, jobPostingId: string, { cvId, today }: CreateAnalysisDto): Promise<AnalysisDto> {
    const [jobPosting, cv] = await Promise.all([
      this.jobPostings.find(accountId, jobPostingId),
      this.baseCvs.find(accountId, cvId),
    ]);
    if (!jobPosting.text.trim()) throw new ProblemException('job_posting_without_text');

    const result = analyzeCv({
      content: cv.content,
      cvLanguage: cv.language,
      jobPostingLanguage: jobPosting.language,
      today,
    });
    const row = await this.prisma.analysis
      .create({
        data: {
          accountId,
          jobPostingId,
          cvId,
          cvRevision: cv.revision,
          analyzedOn: new Date(`${today}T00:00:00Z`),
          result: result as unknown as Prisma.InputJsonObject,
        },
      })
      .catch((error: unknown) => {
        // Se borró la oferta o el CV desde que se leyeron.
        const isDeleted = error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2003';
        throw isDeleted ? new ProblemException('not_found') : error;
      });
    return toDto(row, cv, jobPosting);
  }

  async list(accountId: string, jobPostingId: string): Promise<AnalysisSummaryDto[]> {
    await this.jobPostings.find(accountId, jobPostingId);
    const rows = await this.prisma.analysis.findMany({
      where: { accountId, jobPostingId },
      orderBy: [...NEWEST_FIRST],
      select: SUMMARY,
    });
    return this.withCvNames(accountId, rows);
  }

  async listLatest(accountId: string): Promise<AnalysisSummaryDto[]> {
    // El `distinct` de Prisma se resuelve en memoria: leería todo el historial.
    const rows = await this.prisma.$queryRaw<SummaryRow[]>`
      SELECT DISTINCT ON (job_posting_id)
        id, job_posting_id AS "jobPostingId", cv_id AS "cvId", analyzed_on AS "analyzedOn", created_at AS "createdAt"
      FROM analyses
      WHERE account_id = ${accountId}::uuid
      ORDER BY job_posting_id, created_at DESC, id`;
    return this.withCvNames(accountId, rows);
  }

  async find(accountId: string, jobPostingId: string, id: string): Promise<AnalysisDto> {
    const row = await this.prisma.analysis.findUniqueOrThrow({ where: { id, accountId, jobPostingId } });
    const [cv, jobPosting] = await Promise.all([
      this.baseCvs.find(accountId, row.cvId),
      this.jobPostings.find(accountId, jobPostingId),
    ]);
    return toDto(row, cv, jobPosting);
  }

  /** Un CV que se borró entre las dos lecturas se llevó sus análisis. */
  private async withCvNames(accountId: string, rows: SummaryRow[]): Promise<AnalysisSummaryDto[]> {
    if (rows.length === 0) return [];
    const names = new Map((await this.baseCvs.list(accountId)).map(({ id, name }) => [id, name]));
    return rows.flatMap((row) => {
      const cvName = names.get(row.cvId);
      return cvName === undefined ? [] : [toSummary(row, cvName)];
    });
  }
}

interface SummaryRow {
  id: string;
  jobPostingId: string;
  cvId: string;
  analyzedOn: Date;
  createdAt: Date;
}

function toSummary(row: SummaryRow, cvName: string): AnalysisSummaryDto {
  const { id, jobPostingId, cvId, analyzedOn, createdAt } = row;
  return {
    id,
    jobPostingId,
    cvId,
    cvName,
    analyzedOn: analyzedOn.toISOString().slice(0, 10),
    createdAt: createdAt.toISOString(),
  };
}

function toDto(
  row: SummaryRow & { cvRevision: number; result: Prisma.JsonValue },
  cv: BaseCvDto,
  jobPosting: JobPostingDto,
): AnalysisDto {
  // Lo escribe solo `create`, con este tipo.
  const result = row.result as unknown as AnalysisResult;
  const present = new Set(elementIds(cv.content));
  return {
    ...toSummary(row, cv.name),
    cvRevision: row.cvRevision,
    cvChanged: row.cvRevision !== cv.revision,
    jobPostingChanged: result.requirements.computed.language.jobPosting !== jobPosting.language,
    removedElementIds: [...new Set(namedElements(result))].filter((id) => !present.has(id)),
    ...result,
  };
}

function namedElements({ parsing, requirements }: AnalysisResult): string[] {
  const locations = [...parsing.checks.flatMap(({ findings }) => findings), ...requirements.computed.gaps];
  return locations.flatMap(({ elementId }) => elementId ?? []);
}
