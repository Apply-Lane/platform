/**
 * La viñeta con la que empieza un renglón copiado. Las de Word llegan como `o` o `§` con un tabulador, o como un
 * carácter de uso privado (U+F0B7).
 */
export const MARKER = /^\s*(?:[•●▪■◦‣·*–-](?=\s|$)|[o§](?=\t)|[\uf000-\uf0ff])\s*/;

const BREAK = /\r\n|\r|\n/;

export interface Selection {
  start: number;
  end: number;
}

/** Lo que queda en lugar de un bullet, siempre al menos uno. */
export interface Edit {
  texts: string[];
  /** Cuál se queda con el texto que ya estaba, y por eso con su `id`. */
  kept: number;
  /** Dónde va el cursor en el último. */
  caret: number;
}

/**
 * Un bullet es un solo párrafo: cada renglón pegado es uno, y el que trae viñeta no se junta con lo que ya estaba.
 * Provisorio hasta que el equipo confirme cómo se pega una lista.
 */
export function pasteInto(bullet: string, { start, end, text }: Selection & { text: string }): Edit {
  const before = bullet.slice(0, start);
  const after = bullet.slice(end);
  const rows = text.split(BREAK);
  const lines = rows
    .map((row) => ({ row, marked: MARKER.test(row), text: row.replace(MARKER, '').trimStart() }))
    .filter((line) => line.text);
  if (lines.length < 2) {
    const [only] = lines;
    // Una palabra pegada en medio de una oración puede traer su espacio.
    const line = (only?.marked && isList(only.row, before) ? only.text : only?.row) ?? '';
    return { texts: [before + line + after], kept: 0, caret: before.length + line.length };
  }

  const texts = lines.map((line) => line.text);
  if (before.trim() && lines[0]!.marked) texts.unshift(before);
  else texts[0] = before + texts[0];

  let caret = 0;
  if (after.trim() && (lines.at(-1)!.marked || !rows.at(-1)!.trim())) texts.push(after.trimStart());
  else {
    caret = texts.at(-1)!.length;
    texts[texts.length - 1] += after;
  }
  return {
    texts: texts.map((line, index) => (index < texts.length - 1 ? line.trimEnd() : line)),
    kept: !before.trim() && after.trim() ? texts.length - 1 : 0,
    caret,
  };
}

/** Si hay que ordenar lo pegado. Un guion suelto en medio de un texto puede ser parte de lo que dice: «– 2024». */
export function isList(pasted: string, before: string): boolean {
  return BREAK.test(pasted) || (MARKER.test(pasted) && (!before.trim() || !/^\s*[*·–-]/.test(pasted)));
}

/**
 * Enter: lo que sigue al cursor pasa a otro bullet. En uno vacío no hace nada. El espacio del corte queda en el primero,
 * para que Backspace los una como estaban.
 */
export function splitAt(bullet: string, { start, end }: Selection): Edit | undefined {
  if (!bullet.trim()) return undefined;
  const after = bullet.slice(end);
  const rest = after.trimStart();
  const first = bullet.slice(0, start) + after.slice(0, after.length - rest.length);
  return { texts: [first, rest], kept: first.trim() ? 0 : 1, caret: 0 };
}

/** Qué se tipeó, dictó o soltó entre `previous` y `text`, con el cursor en `caret`. */
export function inserted(previous: string, text: string, caret: number): Selection & { text: string } {
  const end = previous.length - (text.length - caret);
  let start = 0;
  while (start < Math.min(end, caret) && previous[start] === text[start]) start++;
  return { start, end, text: text.slice(start, caret) };
}
