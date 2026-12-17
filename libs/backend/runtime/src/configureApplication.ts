// #region Imports
import type { INestApplication } from '@nestjs/common';
import { PlatformApplicationBuilder, useApi } from '@pixel-brewery/archipel-platform-bootstrap';
import { useExpressServer } from '@pixel-brewery/archipel-platform-bootstrap/server/express';
import { useSecurity } from '@pixel-brewery/archipel-platform-bootstrap/security';
// #endregion

/**
 * Applies the installed Archipel security, Express and schema pipeline to one admitted app.
 *
 * This is the reusable transport owner used by production and actual HTTP contract checks.
 * Local admission is installed by the application factory before this pipeline.
 *
 * @param application - Host-owned Nest application, not yet listening.
 * @returns Completion after public Archipel composition has run.
 * @public
 */
export async function configureApplication(application: INestApplication): Promise<void> {
  await new PlatformApplicationBuilder(application)
    .use(
      useSecurity({
        cors: false,
        headers: { strictTransportSecurity: false, crossOriginEmbedderPolicy: false },
        contentSecurityPolicy: {
          directives: {
            defaultSrc: ["'self'"],
            baseUri: ["'self'"],
            objectSrc: ["'none'"],
            scriptSrc: ["'self'"],
            styleSrc: ["'self'", "'unsafe-inline'"],
            fontSrc: ["'self'", 'data:'],
            imgSrc: ["'self'", 'data:', 'blob:'],
            connectSrc: ["'self'"],
            frameAncestors: ["'none'"],
            upgradeInsecureRequests: null,
          },
        },
        rateLimit: { windowMs: 60_000, limit: 600 },
      }),
    )
    .use(
      useExpressServer({
        json: { limit: '48mb', strict: true },
        urlEncoded: false,
        compression: false,
      }),
    )
    .use(useApi({ prefix: 'api', validation: true, standardSchema: true }))
    .run();
}
