'use client';

import { useId } from 'react';

/**
 * El servidor corre en UTC: un script inline corrige el texto antes de pintar, y `suppressHydrationWarning` hace que
 * React lo conserve. Con <Link> el script no corre: el componente se renderiza directo en el navegador.
 */
export function LocalDate({ value }: { value: string }) {
  const id = useId();
  const script = `{var n=document.getElementById(${js(id)});if(n)n.textContent=new Intl.DateTimeFormat(${js(LOCALE)},${js(OPTIONS)}).format(new Date(${js(value)}))}`;

  return (
    <>
      <time id={id} dateTime={value} suppressHydrationWarning>
        {new Intl.DateTimeFormat(LOCALE, OPTIONS).format(new Date(value))}
      </time>
      <script
        // Solo el HTML del servidor lleva el script ejecutable; en el navegador
        // queda como texto y React no avisa por renderizar un <script>.
        type={typeof window === 'undefined' ? 'text/javascript' : 'text/plain'}
        suppressHydrationWarning
        dangerouslySetInnerHTML={{ __html: script }}
      />
    </>
  );
}

/** Un día del calendario (`YYYY-MM-DD`), sin hora: es el mismo en cualquier zona horaria. */
export function CalendarDate({ value }: { value: string }) {
  return (
    <time dateTime={value}>
      {new Intl.DateTimeFormat(LOCALE, { ...OPTIONS, timeZone: 'UTC' }).format(new Date(`${value}T00:00:00Z`))}
    </time>
  );
}

const LOCALE = 'es';
const OPTIONS: Intl.DateTimeFormatOptions = { dateStyle: 'long' };

/** Un valor como literal de JS dentro de un <script>, sin que pueda cerrarlo. */
function js(value: unknown): string {
  return JSON.stringify(value).replace(/</g, '\\u003c');
}
