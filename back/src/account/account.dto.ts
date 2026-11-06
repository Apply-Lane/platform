import { ApiProperty } from '@nestjs/swagger';

/**
 * Cuenta (Account): todo lo que pertenece a un usuario. En el MVP hay una
 * sola, la del usuario local. Swagger toma este DTO para el `openapi.json` del
 * que el front genera sus tipos.
 */
export class AccountDto {
  @ApiProperty({ format: 'uuid' })
  id: string;

  @ApiProperty({ format: 'date-time', description: 'Fecha de creación, ISO 8601 en UTC.' })
  createdAt: string;
}
