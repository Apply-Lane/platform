import { cleanup, render, screen } from '@testing-library/react';
import { afterEach, expect, it } from 'vitest';
import { ItemButton } from '@/cv-editor/items/item-button';
import { Button } from './button';

afterEach(cleanup);

it('ocupado o sin poder usarse conserva el foco, y se ve distinto', () => {
  render(
    <>
      <Button busy>Guardando</Button>
      <Button aria-disabled>Exportar</Button>
      <Button>Guardar</Button>
    </>,
  );

  const [busy, unavailable, ready] = screen.getAllByRole('button');
  for (const button of [busy, unavailable]) {
    expect(button).toHaveAttribute('aria-disabled', 'true');
    expect(button).toBeEnabled();
  }
  expect(busy).toHaveClass('aria-disabled:text-text-tertiary');
  expect(unavailable).toHaveClass('aria-disabled:text-text-disabled');
  expect(ready).not.toHaveAttribute('aria-disabled');
});

it('sin poder usarse no pesa más que activo: solo el primario cambia de fondo', () => {
  render(
    <>
      <Button aria-disabled>Primario</Button>
      <Button variant="secondary" aria-disabled>
        Secundario
      </Button>
      <Button variant="danger" aria-disabled>
        Borrar
      </Button>
      <ItemButton icon="arrow-up" label="Subir" disabled onClick={() => {}} />
    </>,
  );

  const [primary, ...others] = screen.getAllByRole('button');
  expect(primary!.className).toContain('aria-disabled:bg-');
  for (const button of others) expect(button.className).not.toContain('aria-disabled:bg-');
});
