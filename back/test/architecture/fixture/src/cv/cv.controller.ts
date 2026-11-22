import { PrismaService } from '../prisma/index.js';

export class CvController {
  constructor(private readonly prisma: PrismaService) {}

  // Mal: un controlador no toca tablas, ni siquiera las de su módulo.
  list() {
    return this.prisma.cv.findMany();
  }
}
