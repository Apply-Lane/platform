// Interfaz del módulo `prisma` (ADR-0006). El cliente generado (`src/generated`) es interno:
// lo que haga falta de él se reexporta acá.
export { PrismaModule } from './prisma.module.js';
export { PrismaService } from './prisma.service.js';
export { Prisma } from '../generated/prisma/client.js';
