import 'reflect-metadata';
import {
  type INestApplication,
  StandardSchemaSerializerInterceptor,
  StandardSchemaValidationPipe,
} from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { DocumentBuilder, SwaggerModule } from '@nestjs/swagger';
import { Test } from '@nestjs/testing';
import { ConfigService } from '@pixel-brewery/archipel-platform-configuration';
import { ProblemDetailExceptionFilter } from '@pixel-brewery/archipel-platform-core';
import { randomUUID } from 'node:crypto';
import { access } from 'node:fs/promises';
import { resolve } from 'node:path';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { createEmptyDocument } from '@varynth/backend-projects';
import { AssistanceModule } from '../AssistanceModule.js';
import { AssistanceConnectionsResponseSchema } from '../models/responses/AssistanceConnectionsResponse.js';

describe('AssistanceController', () => {
  let application: INestApplication;
  let baseUrl: string;
  let dataDirectory: string;
  beforeEach(async () => {
    dataDirectory = resolve('.codex-work', 'assistance-http-never-created', randomUUID());
    const testing = await Test.createTestingModule({
      imports: [AssistanceModule.forRoot({ dataDirectory })],
    })
      .useMocker((token) =>
        token === ConfigService
          ? { tryGet: (_key: string, fallback: unknown) => fallback }
          : undefined,
      )
      .compile();
    application = testing.createNestApplication({ logger: false });
    application.setGlobalPrefix('api');
    application.useGlobalPipes(new StandardSchemaValidationPipe({ errorHttpStatusCode: 422 }));
    application.useGlobalInterceptors(
      new StandardSchemaSerializerInterceptor(application.get(Reflector)),
    );
    application.useGlobalFilters(new ProblemDetailExceptionFilter());
    await application.listen(0, '127.0.0.1');
    baseUrl = await application.getUrl();
  });
  afterEach(async () => {
    await application?.close();
  });

  it('publishes payload OpenAPI while returning the validated full runtime envelope', async () => {
    const response = await fetch(`${baseUrl}/api/assistance/connections`);
    expect(response.status).toBe(200);
    const body = (await response.json()) as { success: boolean; status: number; data: unknown };
    expect(body).toMatchObject({ success: true, status: 200 });
    expect(AssistanceConnectionsResponseSchema.parse(body.data).items).toHaveLength(4);
    await expect(access(dataDirectory)).rejects.toThrow();
    const document = SwaggerModule.createDocument(application, new DocumentBuilder().build());
    const schema = document.paths['/api/assistance/connections']?.get?.responses['200'];
    expect(JSON.stringify(schema)).toContain('AssistanceConnectionsResponse');
    expect(document.components?.schemas?.['AssistanceRequest']).toBeDefined();
    expect(document.paths['/api/assistance/requests']?.post?.operationId).toBe('requestAssistance');
    expect(
      document.paths['/api/assistance/connections/{connectionId}/status']?.post?.parameters,
    ).toEqual([expect.objectContaining({ name: 'connectionId', in: 'path', required: true })]);
    expect(document.paths['/api/assistance/auth/{operationId}']?.get?.parameters).toEqual([
      expect.objectContaining({ name: 'operationId', in: 'path', required: true }),
    ]);
    expect(document.paths['/api/assistance/requests/{requestId}']?.delete?.parameters).toEqual([
      expect.objectContaining({ name: 'requestId', in: 'path', required: true }),
    ]);
  });

  it('rejects unconfigured inference and invalid inputs without native startup, files or canned results', async () => {
    const request = {
      requestId: randomUUID(),
      connectionId: 'openai-api',
      kind: 'explain',
      expectedRevision: 1,
      prompt: 'Explain this unsaved document',
      document: createEmptyDocument(),
      model: 'test-model',
    };
    const response = await fetch(`${baseUrl}/api/assistance/requests`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(request),
    });
    expect(response.status).toBe(503);
    expect(await response.json()).toMatchObject({ code: 'connection-required' });
    const invalid = await fetch(`${baseUrl}/api/assistance/requests`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ ...request, allowTools: true }),
    });
    expect(invalid.status).toBe(422);
    const invalidId = await fetch(`${baseUrl}/api/assistance/requests/unsafe-id`, {
      method: 'DELETE',
    });
    expect(invalidId.status).toBe(422);
    await expect(access(dataDirectory)).rejects.toThrow();
  });
});
