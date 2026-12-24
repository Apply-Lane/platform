import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { BaseCv, CvContent, SavedCvContent } from '@/api/client';
import { ApiError } from '@/api/problem';
import { failure, type ActionResult } from '@/api/result';
import type { SaveContent } from './save-content';
import { createSessions, type EditorSession } from './sessions';
import { baseCv, emptyContent } from './test-content';

beforeEach(() => {
  vi.useFakeTimers();
  sessionStorage.clear();
});
afterEach(() => {
  vi.useRealTimers();
});

const unreachable = failure(new TypeError('fetch failed'));
const conflict = failure(new ApiError(409, { status: 409, code: 'conflict', title: '', detail: '' }));
const notFound = failure(new ApiError(404, { status: 404, code: 'not_found', title: '', detail: '' }));
const ok = (revision: number): ActionResult<SavedCvContent> => ({
  ok: true,
  data: { revision, updatedAt: '2026-12-23T12:00:00.000Z', warnings: [] },
});
const pass = (ms: number) => vi.advanceTimersByTimeAsync(ms);
const named = (fullName: string): CvContent => ({ ...emptyContent, contact: { ...emptyContent.contact, fullName } });
const type = ({ document }: EditorSession, fullName: string) => document.change(() => named(fullName));
const nameIn = ({ document }: EditorSession) => document.current().contact.fullName;
const statusOf = ({ autosave }: EditorSession) => autosave.state().status;

/** Un back con un CV. Recargar deja la página vieja sin conexión y abre otra con el mismo `sessionStorage`. */
function setUp() {
  const back = {
    revision: 1,
    content: named('Original'),
    /** `lost`: entra y se pierde la respuesta. */
    mode: 'up' as 'up' | 'down' | 'lost' | 'deleted',
    delay: 0,
    sent: [] as string[],
  };
  const save: SaveContent = async (_id, { revision, content }) => {
    const { mode, delay } = back;
    await new Promise((resolve) => setTimeout(resolve, delay));
    if (mode === 'down') return unreachable;
    if (mode === 'deleted') return notFound;
    back.sent.push(content.contact.fullName);
    const same = JSON.stringify(back.content) === JSON.stringify(content);
    if (revision !== back.revision && !same) return conflict;
    if (revision === back.revision) back.revision++;
    back.content = content;
    return mode === 'lost' ? unreachable : ok(back.revision);
  };
  const loaded = (change: Partial<BaseCv> = {}): BaseCv => ({
    ...baseCv,
    content: back.content,
    revision: back.revision,
    ...change,
  });
  let page = { open: true };
  const load = () => {
    page.open = false;
    const current = (page = { open: true });
    return createSessions(async (id, input) => {
      const result = current.open && (await save(id, input));
      return result && current.open ? result : new Promise(() => {});
    });
  };
  /** Abre el editor después de recargar la página. */
  const reload = () => {
    const sessions = load();
    const session = sessions.open(loaded());
    const leave = sessions.enter(session);
    sessions.restore();
    return { sessions, session, leave };
  };
  return { back, loaded, load, reload, ...reload() };
}

describe('Sesiones del editor', () => {
  it('después de salir sigue reintentando, avisa mientras no puede y deja de avisar cuando guardó', async () => {
    const { back, sessions, session, leave } = setUp();
    back.mode = 'down';
    type(session, 'Ana');
    await pass(1000);
    expect(sessions.notices().stranded).toEqual([]);

    leave();
    expect(sessions.notices().stranded).toEqual([session]);
    expect(sessions.pending()).toBe(true);

    back.mode = 'up';
    await pass(30_000);
    expect(back.content).toEqual(named('Ana'));
    expect(sessions.notices().stranded).toEqual([]);
    expect(sessions.pending()).toBe(false);
  });

  it('al volver con la pantalla vieja se retoma lo escrito, esté guardado o no', async () => {
    const { back, loaded, sessions, session, leave } = setUp();
    const stale = loaded();
    type(session, 'Ana');
    leave();

    expect(nameIn(sessions.open(stale))).toBe('Ana');
    await pass(1000);
    const reopened = sessions.open(stale);
    expect(nameIn(reopened)).toBe('Ana');

    type(reopened, 'Ana Sofía');
    await pass(1000);
    expect(back.sent).toEqual(['Ana', 'Ana Sofía']);
    expect(statusOf(reopened)).toBe('saved');
  });

  it('si no faltaba guardar nada y el servidor trae algo más nuevo, manda el servidor', () => {
    const { loaded, sessions } = setUp();

    expect(nameIn(sessions.open(loaded({ revision: 4, content: named('De otra pestaña') })))).toBe('De otra pestaña');
  });

  it('después de descartar en un conflicto, volver con la pantalla vieja no dice «Guardado»', async () => {
    const { back, loaded, sessions, session, leave } = setUp();
    const stale = loaded();
    Object.assign(back, { revision: 2, content: named('De otra pestaña') });
    type(session, 'Ana');
    await pass(1000);

    session.autosave.discard();
    leave();

    expect(sessions.pending()).toBe(false);
    expect(statusOf(sessions.open(stale))).toBe('conflict');
    const fresh = sessions.open(loaded());
    expect([statusOf(fresh), nameIn(fresh)]).toEqual(['saved', 'De otra pestaña']);
  });
});

