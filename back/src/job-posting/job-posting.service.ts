import { Injectable } from '@nestjs/common';
import type { Language } from '../language/index.js';
import { MetricsService } from '../metrics/index.js';
import { PrismaService } from '../prisma/index.js';
import type {
  CreateJobPostingDto,
  JobPostingDto,
  JobPostingSummaryDto,
  UpdateJobPostingDto,
} from './job-posting.dto.js';
import { detectLanguage } from './language.js';

const SUMMARY = { id: true, company: true, role: true, publishedOn: true, language: true, createdAt: true } as const;

@Injectable()
export class JobPostingService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly metrics: MetricsService,
  ) {}

  /** `sampleId` lo pasan solo los datos de ejemplo, que no son un hecho del usuario y no cuentan en las métricas. */
  async create(accountId: string, input: CreateJobPostingDto, sampleId?: string): Promise<JobPostingDto> {
    const { company, role, text } = input;
    const row = await this.prisma.jobPosting.create({
      data: {
        id: sampleId,
        accountId,
        company,
        role,
        location: input.location ?? null,
        text,
        publishedOn: toDate(input.publishedOn ?? null),
        language: input.language ?? detectLanguage(text),
      },
    });
    if (!sampleId) {
      await this.metrics.record(accountId, { type: 'job_posting.loaded', jobPostingId: row.id, data: {} });
    }
    return toDto(row);
  }

  async list(accountId: string): Promise<JobPostingSummaryDto[]> {
    const rows = await this.prisma.jobPosting.findMany({
      where: { accountId },
      orderBy: [{ createdAt: 'desc' }, { id: 'asc' }],
      select: SUMMARY,
    });
    return rows.map(toSummary);
  }

  async find(accountId: string, id: string): Promise<JobPostingDto> {
    return toDto(await this.prisma.jobPosting.findUniqueOrThrow({ where: { id, accountId } }));
  }

  async update(accountId: string, id: string, input: UpdateJobPostingDto): Promise<JobPostingDto> {
    const { company, role, location, language } = input;
    const row = await this.prisma.jobPosting.update({
      where: { id, accountId },
      data: { company, role, location, language, publishedOn: input.publishedOn && toDate(input.publishedOn) },
    });
    return toDto(row);
  }

  async delete(accountId: string, id: string): Promise<void> {
    await this.prisma.jobPosting.delete({ where: { id, accountId } });
  }

  /** `false` si la oferta cambió desde que se leyó `read`: no se borra. */
  async deleteIfUnchanged(accountId: string, read: JobPostingDto): Promise<boolean> {
    const { id, company, role, location, text, language, publishedOn } = read;
    const { count } = await this.prisma.jobPosting.deleteMany({
      where: { id, accountId, company, role, location, text, language, publishedOn: toDate(publishedOn) },
    });
    return count > 0;
  }
}

interface SummaryRow {
  id: string;
  company: string;
  role: string;
  publishedOn: Date | null;
  language: Language;
  createdAt: Date;
}

function toSummary({ id, company, role, publishedOn, language, createdAt }: SummaryRow): JobPostingSummaryDto {
  return {
    id,
    company,
    role,
    publishedOn: publishedOn?.toISOString().slice(0, 10) ?? null,
    language,
    createdAt: createdAt.toISOString(),
  };
}

function toDto(row: SummaryRow & { location: string | null; text: string }): JobPostingDto {
  return { ...toSummary(row), location: row.location, text: row.text };
}

function toDate(calendarDate: string | null): Date | null {
  return calendarDate === null ? null : new Date(`${calendarDate}T00:00:00Z`);
}
