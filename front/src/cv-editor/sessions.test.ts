import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { BaseCv, CvContent, SavedCvContent } from '@/api/client';
import { ApiError } from '@/api/problem';
import { failure, type ActionResult } from '@/api/result';
import type { SaveContent } from './autosave';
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
const ok = (revision: number): ActionResult<SavedCvContent> => ({
  ok: true,
  data: { revision, updatedAt: '2026-12-23T12:00:00.000Z', warnings: [] },
});
const pass = (ms: number) => vi.advanceTimersByTimeAsync(ms);
const named = (fullName: string): CvContent => ({ ...emptyContent, contact: { ...emptyContent.contact, fullName } });
const cv = (change: Partial<BaseCv> = {}): BaseCv => ({ ...baseCv, content: emptyContent, revision: 1, ...change });
const type = ({ document }: EditorSession, fullName: string) => document.change(() => named(fullName));
const nameIn = ({ document }: EditorSession) => document.current().contact.fullName;

/** Un back con un CV, que se puede caer. Una pestaña es un `createSessions()` con el mismo `sessionStorage`. */
function setUp() {
  const back = { revision: 1, content: emptyContent, down: false, losesAnswers: false, sent: [] as string[] };
  const save: SaveContent = async ({ revision, content }) => {
    if (back.down) return unreachable;
    back.sent.push(content.contact.fullName);
    const same = JSON.stringify(back.content) === JSON.stringify(content);
    if (revision !== back.revision && !same) return conflict;
    if (revision === back.revision) back.revision++;
    back.content = content;
    return back.losesAnswers ? unreachable : ok(back.revision);
  };
  return { back, save, sessions: createSessions() };
}

describe('Sesiones del editor', () => {
  it('después de salir sigue reintentando, avisa mientras no puede y deja de avisar cuando guardó', async () => {
    const { back, save, sessions } = setUp();
    const session = sessions.open(cv(), save);
    const leave = sessions.enter(session);
    back.down = true;
    type(session, 'Ana');
    await pass(1000);
    expect(sessions.stranded()).toEqual([]);

    leave();
    expect(sessions.stranded()).toEqual([session]);
    expect(sessions.unsaved()).toBe(true);

    back.down = false;
    await pass(30_000);
    expect(back.content).toEqual(named('Ana'));
    expect(sessions.stranded()).toEqual([]);
    expect(sessions.unsaved()).toBe(false);
  });

  it('al volver con la pantalla vieja se retoma lo escrito, esté guardado o no', async () => {
    const { back, save, sessions } = setUp();
    const stale = cv();
    const session = sessions.open(stale, save);
    const leave = sessions.enter(session);
    type(session, 'Ana');
    leave();

    expect(nameIn(sessions.open(stale, save))).toBe('Ana');
    await pass(1000);
    const reopened = sessions.open(stale, save);
    expect(nameIn(reopened)).toBe('Ana');

    type(reopened, 'Ana Sofía');
    await pass(1000);
    expect(back.sent).toEqual(['Ana', 'Ana Sofía']);
    expect(reopened.autosave.state().status).toBe('saved');
  });

  it('si no faltaba guardar nada y el servidor trae algo más nuevo, manda el servidor', () => {
    const { save, sessions } = setUp();
    sessions.open(cv(), save);

    expect(nameIn(sessions.open(cv({ revision: 4, content: named('De otra pestaña') }), save))).toBe('De otra pestaña');
  });

  it('al recargar antes de guardar, retoma lo escrito y lo guarda', async () => {
    const { back, save, sessions } = setUp();
    const session = sessions.open(cv(), save);
    sessions.enter(session);
    back.down = true;
    type(session, 'Ana');

    back.down = false;
    const reloaded = createSessions();
    const resumed = reloaded.open(cv(), save);
    expect(nameIn(resumed)).toBe('');
    reloaded.enter(resumed);

    expect(nameIn(resumed)).toBe('Ana');
    await pass(1000);
    expect(resumed.autosave.state().status).toBe('saved');
    expect(back.content).toEqual(named('Ana'));
    expect(sessionStorage).toHaveLength(0);
  });

  it('al recargar con una respuesta perdida, no inventa un conflicto', async () => {
    const { back, save, sessions } = setUp();
    const session = sessions.open(cv(), save);
    sessions.enter(session);
    back.losesAnswers = true;
    type(session, 'Ana');
    await pass(1000);
    type(session, 'Ana Sofía');

    back.losesAnswers = false;
    const reloaded = createSessions();
    const resumed = reloaded.open(cv({ revision: back.revision, content: back.content }), save);
    reloaded.enter(resumed);
    await pass(1000);

    expect(resumed.autosave.state().status).toBe('saved');
    expect(back.content).toEqual(named('Ana Sofía'));
  });

  it('al recargar, si otra pestaña guardó algo distinto, es un conflicto y lo escrito sigue a la vista', async () => {
    const { back, save, sessions } = setUp();
    const session = sessions.open(cv(), save);
    sessions.enter(session);
    type(session, 'Ana');
    Object.assign(back, { revision: 2, content: named('Bruno') });

    const reloaded = createSessions();
    const resumed = reloaded.open(cv({ revision: 2, content: named('Bruno') }), save);
    reloaded.enter(resumed);
    await pass(1000);

    expect(resumed.autosave.state().status).toBe('conflict');
    expect(nameIn(resumed)).toBe('Ana');
    expect(back.content).toEqual(named('Bruno'));
  });

  it('lo descartado no vuelve al reabrir ni al recargar', async () => {
    const { back, save, sessions } = setUp();
    const session = sessions.open(cv(), save);
    const leave = sessions.enter(session);
    back.down = true;
    type(session, 'Ana');
    await pass(1000);

    sessions.discard(session);
    leave();
    back.down = false;
    await pass(60_000);

    expect(back.sent).not.toContain('Ana');
    expect(nameIn(sessions.open(cv(), save))).toBe('');
    const reloaded = createSessions();
    const resumed = reloaded.open(cv(), save);
    reloaded.enter(resumed);
    expect(nameIn(resumed)).toBe('');
    expect(sessions.unsaved()).toBe(false);
  });

  it('un documento más grande de lo que acepta la app no se manda, y al borrarlo se guarda lo nuevo', async () => {
    const { back, save, sessions } = setUp();
    const session = sessions.open(cv(), save);
    sessions.enter(session);

    type(session, 'x'.repeat(6 * 1024 * 1024));
    await pass(1000);
    expect(session.autosave.state()).toMatchObject({
      status: 'rejected',
      message: expect.stringContaining('demasiado grande'),
    });

    type(session, 'Ana');
    await pass(1000);
    expect(back.sent).toEqual(['Ana']);
    expect(session.autosave.state().status).toBe('saved');
  });
});
