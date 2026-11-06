import type { INestApplication } from '@nestjs/common';
import { DocumentBuilder, SwaggerModule, type OpenAPIObject } from '@nestjs/swagger';

/** Documento OpenAPI de la API. Lo sirve Swagger y lo exporta `npm run openapi`. */
export function buildOpenApiDocument(app: INestApplication): OpenAPIObject {
  const config = new DocumentBuilder()
    .setTitle('Apply Lane API')
    .setDescription('API del back de Apply Lane. El front genera sus tipos desde este documento.')
    .setVersion('0.0.0')
    .build();
  return SwaggerModule.createDocument(app, config);
}
