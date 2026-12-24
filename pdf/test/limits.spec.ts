import { afterEach, describe, expect, it } from 'vitest';
import type { Limits, Printer } from '../src/server.ts';
import { startService, type Service } from './service.ts';

/** Imprime cuando el test lo dice: el turno de cada pedido no depende de cuánto tarda Chrome. */
class ManualPrinter implements Printer {
  readonly printing: { html: string; signal: AbortSignal; finish: () => void; fail: () => void }[] = [];
  healthy = true;
  stuck = false;

  print(html: string, signal: AbortSignal) {
    return new Promise<Uint8Array>((resolve, reject) => {
      this.printing.push({
        html,
        signal,
        finish: () => resolve(Buffer.from(`%PDF de ${html}`)),
        fail: () => reject(new Error('Chrome falló')),
      });
      signal.addEventListener('abort', () => this.stuck || reject(signal.reason));
    });
  }

  async check() {
    if (!this.healthy) throw new Error('Chrome no arranca');
  }

  async close() {}

  async started(count: number) {
    await expect.poll(() => this.printing.length).toBe(count);
  }
}

describe('Los límites del servicio', () => {
  let service: Service;
  let printer: ManualPrinter;

  const start = async (limits: Partial<Limits>) => {
    printer = new ManualPrinter();
    service = await startService(limits, printer);
  };

  afterEach(() => service.stop());

  it('imprime hasta `concurrency` pedidos a la vez y el resto espera su turno, en orden', async () => {
    await start({ concurrency: 2 });

    const [a, b] = [service.print('a'), service.print('b')];
    await printer.started(2);
    const c = service.print('c');
    await expect.poll(service.waiting).toBe(1);
    expect(printer.printing).toHaveLength(2);

    printer.printing[0]!.finish();
    await printer.started(3);
    printer.printing[1]!.finish();
    printer.printing[2]!.finish();

    expect(await Promise.all([a, b, c].map(async (response) => (await response).text()))).toEqual(
      expect.arrayContaining(['%PDF de a', '%PDF de b', '%PDF de c']),
    );
  });

  it('con la cola llena responde 503 con Retry-After, y vuelve a aceptar cuando se libera un lugar', async () => {
    await start({ concurrency: 1, maxQueued: 1 });
    const first = service.print('a');
    await printer.started(1);
    const second = service.print('b');
    await expect.poll(service.waiting).toBe(1);

    const rejected = await service.print('c');

    expect(rejected.status).toBe(503);
    expect(Number(rejected.headers.get('retry-after'))).toBeGreaterThan(0);

    printer.printing[0]!.finish();
    expect((await first).status).toBe(200);
    await printer.started(2);
    const third = service.print('d');
    printer.printing[1]!.finish();
    await printer.started(3);
    printer.printing[2]!.finish();
    expect([(await second).status, (await third).status]).toEqual([200, 200]);
  });

  it('un pedido que tarda más del máximo responde 504 y libera su lugar', async () => {
    await start({ concurrency: 1, timeoutMs: 100 });

    const slow = await service.print('a');

    expect(slow.status).toBe(504);
    expect(printer.printing[0]!.signal.aborted).toBe(true);
    const next = service.print('b');
    await printer.started(2);
    printer.printing[1]!.finish();
    expect((await next).status).toBe(200);
  });

  it('el tiempo en la cola cuenta: un pedido que no llegó a su turno responde 504 y no se imprime', async () => {
    await start({ concurrency: 1, timeoutMs: 100 });
    printer.stuck = true;

    const responses = await Promise.all([service.print('a'), service.print('b')]);

    expect(responses.map((response) => response.status)).toEqual([504, 504]);
    expect(printer.printing).toHaveLength(1);
  });

  it('si la impresión falla responde 500 y libera su lugar', async () => {
    await start({ concurrency: 1 });
    const failed = service.print('a');
    await printer.started(1);

    printer.printing[0]!.fail();

    expect((await failed).status).toBe(500);
    const next = service.print('b');
    await printer.started(2);
    printer.printing[1]!.finish();
    expect((await next).status).toBe(200);
  });

  it('si el que pidió se fue, no se sigue imprimiendo', async () => {
    await start({ concurrency: 1 });
    const client = new AbortController();
    const gone = service.print('a', client.signal).catch(() => 'aborted');
    await printer.started(1);

    client.abort();

    await expect.poll(() => printer.printing[0]!.signal.aborted).toBe(true);
    expect(await gone).toBe('aborted');
  });

  it('un HTML de más de 2 MB responde 413 sin imprimirse; uno de 2 MB justos se imprime', async () => {
    await start({});

    const tooBig = await service.print('ñ'.repeat(1_000_000) + 'x');
    expect(tooBig.status).toBe(413);
    expect(printer.printing).toHaveLength(0);

    const biggest = service.print('ñ'.repeat(1_000_000));
    await printer.started(1);
    printer.printing[0]!.finish();
    expect((await biggest).status).toBe(200);
  });

  it('mide el HTML aunque el pedido no declare su tamaño', async () => {
    await start({ maxHtmlBytes: 10 });

    const response = await fetch(`${service.url}/pdf`, {
      method: 'POST',
      body: new Blob(['x'.repeat(6), 'x'.repeat(6)]).stream(),
      duplex: 'half',
    });

    expect(response.status).toBe(413);
  });

  it('/health dice si puede imprimir', async () => {
    await start({});
    expect((await fetch(`${service.url}/health`)).status).toBe(200);

    printer.healthy = false;
    expect((await fetch(`${service.url}/health`)).status).toBe(503);
  });

  it('cualquier otra ruta responde 404', async () => {
    await start({});

    expect((await fetch(`${service.url}/pdf`)).status).toBe(404);
    expect((await fetch(`${service.url}/other`, { method: 'POST', body: 'x' })).status).toBe(404);
  });
});
