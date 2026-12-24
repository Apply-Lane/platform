import { Catch, HttpException, Logger, type ArgumentsHost, type ExceptionFilter } from '@nestjs/common';
import type { Response } from 'express';
import { Prisma } from '../prisma/index.js';
import type { ProblemCode } from './problem-codes.js';
import { ProblemException } from './problem.exception.js';

/** Errores de Prisma que son culpa del pedido y no del back. */
const PRISMA_CODES: Record<string, ProblemCode> = {
  P2025: 'not_found',
  P2002: 'conflict',
};

const HTTP_CODES: Record<number, ProblemCode> = {
  404: 'not_found',
  409: 'conflict',
  413: 'payload_too_large',
};

/** Los detalles internos (traza, SQL, tablas) quedan en el log y nunca salen en la respuesta. */
@Catch()
export class ProblemFilter implements ExceptionFilter {
  private readonly logger = new Logger('ProblemFilter');

  catch(exception: unknown, host: ArgumentsHost) {
    const problem = this.toProblem(exception).getResponse();
    host.switchToHttp().getResponse<Response>().status(problem.status).type('application/problem+json').json(problem);
  }

  private toProblem(exception: unknown): ProblemException {
    if (exception instanceof ProblemException) return exception;

    if (exception instanceof Prisma.PrismaClientKnownRequestError) {
      const code = PRISMA_CODES[exception.code];
      if (code) return new ProblemException(code);
    }

    if (exception instanceof HttpException && exception.getStatus() < 500) {
      return new ProblemException(HTTP_CODES[exception.getStatus()] ?? 'bad_request');
    }

    this.logger.error(exception instanceof Error ? exception : new Error(String(exception)));
    return new ProblemException('internal_error');
  }
}
