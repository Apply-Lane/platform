import { Injectable } from '@nestjs/common';
import type { BaseCvDto, BaseCvSummaryDto, CreateBaseCvDto } from './base-cv.dto.js';
import { emptyCvContent } from './cv-content.js';
import { CvRepository } from './cv.repository.js';

@Injectable()
export class BaseCvService {
  constructor(private readonly cvs: CvRepository) {}

  async create(accountId: string, { name, language }: CreateBaseCvDto): Promise<BaseCvDto> {
    return toDto(await this.cvs.createBase(accountId, { name, language, content: emptyCvContent() }));
  }

  async list(accountId: string): Promise<BaseCvSummaryDto[]> {
    return (await this.cvs.listBase(accountId)).map(toSummary);
  }

  async find(accountId: string, id: string): Promise<BaseCvDto> {
    return toDto(await this.cvs.findBase(accountId, id));
  }
}

type SummaryRow = Omit<BaseCvSummaryDto, 'updatedAt'> & { updatedAt: Date };

function toSummary({ id, name, language, updatedAt }: SummaryRow): BaseCvSummaryDto {
  return { id, name, language, updatedAt: updatedAt.toISOString() };
}

function toDto(row: SummaryRow & Pick<BaseCvDto, 'revision' | 'content'>): BaseCvDto {
  return { ...toSummary(row), revision: row.revision, content: row.content };
}
