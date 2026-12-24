import { describe, expect, it } from 'vitest';
import { SKILL_RULES, splitNames } from './skill-text';

describe('splitNames', () => {
  it.each([
    ['React, Node, SQL', ['React', 'Node', 'SQL']],
    ['React; Node ;SQL,', ['React', 'Node', 'SQL']],
    ['React · Node | SQL\tGo', ['React', 'Node', 'SQL', 'Go']],
    ['• React\n- Node\r\n\n* SQL', ['React', 'Node', 'SQL']],
    ['C#, C++, .NET 8, CI/CD', ['C#', 'C++', '.NET 8', 'CI/CD']],
    ['Excel (tablas, macros), SQL', ['Excel (tablas, macros)', 'SQL']],
    ['1) React, 2) Node, 3) SQL', ['1) React', '2) Node', '3) SQL']],
    ['AWS (EC2, S3 (buckets)), Go', ['AWS (EC2, S3 (buckets))', 'Go']],
    ['Excel (tablas, Go', ['Excel (tablas', 'Go']],
    ['Angular 1,5, Vue 3, 4D', ['Angular 1,5', 'Vue 3', '4D']],
    ['API REST', ['API REST']],
    [' , ;', []],
  ])('«%s»', (text, names) => {
    expect(splitNames(text)).toEqual(names);
  });
});

describe('SKILL_RULES', () => {
  it.each([
    [',', 'React', true],
    ['\n', 'React', true],
    ['a', 'React', false],
    [' ', 'React', false],
    // La coma es parte del nombre mientras el paréntesis está abierto.
    [',', 'Excel (tablas', false],
    ['\n', 'Excel (tablas', true],
    ['Excel (tablas, macros)', '', false],
  ])('«%s» después de «%s» separa: %s', (typed, before, separates) => {
    expect(SKILL_RULES.separates(typed, before, '')).toBe(separates);
    expect(SKILL_RULES.isList(typed, before, '')).toBe(separates);
  });

  const paste = (skill: string, start: number, end: number, text: string) =>
    SKILL_RULES.pasteInto(skill, { start, end, text });

  it('lo pegado no se junta con la skill que ya estaba, que conserva su lugar en la lista', () => {
    expect(paste('', 0, 0, 'React, Node')).toEqual({ texts: ['React', 'Node'], kept: 0, caret: 4 });
    expect(paste('Go', 2, 2, 'React, Node')).toEqual({ texts: ['Go', 'React', 'Node'], kept: 0, caret: 4 });
    expect(paste('Go', 0, 0, 'React, Node')).toEqual({ texts: ['React', 'Node', 'Go'], kept: 2, caret: 0 });
    expect(paste('Go SQL', 3, 3, 'React, Node')).toEqual({
      texts: ['Go', 'React', 'Node', 'SQL'],
      kept: 0,
      caret: 0,
    });
  });

  it.each([', Node', ',Node', 'Node,\n', '• React', ';Node'])('«%s» al final de «Go» no se junta con ella', (text) => {
    const name = text.includes('React') ? 'React' : 'Node';
    expect(paste('Go', 2, 2, text)).toEqual({ texts: ['Go', name], kept: 0, caret: name.length });
  });

  it('un solo nombre con su separador se parte donde está el separador', () => {
    expect(paste('Go', 0, 0, 'Node,')).toEqual({ texts: ['Node', 'Go'], kept: 1, caret: 0 });
    expect(paste('Go SQL', 2, 2, ', Node')).toEqual({ texts: ['Go', 'Node SQL'], kept: 0, caret: 4 });
    expect(paste('Go SQL', 3, 3, 'Node, ')).toEqual({ texts: ['Go Node', 'SQL'], kept: 0, caret: 0 });
    // Con un espacio en el medio y sin separador, completa el nombre.
    expect(paste('React ', 6, 6, 'Native,\n')).toEqual({ texts: ['React Native'], kept: 0, caret: 12 });
  });

  it('un separador sin nombre solo parte si tiene algo a cada lado', () => {
    expect(paste('Go', 2, 2, ', ')).toEqual({ texts: ['Go'], kept: 0, caret: 2 });
    expect(paste('Go', 0, 2, ', ')).toEqual({ texts: [''], kept: 0, caret: 0 });
    expect(paste('Go SQL', 2, 3, ',')).toEqual({ texts: ['Go', 'SQL'], kept: 0, caret: 0 });
  });

  it('dictado o con un teclado de celular, lo que sigue a una palabra es de ella y la coma abre la próxima', () => {
    const enter = (skill: string, text: string) =>
      SKILL_RULES.pasteInto(skill, { start: skill.length, end: skill.length, text, typed: true });

    expect(enter('Go', ', Node')).toEqual({ texts: ['Go', 'Node'], kept: 0, caret: 4 });
    expect(enter('Reac', 't,')).toEqual({ texts: ['React', ''], kept: 0, caret: 0 });
    expect(enter('React', ' Native, ')).toEqual({ texts: ['React Native', ''], kept: 0, caret: 0 });
    expect(enter('Go', ', ')).toEqual({ texts: ['Go', ''], kept: 0, caret: 0 });
  });

  it('una viñeta sola también se ordena, salvo un guion en medio de un nombre', () => {
    expect(SKILL_RULES.isList('- React', '', '')).toBe(true);
    expect(paste('', 0, 0, '- React')).toEqual({ texts: ['React'], kept: 0, caret: 5 });
    expect(SKILL_RULES.isList('- React', 'Go', '')).toBe(false);
  });

  it('una coma entre dos dígitos no separa, también si uno ya estaba', () => {
    expect(SKILL_RULES.separates(',', 'Angular 1', '5')).toBe(false);
    expect(SKILL_RULES.separates(',', 'Angular 1', '')).toBe(true);
  });
});
