import type { INestApplication } from '@nestjs/common';
import { DocumentBuilder, SwaggerModule, getSchemaPath, type OpenAPIObject } from '@nestjs/swagger';
import { CvContentDto } from './cv/index.js';
import { ProblemDto } from './problem/index.js';

/** Documento OpenAPI de la API. Lo sirve Swagger y lo exporta `npm run openapi`. */
export function buildOpenApiDocument(app: INestApplication): OpenAPIObject {
  const config = new DocumentBuilder()
    .setTitle('Apply Lane API')
    .setDescription('API del back de Apply Lane. El front genera sus tipos desde este documento.')
    .setVersion('0.0.0')
    .build();
  const document = SwaggerModule.createDocument(app, config, { extraModels: [ProblemDto, CvContentDto] });
  describeErrors(document);
  return document;
}

/**
 * Todo endpoint puede fallar y siempre lo hace con la misma forma, así que el
 * error se declara acá una vez, como respuesta `default` de cada operación, y
 * no en cada controlador.
 */
function describeErrors(document: OpenAPIObject) {
  const methods = ['get', 'put', 'post', 'delete', 'options', 'head', 'patch', 'trace'] as const;
  for (const path of Object.values(document.paths)) {
    for (const method of methods) {
      const operation = path[method];
      if (!operation) continue;
      operation.responses.default = {
        description: 'Cualquier error. El `code` dice cuál.',
        content: { 'application/problem+json': { schema: { $ref: getSchemaPath(ProblemDto) } } },
      };
    }
  }
}
