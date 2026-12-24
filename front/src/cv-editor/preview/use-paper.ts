'use client';

import { useEffect, useState } from 'react';
import type { CvContent, Language } from '@/api/client';

export const PREVIEW_URL = '/cv-preview';
const RETRY_MS = 3_000;

interface Paper {
  /** El cuerpo del papel. Falta hasta la primera respuesta. */
  html?: string;
  /** El último cambio no se pudo mostrar: `html` es de uno anterior. */
  outdated: boolean;
}

/** Pide el papel con cada cambio, sin esperar al guardado, y cancela el pedido anterior. */
export function usePaper(content: CvContent, language: Language): Paper {
  const [paper, setPaper] = useState<Paper>({ outdated: false });

  useEffect(() => {
    const controller = new AbortController();
    let retry: ReturnType<typeof setTimeout> | undefined;

    async function load() {
      let rejected = false;
      try {
        const response = await fetch(PREVIEW_URL, {
          method: 'POST',
          headers: { 'content-type': 'application/json' },
          body: JSON.stringify({ language, content }),
          signal: controller.signal,
        });
        rejected = response.status >= 400 && response.status < 500;
        if (!response.ok) throw new Error(`La vista previa respondió ${response.status}`);
        const { html } = (await response.json()) as { html: string };
        if (!controller.signal.aborted) setPaper({ html, outdated: false });
      } catch {
        if (controller.signal.aborted) return;
        setPaper((current) => ({ ...current, outdated: true }));
        // Un documento que el back no acepta daría lo mismo otra vez: espera al próximo cambio.
        if (!rejected) retry = setTimeout(load, RETRY_MS);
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
