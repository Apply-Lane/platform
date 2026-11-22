// Imita el cliente que genera Prisma: es interno del módulo `prisma`.
type Delegate = { findMany(): Promise<unknown[]> };

export class GeneratedClient {
  account: Delegate = { findMany: async () => [] };
  cv: Delegate = { findMany: async () => [] };
  orphan: Delegate = { findMany: async () => [] };
  haunted: Delegate = { findMany: async () => [] };
  accountSummary: Delegate = { findMany: async () => [] };
  async $queryRaw(): Promise<unknown> {
    return [];
  }
  async $transaction<T>(fn: (tx: TransactionClient) => Promise<T>): Promise<T> {
    return fn(this);
  }
}

export type TransactionClient = Omit<GeneratedClient, '$transaction'>;
