import { randomUUID } from 'node:crypto';
import { once } from 'node:events';
import { mkdir, rm } from 'node:fs/promises';
import { createServer, type Server } from 'node:http';
import type { AddressInfo } from 'node:net';
import { join, resolve } from 'node:path';
import { afterEach, describe, expect, it } from 'vitest';
import { writeRuntimeDescriptor } from '../RuntimeDescriptor.js';
import { bindProjectFolder } from './bindProjectFolder.js';

describe('bindProjectFolder', () => {
  let server: Server | undefined;
  let directory: string | undefined;
  afterEach(async () => {
    if (server) {
      server.closeAllConnections();
      await new Promise<void>((complete) => server!.close(() => complete()));
      server = undefined;
    }
    if (directory) {
      await rm(directory, { recursive: true, force: true });
      directory = undefined;
    }
  });

  async function fixture(status = 200, body = '{}') {
    const requests: {
      url?: string;
      method?: string;
      hostToken?: string;
      origin?: string;
      body: string;
    }[] = [];
    server = createServer((request, response) => {
      const chunks: Buffer[] = [];
      request.on('data', (chunk: Buffer) => chunks.push(chunk));
      request.on('end', () => {
        requests.push({
          url: request.url,
          method: request.method,
          hostToken: request.headers['x-varynth-host'] as string | undefined,
          origin: request.headers.origin,
          body: Buffer.concat(chunks).toString('utf8'),
        });
        response.writeHead(status, { 'Content-Type': 'application/json' });
        response.end(body);
      });
    });
    server.listen(0, '127.0.0.1');
    await once(server, 'listening');
    const origin = `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
    directory = resolve('.codex-work', 'folder-host-tests', randomUUID());
    await mkdir(directory, { recursive: true, mode: 0o700 });
    const token = 'a'.repeat(43);
    await writeRuntimeDescriptor(join(directory, 'runtime.json'), {
      version: 1,
      application: 'varynth',
      pid: process.pid,
      instanceId: randomUUID(),
      origin,
      controlToken: token,
    });
    return { origin, directory, token, requests };
  }

  it('submits the native-selected destination using only the matching private runtime credential', async () => {
    const test = await fixture();
    const id = randomUUID();
    await bindProjectFolder(test.origin, test.directory, id, 2, '/controlled/repository');
    expect(test.requests).toEqual([
      {
        url: `/api/native/project-folders/${id}`,
        method: 'PUT',
        hostToken: test.token,
        origin: undefined,
        body: JSON.stringify({ parentDirectory: '/controlled/repository', expectedRevision: 2 }),
      },
    ]);
  });

  it('rejects a different runtime origin before sending any host credential', async () => {
    const test = await fixture();
    await expect(
      bindProjectFolder(
        'http://127.0.0.1:1',
        test.directory,
        randomUUID(),
        2,
        '/controlled/repository',
      ),
    ).rejects.toMatchObject({ code: 'FOLDER_UNAVAILABLE' });
    expect(test.requests).toHaveLength(0);
  });

  it('translates a known folder conflict without exposing the private response detail', async () => {
    const test = await fixture(
      409,
      JSON.stringify({ code: 'FOLDER_CONFLICT', detail: 'Private server detail.' }),
    );
    await expect(
      bindProjectFolder(test.origin, test.directory, randomUUID(), 2, '/controlled/repository'),
    ).rejects.toMatchObject({
      code: 'FOLDER_CONFLICT',
      message: expect.not.stringContaining('Private server detail'),
    });
  });

  it('does not follow a redirect or leak an oversized failure body into the renderer', async () => {
    const test = await fixture(302, 'x'.repeat(20_000));
    await expect(
      bindProjectFolder(test.origin, test.directory, randomUUID(), 2, '/controlled/repository'),
    ).rejects.toThrow();
    expect(test.requests).toHaveLength(1);
  });
});
