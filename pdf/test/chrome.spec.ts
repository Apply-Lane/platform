import { execFileSync } from 'node:child_process';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { readPdf, startService, type Service } from './service.ts';

const CV = '<!doctype html><p>Contenido del CV</p>';
/** Miles de páginas: Chrome tarda varios segundos en imprimirlo. */
const ENDLESS = `<!doctype html>${'<div style="height: 100cm">x</div>'.repeat(20_000)}`;

/** Los procesos principales de Chrome que lanzó este test, sin sus hijos. */
function chromes(): number[] {
  try {
    return execFileSync('pgrep', ['-P', String(process.pid), '-f', 'chrome-headless-shell'])
      .toString()
      .trim()
      .split('\n')
      .map(Number);
  } catch {
    return [];
  }
}

describe('El navegador vivo', () => {
  let service: Service;

  const printedText = async (html: string) => {
    const response = await service.print(html);
    expect(response.status).toBe(200);
    return (await readPdf(response)).pages[0]!.text;
  };

  beforeEach(async () => {
    service = await startService({ timeoutMs: 5000 });
    expect(await printedText(CV)).toBe('Contenido del CV');
  });

  afterEach(() => service.stop());

  it('es uno solo para todos los pedidos', async () => {
    const before = chromes();

    const texts = await Promise.all(Array.from({ length: 8 }, (_, index) => printedText(`<p>CV ${index}</p>`)));

    expect(texts).toEqual(Array.from({ length: 8 }, (_, index) => `CV ${index}`));
    expect(before).toHaveLength(1);
    expect(chromes()).toEqual(before);
  });

  it('si Chrome se cae entre dos pedidos, el siguiente se imprime igual', async () => {
    const [chrome] = chromes();

    process.kill(chrome!, 'SIGKILL');

    expect(await printedText(CV)).toBe('Contenido del CV');
    expect(chromes()).not.toEqual([chrome]);
  });

  it('si Chrome se cae mientras imprime, el pedido se reintenta una vez', async () => {
    const [chrome] = chromes();
    const responses = Array.from({ length: 6 }, () => printedText(CV));

    process.kill(chrome!, 'SIGKILL');

    expect(await Promise.all(responses)).toEqual(Array(6).fill('Contenido del CV'));
  });

  it('un HTML que no termina de imprimirse responde 504 a tiempo y no frena al siguiente', async () => {
    await service.stop();
    service = await startService({ concurrency: 1, timeoutMs: 1500 });
    await printedText(CV);

    const startedAt = performance.now();
    const response = await service.print(ENDLESS);

    expect(response.status).toBe(504);
    expect(performance.now() - startedAt).toBeLessThan(3000);
    expect(await printedText(CV)).toBe('Contenido del CV');
  });

  it('si Chrome se cuelga, el pedido responde 504 y los siguientes usan un Chrome nuevo', async () => {
    const [chrome] = chromes();
    process.kill(chrome!, 'SIGSTOP');

    expect((await service.print(CV)).status).toBe(504);

    await expect.poll(async () => (await service.print(CV)).status, { timeout: 15_000 }).toBe(200);
    expect(chromes()).not.toContain(chrome);
  });

  it('con Chrome colgado, /health responde 503 sin esperarlo', async () => {
    const health = async () => (await fetch(`${service.url}/health`)).status;
    expect(await health()).toBe(200);
    process.kill(chromes()[0]!, 'SIGSTOP');

    const startedAt = performance.now();

    expect(await health()).toBe(503);
    expect(performance.now() - startedAt).toBeLessThan(5000);
  });

  it('al apagar el servicio no quedan procesos de Chrome', async () => {
    await service.stop();

    await expect.poll(chromes).toEqual([]);
  });
});
