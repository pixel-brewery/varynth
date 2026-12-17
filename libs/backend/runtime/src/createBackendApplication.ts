// #region Imports
import 'reflect-metadata';
import { NestFactory } from '@nestjs/core';
import type { NestExpressApplication } from '@nestjs/platform-express';
import type { ILocalApplicationOptions } from './ILocalApplicationOptions.js';
import type { Server } from 'node:http';
import type { Request, Response } from 'express';
import { AppModule } from './AppModule.js';
import { createApiDocument } from './createApiDocument.js';
import { mountRenderer } from './mountRenderer.js';
import { configureApplication } from './configureApplication.js';
import { ApplicationStartupCleanupError } from './ApplicationStartupCleanupError.js';
import { closeWithinDeadline } from './closeWithinDeadline.js';
// #endregion

/**
 * Creates the one reusable backend assembly without binding a second listener.
 *
 * @param options - Admitted infrastructure and packaged-renderer context.
 * @returns An initialized application using the real Archipel transport pipeline.
 * @throws ApplicationStartupCleanupError when the caller must retain engine/storage ownership.
 * @public
 */
export async function createBackendApplication(
  options: ILocalApplicationOptions,
): Promise<NestExpressApplication> {
  const application = await NestFactory.create<NestExpressApplication>(AppModule.forRoot(options), {
    bodyParser: false,
    abortOnError: false,
    logger: false,
    forceCloseConnections: true,
    return503OnClosing: true,
  });
  try {
    application.use(options.access.middleware);
    await configureApplication(application);
    const document = createApiDocument(application);
    const expressApplication = application.getHttpAdapter().getInstance();
    expressApplication.get(
      ['/api/projects.json', '/api/assistance.json', '/api/plugins.json', '/api/openapi.json'],
      (_request: Request, response: Response) => response.json(document),
    );
    await mountRenderer(application, options.rendererDirectory);
    await application.init();
    const server: Server = application.getHttpServer();
    server.maxConnections = 256;
    server.maxRequestsPerSocket = 1000;
    server.headersTimeout = 15_000;
    server.requestTimeout = 30_000;
    server.keepAliveTimeout = 5000;
    return application;
  } catch (startupFailure) {
    try {
      await closeWithinDeadline(() => application.close(), 'HTTP application');
    } catch (cleanupFailure) {
      throw new ApplicationStartupCleanupError(application, startupFailure, cleanupFailure);
    }
    throw startupFailure;
  }
}
