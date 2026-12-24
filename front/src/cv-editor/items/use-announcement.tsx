'use client';

import { useState } from 'react';

/** Lo que se le dice a un lector de pantalla cuando algo cambió sin que se note de otra forma. */
export function useAnnouncement() {
  const [{ text, count }, setAnnouncement] = useState({ text: '', count: 0 });
  return {
    announce: (next: string) => setAnnouncement((last) => ({ text: next, count: last.count + 1 })),
    announcement: (
      <p role="status" className="sr-only">
        {/* Con otra `key` es un nodo nuevo: el mismo texto dos veces seguidas se anuncia las dos. */}
        <span key={count}>{text}</span>
      </p>
    ),
  };
}
