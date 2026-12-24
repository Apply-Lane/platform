import { createHash, randomUUID } from 'node:crypto';
import { readFileSync } from 'node:fs';
import request from 'supertest';
import { CvRepository } from '../src/cv/cv.repository.js';
import { CV_TEMPLATE_VERSION } from '../src/cv/template/index.js';
import { MetricsService } from '../src/metrics/index.js';
import { PdfClient } from '../src/pdf/index.js';
import { PrismaService } from '../src/prisma/index.js';
import { ProblemException } from '../src/problem/index.js';
import { startAsNewAccount, type AccountApp } from './accounts.js';
import { deferred } from './deferred.js';

const sample = (name = 'cv-es') =>
  JSON.parse(readFileSync(new URL(`./fixtures/cv/${name}.json`, import.meta.url), 'utf8'));

/** Calculado aparte, con las claves en orden: `json.dumps(cv, sort_keys=True, separators=(',', ':'), ensure_ascii=False)`. */
const CONTENT_SHA256 = 'da03f352f0f5c410bd0023f8f2095ef54cb6230e1148af1b902f2892e4830b3d';

let account: AccountApp;
const api = (of: AccountApp = account) => request(of.app.getHttpServer());
const events = () => account.app.get(MetricsService).list(account.accountId);
/** El `pdf` falso devuelve el HTML que recibió. */
const pdfClient = () => account.app.get(PdfClient);

/** Un CV con el contenido de ejemplo: queda en la revisión 2. */
async function createCv({ name = 'Backend', language = 'es', content = sample() } = {}): Promise<string> {
  const { body } = await api().post('/api/base-cvs').send({ name, language }).expect(201);
  await api().put(`/api/base-cvs/${body.id}/content`).send({ revision: 1, content }).expect(200);
  return body.id;
}

const exportCv = (id: string, revision = 2, of?: AccountApp) =>
  api(of).post(`/api/base-cvs/${id}/exports`).send({ revision });

const download = (id: string, of?: AccountApp) => api(of).get(`/api/cv-exports/${id}/pdf`).buffer();

async function exportAndDownload(id: string) {
  const { body } = await exportCv(id).expect(201);
  return download(body.id).expect(200);
}

beforeEach(async () => {
  account = await startAsNewAccount();
});

afterEach(async () => {
  vi.restoreAllMocks();
  await account.app.close();
});

