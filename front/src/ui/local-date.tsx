'use client';

import { useId } from 'react';

/**
 * El servidor corre en UTC: un script inline corrige el texto antes de pintar, y `suppressHydrationWarning` hace que
 * React lo conserve. Con <Link> el script no corre: el componente se renderiza directo en el navegador.
 */
export function LocalDate({ value, format = 'long' }: { value: string; format?: DateFormat | 'withTime' }) {
  const id = useId();
  const options =
    format === 'withTime' ? ({ dateStyle: 'long', timeStyle: 'short' } as const) : ({ dateStyle: format } as const);
  const script = `{var n=document.getElementById(${js(id)});if(n)n.textContent=new Intl.DateTimeFormat(${js(LOCALE)},${js(options)}).format(new Date(${js(value)}))}`;

  return (
    <>
      <time id={id} dateTime={value} suppressHydrationWarning>
        {new Intl.DateTimeFormat(LOCALE, options).format(new Date(value))}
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
export function CalendarDate({ value, format = 'long' }: { value: string; format?: DateFormat }) {
  return (
    <time dateTime={value}>
      {new Intl.DateTimeFormat(LOCALE, { dateStyle: format, timeZone: 'UTC' }).format(new Date(`${value}T00:00:00Z`))}
    </time>
  );
}

/** Un mes del calendario (`YYYY-MM`): «mayo de 2025». */
export function CalendarMonth({ value }: { value: string }) {
  const format = new Intl.DateTimeFormat(LOCALE, { month: 'long', year: 'numeric', timeZone: 'UTC' });
  return <time dateTime={value}>{format.format(new Date(`${value}-01T00:00:00Z`))}</time>;
}

const LOCALE = 'es';

/** `medium` («23 dic 2026») es para tablas; en un texto va `long`. */
type DateFormat = 'long' | 'medium';

/** Un valor como literal de JS dentro de un <script>, sin que pueda cerrarlo. */
function js(value: unknown): string {
  return JSON.stringify(value).replace(/</g, '\\u003c');
}
