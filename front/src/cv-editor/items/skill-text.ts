import { type Edit, isList as isMarkedList, MARKER, type Selection } from './bullet-text';
import type { SplitRules } from './text-list';

const BREAK = /[\r\n]/;
const SEPARATOR = /[,;|•·\t]/;
const DIGIT = /\d/;

/** Lo que encierra cada paréntesis de `row`, y el que quedó abierto en `before`. Uno que no cierra no encierra nada. */
function enclosures(row: string, before: string): [from: number, to: number][] {
  const found: [number, number][] = [];
  const open: number[] = [];
  const scan = (text: string, position: (index: number) => number) => {
    for (let index = 0; index < text.length; index++) {
      if (text[index] === '(') open.push(position(index));
      if (text[index] !== ')') continue;
      const from = open.pop();
      if (from !== undefined) found.push([from, position(index)]);
    }
  };
  scan(before, () => -1);
  scan(row, (index) => index);
  return [...found, ...open.filter((from) => from < 0).map((from): [number, number] => [from, row.length])];
}

/** Los tramos de un renglón, también los vacíos: «Excel (tablas, macros)» y «Angular 1,5» son uno solo. */
function cutRow(row: string, before = '', after = ''): string[] {
  const enclosed = enclosures(row, before);
  const parts: string[] = [];
  let part = '';
  for (let index = 0; index < row.length; index++) {
    const isDecimal =
      row[index] === ',' &&
      DIGIT.test(row[index - 1] ?? before.at(-1) ?? '') &&
      DIGIT.test(row[index + 1] ?? after[0] ?? '');
    const separates =
      SEPARATOR.test(row[index]!) && !isDecimal && !enclosed.some(([from, to]) => from < index && index < to);
    if (separates) {
      parts.push(part);
      part = '';
    } else part += row[index];
  }
  return [...parts, part];
}

/** Una viñeta separa de lo que hay antes, igual que una coma. */
function cut(text: string, before = '', after = ''): string[] {
  const rows = text.split(BREAK);
  return rows.flatMap((row, index) => {
    const parts = cutRow(row.replace(MARKER, ''), index === 0 ? before : '', index === rows.length - 1 ? after : '');
    return MARKER.test(row) ? ['', ...parts] : parts;
  });
}

const namesIn = (parts: string[]) => parts.map((part) => part.trim()).filter(Boolean);

/** Los nombres de una lista escrita de corrido o en renglones, como la de otro CV. */
export const splitNames = (text: string): string[] => namesIn(cut(text));

const separates = (text: string, before: string, after: string) =>
  BREAK.test(text) || cutRow(text, before, after).length > 1;

const isList = (text: string, before: string, after: string) =>
  separates(text, before, after) || isMarkedList(text, before);

/**
 * Varios nombres no se juntan con la skill que ya estaba. Uno solo sigue en ella si no hay un separador en el medio y,
 * cuando se pega, si además hay un espacio: «React » y «Native,» son una; «Go» y «Node,», dos.
 */
function pasteInto(skill: string, { start, end, text, typed }: Selection & { text: string; typed?: boolean }): Edit {
  const before = skill.slice(0, start);
  const after = skill.slice(end);
  const parts = cut(text, before, after);
  const names = namesIn(parts);
  const [first, last] = [parts[0]!, parts.at(-1)!];
  if (names.length === 0 && !typed && !(before.trim() && after.trim())) {
    return { texts: [before + after], kept: 0, caret: before.length };
  }

  const joins = (left: string, right: string) =>
    names.length === 1 && left.trim() && right.trim() && (typed || /\s$/.test(left) || /^\s/.test(right));
  const texts = [...names];
  if (joins(before, first)) texts[0] = before + (/\s$/.test(before) ? first.trim() : first.trimEnd());
  else if (before.trim()) texts.unshift(before.trim());

  let caret = texts.at(-1)?.length ?? 0;
  if (joins(last, after))
    texts[texts.length - 1] += /^\s/.test(after) ? after : last.slice(last.trimEnd().length) + after;
  else if (after.trim() || (typed && !last.trim())) {
    texts.push(after.trim());
    caret = 0;
  }
  return { texts, kept: !before.trim() && after.trim() ? texts.length - 1 : 0, caret };
}

export const SKILL_RULES: SplitRules = { separates, isList, pasteInto };
