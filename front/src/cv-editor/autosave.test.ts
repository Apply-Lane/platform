import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { CvContent, SavedCvContent } from '@/api/client';
import { ApiError, type ProblemCode } from '@/api/problem';
import { failure, type ActionResult } from '@/api/result';
import { createAutosave } from './autosave';
import { createDocument } from './document';
import { emptyContent } from './test-content';

beforeEach(() => {
  vi.useFakeTimers();
});
afterEach(() => {
  vi.useRealTimers();
});

const problem = (code: ProblemCode, fields: string[] = []) =>
  failure(
    new ApiError(400, {
      status: 400,
      code,
      title: '',
      detail: '',
      errors: fields.map((field) => ({ field, code: 'too_long', detail: '' })),
    }),
  );
const unreachable = () => failure(new TypeError('fetch failed'));

/** Un back a mano: cada pedido queda esperando hasta que el test lo responde. */
function setUp() {
  const requests: {
    revision: number;
    name: string;
    answer: (result: ActionResult<SavedCvContent>) => Promise<void>;
  }[] = [];
  const save = ({ revision, content }: { revision: number; content: CvContent }) =>
    new Promise<ActionResult<SavedCvContent>>((resolve) => {
      requests.push({
        revision,
        name: content.contact.fullName,
        async answer(result) {
          resolve(result);
          await vi.advanceTimersByTimeAsync(0);
        },
      });
    });
  const document = createDocument(emptyContent);
  const autosave = createAutosave({ document, revision: 1, warnings: [], save });
  const type = (fullName: string) =>
    document.change((content): CvContent => ({ ...content, contact: { ...content.contact, fullName } }));
  const saved = (revision: number, warnings: string[] = []) => ({
    ok: true as const,
    data: {
      revision,
      updatedAt: '2026-12-23T12:00:00.000Z',
      warnings: warnings.map((field) => ({ field, code: 'invalid' as const, detail: '' })),
    },
  });
  return { requests, document, autosave, type, saved };
}

const pause = () => vi.advanceTimersByTimeAsync(1000);
const firstRetry = () => vi.advanceTimersByTimeAsync(3000);
const aLongWait = () => vi.advanceTimersByTimeAsync(60_000);

