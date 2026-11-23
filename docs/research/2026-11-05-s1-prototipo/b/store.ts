import { randomUUID } from 'node:crypto';
import type { Prisma, PrismaClient } from '../generated/b/client.js';
import { RevisionConflict, type Bullet, type CvContent, type CvStore, type DateRange, type ElementRef } from '../cv.js';

type Row = Record<string, unknown>;
type Db = PrismaClient | Prisma.TransactionClient;
type Delegate = {
  createMany(args: { data: Row[] }): Promise<unknown>;
  update(args: { where: Row; data: Row }): Promise<unknown>;
  updateMany(args: { where: Row; data: Row }): Promise<{ count: number }>;
  deleteMany(args: { where: Row }): Promise<unknown>;
  findFirst(args: { where: Row }): Promise<Row | null>;
};

const byPosition = { orderBy: { position: 'asc' } } as const;
const include = {
  contact: true,
  links: byPosition,
  summary: true,
  experiences: byPosition,
  experienceBullets: byPosition,
  educations: byPosition,
  educationBullets: byPosition,
  skillGroups: byPosition,
  skills: byPosition,
  projects: byPosition,
  projectBullets: byPosition,
  languages: byPosition,
  certifications: byPosition,
  customSections: byPosition,
  customSectionItems: byPosition,
  customSectionBullets: byPosition,
} satisfies Prisma.CvInclude;
type LoadedCv = Prisma.CvGetPayload<{ include: typeof include }>;
type Relation = keyof typeof include;
type Rows = Record<Relation, Row[]>;

const tables: { relation: Relation; delegate: keyof Prisma.TransactionClient; key: string; fields: string[] }[] = [
  { relation: 'contact', delegate: 'cvContact', key: 'cvId', fields: ['fullName', 'headline', 'email', 'phone', 'location'] },
  { relation: 'links', delegate: 'contactLink', key: 'id', fields: ['label', 'url'] },
  { relation: 'summary', delegate: 'cvSummary', key: 'id', fields: ['text'] },
  { relation: 'experiences', delegate: 'experience', key: 'id', fields: ['company', 'role', 'location', 'dates'] },
  { relation: 'experienceBullets', delegate: 'experienceBullet', key: 'id', fields: ['text'] },
  { relation: 'educations', delegate: 'education', key: 'id', fields: ['institution', 'degree', 'area', 'dates'] },
  { relation: 'educationBullets', delegate: 'educationBullet', key: 'id', fields: ['text'] },
  { relation: 'skillGroups', delegate: 'skillGroup', key: 'id', fields: ['name'] },
  { relation: 'skills', delegate: 'skill', key: 'id', fields: ['name'] },
  { relation: 'projects', delegate: 'project', key: 'id', fields: ['name', 'url', 'dates', 'technologies'] },
  { relation: 'projectBullets', delegate: 'projectBullet', key: 'id', fields: ['text'] },
  { relation: 'languages', delegate: 'languageItem', key: 'id', fields: ['language', 'level'] },
  { relation: 'certifications', delegate: 'certification', key: 'id', fields: ['name', 'issuer', 'date', 'url'] },
  { relation: 'customSections', delegate: 'customSection', key: 'id', fields: ['title'] },
  { relation: 'customSectionItems', delegate: 'customSectionItem', key: 'id', fields: ['title', 'subtitle', 'dates'] },
  { relation: 'customSectionBullets', delegate: 'customSectionBullet', key: 'id', fields: ['text'] },
];

const delegate = (db: Db, table: (typeof tables)[number]) => db[table.delegate] as unknown as Delegate;
const dateColumns = (d?: DateRange) => ({ startDate: d?.start ?? null, endDate: d?.end ?? null, current: d ? d.current : null });
const dateRange = (r: { startDate: string | null; endDate: string | null; current: boolean | null }) =>
  r.current === null ? {} : { dates: { start: r.startDate, end: r.endDate, current: r.current } };
const opt = <K extends string, V>(key: K, value: V | null) => (value === null ? {} : ({ [key]: value } as Record<K, V>));
const childrenOf = <T extends { position: number }>(rows: T[], key: keyof T, parentId: string) => rows.filter((r) => r[key] === parentId);
const bullets = (rows: { id: string; text: string }[]): Bullet[] => rows.map((b) => ({ id: b.id, text: b.text }));

