import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Transform, Type } from 'class-transformer';
import {
  Equals,
  IsArray,
  IsBoolean,
  IsDefined,
  IsObject,
  IsOptional,
  IsString,
  IsUUID,
  Matches,
  MaxLength,
  ValidateIf,
  ValidateNested,
} from 'class-validator';

export const CV_SCHEMA_VERSION = 1;

const PARTIAL_DATE = /^\d{4}(-(0[1-9]|1[0-2]))?$/;
const SHORT = 200;
const LONG = 2000;
const URL_LENGTH = 2048;

const id = () => (target: object, key: string) => {
  ApiProperty({
    format: 'uuid',
    description:
      'Identidad del elemento: la generan el editor o el back y no cambia al reordenar, al derivar una versión ni al congelar el CV enviado.',
  })(target, key);
  IsDefined()(target, key);
  IsUUID('4')(target, key);
};

/** El carácter nulo y los sustitutos sueltos llegan en un texto pegado, y PostgreSQL no los acepta en un `jsonb`. */
const storable = () =>
  Transform(({ value }) =>
    typeof value === 'string' ? value.replaceAll('\u0000', '').replace(/\p{Surrogate}/gu, '') : value,
  );

const text = (max: number, description?: string) => (target: object, key: string) => {
  ApiProperty({ maxLength: max, ...(description && { description }) })(target, key);
  storable()(target, key);
  IsString()(target, key);
  MaxLength(max)(target, key);
};

const optionalText = (max: number, description?: string) => (target: object, key: string) => {
  ApiPropertyOptional({ maxLength: max, ...(description && { description }) })(target, key);
  storable()(target, key);
  IsOptional()(target, key);
  IsString()(target, key);
  MaxLength(max)(target, key);
};

const list = (type: () => new () => object) => (target: object, key: string) => {
  ApiProperty({ type: type(), isArray: true })(target, key);
  IsArray()(target, key);
  ValidateNested({ each: true })(target, key);
  Type(type)(target, key);
};

const nested =
  (type: () => new () => object, options: { optional?: boolean; nullable?: boolean } = {}) =>
  (target: object, key: string) => {
    (options.optional ? ApiPropertyOptional : ApiProperty)({ type: type(), nullable: options.nullable })(target, key);
    if (options.optional) IsOptional()(target, key);
    if (options.nullable) ValidateIf((object) => object[key] !== null)(target, key);
    IsObject()(target, key);
    ValidateNested()(target, key);
    Type(type)(target, key);
  };

const partialDate = (description: string) => (target: object, key: string) => {
  ApiProperty({ type: String, nullable: true, pattern: PARTIAL_DATE.source, description })(target, key);
  ValidateIf((object) => object[key] !== null)(target, key);
  Matches(PARTIAL_DATE)(target, key);
};

export class CvBulletDto {
  @id() id: string;
  @text(LONG) text: string;
}

export class CvDateRangeDto {
  @partialDate('Inicio, `YYYY` o `YYYY-MM`.') start: string | null;
  @partialDate('Fin, `YYYY` o `YYYY-MM`. Vacío si `current`.') end: string | null;

  @ApiProperty({ description: 'Sigue en curso («actualidad»).' })
  @IsBoolean()
  current: boolean;
}

export class CvLinkDto {
  @id() id: string;
  @text(SHORT) label: string;
  @text(URL_LENGTH) url: string;
}

export class CvContactDto {
  @text(SHORT) fullName: string;
  @optionalText(SHORT) headline?: string;
  @optionalText(SHORT, 'Un formato inválido no bloquea el guardado.') email?: string;
  @optionalText(SHORT, 'Un formato inválido no bloquea el guardado.') phone?: string;
  @optionalText(SHORT) location?: string;
  @list(() => CvLinkDto) links: CvLinkDto[];
}

export class CvSummaryDto {
  @id() id: string;
  @text(LONG) text: string;
}

export class CvExperienceDto {
  @id() id: string;
  @text(SHORT) company: string;
  @text(SHORT) role: string;
  @optionalText(SHORT) location?: string;
  @nested(() => CvDateRangeDto) dates: CvDateRangeDto;
  @list(() => CvBulletDto) bullets: CvBulletDto[];
}

export class CvEducationDto {
  @id() id: string;
  @text(SHORT) institution: string;
  @text(SHORT) degree: string;
  @optionalText(SHORT) area?: string;
  @nested(() => CvDateRangeDto) dates: CvDateRangeDto;
  @list(() => CvBulletDto) bullets: CvBulletDto[];
}

export class CvSkillDto {
  @id() id: string;
  @text(SHORT) name: string;
}

export class CvSkillGroupDto {
  @id() id: string;
  @text(SHORT) name: string;
  @list(() => CvSkillDto) skills: CvSkillDto[];
}

export class CvProjectDto {
  @id() id: string;
  @text(SHORT) name: string;
  @optionalText(URL_LENGTH) url?: string;
  @nested(() => CvDateRangeDto, { optional: true }) dates?: CvDateRangeDto;

  @ApiProperty({ type: [String] })
  @IsArray()
  @IsString({ each: true })
  @MaxLength(SHORT, { each: true })
  technologies: string[];

  @list(() => CvBulletDto) bullets: CvBulletDto[];
}

export class CvLanguageDto {
  @id() id: string;
  @text(SHORT) language: string;
  @text(SHORT) level: string;
}

export class CvCertificationDto {
  @id() id: string;
  @text(SHORT) name: string;
  @optionalText(SHORT) issuer?: string;

  @ApiPropertyOptional({ pattern: PARTIAL_DATE.source, description: '`YYYY` o `YYYY-MM`.' })
  @IsOptional()
  @Matches(PARTIAL_DATE)
  date?: string;

  @optionalText(URL_LENGTH) url?: string;
}

export class CvCustomSectionItemDto {
  @id() id: string;
  @text(SHORT) title: string;
  @optionalText(SHORT) subtitle?: string;
  @nested(() => CvDateRangeDto, { optional: true }) dates?: CvDateRangeDto;
  @list(() => CvBulletDto) bullets: CvBulletDto[];
}

export class CvCustomSectionDto {
  @id() id: string;
  @text(SHORT) title: string;
  @list(() => CvCustomSectionItemDto) items: CvCustomSectionItemDto[];
}

export class CvContentDto {
  @ApiProperty({
    enum: [CV_SCHEMA_VERSION],
    description: 'Versión del esquema. Sube cuando un cambio necesita migrar los CVs guardados.',
  })
  @Equals(CV_SCHEMA_VERSION)
  schemaVersion: number;

  @nested(() => CvContactDto) contact: CvContactDto;
  @nested(() => CvSummaryDto, { nullable: true }) summary: CvSummaryDto | null;
  @list(() => CvExperienceDto) experience: CvExperienceDto[];
  @list(() => CvEducationDto) education: CvEducationDto[];
  @list(() => CvProjectDto) projects: CvProjectDto[];
  @list(() => CvSkillGroupDto) skills: CvSkillGroupDto[];
  @list(() => CvLanguageDto) languages: CvLanguageDto[];
  @list(() => CvCertificationDto) certifications: CvCertificationDto[];
  @list(() => CvCustomSectionDto) customSections: CvCustomSectionDto[];
}
