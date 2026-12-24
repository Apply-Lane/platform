'use client';

import { useEffect, useState } from 'react';

/** Desde cuál se pidió el nuevo. Vive en el módulo porque la acción termina en otra página. */
let reanalyzedFrom: string | null = null;

export function setReanalyzedFrom(id: string | null) {
  reanalyzedFrom = id;
}

/** El resultado nuevo puede ser igual al de antes: lo anuncia y lleva el foco al título. */
export function AnalysisUpdated({ id }: { id: string }) {
  const [updated, setUpdated] = useState(false);

  useEffect(() => {
    // En el cuadro siguiente: una región viva anuncia lo que cambia cuando ya está en la página.
    const frame = requestAnimationFrame(() => {
      if (!reanalyzedFrom || reanalyzedFrom === id) return;
      reanalyzedFrom = null;
      setUpdated(true);
      const title = document.querySelector<HTMLElement>('main h1');
      title?.setAttribute('tabindex', '-1');
      title?.focus({ focusVisible: false });
    });
    return () => cancelAnimationFrame(frame);
  }, [id]);

  return <span role="status">{updated && 'Análisis actualizado.'}</span>;
}