describe('Guardado automático', () => {
  it('abrir un CV no guarda nada', async () => {
    const { requests, autosave } = setUp();

    await aLongWait();

    expect(requests).toHaveLength(0);
    expect(autosave.state().status).toBe('saved');
    expect(autosave.unsaved()).toBe(false);
  });

  it('al tipear de corrido espera la pausa y manda una sola vez lo último', async () => {
    const { requests, autosave, type, saved } = setUp();

    for (const text of ['A', 'An', 'Ana']) {
      type(text);
      await vi.advanceTimersByTimeAsync(200);
    }
    expect(requests).toHaveLength(0);
    expect(autosave.state().status).toBe('saving');
    expect(autosave.unsaved()).toBe(true);

    await pause();
    expect(requests).toMatchObject([{ revision: 1, name: 'Ana' }]);

    await requests[0]!.answer(saved(2));
    expect(autosave.state().status).toBe('saved');
    expect(autosave.unsaved()).toBe(false);
  });

  it('con un guardado en vuelo no manda otro: al volver manda lo más reciente, con la revisión nueva', async () => {
    const { requests, autosave, type, saved } = setUp();
    type('Ana');
    await pause();

    type('Ana Sofía');
    await pause();
    type('Ana Sofía Núñez');
    await pause();
    expect(requests).toHaveLength(1);

    await requests[0]!.answer(saved(2));
    expect(autosave.state().status).toBe('saving');
    expect(autosave.unsaved()).toBe(true);
    expect(requests).toHaveLength(2);
    expect(requests[1]).toMatchObject({ revision: 2, name: 'Ana Sofía Núñez' });

    await requests[1]!.answer(saved(3));
    expect(autosave.state().status).toBe('saved');
  });

  it('una respuesta que llega tarde no da por guardado lo que se tipeó después, ni lo pisa', async () => {
    const { requests, document, autosave, type, saved } = setUp();
    type('Ana');
    await pause();
    type('Ana Sofía');

    await requests[0]!.answer(saved(2));

    expect(document.current().contact.fullName).toBe('Ana Sofía');
    expect(autosave.unsaved()).toBe(true);
    expect(requests).toHaveLength(1);
    await pause();
    expect(requests[1]).toMatchObject({ revision: 2, name: 'Ana Sofía' });
  });

  it('si el back no responde, lo dice, no pierde lo tipeado y reintenta solo', async () => {
    const { requests, document, autosave, type, saved } = setUp();
    type('Ana');
    await pause();
    await requests[0]!.answer(unreachable());

    expect(autosave.state()).toMatchObject({
      status: 'retrying',
      message: expect.stringContaining('No se pudo conectar'),
    });
    expect(document.current().contact.fullName).toBe('Ana');
    expect(autosave.unsaved()).toBe(true);

    await firstRetry();
    expect(requests).toHaveLength(2);
    await requests[1]!.answer(saved(2));
    expect(autosave.state().status).toBe('saved');
  });

  it('también se puede reintentar en el momento', async () => {
    const { requests, autosave, type, saved } = setUp();
    type('Ana');
    await pause();
    await requests[0]!.answer(unreachable());

    autosave.retry();

    expect(autosave.state().status).toBe('saving');
    await requests[1]!.answer(saved(2));
    await aLongWait();
    expect(requests).toHaveLength(2);
  });

  it('si se perdió la respuesta, primero repite el mismo documento y después manda lo nuevo', async () => {
    const { requests, autosave, type, saved } = setUp();
    type('Ana');
    await pause();
    await requests[0]!.answer(unreachable());
    type('Ana Sofía');

    await firstRetry();
    expect(requests[1]).toMatchObject({ revision: 1, name: 'Ana' });
    await requests[1]!.answer(saved(2));

    expect(requests[2]).toMatchObject({ revision: 2, name: 'Ana Sofía' });
    await requests[2]!.answer(saved(3));
    expect(autosave.state().status).toBe('saved');
  });

  it('si el CV cambió en otra pestaña, avisa y deja de guardar', async () => {
    const { requests, autosave, type } = setUp();
    type('Ana');
    await pause();
    await requests[0]!.answer(problem('conflict'));

    expect(autosave.state().status).toBe('conflict');
    type('Ana Sofía');
    autosave.retry();
    await aLongWait();

    expect(requests).toHaveLength(1);
    expect(autosave.state().status).toBe('conflict');
    expect(autosave.unsaved()).toBe(true);
  });

  it('si el CV se borró, avisa y deja de guardar', async () => {
    const { requests, autosave, type } = setUp();
    type('Ana');
    await pause();
    await requests[0]!.answer(problem('not_found'));

    expect(autosave.state().status).toBe('deleted');
    type('Ana Sofía');
    autosave.retry();
    await aLongWait();

    expect(requests).toHaveLength(1);
    expect(autosave.state().status).toBe('deleted');
    expect(autosave.unsaved()).toBe(true);
  });

  it('si el back rechaza un campo, lo marca y no insiste hasta que se corrige', async () => {
    const { requests, autosave, type, saved } = setUp();
    type('Ana'.repeat(100));
    await pause();
    await requests[0]!.answer(problem('validation_failed', ['content.contact.fullName']));

    expect(autosave.state()).toMatchObject({
      status: 'rejected',
      errors: { 'content.contact.fullName': 'Es demasiado largo. Acortalo y volvé a intentar.' },
    });
    await aLongWait();
    expect(requests).toHaveLength(1);

    type('Ana');
    await pause();
    await requests[1]!.answer(saved(2));
    expect(autosave.state()).toMatchObject({ status: 'saved', errors: {} });
  });

  it('deshacer lo que el back rechazó vuelve a lo guardado, con sus avisos y sin mandar nada', async () => {
    const { requests, document, autosave, type, saved } = setUp();
    type('Ana');
    await pause();
    await requests[0]!.answer(saved(2, ['content.contact.email']));
    const accepted = document.current();
    type('Ana'.repeat(100));
    await pause();
    await requests[1]!.answer(problem('validation_failed', ['content.contact.fullName']));

    document.change(() => accepted);

    expect(autosave.state()).toMatchObject({
      status: 'saved',
      checked: accepted,
      errors: {},
      warnings: [{ field: 'content.contact.email', code: 'invalid' }],
    });
    expect(autosave.unsaved()).toBe(false);
    await aLongWait();
    expect(requests).toHaveLength(2);
  });

  it('un aviso de formato no frena el guardado ni los que siguen', async () => {
    const { requests, autosave, type, saved } = setUp();
    type('Ana');
    await pause();
    await requests[0]!.answer(saved(2, ['content.contact.email']));

    expect(autosave.state()).toMatchObject({
      status: 'saved',
      warnings: [{ field: 'content.contact.email', code: 'invalid' }],
    });

    type('Ana Sofía');
    await pause();
    expect(requests[1]).toMatchObject({ revision: 2, name: 'Ana Sofía' });
  });
});

