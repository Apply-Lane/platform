/** Con lo que empieza cada renglón de una lista copiada de un documento o de un PDF. */
const MARKER = /^[•●▪◦·*–-]\s+/;

const countLines = (text: string) => text.split('\n').length;

/**
 * Un bullet es un solo párrafo: si `text` trae más renglones que `previous`, cada uno es un bullet. `caret` es dónde
 * queda el cursor en el último. Provisorio hasta que el equipo confirme cómo se pega una lista.
 */
export function splitBullet(previous: string, text: string, caret: number) {
  if (countLines(text) <= countLines(previous)) return undefined;
  const afterCaret = text.length - caret;

  let lines = text.split('\n').map((line) => line.trimStart());
  const isEnter = text.slice(0, caret - 1) + text.slice(caret) === previous;
  if (isEnter && !previous.trim()) lines = [previous];
  if (!isEnter) lines = lines.map((line) => line.replace(MARKER, '')).filter((line) => line.trim());
  if (lines.length === 0) lines = [''];
  lines = lines.map((line, index) => (index < lines.length - 1 ? line.trimEnd() : line));

  return { lines, caret: Math.max(0, lines.at(-1)!.length - afterCaret) };
}
