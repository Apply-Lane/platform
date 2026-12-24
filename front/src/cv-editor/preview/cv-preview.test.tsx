import { act, cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, expect, describe, it, vi } from 'vitest';
import type { BaseCv } from '@/api/client';
import type { ProblemCode } from '@/api/problem';
import { CvEditor } from '../cv-editor';
import { CvSessionsProvider } from '../cv-sessions';
import { baseCv, emptyContent } from '../test-content';

vi.mock('next/navigation', async (original) => ({ ...(await original<object>()), useRouter: () => ({}) }));

interface Request {
  signal: AbortSignal;
  answer: (response: Response) => Promise<void>;
}
let requests: Request[];

beforeEach(() => {
  requests = [];
  vi.stubGlobal(
    'ResizeObserver',
    class {
      observe() {}
      disconnect() {}
    },
  );
  vi.stubGlobal(
    'fetch',
    (_url: string, { signal }: { signal: AbortSignal }) =>
      new Promise<Response>((resolve, reject) => {
        signal.addEventListener('abort', () => reject(signal.reason as Error));
        requests.push({ signal, answer: async (response) => act(async () => resolve(response)) });
      }),
  );
});
afterEach(() => {
  cleanup();
  sessionStorage.clear();
  vi.unstubAllGlobals();
});

const cv: BaseCv = { ...baseCv, content: emptyContent };
const open = () => render(<CvEditor cv={cv} />, { wrapper: CvSessionsProvider });
const frame = () => screen.getByTitle<HTMLIFrameElement>('Vista previa del CV');
const paper = (html: string) => Response.json({ html });
const problem = (status: number, code: ProblemCode, field: 'too_long' | 'invalid') =>
  Response.json(
    { status, code, title: '', detail: '', errors: [{ field: 'content.summary.text', code: field, detail: '' }] },
    { status },
  );
const type = (text: string) => userEvent.type(screen.getByRole('textbox', { name: 'Resumen' }), text);

/** jsdom no carga iframes: cada carga es un documento nuevo que pone el test. */
function loadShell(head = '<style></style>') {
  const shell = document.implementation.createHTMLDocument();
  shell.head.innerHTML = head;
  Object.defineProperty(frame(), 'contentDocument', { value: shell, configurable: true });
  fireEvent.load(frame());
  return shell;
}

describe('Vista previa', () => {
  it('el papel va aislado y sin permiso para correr scripts', () => {
    open();

    expect(frame()).toHaveAttribute('sandbox', 'allow-same-origin');
  });

  it('cada cambio cancela el pedido anterior, y su respuesta tardía no se muestra', async () => {
    open();
    const shell = loadShell();
    await type('A');
    const [first, second] = requests;
    expect(first!.signal.aborted).toBe(true);
    expect(second!.signal.aborted).toBe(false);

    await second!.answer(paper('<p>Nuevo</p>'));
    await first!.answer(paper('<p>Viejo</p>'));

    expect(shell.body.textContent).toBe('Nuevo');
  });

  it('si nadie contesta, avisa y vuelve a pedirlo', async () => {
    // El reloj de `AbortSignal.timeout` no es el de los tests.
    let expire = () => {};
    vi.spyOn(AbortSignal, 'timeout').mockImplementation(() => {
      const controller = new AbortController();
      expire = () => controller.abort();
      return controller.signal;
    });
    open();
    await act(async () => expire());

    expect(await screen.findByText(/Se actualiza sola cuando pueda/)).toBeInTheDocument();
    await waitFor(() => expect(requests).toHaveLength(2), { timeout: 4000 });
    vi.mocked(AbortSignal.timeout).mockRestore();
  });

  it('un link del papel no se puede seguir', async () => {
    open();
    const shell = loadShell();
    await requests[0]!.answer(paper('<p><a href="https://example.com/a">example.com/a</a></p>'));

    const link = shell.querySelector('a')!;
    expect(link.textContent).toBe('example.com/a');
    expect(link.hasAttribute('href')).toBe(false);
  });

  it('si la cáscara se vuelve a cargar, muestra el papel otra vez', async () => {
    open();
    loadShell();
    await requests[0]!.answer(paper('<p>Ana</p>'));

    expect(loadShell().body.textContent).toBe('Ana');
  });

  it('si la cáscara falla después de haber cargado, reintenta y muestra el papel', async () => {
    vi.useFakeTimers({ shouldAdvanceTime: true });
    open();
    const old = loadShell();
    await requests[0]!.answer(paper('<p>Ana</p>'));
    const failed = frame();
    loadShell('');
    await type('A');
    await requests[1]!.answer(paper('<p>Ana Sofía</p>'));
    expect(old.body.textContent, 'el documento viejo ya no se toca').toBe('Ana');

    await act(() => vi.advanceTimersByTimeAsync(3000));

    expect(frame()).not.toBe(failed);
    expect(loadShell().body.textContent).toBe('Ana Sofía');
    vi.useRealTimers();
  });

  it.each([
    [
      'un texto demasiado largo',
      problem(400, 'validation_failed', 'too_long'),
      /hay un texto demasiado largo\. Acortá/,
    ],
    ['un dato inválido', problem(400, 'validation_failed', 'invalid'), /hay un dato que no es válido\. Corregí/],
  ])('con %s dice qué corregir, y se va al corregirlo', async (_case, response, message) => {
    open();
    await requests[0]!.answer(response);
    expect(await screen.findByText(message)).toBeInTheDocument();
    expect(screen.queryByText(/Se actualiza sola/)).not.toBeInTheDocument();

    await type('A');
    await requests.at(-1)!.answer(paper('<p>Ana</p>'));
    await waitFor(() => expect(screen.queryByText(message)).not.toBeInTheDocument());
  });
});
