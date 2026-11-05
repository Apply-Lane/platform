import { cleanup, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';
import { AccountSummary } from './account-summary';

afterEach(cleanup);

describe('AccountSummary', () => {
  it('muestra la fecha de creación de la cuenta leída de la API', () => {
    render(
      <AccountSummary
        result={{
          ok: true,
          account: { id: '00000000-0000-4000-8000-000000000001', createdAt: '2026-11-05T12:00:00.000Z' },
        }}
      />,
    );

    expect(screen.getByText(/cuenta local creada el 5 de noviembre de 2026/i)).toBeDefined();
  });

  it('avisa si no se pudo leer la cuenta', () => {
    render(<AccountSummary result={{ ok: false }} />);

    expect(screen.getByRole('alert').textContent).toMatch(/no se pudo leer la cuenta/i);
  });
});
