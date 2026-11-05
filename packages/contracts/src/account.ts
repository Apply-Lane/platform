import { z } from 'zod';

/**
 * Cuenta (Account): todo lo que pertenece a un usuario. En el MVP hay una
 * sola, la del usuario local, y se crea sola en el primer arranque de la API.
 */
export const AccountSchema = z.object({
  id: z.uuid(),
  /** Fecha de creación en ISO 8601 (UTC). */
  createdAt: z.iso.datetime(),
});

export type Account = z.infer<typeof AccountSchema>;
