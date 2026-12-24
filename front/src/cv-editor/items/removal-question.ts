/**
 * Qué se pregunta antes de borrar un elemento con una lista cargada. Sin nada en la lista no se pregunta. Provisorio:
 * ahora que se puede deshacer, DS01 (#70) decide si sigue haciendo falta.
 */
export function removalQuestion(name: string, texts: string[], noun: string) {
  const count = texts.filter((text) => text.trim()).length;
  if (count === 0) return undefined;
  return {
    title: `¿Borrar ${name}?`,
    text: `${count === 1 ? `Se borra también su ${noun}` : `Se borran también sus ${count} ${noun}s`}. Podés recuperarlo con «Deshacer» hasta que salgas del CV.`,
  };
}

/** «Backend» en Ejemplo SA, con lo que haya cargado. */
export function placedName(name: string, place = ''): string {
  return [name.trim() && `«${name.trim()}»`, place.trim()].filter(Boolean).join(' en ');
}