describe('Descartar los cambios', () => {
  it('vuelve a lo último guardado y no manda nada', async () => {
    const { requests, document, autosave, type } = setUp();
    type('Ana');

    autosave.discard();
    await aLongWait();

    expect(document.current()).toBe(emptyContent);
    expect(autosave.unsaved()).toBe(false);
    expect(autosave.draft()).toBeUndefined();
    expect(requests).toHaveLength(0);
  });

  it('lo que se escribe después se guarda como siempre', async () => {
    const { requests, autosave, type, saved } = setUp();
    type('Ana'.repeat(100));
    await pause();
    await requests[0]!.answer(problem('validation_failed', ['content.contact.fullName']));

    autosave.discard();
    expect(autosave.state()).toMatchObject({ status: 'saved', errors: {} });
    type('Ana');
    expect(autosave.unsaved()).toBe(true);
    expect(autosave.state().status).toBe('saving');
    await pause();

    expect(requests[1]).toMatchObject({ revision: 1, name: 'Ana' });
    await requests[1]!.answer(saved(2));
    expect(autosave.state().status).toBe('saved');
  });

  it('si lo descartado ya viajaba y entra, vuelve a guardar lo de antes', async () => {
    const { requests, autosave, type, saved } = setUp();
    type('Ana');
    await pause();

    autosave.discard();
    expect(autosave.unsaved()).toBe(false);
    expect(autosave.pending()).toBe(true);
    await requests[0]!.answer(saved(2));
    expect(autosave.pending()).toBe(true);

    expect(requests[1]).toMatchObject({ revision: 2, name: '' });
    await requests[1]!.answer(saved(3));
    expect(autosave.unsaved()).toBe(false);
    expect(autosave.pending()).toBe(false);
    expect(requests).toHaveLength(2);
  });

  it('si lo descartado se rechaza cuando ya se escribió otra cosa, no se lo achaca a lo nuevo', async () => {
    const { requests, autosave, type, saved } = setUp();
    type('Ana'.repeat(100));
    await pause();
    autosave.discard();
    type('Ana');
    await requests[0]!.answer(problem('validation_failed', ['content.contact.fullName']));

    expect(autosave.state()).toMatchObject({ status: 'saving', errors: {} });
    await pause();
    expect(requests[1]).toMatchObject({ revision: 1, name: 'Ana' });
    await requests[1]!.answer(saved(2));
    expect(autosave.state().status).toBe('saved');
  });

  it('si se perdió la respuesta de lo descartado, averigua si entró y repone lo de antes', async () => {
    const { requests, autosave, type, saved } = setUp();
    type('Ana');
    await pause();
    await requests[0]!.answer(unreachable());

    autosave.discard();
    expect(requests[1]).toMatchObject({ revision: 1, name: 'Ana' });
    await requests[1]!.answer(unreachable());
    expect(autosave.state().status).toBe('retrying');
    autosave.retry();
    await requests[2]!.answer(saved(2));
    expect(requests[3]).toMatchObject({ revision: 2, name: '' });
    await requests[3]!.answer(saved(3));

    expect(autosave.state().status).toBe('saved');
    expect(requests).toHaveLength(4);
  });

  it('un segundo descarte vuelve a lo que el usuario dio por bueno, y no a lo que descartó antes', async () => {
    const { requests, document, autosave, type, saved } = setUp();
    type('Buena');
    await pause();
    await requests[0]!.answer(saved(2));
    type('Descartada');
    await pause();
    autosave.discard();
    await requests[1]!.answer(saved(3));
    await requests[2]!.answer(unreachable());

    type('Otro intento');
    autosave.discard();

    expect(document.current().contact.fullName).toBe('Buena');
    await requests.at(-1)!.answer(saved(4));
    expect(requests.at(-1)).toMatchObject({ revision: 3, name: 'Buena' });
    expect(autosave.pending()).toBe(false);
  });

  it('en un conflicto no queda nada por guardar, pero sigue diciendo que el CV cambió', async () => {
    const { requests, document, autosave, type } = setUp();
    type('Ana');
    await pause();
    await requests[0]!.answer(problem('conflict'));

    autosave.discard();

    expect(document.current()).toBe(emptyContent);
    expect(autosave.pending()).toBe(false);
    expect(autosave.draft()).toBeUndefined();
    expect(autosave.state().status).toBe('conflict');
  });
});
