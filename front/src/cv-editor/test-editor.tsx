import { cleanup, render, screen, waitFor } from '@testing-library/react';
import type { ReactNode } from 'react';
import { afterEach, beforeEach, expect, vi } from 'vitest';
import type { BaseCv, CvContent } from '@/api/client';
import { CvEditor } from './cv-editor';
import { CvSessionsProvider } from './cv-sessions';
import { EditorProvider } from './editor-context';
import type { SaveContent } from './save-content';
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
  const save: SaveContent = () => new Promise(() => {});
  const cv = newCv(content);
  const session = createSessions(save).open(cv);
  render(
    <CvSessionsProvider save={save}>
      <EditorProvider session={session} cv={cv}>
        {piece}
      </EditorProvider>
    </CvSessionsProvider>,
  );
  return { content: session.document.current };
}

/** Abre el editor de un CV nuevo. `warnings` son los avisos que devuelve cada guardado. */
export function openEditor(content: Partial<CvContent> = {}, { warnings = [], ...change }: Partial<BaseCv> = {}) {
  const sent: CvContent[] = [];
  const save: SaveContent = async (_id, input) => {
    sent.push(structuredClone(input.content));
    return { ok: true, data: { revision: input.revision + 1, updatedAt: '2026-12-23T12:00:00.000Z', warnings } };
  };
  render(
    <CvSessionsProvider save={save}>
      <CvEditor cv={newCv(content, { warnings, ...change })} />
    </CvSessionsProvider>,
  );

  return {
    /** Espera a que se guarde y devuelve lo que se guardó. */
    async saved(): Promise<CvContent> {
      const status = () => screen.getByText(/^(Guardado|Guardando|Falta completar una fecha)$/);
      await waitFor(() => expect(status()).not.toHaveTextContent('Guardando'), { timeout: 3000 });
      return sent.at(-1)!;
    },
  };
}
