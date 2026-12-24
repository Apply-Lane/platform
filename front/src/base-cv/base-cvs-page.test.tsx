import { cleanup, render, screen } from '@testing-library/react';
import type { ReactElement } from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { ApiError } from '@/api/problem';
import { failure } from '@/api/result';
import { CvSessionsProvider } from '@/cv-editor/cv-sessions';
import BaseCvsPage from '../../app/base-cvs/page';
import { loadBaseCvs } from './load';

vi.mock('./load', () => ({ loadBaseCvs: vi.fn() }));
vi.mock('next/navigation', () => ({ useRouter: () => ({ refresh: vi.fn() }) }));

afterEach(cleanup);

/** La página es un `<Suspense>`: su `fallback` y, adentro, el componente de servidor que carga la lista. */
const page = () => BaseCvsPage() as ReactElement<{ fallback: ReactElement; children: ReactElement }>;

async function renderLoaded() {
  const load = page().props.children.type as () => Promise<ReactElement>;
  render(<CvSessionsProvider>{await load()}</CvSessionsProvider>);
}

describe('Página de CVs base', () => {
  it('mientras carga muestra el título y el skeleton de la lista', () => {
    render(page().props.fallback);

    expect(screen.getByRole('heading', { level: 1, name: 'CVs base' })).toBeInTheDocument();
    expect(screen.getByRole('status', { name: 'Cargando CVs base' })).toBeInTheDocument();
  });

  it('sin CVs base invita a crear el primero', async () => {
    vi.mocked(loadBaseCvs).mockResolvedValue({ ok: true, data: [] });
    await renderLoaded();

    expect(screen.getByRole('heading', { name: 'Todavía no hay CVs base' })).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Nuevo CV base' })).toHaveAttribute('href', '/base-cvs/new');
  });

  it('si la lista no carga, dice qué pasó y deja reintentar', async () => {
    vi.mocked(loadBaseCvs).mockResolvedValue(failure(new ApiError(503, null)));
    await renderLoaded();

    expect(screen.getByRole('alert')).not.toBeEmptyDOMElement();
    expect(screen.getByRole('button', { name: 'Reintentar' })).toBeEnabled();
  });
});