describe('Exportar un CV base', () => {
  it('imprime el mismo cuerpo que la vista previa, con el idioma y el nombre de la persona', async () => {
    const content = sample('cv-en');
    const id = await createCv({ language: 'en', content });

    const response = await exportAndDownload(id);

    const preview = await api().post('/api/cv-preview').send({ language: 'en', content }).expect(200);
    const html = response.body.toString('utf8');
    expect(response.headers['content-type']).toBe('application/pdf');
    expect(html).toContain(`<body>${preview.body.html}</body>`);
    expect(html).toContain('<html lang="en">');
    expect(html).toContain(`<title>${content.contact.fullName}</title>`);
  });

  it('devuelve la exportación con la revisión que imprimió, y la registra', async () => {
    const id = await createCv();

    const { body } = await exportCv(id).expect(201);

    expect(body).toEqual({
      id: expect.stringMatching(/^[0-9a-f-]{36}$/),
      revision: 2,
      createdAt: expect.stringMatching(/^\d{4}-\d{2}-\d{2}T.*Z$/),
    });
    expect(await events()).toEqual([
      { type: 'cv.exported', cvId: id, data: { exportId: body.id }, occurredAt: expect.any(Date) },
    ]);
  });

  it('exportar otra vez sin cambios devuelve la misma, sin imprimir ni registrar de nuevo', async () => {
    const id = await createCv();
    const first = await exportCv(id).expect(201);
    const print = vi.spyOn(pdfClient(), 'print');

    const second = await exportCv(id).expect(201);

    expect(second.body).toEqual(first.body);
    expect(print).not.toHaveBeenCalled();
    expect(await events()).toHaveLength(1);
  });

  it('dos pedidos a la vez dejan una sola exportación y un solo evento', async () => {
    const id = await createCv();
    // Los dos imprimen antes de que el otro haya guardado nada.
    const both = deferred<void>();
    const printed = new TextEncoder().encode('%PDF-1.4');
    const print = vi.spyOn(pdfClient(), 'print').mockImplementation(async () => {
      if (print.mock.calls.length === 2) both.resolve();
      await both.promise;
      return printed;
    });

    const [first, second] = await Promise.all([exportCv(id).expect(201), exportCv(id).expect(201)]);

    expect(first.body).toEqual(second.body);
    expect(await events()).toHaveLength(1);
  });

  it('un pedido repetido que termina después de exportar un cambio no registra de nuevo la anterior', async () => {
    const id = await createCv();
    await exportCv(id).expect(201);
    const cvs = account.app.get(CvRepository);
    const findBase = cvs.findBase.bind(cvs);
    const [read, released] = [deferred<void>(), deferred<void>()];
    vi.spyOn(cvs, 'findBase').mockImplementationOnce(async (...args) => {
      const cv = await findBase(...args);
      read.resolve();
      await released.promise;
      return cv;
    });
    const repeated = exportCv(id).expect(201).then();
    await read.promise;
    await api()
      .put(`/api/base-cvs/${id}/content`)
      .send({ revision: 2, content: sample('cv-en') })
      .expect(200);
    await exportCv(id, 3).expect(201);

    released.resolve();
    await repeated;

    expect(await events()).toHaveLength(2);
  });

  it('después de un cambio exporta de nuevo, y la anterior queda como estaba', async () => {
    const id = await createCv();
    const before = (await exportCv(id).expect(201)).body;
    const content = { ...sample(), summary: { ...sample().summary, text: 'Un resumen nuevo.' } };
    await api().put(`/api/base-cvs/${id}/content`).send({ revision: 2, content }).expect(200);

    const after = (await exportCv(id, 3).expect(201)).body;

    expect(after).toMatchObject({ revision: 3 });
    expect((await download(after.id)).body.toString()).toContain('Un resumen nuevo.');
    expect((await download(before.id)).body.toString()).not.toContain('Un resumen nuevo.');
    expect(await events()).toHaveLength(2);
  });

  it('si el CV cambió desde que el usuario lo vio, responde 409 y no exporta', async () => {
    const id = await createCv();

    const { body } = await exportCv(id, 1).expect(409);

    expect(body.code).toBe('conflict');
    expect(await events()).toEqual([]);
  });

  it('si el PDF no se puede generar, responde su error y no registra nada; después se puede exportar', async () => {
    const id = await createCv();
    vi.spyOn(pdfClient(), 'print').mockRejectedValueOnce(new ProblemException('pdf_unavailable'));

    const { body } = await exportCv(id).expect(503);

    expect(body.code).toBe('pdf_unavailable');
    expect(await events()).toEqual([]);
    await exportCv(id).expect(201);
    expect(await events()).toHaveLength(1);
  });

  it('guarda el contenido y el PDF con su sha256, y con qué template se hizo', async () => {
    const id = await createCv();
    const same = await createCv({ name: 'Otro' });
    const { body } = await exportCv(id).expect(201);
    const other = (await exportCv(same).expect(201)).body;
    const { cvExport } = account.app.get(PrismaService);

    const row = await cvExport.findUniqueOrThrow({ where: { id: body.id } });

    expect(row).toMatchObject({ content: sample(), schemaVersion: 1, templateVersion: CV_TEMPLATE_VERSION });
    const downloaded = (await download(body.id)).body;
    expect(row.pdfSha256).toBe(createHash('sha256').update(downloaded).digest('hex'));
    expect(row.contentSha256).toBe(CONTENT_SHA256);
    expect(await cvExport.findUniqueOrThrow({ where: { id: other.id } })).toMatchObject({
      contentSha256: row.contentSha256,
    });
  });

  it('no exporta un CV que no existe ni una versión de CV, y pide la revisión', async () => {
    const id = await createCv();

    await exportCv(randomUUID()).expect(404);
    await download(randomUUID()).expect(404);
    expect((await api().post(`/api/base-cvs/${id}/exports`).send({}).expect(400)).body.code).toBe('validation_failed');
    await account.app.get(PrismaService).cv.update({ where: { id }, data: { kind: 'VERSION' } });
    await exportCv(id).expect(404);
  });

  it('otra cuenta no puede exportar ni descargar', async () => {
    const id = await createCv();
    const { body } = await exportCv(id).expect(201);
    const other = await startAsNewAccount();
    try {
      await exportCv(id, 2, other).expect(404);
      await download(body.id, other).expect(404);
      expect(await other.app.get(MetricsService).list(other.accountId)).toEqual([]);
    } finally {
      await other.app.close();
    }
  });
});

describe('Exportar después de cambiar el nombre o el idioma', () => {
  const update = (id: string, body: object) => api().patch(`/api/base-cvs/${id}`).send(body).expect(200);

  it('con otro nombre devuelve la misma exportación, y el archivo baja con el nombre nuevo', async () => {
    const id = await createCv();
    const before = (await exportCv(id).expect(201)).body;

    await update(id, { name: 'Semi senior', language: 'es' });

    expect((await exportCv(id).expect(201)).body).toEqual(before);
    expect((await download(before.id)).headers['content-disposition']).toContain('Semi senior.pdf');
    expect(await events()).toHaveLength(1);
  });

  it('en otro idioma imprime de nuevo, y pide la revisión nueva', async () => {
    const id = await createCv();
    const before = (await exportCv(id).expect(201)).body;

    await update(id, { name: 'Backend', language: 'en' });

    await exportCv(id, 2).expect(409);
    const after = (await exportCv(id, 3).expect(201)).body;
    expect((await download(after.id)).body.toString()).toContain('<html lang="en">');
    expect((await download(before.id)).body.toString()).toContain('<html lang="es">');
  });
});

