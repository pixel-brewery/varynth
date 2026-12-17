// #region Imports
import type { INestApplication } from '@nestjs/common';
import { DocumentBuilder, SwaggerModule, type OpenAPIObject } from '@nestjs/swagger';
// #endregion

/**
 * Uses the same controller/schema metadata for protected endpoints and client generation.
 *
 * @param application - Composed local application with registered feature owners.
 * @returns The generated transport contract without host capabilities.
 * @public
 */
export function createApiDocument(application: INestApplication): OpenAPIObject {
  return SwaggerModule.createDocument(
    application,
    new DocumentBuilder()
      .setTitle('Varynth Projects API')
      .setDescription(
        'Local revisioned design-system projects. Technical local sessions are required.',
      )
      .setVersion('1.0.0')
      .build(),
    { deepScanRoutes: true },
  );
}
