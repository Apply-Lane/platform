'use client';

import { useId } from 'react';

/**
 * Toda fecha visible se muestra con este componente, en la zona horaria de
 * quien usa la app (B01, #66).
 *
 * El servidor corre en UTC y no conoce la zona del usuario, así que formatea
 * con la suya y un script inline corrige el texto mientras el navegador lee el
 * HTML, antes de pintar. `suppressHydrationWarning` hace que React se quede
 * con lo que dejó el script. En una navegación con <Link> el script no corre:
 * el componente se renderiza directo en el navegador, con su zona.
 * Patrón de `node_modules/next/dist/docs/01-app/02-guides/preventing-flash-before-hydration.md`.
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

const LOCALE = 'es';
const OPTIONS: Intl.DateTimeFormatOptions = { dateStyle: 'long' };

/** Un valor como literal de JS dentro de un <script>, sin que pueda cerrarlo. */
function js(value: unknown): string {
  return JSON.stringify(value).replace(/</g, '\\u003c');
}
