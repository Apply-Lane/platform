import { HttpException } from '@nestjs/common';
import { PROBLEMS, type ProblemCode } from './problem-codes.js';
import type { FieldProblemDto, ProblemDto } from './problem.dto.js';

/**
 * El error que tira el código del back cuando algo sale mal y el cliente tiene
 * que enterarse: `throw new ProblemException('not_found', 'El CV base no existe.')`.
 * El estado HTTP y el título salen del `code`.
 */
export class ProblemException extends HttpException {
  constructor(code: ProblemCode, detail?: string, errors?: FieldProblemDto[]) {
    const { status, title, detail: defaultDetail } = PROBLEMS[code];
    const body: ProblemDto = {
      status,
      code,
      title,
      detail: detail ?? defaultDetail,
      ...(errors && { errors }),
    };
    super(body, status);
  }

  override getResponse(): ProblemDto {
    return super.getResponse() as ProblemDto;
  }
}
