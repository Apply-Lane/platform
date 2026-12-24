import { describe, expect, it } from 'vitest';
import { inserted, isList, pasteInto, splitAt } from './bullet-text';

const paste = (text: string, start = 0, end = start, into = '') => pasteInto(into, { start, end, text });

describe('Pegar en un bullet', () => {
  it.each(['•', '●', '▪', '■', '◦', '‣', '·', '*', '–', '-'])('saca la viñeta «%s»', (marker) => {
    expect(paste(`${marker} Uno.\n  ${marker}\tDos.`).texts).toEqual(['Uno.', 'Dos.']);
  });

  it.each(['o\t', '§\t', '\uf0b7\t', '\uf0b7 ', '\uf0b7', '\uf0a7\t'])('saca la viñeta de Word %j', (marker) => {
    expect(paste(`${marker}Uno.\r\n${marker}Dos.\r\n`).texts).toEqual(['Uno.', 'Dos.']);
  });

  it('saca la viñeta que quedó sola en su renglón', () => {
    expect(paste('•\nUno.\n•\nDos.').texts).toEqual(['Uno.', 'Dos.']);
  });

  it('no confunde con una viñeta una palabra ni un número', () => {
    const lines = ['o sumé otra', '-20 % de churn', '§ 3 del convenio', '*nix'];
    expect(paste(lines.join('\n')).texts).toEqual(lines);
  });

  it('solo limpia lo pegado, y no deja una viñeta en el medio', () => {
    expect(paste('• Uno.\n• Dos.', 0, 0, '- 20 % de churn').texts).toEqual(['Uno.', 'Dos.', '- 20 % de churn']);
    expect(paste('• Uno.\n• Dos.', 6, 6, 'Antes.').texts).toEqual(['Antes.', 'Uno.', 'Dos.']);
    expect(paste('• Uno.', 7, 7, 'Antes. ').texts).toEqual(['Antes. Uno.']);
  });

  it('sin viñetas, el primer renglón sigue al texto y el último lo continúa', () => {
    expect(paste('b\nc', 1, 2, 'a-d')).toEqual({ texts: ['ab', 'cd'], kept: 0, caret: 1 });
  });

  it('`kept` es dónde quedó el texto que ya estaba', () => {
    expect(paste('Uno.\nDos.\n', 0, 0, 'Original.')).toEqual({
      texts: ['Uno.', 'Dos.', 'Original.'],
      kept: 2,
      caret: 0,
    });
    expect(paste('Uno.\nDos.', 0, 9, 'Original.')).toEqual({ texts: ['Uno.', 'Dos.'], kept: 0, caret: 4 });
  });

  it('sin saltos de línea solo se ordena si trae una viñeta', () => {
    expect(isList('• Uno.', 'Antes. ')).toBe(true);
    expect(isList('- Uno.', '')).toBe(true);
    expect(isList(' – 2024', '2023')).toBe(false);
    expect(isList(' y medio', 'Uno')).toBe(false);
  });

  it('un renglón solo con un guion en medio de un texto lo conserva', () => {
    expect(paste('– 2024\n', 8, 8, 'De 2020 ').texts).toEqual(['De 2020 – 2024']);
    expect(paste('– 2024\n').texts).toEqual(['2024']);
    expect(paste('• Uno.\n', 7, 7, 'Antes. ').texts).toEqual(['Antes. Uno.']);
  });

  it('un renglón solo, o ninguno, no parte el bullet', () => {
    expect(paste('Uno.\n', 0, 0, 'Dos.')).toEqual({ texts: ['Uno.Dos.'], kept: 0, caret: 4 });
    expect(paste(' y medio\n', 3, 3, 'Uno.')).toEqual({ texts: ['Uno y medio.'], kept: 0, caret: 11 });
    expect(paste('\n \n', 2, 2, 'ab')).toEqual({ texts: ['ab'], kept: 0, caret: 2 });
  });
});

describe('Enter en un bullet', () => {
  it('lo parte, y el espacio del corte queda al final del primero', () => {
    expect(splitAt('hola mundo', { start: 4, end: 4 })).toEqual({ texts: ['hola ', 'mundo'], kept: 0, caret: 0 });
    expect(splitAt('hola mundo', { start: 5, end: 5 })).toEqual({ texts: ['hola ', 'mundo'], kept: 0, caret: 0 });
    expect(splitAt('Uno.', { start: 0, end: 0 })).toEqual({ texts: ['', 'Uno.'], kept: 1, caret: 0 });
  });

  it('en uno vacío no hace nada', () => {
    expect(splitAt(' ', { start: 1, end: 1 })).toBeUndefined();
  });
});

it('reconoce lo que entró sin pasar por el portapapeles: al soltar texto o al dictar', () => {
  expect(inserted('Uno. Dos.', 'Uno. a\nbDos.', 8)).toEqual({ start: 5, end: 5, text: 'a\nb' });
  expect(inserted('Uno. Dos.', 'Uno.\n', 5)).toEqual({ start: 4, end: 9, text: '\n' });
  expect(inserted('aa', 'a', 0)).toEqual({ start: 0, end: 1, text: '' });
});