describe('Al borrar un CV desde la lista', () => {
  const deleted = async () => ({ ok: true as const, data: undefined });

  it('descarta lo que faltaba guardar, sin avisar ni volver a mandarlo', async () => {
    const { back, sessions, session, leave, load } = setUp();
    back.mode = 'down';
    type(session, 'Ana');
    await pass(1000);
    leave();
    expect(sessions.notices().stranded).toHaveLength(1);

    await sessions.remove(baseCv.id, deleted);

    back.mode = 'up';
    await pass(60_000);
    expect(back.sent).toEqual([]);
    expect(sessions.notices().stranded).toEqual([]);
    expect(sessions.pending()).toBe(false);
    expect(sessionStorage).toHaveLength(0);
    const after = load();
    after.restore();
    expect(after.pending()).toBe(false);
  });

  it('un guardado en vuelo que llega después del borrado no avisa nada, conteste antes o después', async () => {
    for (const [saveTakes, deleteTakes] of [
      [100, 500],
      [500, 100],
    ] as const) {
      const { back, sessions, session, leave } = setUp();
      const heard: number[] = [];
      Object.assign(back, { mode: 'deleted', delay: saveTakes });
      type(session, 'Ana');
      leave();
      sessions.subscribe(() => heard.push(sessions.notices().stranded.length));

      const removing = sessions.remove(baseCv.id, async () => {
        await new Promise((resolve) => setTimeout(resolve, deleteTakes));
        return deleted();
      });
      await pass(5000);
      await removing;

      expect(heard.filter((count) => count > 0)).toEqual([]);
      expect(sessionStorage).toHaveLength(0);
    }
  });

  it.each([
    ['responde un error', async () => unreachable],
    ['no llega a responder', () => Promise.reject(new TypeError('Failed to fetch'))],
  ])('si el borrado %s, lo escrito sigue ahí y se sigue guardando', async (_, request) => {
    const { back, sessions, session, leave } = setUp();
    back.mode = 'down';
    type(session, 'Ana');
    await pass(1000);
    leave();

    await sessions.remove(baseCv.id, request).catch(() => {});

    expect(sessions.notices().stranded).toHaveLength(1);
    back.mode = 'up';
    await pass(30_000);
    expect(back.content).toEqual(named('Ana'));
  });

  it('quien esperaba a que se guardara deja de esperar', async () => {
    const { back, sessions, session, leave } = setUp();
    back.delay = 1_000_000;
    type(session, 'Ana');
    leave();
    const saving = sessions.whenSaved(baseCv.id);
    const exporting = session.autosave.finish();

    await sessions.remove(baseCv.id, deleted);
    await pass(0);

    expect(await Promise.race([saving, 'colgado'])).toMatchObject({ code: 'not_found' });
    expect(await Promise.race([exporting, 'colgado'])).toBe('deleted');
    expect(await Promise.race([session.autosave.finish(), 'colgado'])).toBe('deleted');
  });

  it('un borrador que no se sabe leer también se olvida', async () => {
    const { load } = setUp();
    sessionStorage.setItem(`cv-draft:${baseCv.id}`, '{roto');
    const sessions = load();
    sessions.restore();
    expect(sessions.notices().unreadable).toHaveLength(1);

    await sessions.remove(baseCv.id, deleted);

    expect(sessions.notices().unreadable).toEqual([]);
    expect(sessionStorage).toHaveLength(0);
  });
});

