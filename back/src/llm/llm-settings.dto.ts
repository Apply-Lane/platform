import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Transform } from 'class-transformer';
import { IsIn, IsNotEmpty, IsOptional, IsString, Matches, MaxLength, MinLength } from 'class-validator';
import { ProblemDto } from '../problem/index.js';
import { LLM_PROVIDERS, type LlmCredential, type LlmProvider } from './llm-client.js';

const MODEL_MAX_LENGTH = 200;
const KEY_LENGTH = { minLength: 20, maxLength: 500 };
/** ASCII visible, sin espacios: lo que entra en un encabezado HTTP. */
const HEADER_SAFE = /^[\x21-\x7e]+$/;

/** Sin caracteres de control ni surrogates sueltos, que PostgreSQL no acepta. */
const PRINTABLE = /^\P{C}*$/u;

const PROVIDER = { enum: LLM_PROVIDERS, enumName: 'LlmProvider' } as const;

const CREDENTIAL_TYPES = ['api_key', 'chatgpt_plan'] as const satisfies LlmCredential['type'][];

const trimmed = () => Transform(({ value }) => (typeof value === 'string' ? value.trim() : value));

class LlmProviderInputDto {
  @ApiProperty(PROVIDER)
  @IsIn(LLM_PROVIDERS)
  provider: LlmProvider;

  @ApiPropertyOptional({
    ...KEY_LENGTH,
    writeOnly: true,
    description:
      'API key del proveedor. Si falta, se usa la guardada. Ninguna respuesta la devuelve completa. `openai` no la lleva: usa la cuenta de ChatGPT conectada.',
  })
  @trimmed()
  @IsOptional()
  @IsString()
  @Matches(HEADER_SAFE)
  @MinLength(KEY_LENGTH.minLength)
  @MaxLength(KEY_LENGTH.maxLength)
  apiKey?: string;
}

export class SaveLlmSettingsDto extends LlmProviderInputDto {
  @ApiProperty({ minLength: 1, maxLength: MODEL_MAX_LENGTH, description: 'Id de un modelo de la lista del proveedor.' })
  @trimmed()
  @IsNotEmpty()
  @IsString()
  @Matches(PRINTABLE)
  @MaxLength(MODEL_MAX_LENGTH)
  model: string;
}

export class CheckLlmDto extends LlmProviderInputDto {
  @ApiPropertyOptional({
    minLength: 1,
    maxLength: MODEL_MAX_LENGTH,
    description: 'Si falta, se prueba solo la API key.',
  })
  @trimmed()
  @IsOptional()
  @IsNotEmpty()
  @IsString()
  @Matches(PRINTABLE)
  @MaxLength(MODEL_MAX_LENGTH)
  model?: string;
}

export class LlmModelDto {
  @ApiProperty() id: string;
  @ApiProperty({ description: 'Nombre para mostrar.' }) name: string;
}

export class LlmCheckOutcomeDto {
  @ApiProperty({ format: 'date-time', description: 'Fecha y hora de la prueba, ISO 8601 en UTC.' })
  checkedAt: string;

  @ApiProperty({ type: ProblemDto, nullable: true, description: 'Qué falló. `null` si la conexión funciona.' })
  problem: ProblemDto | null;
}

export class LlmCheckDto extends LlmCheckOutcomeDto {
  @ApiProperty({ type: [LlmModelDto], description: 'Modelos que se pueden elegir con esa API key.' })
  models: LlmModelDto[];
}

export class LlmSettingsDto {
  @ApiProperty(PROVIDER) provider: LlmProvider;
  @ApiProperty() model: LlmModelDto;
  @ApiProperty({ enum: CREDENTIAL_TYPES, enumName: 'LlmCredentialType' }) credentialType: LlmCredential['type'];
  @ApiProperty({
    type: String,
    nullable: true,
    description: 'Los últimos 4 caracteres de la API key. `null` si no se usa una.',
  })
  apiKeyHint: string | null;
  @ApiProperty({ description: 'Última prueba de esta configuración.' }) lastCheck: LlmCheckOutcomeDto;
}

export class LlmStatusDto {
  @ApiProperty({ type: LlmSettingsDto, nullable: true, description: '`null` si no hay un LLM configurado.' })
  settings: LlmSettingsDto | null;
}

export class SavedLlmSettingsDto extends LlmStatusDto {
  @ApiPropertyOptional({
    description:
      'Solo si al guardar se cerró una sesión de ChatGPT: si OpenAI confirmó la baja. Los tokens se borraron igual.',
  })
  chatGptRevoked?: boolean;
}
