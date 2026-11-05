import { oc } from '@orpc/contract';
import { AccountSchema } from './account.js';

/**
 * Contrato HTTP entre `web` y `api`, definido una sola vez. La API lo
 * implementa con `@orpc/nest` y la web lo consume con `createApiClient`.
 */
export const contract = {
  account: {
    getLocal: oc
      .route({ method: 'GET', path: '/account', summary: 'Cuenta del usuario local' })
      .output(AccountSchema),
  },
};

export type Contract = typeof contract;
