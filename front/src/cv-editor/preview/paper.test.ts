import { expect, it, vi } from 'vitest';
import { showPaper } from './paper';

it('un papel que ya no está en pantalla, porque el iframe se vuelve a cargar, no se mide ni rompe el editor', () => {
  const paper = document.implementation.createHTMLDocument();
  expect(paper.defaultView).toBeNull();
  // Chrome deja `fonts` y le saca `ready`; jsdom no tiene ninguno de los dos.
  Object.defineProperty(paper, 'fonts', { value: {} });
  const onSize = vi.fn();

  showPaper(paper, '<main></main>', onSize);

  expect(onSize).not.toHaveBeenCalled();
});
