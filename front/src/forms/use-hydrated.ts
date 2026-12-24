import { useSyncExternalStore } from 'react';

const never = () => () => {};

/** `false` hasta que la página responde: para lo que antes de hidratar no haría nada, o haría algo distinto. */
export function useHydrated(): boolean {
  return useSyncExternalStore(
    never,
    () => true,
    () => false,
  );
}
