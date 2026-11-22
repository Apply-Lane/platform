import { render } from '@testing-library/react';
import { act } from 'react';
import { hydrateRoot } from 'react-dom/client';
import { renderToString } from 'react-dom/server';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { LocalDate } from './local-date';

// 23:30 del 5 de noviembre en Argentina (la zona fija de la suite), que en UTC ya es el 6.
const CREATED_AT = '2026-11-06T02:30:00.000Z';

afterEach(() => {
  vi.restoreAllMocks();
  document.body.innerHTML = '';
});

/** El HTML que manda el servidor: sin `window` y en UTC, como el contenedor. */
function renderOnServer(element: React.ReactElement): string {
  const browserTimeZone = process.env.TZ;
  vi.stubGlobal('window', undefined);
  process.env.TZ = 'UTC';
  try {
    return renderToString(element);
  } finally {
    process.env.TZ = browserTimeZone;
    vi.unstubAllGlobals();
  }
}

/** El navegador lee el HTML y corre los scripts inline antes de pintar. */
function parseInBrowser(html: string): HTMLElement {
  const container = document.createElement('div');
  container.innerHTML = html;
  document.body.append(container);
  for (const script of container.querySelectorAll('script[type="text/javascript"]')) {
    new Function(script.textContent ?? '')();
  }
  return container;
}

describe('LocalDate en una carga completa de la página', () => {
  it('se ve con el día del usuario antes de que React cargue', () => {
    const container = parseInBrowser(renderOnServer(<LocalDate value={CREATED_AT} />));

    expect(container.querySelector('time')).toHaveTextContent('5 de noviembre de 2026');
  });

  it('hidrata sin avisos y conserva el día del usuario', async () => {
    const element = <LocalDate value={CREATED_AT} />;
    const container = parseInBrowser(renderOnServer(element));
    const consoleError = vi.spyOn(console, 'error');
    const onRecoverableError = vi.fn();

    await act(async () => {
      hydrateRoot(container, element, { onRecoverableError });
    });

    expect(onRecoverableError).not.toHaveBeenCalled();
    expect(consoleError).not.toHaveBeenCalled();
    expect(container.querySelector('time')).toHaveTextContent('5 de noviembre de 2026');
  });
});

describe('LocalDate en una navegación con <Link>', () => {
  it('se renderiza en el navegador con el día del usuario y sin avisos', () => {
    const consoleError = vi.spyOn(console, 'error');

    const { container } = render(<LocalDate value={CREATED_AT} />);

    expect(container.querySelector('time')).toHaveTextContent('5 de noviembre de 2026');
    expect(consoleError).not.toHaveBeenCalled();
  });
});
