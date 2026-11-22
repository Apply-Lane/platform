import { cleanup, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';
import { AccountSummary } from './account-summary';

afterEach(cleanup);

const id = '00000000-0000-4000-8000-000000000001';

describe('AccountSummary', () => {
  it('muestra la fecha de creación de la cuenta leída de la API', () => {
    render(<AccountSummary account={{ id, createdAt: '2026-11-05T12:00:00.000Z' }} />);

    expect(screen.getByText(/cuenta local creada el/i)).toContainElement(
      screen.getByText('5 de noviembre de 2026'),
    );
  });

  it('muestra el día de la zona horaria del usuario, no el de UTC', () => {
    // 23:30 del 5 de noviembre en Argentina, que en UTC ya es el 6.
    render(<AccountSummary account={{ id, createdAt: '2026-11-06T02:30:00.000Z' }} />);

    expect(screen.getByText(/cuenta local creada el/i)).toContainElement(
      screen.getByText('5 de noviembre de 2026'),
    );
  });
});
