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
    expect(SKILL_RULES.separates(typed, before)).toBe(separates);
    expect(SKILL_RULES.isList(typed, before)).toBe(separates);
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

  it('un solo nombre con su coma o su salto final se pega donde está el cursor', () => {
    expect(paste('React ', 6, 6, 'Native,\n')).toEqual({ texts: ['React Native'], kept: 0, caret: 12 });
    expect(paste('Go', 0, 2, ', ')).toEqual({ texts: [''], kept: 0, caret: 0 });
  });
});