describe('Al cambiar el nombre o el idioma desde la lista', () => {
  const nameSent = (name: string) => async () => ({ ok: true as const, data: { ...baseCv, name } });

  it('el aviso de lo que falta guardar pasa a decir el nombre nuevo, también al recargar', async () => {
    const { back, sessions, session, leave, load } = setUp();
    back.mode = 'down';
    type(session, 'Ana');
    await pass(1000);
    leave();

    await sessions.change(baseCv.id, nameSent('Semi senior'));

    expect(sessions.notices().stranded).toMatchObject([{ name: 'Semi senior' }]);
    const after = load();
    after.restore();
    await pass(0);
    expect(after.notices().stranded).toMatchObject([{ name: 'Semi senior' }]);
  });

  it('antes de cambiar el idioma guarda lo que falta, y después el CV se abre con la revisión nueva', async () => {
    const { back, loaded, sessions, session, leave } = setUp();
    back.delay = 300;
    type(session, 'Ana');
    leave();

    const saving = sessions.whenSaved(baseCv.id);
    await pass(1000);
    expect(await saving).toBeUndefined();
    expect(back.content).toEqual(named('Ana'));
    await sessions.change(baseCv.id, async () => {
      back.revision++;
      return { ok: true, data: baseCv };
    });

    const reopened = sessions.open(loaded());
    type(reopened, 'Ana Sofía');
    await pass(2000);
    expect(statusOf(reopened)).toBe('saved');
    expect(back.content).toEqual(named('Ana Sofía'));
  });

  it('si el idioma nuevo llega con el CV ya abierto, no se cierra: lo que se escribe es un conflicto', async () => {
    const { back, sessions, session } = setUp();
    await sessions.change(baseCv.id, async () => {
      back.revision++;
      return { ok: true, data: baseCv };
    });
    expect(statusOf(session)).toBe('saved');

    type(session, 'Ana');
    await pass(1000);

    expect(statusOf(session)).toBe('conflict');
    expect(sessionStorage).toHaveLength(1);
    expect(sessions.pending()).toBe(true);
  });

  it('si el idioma ya había cambiado cuando se abrió, se sigue guardando', async () => {
    const { back, loaded, load } = setUp();
    back.revision++;
    const sessions = load();
    const session = sessions.open(loaded());
    sessions.enter(session);
    await sessions.change(baseCv.id, async () => ({ ok: true, data: baseCv }));

    type(session, 'Ana');
    await pass(1000);

    expect(statusOf(session)).toBe('saved');
    expect(back.content).toEqual(named('Ana'));
  });

  it('si el nombre nuevo llega con el CV ya abierto, un guardado que falla no se avisa hasta salir', async () => {
    const { back, sessions, session, leave } = setUp();
    await sessions.change(baseCv.id, nameSent('Semi senior'));
    back.mode = 'down';

    type(session, 'Ana');
    await pass(1000);
    expect(statusOf(session)).toBe('retrying');
    expect(sessions.notices().stranded).toEqual([]);

    leave();
    expect(sessions.notices().stranded).toMatchObject([{ name: 'Semi senior' }]);
  });

  it('si no se puede guardar lo que falta, dice qué hacer', async () => {
    const { back, sessions, session, leave } = setUp();
    back.mode = 'down';
    type(session, 'Ana');
    await pass(1000);
    leave();

    const saving = sessions.whenSaved(baseCv.id);
    await pass(0);

    expect(await saving).toMatchObject({ message: expect.stringContaining('cambios sin guardar') });
    expect(sessions.pending()).toBe(true);
  });

  it('lo que se escribió mientras cambiaba el idioma no se pierde: es un conflicto', async () => {
    const { back, loaded, sessions, session } = setUp();

    await sessions.change(baseCv.id, async () => {
      type(session, 'Ana');
      back.revision++;
      back.content = named('En inglés');
      return { ok: true, data: { ...baseCv, name: 'Backend en inglés' } };
    });

    const reopened = sessions.open(loaded());
    expect(nameIn(reopened)).toBe('Ana');
    expect(reopened.name).toBe('Backend en inglés');
    await pass(1000);
    expect(statusOf(reopened)).toBe('conflict');
    expect(back.content).toEqual(named('En inglés'));
  });
});

