'use client';

import { useEffect, useState } from 'react';

/** El `createdAt` del análisis desde el que se pidió otro. Vive en el módulo porque la acción termina en otra página. */
let reanalyzedFrom: string | null = null;

export function setReanalyzedFrom(createdAt: string | null) {
  reanalyzedFrom = createdAt;
}

/** El resultado nuevo puede ser igual al de antes: lo anuncia y lleva el foco al título. */
export function AnalysisUpdated({ createdAt }: { createdAt: string }) {
  const [updated, setUpdated] = useState(false);

  useEffect(() => {
    // En el cuadro siguiente: una región viva anuncia lo que cambia cuando ya está en la página.
    const frame = requestAnimationFrame(() => {
      // Si se abrió otro antes de que terminara, la marca se descarta: el que se pidió es posterior al de origen.
      const isNew = reanalyzedFrom !== null && Date.parse(createdAt) > Date.parse(reanalyzedFrom);
      reanalyzedFrom = null;
      if (!isNew) return;
      setUpdated(true);
      const title = document.querySelector<HTMLElement>('main h1');
      title?.setAttribute('tabindex', '-1');
      title?.focus({ focusVisible: false });
    });
    return () => cancelAnimationFrame(frame);
  }, [createdAt]);

  return <span role="status">{updated && 'Análisis actualizado.'}</span>;
}
