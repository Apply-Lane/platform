import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { IsBoolean, IsOptional, IsString, Matches, MaxLength } from 'class-validator';
import { ProblemDto } from '../../problem/index.js';
import { LlmModelDto } from '../llm-settings.dto.js';

const LOGIN_OUTCOMES = [
  'connected',
  'cancelled',
  'plan_not_shared',
  'other_account',
  'expired',
  'unavailable',
  'failed',
] as const;
export type LoginOutcome = (typeof LOGIN_OUTCOMES)[number];

/** Los nombres con los que se abre la app en esta máquina. */
const LOCAL_ORIGIN = /^http:\/\/(localhost|127\.0\.0\.1|\[::1\])(:\d{1,5})?$/;

export class ChatGptStatusDto {
  @ApiProperty({ description: 'Hay una sesión de ChatGPT guardada. Se usa recién cuando se elige un modelo.' })
  connected: boolean;

  @ApiProperty({ description: 'Hay un inicio de sesión empezado, que todavía no volvió.' })
  waiting: boolean;

  @ApiProperty({ description: 'La app ya se registró en ChatGPT: el próximo inicio de sesión usa ese registro.' })
  registered: boolean;

  @ApiProperty({ type: [LlmModelDto], description: 'Los modelos del plan en la última prueba.' })
  models: LlmModelDto[];

  @ApiProperty({ type: String, nullable: true, description: 'Id del último modelo elegido.' })
  lastModel: string | null;

  @ApiProperty({ type: ProblemDto, nullable: true, description: 'Por qué falló la última prueba de la sesión.' })
  problem: ProblemDto | null;
}

export class StartChatGptLoginDto {
  @ApiProperty({ example: 'http://localhost:3000', description: 'Desde dónde se abrió la app, para volver ahí.' })
  @IsString()
  @Matches(LOCAL_ORIGIN)
  origin: string;

  @ApiPropertyOptional({ description: 'Entra con una cuenta de ChatGPT distinta de la última.' })
  @IsOptional()
  @IsBoolean()
  newAccount?: boolean;
}

export class ChatGptLoginDto {
  @ApiProperty({ description: 'La página de OpenAI donde sigue el usuario. No se guarda ni se registra.' })
  authorizationUrl: string;
}

/** Todo es opcional: lo que falta deja el inicio de sesión sin efecto, no es un error del pedido. */
export class ChatGptCallbackDto {
  @ApiPropertyOptional({ writeOnly: true })
  @IsOptional()
  @IsString()
  @MaxLength(8000)
  code?: string;

  @ApiPropertyOptional({ writeOnly: true })
  @IsOptional()
  @IsString()
  @MaxLength(500)
  state?: string;

  @ApiPropertyOptional({ description: 'El cliente que OpenAI le dio a esta instalación, la primera vez.' })
  @IsOptional()
  @IsString()
  @MaxLength(500)
  clientId?: string;

  @ApiPropertyOptional({ description: 'Quién contesta.' })
  @IsOptional()
  @IsString()
  @MaxLength(500)
  iss?: string;

  @ApiPropertyOptional({ example: 'access_denied' })
  @IsOptional()
  @IsString()
  @MaxLength(500)
  error?: string;
}

export class ChatGptCallbackOutcomeDto {
  @ApiProperty({ enum: LOGIN_OUTCOMES, enumName: 'ChatGptLoginOutcome' })
  outcome: LoginOutcome;

  @ApiProperty({ type: String, nullable: true, description: 'A dónde volver. `null` si no se sabe.' })
  origin: string | null;
}

export class ChatGptDisconnectedDto {
  @ApiProperty({
    description:
      'OpenAI confirmó la baja. Si no, los tokens se borraron igual y se quita desde los ajustes de ChatGPT.',
  })
  revoked: boolean;
}
