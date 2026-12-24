/** Solo lo que cambió: el resto de lo que muestra un formulario puede ser viejo. */
export function changeOf<T extends object>(from: T, to: T): Partial<T> {
  const changed = (Object.keys(to) as (keyof T)[]).filter((name) => from[name] !== to[name]);
  return Object.fromEntries(changed.map((name) => [name, to[name]])) as Partial<T>;
}
