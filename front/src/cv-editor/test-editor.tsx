import { cleanup, render, screen, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, expect, vi } from 'vitest';
import type { BaseCv, CvContent } from '@/api/client';
import type { SaveContent } from './autosave';
import { CvEditor } from './cv-editor';
import { CvSessionsProvider } from './cv-sessions';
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

/** Abre el editor de un CV nuevo. `warnings` son los avisos que devuelve cada guardado. */
export function openEditor(content: Partial<CvContent> = {}, { warnings = [], ...change }: Partial<BaseCv> = {}) {
  const sent: CvContent[] = [];
  const save: SaveContent = async (input) => {
    sent.push(structuredClone(input.content));
    return { ok: true, data: { revision: input.revision + 1, updatedAt: '2026-12-23T12:00:00.000Z', warnings } };
  };
  const cv = { ...baseCv, id: `test-cv-${nextId++}`, content: { ...emptyContent, ...content }, warnings, ...change };
  render(<CvEditor cv={cv} save={save} />, { wrapper: CvSessionsProvider });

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
