import { AccountService as Internal } from '../account/account.service.js';
import { AccountService } from '../account/index.js';
import { GeneratedClient } from '../generated/client.js';
import { PrismaService, type TransactionClient } from '../prisma/index.js';

export class CvService {
  constructor(
    private readonly prisma: PrismaService,
    readonly accounts: AccountService,
    readonly internal: Internal,
    readonly raw: GeneratedClient,
  ) {}

  // Bien: su propia tabla.
  own() {
    return this.prisma.cv.findMany();
  }

  // Mal: la tabla de `account`.
  foreign() {
    return this.prisma.account.findMany();
  }

  // Mal: lo mismo, desestructurando.
  destructured() {
    const { account } = this.prisma;
    return account.findMany();
  }

  // Mal: lo mismo, dentro de una transacción.
  inTransaction() {
    return this.prisma.$transaction((tx: TransactionClient) => tx.account.findMany());
  }

  // Mal: una tabla sin dueño, y una cuyo dueño no existe.
  orphans() {
    return [this.prisma.orphan.findMany(), this.prisma.haunted.findMany()];
  }

  // Mal: acceso computado a la tabla de `account`, y una vista de `account`.
  computedAndView() {
    return [this.prisma['account'].findMany(), this.prisma.accountSummary.findMany()];
  }

  // Mal: lo interno de `account` como tipo o con import() dinámico.
  async dynamic(): Promise<import('../account/account.service.js').AccountService> {
    const loaded = await import(`../account/account.service.js`);
    return new loaded.AccountService(this.prisma);
  }

  // Bien: un objeto cualquiera con una propiedad que se llama como una tabla.
  notPrisma() {
    const summary = { account: 'x', cv: 'y' };
    return summary.account + summary.cv;
  }
}
