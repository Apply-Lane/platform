import { cache } from 'react';
import 'server-only';

/** Cuándo empezó a armarse esta página: se llama antes de leer sus datos. */
export const requestedAt = cache(() => Date.now());
