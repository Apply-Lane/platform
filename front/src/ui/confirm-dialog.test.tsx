import { cleanup, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { ConfirmDialog } from './confirm-dialog';

beforeEach(() => {
  HTMLDialogElement.prototype.showModal = function () {
    this.open = true;
  };
  HTMLDialogElement.prototype.close = function () {
    this.open = false;
    this.dispatchEvent(new Event('close'));
  };
});
afterEach(cleanup);

const texts = { title: '¿Borrar la oferta?', text: 'No se puede deshacer.', action: 'Borrar oferta' };

it('se abre al aparecer, y avisa si se confirma o se cancela', async () => {
  const onConfirm = vi.fn();
  const onCancel = vi.fn();
  render(<ConfirmDialog {...texts} onConfirm={onConfirm} onCancel={onCancel} />);

  expect(screen.getByRole('dialog', { name: texts.title })).toHaveAccessibleDescription(texts.text);
  await userEvent.click(screen.getByRole('button', { name: 'Borrar oferta' }));
  expect(onConfirm).toHaveBeenCalledOnce();
  expect(onCancel).not.toHaveBeenCalled();
  await userEvent.click(screen.getByRole('button', { name: 'Cancelar' }));
  expect(onCancel).toHaveBeenCalledOnce();
});

const escape = () => {
  const keyDown = new KeyboardEvent('keydown', { key: 'Escape', bubbles: true, cancelable: true });
  const cancel = new Event('cancel', { cancelable: true });
  document.body.dispatchEvent(keyDown);
  screen.getByRole('dialog').dispatchEvent(cancel);
  return { keyDown: keyDown.defaultPrevented, cancel: cancel.defaultPrevented };
};

it('con el pedido enviado no se puede cancelar, tampoco con Escape; si falla, sí', async () => {
  const props = { ...texts, onConfirm: vi.fn(), onCancel: vi.fn() };
  const { rerender } = render(<ConfirmDialog {...props} />);
  expect(escape()).toEqual({ keyDown: false, cancel: false });

  rerender(<ConfirmDialog {...props} pending="Borrando oferta" />);
  expect(screen.getByRole('button', { name: 'Cancelar' })).toBeDisabled();
  expect(escape()).toEqual({ keyDown: true, cancel: true });

  rerender(<ConfirmDialog {...props} pending={false} error="No se pudo borrar." />);
  expect(escape()).toEqual({ keyDown: false, cancel: false });
  await userEvent.click(screen.getByRole('button', { name: 'Cancelar' }));
  expect(props.onCancel).toHaveBeenCalledOnce();
});

it('mientras todavía no se mandó nada, se puede cancelar', async () => {
  const onCancel = vi.fn();
  render(<ConfirmDialog {...texts} onConfirm={vi.fn()} onCancel={onCancel} pending="Guardando el CV" cancellable />);

  expect(escape()).toEqual({ keyDown: false, cancel: false });
  await userEvent.click(screen.getByRole('button', { name: 'Cancelar' }));
  expect(onCancel).toHaveBeenCalledOnce();
});

it('mientras se hace no se confirma otra vez, y si falla lo dice', () => {
  const props = { ...texts, onConfirm: vi.fn(), onCancel: vi.fn() };
  const { rerender } = render(<ConfirmDialog {...props} pending="Borrando oferta" />);
  expect(screen.getByRole('button', { name: 'Borrando oferta' })).toBeDisabled();

  rerender(<ConfirmDialog {...props} pending={false} error="No se pudo borrar." />);
  expect(screen.getByRole('alert')).toHaveTextContent('No se pudo borrar.');
  expect(screen.getByRole('button', { name: 'Borrar oferta' })).toBeEnabled();
});
