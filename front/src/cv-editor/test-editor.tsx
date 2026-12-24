import { cleanup, render, screen, waitFor } from '@testing-library/react';
import type { ReactNode } from 'react';
import { afterEach, beforeEach, expect, vi } from 'vitest';
import type { BaseCv, CvContent } from '@/api/client';
import type { SaveContent } from './autosave';
import { CvEditor } from './cv-editor';
import { CvSessionsProvider } from './cv-sessions';
import { EditorProvider } from './editor-context';
import { createSessions } from './sessions';
import { baseCv, emptyContent } from './test-content';

/** Lo que jsdom no implementa y el editor usa. La vista previa responde siempre un papel vacío. */
export function mockEditorPage() {
  beforeEach(() => {
    HTMLDialogElement.prototype.showModal = function () {
      this.open = true;
    };
    HTMLDialogElement.prototype.close = function () {
      this.open = false;
      this.dispatchEvent(new Event('close'));
    };
    vi.stubGlobal(
      'ResizeObserver',
      class {
        observe() {}
        disconnect() {}
      },
    );
    vi.stubGlobal(
      'fetch',
      vi.fn(async () => Response.json({ html: '<main></main>' })),
    );
  });
  afterEach(() => {
    cleanup();
    sessionStorage.clear();
    vi.unstubAllGlobals();
  });
}

let nextId = 0;

const newCv = (content: Partial<CvContent>, change: Partial<BaseCv> = {}): BaseCv => ({
  ...baseCv,
  id: `test-cv-${nextId++}`,
  content: { ...emptyContent, ...content },
  ...change,
});

/** Una pieza suelta del editor, sobre un CV nuevo. */
export function renderInEditor(piece: ReactNode, content: Partial<CvContent> = {}) {
  const session = createSessions().open(newCv(content), () => new Promise(() => {}));
  render(
    <EditorProvider session={session} language="es">
      {piece}
    </EditorProvider>,
    { wrapper: CvSessionsProvider },
  );
  return { content: session.document.current };
}

/** Abre el editor de un CV nuevo. `warnings` son los avisos que devuelve cada guardado. */
export function openEditor(content: Partial<CvContent> = {}, { warnings = [], ...change }: Partial<BaseCv> = {}) {
  const sent: CvContent[] = [];
  const save: SaveContent = async (input) => {
    sent.push(structuredClone(input.content));
    return { ok: true, data: { revision: input.revision + 1, updatedAt: '2026-12-23T12:00:00.000Z', warnings } };
  };
  render(<CvEditor cv={newCv(content, { warnings, ...change })} save={save} />, { wrapper: CvSessionsProvider });

  return {
    /** Espera a que se guarde y devuelve lo que se guardó. */
    async saved(): Promise<CvContent> {
      await waitFor(() => expect(screen.getByText(/^(Guardado|Guardando)$/)).toHaveTextContent(/^Guardado$/), {
        timeout: 3000,
      });
      return sent.at(-1)!;
    },
  };
}
