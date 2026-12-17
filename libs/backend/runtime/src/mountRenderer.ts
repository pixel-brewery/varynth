// #region Imports
import type { INestApplication } from '@nestjs/common';
import express, { type Request, type Response, type NextFunction } from 'express';
import { access } from 'node:fs/promises';
import { join } from 'node:path';
// #endregion

/**
 * Mounts built Angular output and the established isolated plugin bootstrap policy.
 *
 * @param application - Authenticated application whose admission middleware is installed.
 * @param directory - Absolute packaged renderer directory.
 * @returns Completion without substituting historical design fixtures.
 * @public
 */
export async function mountRenderer(
  application: INestApplication,
  directory: string,
): Promise<void> {
  const index = join(directory, 'index.html');
  let available = true;
  try {
    await access(index);
  } catch {
    available = false;
  }
  const staticFiles = express.static(directory, {
    index: false,
    dotfiles: 'deny',
    fallthrough: true,
    redirect: false,
  });
  application.use((request: Request, response: Response, next: NextFunction) => {
    if (
      (request.path === '/plugin-host.html' || request.path === '/plugin-host.js') &&
      (request.method === 'GET' || request.method === 'HEAD')
    ) {
      const origin = `http://${request.get('host')}`;
      response.removeHeader('X-Frame-Options');
      response.setHeader('Cross-Origin-Resource-Policy', 'cross-origin');
      response.setHeader(
        'Permissions-Policy',
        'camera=(), microphone=(), geolocation=(), payment=(), usb=(), serial=(), hid=(), bluetooth=(), clipboard-read=(), clipboard-write=()',
      );
      // The iframe element owns its opaque sandbox. A CSP sandbox directive would
      // be inherited by Blob workers and CSP blocks their initialization without
      // allow-same-origin; never grant that flag to the containing iframe.
      response.setHeader(
        'Content-Security-Policy',
        `default-src 'none'; base-uri 'none'; object-src 'none'; form-action 'none'; connect-src 'none'; img-src 'none'; font-src 'none'; media-src 'none'; style-src 'none'; script-src ${origin}/plugin-host.js blob:; worker-src blob:; frame-src 'none'; frame-ancestors ${origin}`,
      );
      response.sendFile(request.path.slice(1), { root: directory, dotfiles: 'deny' }, (error) => {
        if (error)
          response.status(503).type('text').end('The isolated plugin host is unavailable.');
      });
      return;
    }
    if (
      request.path === '/api' ||
      request.path.startsWith('/api/') ||
      request.path.startsWith('/__host/')
    )
      return next();
    if (request.method !== 'GET' && request.method !== 'HEAD') return next();
    if (!available) {
      response
        .status(503)
        .type('html')
        .send(
          '<!doctype html><html lang="en"><meta charset="utf-8"><title>Varynth</title><h1>Varynth renderer is unavailable</h1><p>Build the Angular portal, then restart the local runtime.</p></html>',
        );
      return;
    }
    staticFiles(request, response, (error?: unknown) => {
      if (error) return next(error);
      if (request.path.split('/').at(-1)?.includes('.')) return next();
      response.sendFile('index.html', { root: directory, dotfiles: 'deny' }, (failure) => {
        if (failure) next(failure);
      });
    });
  });
}
