import type { SaveState } from './autosave';

/** Por qué no se está guardando, y qué hacer. `undefined` si no hay ningún problema. */
export function saveProblem({ status, message }: SaveState): string | undefined {
  switch (status) {
    case 'retrying':
      return `${message} Se reintenta solo.`;
    case 'rejected':
      return message;
    case 'conflict':
      return 'Este CV cambió en otra pestaña y acá ya no se guarda. Copiá lo que quieras conservar y recargalo.';
    case 'deleted':
      return 'Este CV se borró y ya no se guarda. Copiá lo que quieras conservar.';
    default:
      return undefined;
  }
}
