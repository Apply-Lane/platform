import { cleanup, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { useState, type FormEvent } from 'react';
import { afterEach, describe, expect, it } from 'vitest';
import { describeError, type ErrorText, type Problem } from '@/api/problem';
import { InlineError } from './inline-error';

afterEach(cleanup);

const rejected: Problem = {
  status: 400,
  code: 'validation_failed',
  title: 'Datos inválidos',
  detail: 'Hay campos con problemas: «name».',
  errors: [{ field: 'name', code: 'too_long', detail: 'El valor supera el largo máximo.' }],
};

/**
 * Formulario de ejemplo, solo para este test: muestra cómo se usa el resultado
 * de `describeError` junto a un campo. El patrón completo de formularios
 * (envío, doble clic, refresco de datos) lo define P12 (#62).
 */
function ExampleForm({ failure }: { failure: unknown }) {
  const [error, setError] = useState<ErrorText>();

  function submit(event: FormEvent) {
    event.preventDefault();
    setError(describeError(failure));
  }

  return (
    <form onSubmit={submit} noValidate>
      <label htmlFor="name">Nombre del CV base</label>
      <input
        id="name"
        name="name"
        aria-invalid={error?.fields.name ? true : undefined}
        aria-describedby={error?.fields.name ? 'name-error' : undefined}
      />
      <InlineError id="name-error">{error?.fields.name}</InlineError>
      <InlineError>{error?.message}</InlineError>
      <button type="submit">Guardar CV base</button>
    </form>
  );
}

describe('Error inline', () => {
  it('sin error no muestra nada', () => {
    render(<ExampleForm failure={rejected} />);

    expect(screen.queryByRole('alert')).not.toBeInTheDocument();
  });

  it('un error del back se muestra junto al campo que falló y lo tipeado no se pierde', async () => {
    render(<ExampleForm failure={rejected} />);
    const name = screen.getByLabelText('Nombre del CV base');

    await userEvent.type(name, 'CV para puestos de backend senior en fintech');
    await userEvent.click(screen.getByRole('button', { name: 'Guardar CV base' }));

    expect(name).toHaveValue('CV para puestos de backend senior en fintech');
    expect(name).toBeInvalid();
    expect(name).toHaveAccessibleDescription('Es demasiado largo. Acortalo y volvé a intentar.');
    expect(screen.getByText('Hay datos para revisar. Corregí los campos marcados y volvé a intentar.')).toHaveRole(
      'alert',
    );
  });

  it('si el back no respondió, el error general lo dice y lo tipeado sigue ahí', async () => {
    render(<ExampleForm failure={new TypeError('fetch failed')} />);
    const name = screen.getByLabelText('Nombre del CV base');

    await userEvent.type(name, 'CV genérico');
    await userEvent.click(screen.getByRole('button', { name: 'Guardar CV base' }));

    expect(name).toHaveValue('CV genérico');
    expect(name).toBeValid();
    expect(screen.getByRole('alert')).toHaveTextContent('No se pudo conectar con Apply Lane.');
  });
});