describe('Al recargar la página', () => {
  it('retoma lo que faltaba guardar y lo guarda una sola vez', async () => {
    const { back, session, reload } = setUp();
    back.mode = 'down';
    type(session, 'Ana');
    await pass(1000);

    back.mode = 'up';
    const { session: resumed } = reload();

    expect(nameIn(resumed)).toBe('Ana');
    await pass(5000);
    expect(statusOf(resumed)).toBe('saved');
    expect(back).toMatchObject({ revision: 2, content: named('Ana'), sent: ['Ana'] });
    expect(sessionStorage).toHaveLength(0);
  });

  it('con una respuesta perdida, no inventa un conflicto', async () => {
    const { back, session, reload } = setUp();
    back.mode = 'lost';
    type(session, 'Ana');
    await pass(1000);
    type(session, 'Ana Sofía');

    back.mode = 'up';
    const { session: resumed } = reload();
    await pass(1000);

    expect(statusOf(resumed)).toBe('saved');
    expect(back.content).toEqual(named('Ana Sofía'));
  });

  it('si otra pestaña guardó algo distinto, es un conflicto y lo escrito sigue a la vista', async () => {
    const { back, session, reload } = setUp();
    type(session, 'Ana');
    Object.assign(back, { revision: 2, content: named('Bruno') });

    const { session: resumed } = reload();
    await pass(1000);

    expect(statusOf(resumed)).toBe('conflict');
    expect(nameIn(resumed)).toBe('Ana');
    expect(back.content).toEqual(named('Bruno'));
  });

  it('en otra pantalla también sigue guardando, y avisa si no puede', async () => {
    const { back, session, load } = setUp();
    back.mode = 'down';
    type(session, 'Ana');
    await pass(1000);

    const sessions = load();
    sessions.restore();
    expect(sessions.pending()).toBe(true);
    await pass(0);
    expect(sessions.notices().stranded).toMatchObject([{ id: baseCv.id, name: baseCv.name }]);

    back.mode = 'up';
    await pass(30_000);
    expect(back.content).toEqual(named('Ana'));
    expect(sessions.notices().stranded).toEqual([]);
    expect(sessions.pending()).toBe(false);
  });

  it('no pierde lo que se había guardado antes de lo que se descartó', async () => {
    const { back, session, sessions, reload } = setUp();
    back.delay = 2000;
    type(session, 'Descartado');
    await pass(1000);
    session.autosave.discard();
    expect(sessions.pending()).toBe(true);

    const { session: resumed, sessions: after } = reload();
    expect(nameIn(resumed)).toBe('Original');
    await pass(10_000);

    expect(back.sent).toContain('Descartado');
    expect(back.content).toEqual(named('Original'));
    expect(after.pending()).toBe(false);
  });

  it('en otra pantalla también repone lo de antes de descartar, sin avisar nada', async () => {
    const { back, session, load } = setUp();
    back.mode = 'lost';
    type(session, 'Descartado');
    await pass(1000);
    back.mode = 'down';
    session.autosave.discard();
    await pass(0);

    const sessions = load();
    sessions.restore();
    await pass(0);
    expect(sessions.notices().stranded).toEqual([]);
    back.mode = 'up';
    await pass(30_000);

    expect(back.content).toEqual(named('Original'));
  });

  it('lo escrito después de descartar se guarda, y descartarlo vuelve a lo original', async () => {
    const { back, session, reload } = setUp();
    back.mode = 'lost';
    type(session, 'Descartado');
    await pass(1000);
    back.mode = 'down';
    session.autosave.discard();
    type(session, 'Nuevo');

    const { session: resumed } = reload();
    expect(nameIn(resumed)).toBe('Nuevo');
    resumed.autosave.discard();
    expect(nameIn(resumed)).toBe('Original');
    back.mode = 'up';
    await pass(30_000);

    expect(back.content).toEqual(named('Original'));
  });

  it('si entra lo descartado y falla la reposición, descartar otra vez no lo trae de vuelta', async () => {
    const { back, session, reload } = setUp();
    back.mode = 'lost';
    type(session, 'Descartado');
    await pass(1000);
    back.mode = 'down';
    session.autosave.discard();

    back.mode = 'up';
    const { session: resumed } = reload();
    back.mode = 'down';
    await pass(0);
    type(resumed, 'Otro intento');
    resumed.autosave.discard();

    expect(nameIn(resumed)).toBe('Original');
    back.mode = 'up';
    await pass(30_000);
    expect(back.content).toEqual(named('Original'));
  });

  it('descartar el aviso de un borrador ilegible no borra lo que se escribió después', async () => {
    const { back, load, loaded } = setUp();
    back.mode = 'down';
    sessionStorage.setItem(`cv-draft:${baseCv.id}`, '{roto');
    const sessions = load();
    const session = sessions.open(loaded());
    sessions.restore();
    expect(sessions.notices().unreadable).toEqual([{ id: baseCv.id }]);

    type(session, 'Nuevo');
    sessions.forgetUnreadable(baseCv.id);

    expect(sessions.notices().unreadable).toEqual([]);
    const after = load();
    after.restore();
    expect(nameIn(after.open(loaded()))).toBe('Nuevo');
  });

  it('sin `sessionStorage` sigue guardando, y al cerrar falta algo hasta que entra', async () => {
    const { back, sessions, session } = setUp();
    const blocked = vi.spyOn(window, 'sessionStorage', 'get').mockImplementation(() => {
      throw new DOMException('denied', 'SecurityError');
    });
    back.mode = 'down';
    type(session, 'Ana');
    await pass(1000);
    expect(sessions.pending()).toBe(true);
    expect(() => createSessions(async () => unreachable).restore()).not.toThrow();

    back.mode = 'up';
    await pass(30_000);
    blocked.mockRestore();
    expect(back.content).toEqual(named('Ana'));
    expect(sessions.pending()).toBe(false);
  });

  it('lo descartado que no había viajado no vuelve', async () => {
    const { back, session, reload } = setUp();
    type(session, 'Descartado');
    session.autosave.discard();

    expect(sessionStorage).toHaveLength(0);
    expect(nameIn(reload().session)).toBe('Original');
    await pass(5000);
    expect(back.sent).toEqual([]);
  });
});

