import 'reflect-metadata';
import { randomBytes, randomUUID } from 'node:crypto';
import { mkdir, rm, writeFile } from 'node:fs/promises';
import { resolve } from 'node:path';
import type { NestExpressApplication } from '@nestjs/platform-express';
import type { OpenAPIObject } from '@nestjs/swagger';
import { EmbeddedDatabase } from '@varynth/backend-database';
import { LocalHostAccess } from '@varynth/backend-core';
import {
  ApplicationStartupCleanupError,
  closeWithinDeadline,
  createBackendApplication,
  createApiDocument,
} from '@varynth/backend-runtime';
import { API_FEATURES } from './ApiFeatures.js';

/** Writes the complete API and every feature projection to the chosen artifact tree. */
export async function captureApiDocuments(workspace: string, output: string): Promise<void> {
  const document = await captureApiDocument(workspace);
  if (!Object.keys(document.paths).length) throw new Error('No API operations were emitted.');
  for (const [path, operations] of Object.entries(document.paths)) {
    const pathParameters = [...path.matchAll(/\{([^}]+)\}/g)].map((match) => match[1]);
    for (const operation of Object.values(operations)) {
      if (!operation || typeof operation !== 'object' || !('operationId' in operation)) continue;
      const parameters =
        'parameters' in operation && Array.isArray(operation.parameters)
          ? operation.parameters
          : [];
      for (const name of pathParameters) {
        if (
          !parameters.some(
            (parameter) =>
              'name' in parameter &&
              parameter.name === name &&
              parameter.in === 'path' &&
              parameter.required,
          )
        ) {
          throw new Error(
            `The generated operation ${operation.operationId} omits a required path parameter.`,
          );
        }
      }
    }
  }
  const documents = new Map<string, unknown>([['openapi.json', document]]);
  for (const feature of API_FEATURES) {
    const paths = Object.fromEntries(
      Object.entries(document.paths).filter(([path]) => path.startsWith('/api/' + feature)),
    );
    if (!Object.keys(paths).length) throw new Error(`No ${feature} operations were emitted.`);
    const required = new Set<string>();
    const collect = (value: unknown): void => {
      if (!value || typeof value !== 'object') return;
      if (
        '$ref' in value &&
        typeof value.$ref === 'string' &&
        value.$ref.startsWith('#/components/schemas/')
      )
        required.add(value.$ref.slice('#/components/schemas/'.length));
      for (const child of Object.values(value)) collect(child);
    };
    collect(paths);
    const schemas: Record<string, unknown> = {};
    for (const name of required) {
      const schema = document.components?.schemas?.[name];
      if (!schema) throw new Error('OpenAPI references a missing component.');
      schemas[name] = schema;
      collect(schema);
    }
    const scoped = { ...document, paths, components: { ...document.components, schemas } };
    documents.set(`${feature}.openapi.json`, scoped);
  }
  const directory = resolve(output, 'docs/api');
  await mkdir(directory, { recursive: true });
  for (const [filename, artifact] of documents) {
    await writeFile(resolve(directory, filename), JSON.stringify(artifact, null, 2) + '\n');
  }
  console.log(
    `${Object.keys(document.paths).length} paths captured from the initialized API with feature-scoped projections.`,
  );
}

/** Inspects the initialized controller/schema metadata without starting an HTTP listener. */
async function captureApiDocument(workspace: string): Promise<OpenAPIObject> {
  const directory = resolve(workspace, '.codex-work', 'contracts', randomUUID());
  await mkdir(directory, { recursive: true, mode: 0o700 });
  const access = new LocalHostAccess(randomUUID(), randomBytes(32).toString('base64url'));
  access.bind('http://127.0.0.1:4180');
  let database: EmbeddedDatabase | undefined;
  let application: NestExpressApplication | undefined;
  let outcome: { document: OpenAPIObject } | { failure: unknown };
  try {
    database = await EmbeddedDatabase.open({
      dataDirectory: resolve(directory, 'database'),
      migrationsDirectory: resolve(workspace, 'apps/database/prisma/migrations'),
    });
    application = await createBackendApplication({
      dataDirectory: directory,
      adapter: database.adapter,
      access,
      rendererDirectory: resolve(workspace, 'dist/apps/web/portal/browser'),
    });
    outcome = { document: createApiDocument(application) };
  } catch (failure) {
    outcome = { failure };
  }
  access.close();
  if (!('failure' in outcome && outcome.failure instanceof ApplicationStartupCleanupError)) {
    try {
      const ownedApplication = application;
      if (ownedApplication)
        await closeWithinDeadline(() => ownedApplication.close(), 'contract capture application');
      const ownedDatabase = database;
      if (ownedDatabase)
        await closeWithinDeadline(() => ownedDatabase.close(), 'contract capture database');
    } catch (cleanupFailure) {
      throw new AggregateError(
        'failure' in outcome ? [outcome.failure, cleanupFailure] : [cleanupFailure],
        `Contract capture cleanup could not be confirmed. Temporary storage was preserved in ${directory}.`,
        { cause: cleanupFailure },
      );
    }
    await rm(directory, { recursive: true, force: true });
  }
  if ('failure' in outcome) throw outcome.failure;
  return outcome.document;
}
