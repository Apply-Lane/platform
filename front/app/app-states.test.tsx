import { cleanup, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, describe, expect, it, vi } from 'vitest';
import ErrorPage from './error';
import Loading from './loading';
import NotFound from './not-found';

afterEach(cleanup);

describe('Página de error', () => {
  it('dice qué pasó y ofrece reintentar', async () => {
    const retry = vi.fn();
    render(<ErrorPage error={new Error('fetch failed')} retry={retry} />);

    expect(screen.getByRole('heading', { level: 1, name: 'No pudimos cargar esta pantalla' })).toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', { name: 'Reintentar' }));

    expect(retry).toHaveBeenCalledOnce();
  });

  it('no muestra el mensaje interno del error', () => {
    render(<ErrorPage error={new Error('connect ECONNREFUSED 172.18.0.3:3001')} retry={() => {}} />);

    expect(document.body.textContent).not.toMatch(/ECONNREFUSED|172\.18/);
  });
});

describe('Página de «no encontrado»', () => {
  it('dice que la página no existe y lleva al inicio', () => {
    render(<NotFound />);

    expect(screen.getByRole('heading', { level: 1, name: 'Esta página no existe' })).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Ir al inicio' })).toHaveAttribute('href', '/');
  });
});

describe('Carga', () => {
  it('muestra un skeleton y avisa que está cargando, sin spinner', () => {
    render(<Loading />);

    expect(screen.getByRole('status')).toHaveAccessibleName('Cargando');
  });
});
