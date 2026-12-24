import { type Edit, MARKER, type Selection } from './bullet-text';
import type { SplitRules } from './text-list';

const BREAK = /[\r\n]/;
/** Dentro de un paréntesis no separa: «Excel (tablas, macros)» es una sola. */
const SEPARATOR = /[,;|•·\t](?![^()]*\))/;
const OPEN_PARENTHESIS = /\([^()]*$/;

/** Los nombres de una lista escrita de corrido o en renglones, como la de otro CV. */
export function splitNames(text: string): string[] {
  return text
    .split(BREAK)
    .flatMap((row) => row.replace(MARKER, '').split(SEPARATOR))
    .map((name) => name.trim())
    .filter(Boolean);
}

const separates = (text: string, before: string) =>
  BREAK.test(text) || (SEPARATOR.test(text) && !OPEN_PARENTHESIS.test(before));

function pasteInto(skill: string, { start, end, text }: Selection & { text: string }): Edit {
  const before = skill.slice(0, start);
  const after = skill.slice(end);
  const names = splitNames(text);
  if (names.length < 2) {
    const [name = ''] = names;
    return { texts: [before + name + after], kept: 0, caret: before.length + name.length };
  }
  const texts = [before.trim(), ...names, after.trim()].filter(Boolean);
  return {
    texts,
    kept: !before.trim() && after.trim() ? texts.length - 1 : 0,
    caret: after.trim() ? 0 : names.at(-1)!.length,
  };
}

export const SKILL_RULES: SplitRules = { separates, isList: separates, pasteInto };