function toRows(cv: CvContent, cvId: string, mapId?: (id: string) => string): Rows {
  const id = (old: string) => (mapId ? mapId(old) : old);
  const own = (old: string, position: number) => ({ id: id(old), cvId, position, sourceId: mapId ? old : null });
  const bulletRows = (parentKey: string, parentId: string, list: Bullet[]) =>
    list.map((b, i) => ({ ...own(b.id, i), [parentKey]: id(parentId), text: b.text }));
  const c = cv.contact;
  return {
    contact: [{ cvId, fullName: c.fullName, headline: c.headline ?? null, email: c.email ?? null, phone: c.phone ?? null, location: c.location ?? null }],
    links: c.links.map((l, i) => ({ ...own(l.id, i), label: l.label, url: l.url })),
    summary: cv.summary ? [{ id: id(cv.summary.id), cvId, text: cv.summary.text, sourceId: mapId ? cv.summary.id : null }] : [],
    experiences: cv.experience.map((e, i) => ({ ...own(e.id, i), company: e.company, role: e.role, location: e.location ?? null, ...dateColumns(e.dates) })),
    experienceBullets: cv.experience.flatMap((e) => bulletRows('experienceId', e.id, e.bullets)),
    educations: cv.education.map((e, i) => ({ ...own(e.id, i), institution: e.institution, degree: e.degree, area: e.area ?? null, ...dateColumns(e.dates) })),
    educationBullets: cv.education.flatMap((e) => bulletRows('educationId', e.id, e.bullets)),
    skillGroups: cv.skills.map((g, i) => ({ ...own(g.id, i), name: g.name })),
    skills: cv.skills.flatMap((g) => g.skills.map((s, i) => ({ ...own(s.id, i), skillGroupId: id(g.id), name: s.name }))),
    projects: cv.projects.map((p, i) => ({ ...own(p.id, i), name: p.name, url: p.url ?? null, ...dateColumns(p.dates), technologies: p.technologies })),
    projectBullets: cv.projects.flatMap((p) => bulletRows('projectId', p.id, p.bullets)),
    languages: cv.languages.map((l, i) => ({ ...own(l.id, i), language: l.language, level: l.level })),
    certifications: cv.certifications.map((x, i) => ({ ...own(x.id, i), name: x.name, issuer: x.issuer ?? null, date: x.date ?? null, url: x.url ?? null })),
    customSections: cv.customSections.map((s, i) => ({ ...own(s.id, i), title: s.title })),
    customSectionItems: cv.customSections.flatMap((s) =>
      s.items.map((it, i) => ({ ...own(it.id, i), customSectionId: id(s.id), title: it.title, subtitle: it.subtitle ?? null, ...dateColumns(it.dates) })),
    ),
    customSectionBullets: cv.customSections.flatMap((s) => s.items.flatMap((it) => bulletRows('customSectionItemId', it.id, it.bullets))),
  };
}

function toContent(cv: LoadedCv): CvContent {
  const c = cv.contact!;
  return {
    schemaVersion: cv.schemaVersion,
    contact: {
      fullName: c.fullName,
      ...opt('headline', c.headline),
      ...opt('email', c.email),
      ...opt('phone', c.phone),
      ...opt('location', c.location),
      links: cv.links.map((l) => ({ id: l.id, label: l.label, url: l.url })),
    },
    summary: cv.summary ? { id: cv.summary.id, text: cv.summary.text } : null,
    experience: cv.experiences.map((e) => ({
      id: e.id,
      company: e.company,
      role: e.role,
      ...opt('location', e.location),
      dates: { start: e.startDate, end: e.endDate, current: e.current },
      bullets: bullets(childrenOf(cv.experienceBullets, 'experienceId', e.id)),
    })),
    education: cv.educations.map((e) => ({
      id: e.id,
      institution: e.institution,
      degree: e.degree,
      ...opt('area', e.area),
      dates: { start: e.startDate, end: e.endDate, current: e.current },
      bullets: bullets(childrenOf(cv.educationBullets, 'educationId', e.id)),
    })),
    skills: cv.skillGroups.map((g) => ({
      id: g.id,
      name: g.name,
      skills: childrenOf(cv.skills, 'skillGroupId', g.id).map((s) => ({ id: s.id, name: s.name })),
    })),
    projects: cv.projects.map((p) => ({
      id: p.id,
      name: p.name,
      ...opt('url', p.url),
      ...dateRange(p),
      technologies: p.technologies,
      bullets: bullets(childrenOf(cv.projectBullets, 'projectId', p.id)),
    })),
    languages: cv.languages.map((l) => ({ id: l.id, language: l.language, level: l.level })),
    certifications: cv.certifications.map((x) => ({ id: x.id, name: x.name, ...opt('issuer', x.issuer), ...opt('date', x.date), ...opt('url', x.url) })),
    customSections: cv.customSections.map((s) => ({
      id: s.id,
      title: s.title,
      items: childrenOf(cv.customSectionItems, 'customSectionId', s.id).map((it) => ({
        id: it.id,
        title: it.title,
        ...opt('subtitle', it.subtitle),
        ...dateRange(it),
        bullets: bullets(childrenOf(cv.customSectionBullets, 'customSectionItemId', it.id)),
      })),
    })),
  };
}

async function insertRows(db: Db, rows: Rows): Promise<void> {
  for (const table of tables) {
    if (rows[table.relation].length > 0) await delegate(db, table).createMany({ data: rows[table.relation] });
  }
}

const changedColumns = (before: Row, after: Row) =>
  Object.fromEntries(Object.entries(after).filter(([k, v]) => k !== 'sourceId' && JSON.stringify(before[k]) !== JSON.stringify(v)));

