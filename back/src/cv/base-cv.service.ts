import { Injectable } from '@nestjs/common';
import type {
  BaseCvDto,
  BaseCvSummaryDto,
  CreateBaseCvDto,
  DuplicateBaseCvDto,
  SaveCvContentDto,
  SavedCvContentDto,
  UpdateBaseCvDto,
} from './base-cv.dto.js';
import type { CvContentDto } from './cv-content.dto.js';
import { emptyCvContent, withNewIds } from './cv-content.js';
import { cvWarnings } from './cv-warnings.js';
import { CvRepository } from './cv.repository.js';

@Injectable()
export class BaseCvService {
  constructor(private readonly cvs: CvRepository) {}

  /** Por la API un CV base nace vacío y con un id al azar: `content` e `id` los pasan solo los datos de ejemplo. */
  async create(
    accountId: string,
    { name, language, content = emptyCvContent() }: CreateBaseCvDto & { content?: CvContentDto },
    id?: string,
  ): Promise<BaseCvDto> {
    return toDto(await this.cvs.createBase(accountId, { id, name, language, content }));
  }

  async list(accountId: string): Promise<BaseCvSummaryDto[]> {
    return (await this.cvs.listBase(accountId)).map(toSummary);
  }

  async find(accountId: string, id: string): Promise<BaseCvDto> {
    return toDto(await this.cvs.findBase(accountId, id));
  }

  async saveContent(accountId: string, id: string, input: SaveCvContentDto): Promise<SavedCvContentDto> {
    const { revision, updatedAt, content } = await this.cvs.saveBaseContent(accountId, id, input);
    return { revision, updatedAt: updatedAt.toISOString(), warnings: cvWarnings(content) };
  }

  /** Un CV base independiente, con el contenido de otro. */
  async duplicate(accountId: string, id: string, { name, language }: DuplicateBaseCvDto): Promise<BaseCvSummaryDto> {
    const { content } = await this.cvs.findBase(accountId, id);
    return toSummary(await this.cvs.createBase(accountId, { name, language, content: withNewIds(content) }));
  }

  async update(accountId: string, id: string, input: UpdateBaseCvDto): Promise<BaseCvSummaryDto> {
    return toSummary(await this.cvs.updateBase(accountId, id, input));
  }

  delete(accountId: string, id: string): Promise<void> {
    return this.cvs.deleteBase(accountId, id);
  }

  /** `false` si el CV cambió desde que se leyó `read`, o si se exportó: no se borra. */
  deleteIfUnchanged(accountId: string, read: BaseCvDto): Promise<boolean> {
    return this.cvs.deleteBaseIfUnchanged(accountId, read);
  }
}

type SummaryRow = Omit<BaseCvSummaryDto, 'updatedAt'> & { updatedAt: Date };

function toSummary({ id, name, language, updatedAt }: SummaryRow): BaseCvSummaryDto {
  return { id, name, language, updatedAt: updatedAt.toISOString() };
}

function toDto(row: SummaryRow & Pick<BaseCvDto, 'revision' | 'content'>): BaseCvDto {
  return { ...toSummary(row), revision: row.revision, content: row.content, warnings: cvWarnings(row.content) };
}
