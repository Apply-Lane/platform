/**
 * Qué se pregunta antes de borrar algo que tiene adentro `count` elementos. Con cero no se pregunta. Provisorio: ahora
 * que se puede deshacer, DS01 (#70) decide si sigue haciendo falta.
 */
export function removalQuestion(name: string, count: number, noun: string) {
  if (count === 0) return undefined;
  return {
    title: `¿Borrar ${name}?`,
    text: `${count === 1 ? `Se borra también su ${noun}` : `Se borran también sus ${count} ${noun}s`}. Podés volver atrás con «Deshacer» hasta que salgas del CV.`,
  };
}

/** Cuántos textos tienen algo escrito. */
export const countFilled = (texts: string[]) => texts.filter((text) => text.trim()).length;

/** «Backend» en Ejemplo SA, con lo que haya cargado. */
export function placedName(name: string, place = ''): string {
  return [name.trim() && `«${name.trim()}»`, place.trim()].filter(Boolean).join(' en ');
}