async function applyDiff(db: Db, current: LoadedCv, next: Rows): Promise<void> {
  const before = (table: (typeof tables)[number]) => {
    const value = current[table.relation] as Row | Row[] | null;
    return new Map((value === null ? [] : Array.isArray(value) ? value : [value]).map((r) => [r[table.key], r]));
  };
  for (const table of tables) {
    const existing = before(table);
    const created = next[table.relation].filter((r) => !existing.has(r[table.key]));
    if (created.length > 0) await delegate(db, table).createMany({ data: created });
  }
  for (const table of tables) {
    const existing = before(table);
    for (const row of next[table.relation]) {
      const old = existing.get(row[table.key]);
      const data = old ? changedColumns(old, row) : {};
      if (Object.keys(data).length > 0) await delegate(db, table).update({ where: { [table.key]: row[table.key] }, data });
    }
  }
  for (const table of [...tables].reverse()) {
    const keep = new Set(next[table.relation].map((r) => r[table.key]));
    const removed = [...before(table).keys()].filter((k) => !keep.has(k));
    if (removed.length > 0) await delegate(db, table).deleteMany({ where: { [table.key]: { in: removed } } });
  }
}

export class TablesCvStore implements CvStore {
  constructor(private readonly db: PrismaClient) {}

  async createBase(content: CvContent): Promise<string> {
    return this.db.$transaction(async (tx) => {
      const cv = await tx.cv.create({ data: { kind: 'BASE', schemaVersion: content.schemaVersion }, select: { id: true } });
      await insertRows(tx, toRows(content, cv.id));
      return cv.id;
    });
  }

  async read(cvId: string): Promise<{ content: CvContent; revision: number }> {
    const cv = await this.db.cv.findUniqueOrThrow({ where: { id: cvId }, include });
    return { content: toContent(cv), revision: cv.revision };
  }

  async save(cvId: string, content: CvContent, expectedRevision: number): Promise<number> {
    return this.db.$transaction(async (tx) => {
      const { count } = await tx.cv.updateMany({ where: { id: cvId, revision: expectedRevision }, data: { revision: { increment: 1 } } });
      if (count === 0) throw new RevisionConflict(cvId, expectedRevision);
      const current = await tx.cv.findUniqueOrThrow({ where: { id: cvId }, include });
      await applyDiff(tx, current, toRows(content, cvId));
      return expectedRevision + 1;
    });
  }

  async editElement(cvId: string, ref: ElementRef, value: unknown): Promise<void> {
    const field = ref.field ?? 'text';
    const data = field === 'dates' ? dateColumns(value as DateRange) : { [field]: value };
    await this.db.$transaction(async (tx) => {
      for (const table of tables.filter((t) => t.key === 'id' && t.fields.includes(field))) {
        const { count } = await delegate(tx, table).updateMany({ where: { id: ref.itemId, cvId }, data });
        if (count > 0) {
          await tx.cv.update({ where: { id: cvId }, data: { revision: { increment: 1 } } });
          return;
        }
      }
      throw new Error(`Element ${ref.itemId} not found in Cv ${cvId}`);
    });
  }

  async deriveVersion(baseId: string): Promise<string> {
    return this.copy(baseId, 'VERSION');
  }

  async freezeSubmitted(versionId: string): Promise<string> {
    return this.copy(versionId, 'SUBMITTED');
  }

  async readSubmitted(id: string): Promise<CvContent> {
    const cv = await this.db.cv.findUniqueOrThrow({ where: { id, kind: 'SUBMITTED' }, include });
    return toContent(cv);
  }

  async resolve(cvId: string, elementId: string): Promise<Record<string, unknown> | undefined> {
    const chain: string[] = [];
    for (let id: string | null = cvId; id; id = (await this.db.cv.findUniqueOrThrow({ where: { id } })).sourceCvId) chain.unshift(id);
    for (const table of tables.filter((t) => t.key === 'id')) {
      let row = await delegate(this.db, table).findFirst({ where: { cvId: chain[0], id: elementId } });
      if (!row) continue;
      for (const id of chain.slice(1)) row = row && (await delegate(this.db, table).findFirst({ where: { cvId: id, sourceId: row.id } }));
      return row ?? undefined;
    }
    return undefined;
  }

  private async copy(sourceId: string, kind: 'VERSION' | 'SUBMITTED'): Promise<string> {
    return this.db.$transaction(async (tx) => {
      const source = await tx.cv.findUniqueOrThrow({ where: { id: sourceId }, include });
      const cv = await tx.cv.create({ data: { kind, sourceCvId: sourceId, schemaVersion: source.schemaVersion }, select: { id: true } });
      const ids = new Map<string, string>();
      const newId = (old: string) => ids.get(old) ?? ids.set(old, randomUUID()).get(old)!;
      await insertRows(tx, toRows(toContent(source), cv.id, newId));
      if (kind === 'SUBMITTED') await tx.cv.update({ where: { id: cv.id }, data: { frozenAt: new Date() } });
      return cv.id;
    });
  }
}