describe('El historial de cada sesión', () => {
  const edit = ({ history }: EditorSession, fullName: string) => history.change(() => named(fullName));

  it('deshacer en un CV no toca otro', () => {
    const { sessions, session, loaded } = setUp();
    const other = sessions.open(loaded({ id: 'other' }));
    edit(session, 'Ana');
    edit(other, 'Beto');

    session.history.undo();

    expect(nameIn(session)).toBe('Original');
    expect(nameIn(other)).toBe('Beto');
    expect(other.history.state()).toEqual({ canUndo: true, canRedo: false });
  });

  it('lo deshecho se guarda, y al recargar enseguida se ve así, sin nada para deshacer', async () => {
    const { back, session, reload } = setUp();
    edit(session, 'Ana Ejemplo');
    await pass(1000);
    expect(back.content).toEqual(named('Ana Ejemplo'));
    session.history.undo();

    const { session: reloaded } = reload();
    expect(nameIn(reloaded)).toBe('Original');
    expect(reloaded.history.state()).toEqual({ canUndo: false, canRedo: false });
    await pass(1000);
    expect(back.content).toEqual(named('Original'));
    expect(statusOf(reloaded)).toBe('saved');
  });

  it('deshacer mientras viaja un guardado termina guardando lo deshecho', async () => {
    const { back, session } = setUp();
    back.delay = 2000;
    edit(session, 'Ana Ejemplo');
    await pass(1000);
    session.history.undo();
    await pass(10_000);

    expect(back.sent).toEqual(['Ana Ejemplo', 'Original']);
    expect(statusOf(session)).toBe('saved');
    session.history.redo();
    await pass(10_000);
    expect(back.content).toEqual(named('Ana Ejemplo'));
  });

  it('descartar lo vacía: lo descartado no vuelve', async () => {
    const { back, session } = setUp();
    back.mode = 'down';
    edit(session, 'Ana Ejemplo');
    await pass(1000);

    session.autosave.discard();

    session.history.undo();
    expect(nameIn(session)).toBe('Original');
    expect(session.history.state()).toEqual({ canUndo: false, canRedo: false });
  });

  it('después de un conflicto se puede deshacer, pero no se guarda', async () => {
    const { back, session } = setUp();
    back.revision = 5;
    edit(session, 'Ana Ejemplo');
    await pass(1000);
    expect(statusOf(session)).toBe('conflict');

    session.history.undo();
    await pass(10_000);

    expect(nameIn(session)).toBe('Original');
    expect(statusOf(session)).toBe('conflict');
    expect(back.sent).toHaveLength(1);
  });
});
