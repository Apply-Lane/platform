'use client';

import { useEffect, useState } from 'react';
import type { CvContent, Language } from '@/api/client';
import { problemOf } from '@/api/problem';

export const PREVIEW_URL = '/cv-preview';
const RETRY_MS = 3_000;
/** Un pedido que nadie contesta no falla nunca por su cuenta. */
const TIMEOUT_MS = 10_000;

interface Paper {
  /** El cuerpo del papel. Falta hasta la primera respuesta. */
  html?: string;
  /** Por qué no se pudo mostrar el último cambio. `html` es de uno anterior. */
  problem?: 'unavailable' | 'too_long' | 'invalid';
}

/** Pide el papel con cada cambio, sin esperar al guardado, y cancela el pedido anterior. */
export function usePaper(content: CvContent, language: Language): Paper {
  const [paper, setPaper] = useState<Paper>({});

  useEffect(() => {
    const controller = new AbortController();
    let retry: ReturnType<typeof setTimeout> | undefined;

    async function load() {
      let problem: Paper['problem'] = 'unavailable';
      try {
        const response = await fetch(PREVIEW_URL, {
          method: 'POST',
          headers: { 'content-type': 'application/json' },
          body: JSON.stringify({ language, content }),
          signal: AbortSignal.any([controller.signal, AbortSignal.timeout(TIMEOUT_MS)]),
        });
        if (response.status >= 400 && response.status < 500) problem = rejection(await response.json());
        if (!response.ok) throw new Error(`La vista previa respondió ${response.status}`);
        const { html } = (await response.json()) as { html: string };
        if (!controller.signal.aborted) setPaper({ html });
      } catch {
        if (controller.signal.aborted) return;
        setPaper(({ html }) => ({ html, problem }));
        // Un documento que el back no acepta daría lo mismo otra vez: espera al próximo cambio.
        if (problem === 'unavailable') retry = setTimeout(load, RETRY_MS);
      }
    }

    void load();
    return () => {
      controller.abort();
      clearTimeout(retry);
    };
  }, [content, language]);

  return paper;
}

function rejection(body: unknown): Paper['problem'] {
  const problem = problemOf(body);
  const tooLong = problem?.code === 'payload_too_large' || problem?.errors?.some(({ code }) => code === 'too_long');
  return tooLong ? 'too_long' : 'invalid';
}
