import 'reflect-metadata';
import { Module, type INestApplication } from '@nestjs/common';
import { NestFactory } from '@nestjs/core';
import { randomUUID } from 'node:crypto';
import { mkdir, rm, writeFile } from 'node:fs/promises';
import { resolve } from 'node:path';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { mountRenderer } from './mountRenderer.js';

@Module({})
class RendererProbeModule {}

describe('renderer in a hidden artifact parent', () => {
  let application: INestApplication;
  let directory: string;
  let origin: string;
  const page =
    '<!doctype html><title>Controlled renderer</title><main>Varynth renderer fixture</main>';
  beforeAll(async () => {
    directory = resolve('.codex-work/renderer-tests', randomUUID(), 'web');
    await mkdir(directory, { recursive: true });
    await writeFile(resolve(directory, 'index.html'), page);
    await writeFile(
      resolve(directory, 'plugin-host.html'),
      '<!doctype html><title>Controlled isolated host</title>',
    );
    await writeFile(
      resolve(directory, 'plugin-host.js'),
      '// Controlled isolated bootstrap fixture.',
    );
    await writeFile(resolve(directory, '.private'), 'controlled hidden fixture');
    application = await NestFactory.create(RendererProbeModule, { logger: false });
    await mountRenderer(application, directory);
    await application.listen(0, '127.0.0.1');
    origin = await application.getUrl();
  });
  afterAll(async () => {
    await application?.close();
    if (directory) await rm(resolve(directory, '..'), { recursive: true, force: true });
  });
  it('serves the same actual index for root and client routes without rejecting its hidden parent', async () => {
    for (const path of ['/', '/projects/controlled/tokens']) {
      const response = await fetch(origin + path);
      expect(response.status).toBe(200);
      expect(await response.text()).toBe(page);
    }
  });
  it('serves both isolated host files under their dedicated restrictive policy', async () => {
    for (const path of ['/plugin-host.html', '/plugin-host.js']) {
      const response = await fetch(origin + path);
      expect(response.status).toBe(200);
      expect(response.headers.get('content-security-policy')).toContain("connect-src 'none'");
      expect(response.headers.get('content-security-policy')).toContain('worker-src blob:');
      expect(response.headers.get('content-security-policy')).not.toContain('allow-same-origin');
      expect(await response.text()).toContain('Controlled isolated');
    }
  });
  it('keeps hidden renderer files unavailable to HTTP requests', async () => {
    const response = await fetch(origin + '/.private');
    expect(response.status).toBe(404);
    expect(await response.text()).not.toContain('controlled hidden fixture');
  });
});
