export interface Difference {
  /** Qué cambió, como lo recibe `reveal`: la ruta en el documento nuevo o el `id` de un elemento. */
  target: string;
  /**
   * `typing` es un texto que cambió en una letra; `replacing`, uno que perdió varias y sumó a lo sumo una; `text`, uno
   * que cambió en más. `none`, nada que se vea.
   */
  kind: 'none' | 'typing' | 'replacing' | 'text' | 'other';
  /** Dónde termina el cambio, si es un texto. */
  caret?: number;
}

type Item = { id: string };

/** Qué cambió entre dos documentos. Lo que no cambió es el mismo objeto, así que solo se recorre el camino al cambio. */
export function differenceBetween(before: unknown, after: unknown, path = ''): Difference {
  if (Array.isArray(before) || Array.isArray(after)) {
    const lists = [before ?? [], after ?? []] as [unknown[], unknown[]];
    return lists.flat().some((item) => typeof item === 'object')
      ? betweenLists(...(lists as [Item[], Item[]]), path)
      : betweenNames(...(lists as [string[], string[]]), path);
  }
  if (isRecord(before) || isRecord(after)) return betweenRecords(before ?? {}, after ?? {}, path);
  if (isText(before) && isText(after)) {
    return betweenTexts(before ?? '', after ?? '', isDate(path) ? `${path}.${datePart(before, after)}` : path);
  }
  return { target: path, kind: 'other' };
}

const isRecord = (value: unknown) => typeof value === 'object' && value !== null;
const isText = (value: unknown): value is string | null | undefined => value == null || typeof value === 'string';
const isDate = (path: string) => /\.(start|end|date)$/.test(path);
const datePart = (...dates: (string | null | undefined)[]) => {
  const [before, after] = dates.map((date) => date?.split('-')[0]);
  return before === after ? 'month' : 'year';
};
const inside = (path: string, key: string | number) => (path ? `${path}.${key}` : String(key));

/** Un dato opcional puede faltar o estar vacío, y se ve igual. */
const looksSame = (a: unknown, b: unknown) => a === b || (!a && !b);

function betweenRecords(before: object, after: object, path: string): Difference {
  const [old, current] = [before as Record<string, unknown>, after as Record<string, unknown>];
  const changed = Object.keys({ ...old, ...current }).filter(
    (key) => key !== 'id' && !looksSame(old[key], current[key]),
  );
  // La última: marcar «Trabajo actual» también vacía el fin, y lo que se tocó es la casilla.
  const key = changed.at(-1);
  if (key === undefined) return { target: path, kind: 'none' };
  const difference = differenceBetween(old[key], current[key], inside(path, key));
  return changed.length > 1 ? { ...difference, kind: 'other' } : difference;
}

function betweenLists(before: Item[], after: Item[], path: string): Difference {
  const has = (list: Item[], { id }: Item) => list.some((item) => item.id === id);
  const added = after.filter((item) => !has(before, item));
  if (added.length > 0) return { target: added.at(-1)!.id, kind: 'other' };

  const changed = after.findLastIndex((item) => !before.includes(item));
  const inChanged = () =>
    differenceBetween(
      before.find(({ id }) => id === after[changed]!.id),
      after[changed],
      inside(path, changed),
    );
  const removed = before.findIndex((item) => !has(after, item));
  if (removed >= 0) {
    if (changed >= 0) return { ...inChanged(), kind: 'other' };
    return { target: (after[removed] ?? after.at(-1))?.id ?? path, kind: 'other' };
  }

  const moved = after.findIndex(({ id }, index) => before[index]!.id !== id);
  if (moved >= 0) {
    const candidate = after[moved]!;
    const others = (list: Item[]) => list.flatMap(({ id }) => (id === candidate.id ? [] : id)).join();
    return { target: others(before) === others(after) ? candidate.id : before[moved]!.id, kind: 'other' };
  }
  return changed >= 0 ? inChanged() : { target: path, kind: 'none' };
}

/** Se escriben en un solo campo. La coma que los separa no cuenta como letra. */
function betweenNames(before: string[], after: string[], path: string): Difference {
  const { kind } = betweenTexts(before.join(''), after.join(''), path);
  if (kind !== 'none') return { target: path, kind };
  const same = before.length === after.length && before.every((name, index) => name === after[index]);
  return { target: path, kind: same ? 'none' : 'typing' };
}

function betweenTexts(before: string, after: string, path: string): Difference {
  if (before === after) return { target: path, kind: 'none' };
  const shortest = Math.min(before.length, after.length);
  let start = 0;
  while (start < shortest && before[start] === after[start]) start++;
  let end = 0;
  while (end < shortest - start && before.at(-1 - end) === after.at(-1 - end)) end++;
  const letters = (text: string) => [...text.slice(start, text.length - end)].length;
  const kind = letters(after) > 1 ? 'text' : letters(before) > 1 ? 'replacing' : 'typing';
  return { target: path, kind, caret: after.length - end };
}
