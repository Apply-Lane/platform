import { act, cleanup, render } from '@testing-library/react';
import { useEffect } from 'react';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { CvSessionsProvider, useCvSessions } from './cv-sessions';
import { RefreshAfterEdits } from './refresh-after-edits';
import type { Sessions } from './sessions';
import { baseCv, fullContent } from './test-content';

const router = vi.hoisted(() => ({ refresh: vi.fn() }));
vi.mock('next/navigation', async (original) => ({ ...(await original<object>()), useRouter: () => router }));

const LOADED = Date.parse('2026-12-24T12:00:00.000Z');
const BEFORE = '2026-12-24T11:59:00.000Z';
const AFTER = '2026-12-24T12:01:00.000Z';

let sessions: Sessions;
let updatedAt: string;

function Page({ loadedAt }: { loadedAt?: number }) {
  const current = useCvSessions();
  useEffect(() => {
    sessions = current;
  }, [current]);
  return loadedAt === undefined ? null : <RefreshAfterEdits loadedAt={loadedAt} />;
}
const app = (loadedAt?: number) => (
  <CvSessionsProvider
    save={async (_id, { revision }) => ({ ok: true, data: { revision: revision + 1, updatedAt, warnings: [] } })}
  >
    <Page loadedAt={loadedAt} />
  </CvSessionsProvider>
);
const edit = () =>
  act(async () => {
    const { document, autosave } = sessions.open(baseCv);
    document.change(() => fullContent);
    await autosave.finish();
  });

beforeEach(() => {
  router.refresh.mockReset();
  updatedAt = AFTER;
});
afterEach(() => {
  cleanup();
  sessionStorage.clear();
});

it('al volver a una página cargada antes de guardar un CV, la pide de nuevo', async () => {
  const { rerender } = render(app());
  await edit();
  expect(router.refresh).not.toHaveBeenCalled();

  rerender(app(LOADED));
  expect(router.refresh).toHaveBeenCalledOnce();

  // La página nueva ya trae lo guardado.
  rerender(app(Date.parse(AFTER) + 1));
  expect(router.refresh).toHaveBeenCalledOnce();
});

it('con la página en pantalla, también si el guardado termina después de salir del editor', async () => {
  render(app(LOADED));
  await edit();

  expect(router.refresh).toHaveBeenCalledOnce();
});

it('una página cargada después de guardar no se vuelve a pedir', async () => {
  updatedAt = BEFORE;
  const { rerender } = render(app());
  await edit();

  rerender(app(LOADED));
  expect(router.refresh).not.toHaveBeenCalled();
});

it('si el reloj del back adelanta y la página nueva sigue pareciendo vieja, no la pide sin parar', async () => {
  const { rerender } = render(app(LOADED));
  await edit();
  expect(router.refresh).toHaveBeenCalledOnce();

  rerender(app(LOADED + 1_000));
  rerender(app(LOADED + 2_000));
  expect(router.refresh).toHaveBeenCalledOnce();

  updatedAt = '2026-12-24T12:02:00.000Z';
  await act(async () => {
    const { document, autosave } = sessions.open(baseCv);
    document.change((content) => ({ ...content, summary: null }));
    await autosave.finish();
  });
  expect(router.refresh).toHaveBeenCalledTimes(2);
});
