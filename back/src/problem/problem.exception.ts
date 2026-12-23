import { HttpException } from '@nestjs/common';
import { PROBLEMS, type ProblemCode } from './problem-codes.js';
import type { FieldProblemDto, ProblemDto } from './problem.dto.js';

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
