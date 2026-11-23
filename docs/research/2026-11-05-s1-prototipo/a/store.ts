import type { Prisma, PrismaClient } from '../generated/a/client.js';
import { canonicalJson, RevisionConflict, sha256, type CvContent, type CvStore, type ElementRef } from '../cv.js';
import { upgrade } from './upgrade.js';

const json = (content: CvContent) => content as unknown as Prisma.InputJsonValue;

function findItem(node: unknown, id: string): Record<string, unknown> | undefined {
  if (!node || typeof node !== 'object') return undefined;
  if (!Array.isArray(node) && (node as { id?: unknown }).id === id) return node as Record<string, unknown>;
  for (const child of Object.values(node)) {
    const found = findItem(child, id);
    if (found) return found;
  }
  return undefined;
}

export class DocumentCvStore implements CvStore {
  constructor(
    private readonly db: PrismaClient,
    private readonly schemaVersion = 1,
  ) {}

  async createBase(content: CvContent): Promise<string> {
    const cv = await this.db.cv.create({
      data: { kind: 'BASE', schemaVersion: content.schemaVersion, content: json(content) },
      select: { id: true },
    });
    return cv.id;
  }

  async read(cvId: string): Promise<{ content: CvContent; revision: number }> {
    const cv = await this.db.cv.findUniqueOrThrow({ where: { id: cvId }, select: { content: true, revision: true } });
    return { content: upgrade(cv.content as unknown as CvContent, this.schemaVersion), revision: cv.revision };
  }

  async save(cvId: string, content: CvContent, expectedRevision: number): Promise<number> {
    const { count } = await this.db.cv.updateMany({
      where: { id: cvId, revision: expectedRevision },
      data: { content: json(content), schemaVersion: content.schemaVersion, revision: { increment: 1 } },
    });
    if (count === 0) throw new RevisionConflict(cvId, expectedRevision);
    return expectedRevision + 1;
  }

  async editElement(cvId: string, ref: ElementRef, value: unknown): Promise<void> {
    const { content, revision } = await this.read(cvId);
    const item = findItem(content, ref.itemId);
    if (!item) throw new Error(`Element ${ref.itemId} not found in Cv ${cvId}`);
    item[ref.field ?? 'text'] = value;
    await this.save(cvId, content, revision);
  }

  async deriveVersion(baseId: string): Promise<string> {
    const base = await this.db.cv.findUniqueOrThrow({ where: { id: baseId }, select: { content: true, schemaVersion: true } });
    const version = await this.db.cv.create({
      data: { kind: 'VERSION', baseCvId: baseId, schemaVersion: base.schemaVersion, content: base.content as Prisma.InputJsonValue },
      select: { id: true },
    });
    return version.id;
  }

  async freezeSubmitted(versionId: string): Promise<string> {
    const version = await this.db.cv.findUniqueOrThrow({ where: { id: versionId }, select: { content: true, schemaVersion: true } });
    const submitted = await this.db.submittedCv.create({
      data: {
        sourceCvId: versionId,
        schemaVersion: version.schemaVersion,
        content: version.content as Prisma.InputJsonValue,
        contentSha256: sha256(canonicalJson(version.content)),
      },
      select: { id: true },
    });
    return submitted.id;
  }

  async readSubmitted(id: string): Promise<CvContent> {
    const submitted = await this.db.submittedCv.findUniqueOrThrow({ where: { id }, select: { content: true } });
    return upgrade(submitted.content as unknown as CvContent, this.schemaVersion);
  }

  async resolve(cvId: string, elementId: string): Promise<Record<string, unknown> | undefined> {
    const { content } = await this.read(cvId);
    return findItem(content, elementId);
  }
}