describe('Borrar un CV base exportado', () => {
  const remove = (id: string) => api().delete(`/api/base-cvs/${id}`);

  it('borra también sus exportaciones, deja las de otros CVs y no toca las métricas', async () => {
    const [id, kept] = [await createCv(), await createCv()];
    const gone = (await exportCv(id).expect(201)).body;
    const other = (await exportCv(kept).expect(201)).body;
    const recorded = await events();

    await remove(id).expect(204);

    await download(gone.id).expect(404);
    await download(other.id).expect(200);
    expect(await events()).toEqual(recorded);
  });

  it('si se borra mientras se exporta, la exportación responde 404 y no registra nada', async () => {
    const id = await createCv();
    const [printing, released] = [deferred<void>(), deferred<void>()];
    vi.spyOn(pdfClient(), 'print').mockImplementationOnce(async () => {
      printing.resolve();
      await released.promise;
      return new TextEncoder().encode('%PDF-1.4');
    });
    const exporting = exportCv(id).then((response) => response);
    await printing.promise;

    await remove(id).expect(204);
    released.resolve();

    const { status, body } = await exporting;
    expect([status, body.code]).toEqual([404, 'not_found']);
    expect(await events()).toEqual([]);
  });

  it('si una exportación se está guardando justo cuando se borra, se borra con el CV', async () => {
    const id = await createCv();
    const { body } = await exportCv(id).expect(201);
    const prisma = account.app.get(PrismaService);
    const row = await prisma.cvExport.findUniqueOrThrow({ where: { id: body.id } });
    let removing!: Promise<{ status: number }>;

    await prisma.$transaction(async (tx) => {
      await tx.cvExport.create({ data: { ...row, content: row.content!, id: randomUUID(), revision: 99 } });
      const [{ pid }] = await tx.$queryRaw<{ pid: number }[]>`SELECT pg_backend_pid() AS pid`;
      removing = remove(id).then((response) => response);
      // Hasta que el borrado espera a esta transacción.
      await vi.waitFor(async () => {
        const waiting = await prisma.$queryRaw<unknown[]>`
          SELECT 1 FROM pg_stat_activity WHERE ${pid}::int = ANY (pg_blocking_pids(pid))`;
        expect(waiting).toHaveLength(1);
      });
    });

    expect((await removing).status).toBe(204);
    expect(await prisma.cvExport.count({ where: { cvId: id } })).toBe(0);
  });
});

describe('Nombre del archivo exportado', () => {
  const disposition = async (fullName: string, name: string) => {
    const content = { ...sample(), contact: { fullName, links: [] } };
    const { headers } = await exportAndDownload(await createCv({ name, content }));
    return headers['content-disposition'];
  };

  it('lleva el nombre de la persona y el del CV, con las tildes en UTF-8 y una copia en ASCII', async () => {
    expect(await disposition('Ana Sofía Núñez', 'Backend · español')).toBe(
      `attachment; filename="Ana Sofia Nunez - Backend _ espanol.pdf"; ` +
        `filename*=UTF-8''Ana%20Sof%C3%ADa%20N%C3%BA%C3%B1ez%20-%20Backend%20%C2%B7%20espa%C3%B1ol.pdf`,
    );
  });

  it('una barra, unas comillas o un salto de línea no rompen la cabecera ni el nombre', async () => {
    expect(await disposition('Ana\r\nSet-Cookie: a=1', '../Backend / "Node"; C:\\x*?<b>| 100%')).toBe(
      `attachment; filename="Ana Set-Cookie- a=1 - Backend - Node; C--xb 100_.pdf"; ` +
        `filename*=UTF-8''Ana%20Set-Cookie-%20a%3D1%20-%20Backend%20-%20Node%3B%20C--xb%20100%25.pdf`,
    );
  });

  it('con apóstrofos, emojis o un carácter que cambia la dirección del texto', async () => {
    expect(await disposition("Ana O'Neil (Pía)", '\u202efdp.exe 🚀')).toBe(
      `attachment; filename="Ana O'Neil (Pia) - fdp.exe _.pdf"; ` +
        `filename*=UTF-8''Ana%20O%27Neil%20%28P%C3%ADa%29%20-%20fdp.exe%20%F0%9F%9A%80.pdf`,
    );
  });

  it('sin el nombre de la persona, o con un nombre de CV sin nada utilizable, dice «CV»', async () => {
    expect(await disposition('', 'Backend')).toContain('filename="CV - Backend.pdf"');
    expect(await disposition('Ana Ejemplo', '...')).toContain('filename="Ana Ejemplo - CV.pdf"');
  });

  it('un nombre larguísimo entra en los 255 bytes de un sistema de archivos, sin cortar un carácter por la mitad', async () => {
    const nameOf = async (fullName: string, name: string) =>
      decodeURIComponent((await disposition(fullName, name)).split("UTF-8''")[1]!);

    expect(await nameOf('A'.repeat(200), '🚀'.repeat(100))).toBe(`${'A'.repeat(100)} - ${'🚀'.repeat(25)}.pdf`);
    // Bandera: dos símbolos de 4 bytes. Tailandés con vocal: dos de 3 bytes, que se leen como una sola letra.
    expect(await nameOf('🇦🇷'.repeat(50), 'กี'.repeat(100))).toBe(`${'🇦🇷'.repeat(12)} - ${'กี'.repeat(16)}.pdf`);
  });
});
