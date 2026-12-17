import express from 'express';
import { createServer, request as httpRequest, type Server } from 'node:http';
import { once } from 'node:events';
import type { AddressInfo } from 'node:net';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { LocalHostAccess } from './LocalHostAccess.js';

describe('LocalHostAccess', () => {
  let access: LocalHostAccess;
  let server: Server;
  let origin: string;
  let mutations: number;
  const instanceId = '82cb3c77-448c-4473-a87d-d528a0748a03';
  const hostToken = 'host-token-only-in-controlled-fixture';

  beforeEach(async () => {
    mutations = 0;
    access = new LocalHostAccess(instanceId, hostToken);
    const application = express();
    application.use(access.middleware);
    application.post('/api/mutate', (_request, response) => {
      mutations += 1;
      response.json({ saved: true });
    });
    application.put('/api/native/project-folders/:id', (_request, response) => {
      mutations += 1;
      response.json({ saved: true });
    });
    application.get('/api/read', (_request, response) => response.json({ mutations }));
    application.get(['/plugin-host.html', '/plugin-host.js'], (_request, response) =>
      response.type('text').send('controlled bootstrap'),
    );
    server = createServer(application);
    server.listen(0, '127.0.0.1');
    await once(server, 'listening');
    origin = `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
    access.bind(origin);
  });

  afterEach(async () => {
    access.close();
    server.closeAllConnections();
    await new Promise<void>((resolve, reject) =>
      server.close((error) => (error ? reject(error) : resolve())),
    );
  });

  async function session(): Promise<string> {
    const response = await fetch(access.requestLaunchUrl(), { redirect: 'manual' });
    expect(response.status).toBe(303);
    const cookie = response.headers.get('set-cookie');
    expect(cookie).toContain('HttpOnly');
    expect(cookie).toContain('SameSite=Strict');
    await response.body?.cancel();
    return cookie!.split(';')[0]!;
  }

  it('denies unauthenticated, foreign-origin, foreign-host and cross-site mutations before their handler', async () => {
    const cookie = await session();
    for (const headers of [
      {},
      { Cookie: cookie, Origin: 'https://foreign.invalid' },
      { Cookie: cookie, Host: 'foreign.invalid' },
      { Cookie: cookie, 'Sec-Fetch-Site': 'cross-site' },
    ]) {
      // fetch implementations may normalize Host; exercise the actual wire-level admission header.
      const status = await new Promise<number | undefined>((resolve, reject) => {
        const call = httpRequest(
          `${origin}/api/mutate`,
          { method: 'POST', headers },
          (response) => {
            response.resume();
            response.once('end', () => resolve(response.statusCode));
          },
        );
        call.once('error', reject);
        call.end();
      });
      expect(status, JSON.stringify(Object.keys(headers))).toBe(403);
    }
    expect(mutations).toBe(0);
    const response = await fetch(`${origin}/api/mutate`, {
      method: 'POST',
      headers: { Cookie: cookie, Origin: origin },
    });
    expect(response.status).toBe(200);
    expect(mutations).toBe(1);
    await response.body?.cancel();
  });

  it('consumes launch capabilities once and keeps logout scoped to the calling browser session', async () => {
    const launch = access.requestLaunchUrl();
    const first = await fetch(launch, { redirect: 'manual' });
    expect(first.status).toBe(303);
    const cookie = first.headers.get('set-cookie')!.split(';')[0]!;
    await first.body?.cancel();
    const replay = await fetch(launch, { redirect: 'manual' });
    expect(replay.status).toBe(403);
    await replay.body?.cancel();
    const secondCookie = await session();
    const logout = await fetch(`${origin}/api/local-session/logout`, {
      method: 'POST',
      headers: { Cookie: cookie },
    });
    expect(logout.status).toBe(204);
    const denied = await fetch(`${origin}/api/read`, { headers: { Cookie: cookie } });
    expect(denied.status).toBe(403);
    await denied.body?.cancel();
    const retained = await fetch(`${origin}/api/read`, { headers: { Cookie: secondCookie } });
    expect(retained.status).toBe(200);
    await retained.body?.cancel();
  });

  it('accepts private host launch requests only with the startup capability and without browser Origin', async () => {
    const denied = await fetch(`${origin}/__host/launches`, {
      method: 'POST',
      headers: { Origin: origin, 'X-Varynth-Host': hostToken },
    });
    expect(denied.status).toBe(403);
    await denied.body?.cancel();
    const accepted = await fetch(`${origin}/__host/launches`, {
      method: 'POST',
      headers: { 'X-Varynth-Host': hostToken },
    });
    expect(accepted.status).toBe(201);
    const result: unknown = await accepted.json();
    expect(result).toEqual({
      launchUrl: expect.stringContaining(`${origin}/__host/launch?token=`),
    });
    expect(JSON.stringify(result)).not.toContain(hostToken);
  });

  it('admits folder destinations only from the private native host, never an authenticated renderer', async () => {
    const cookie = await session();
    const path = `/api/native/project-folders/${instanceId}`;
    const deniedHeaders: readonly Record<string, string>[] = [
      {},
      { Cookie: cookie },
      { Cookie: cookie, Origin: origin },
      { Origin: origin, 'X-Varynth-Host': hostToken },
    ];
    for (const headers of deniedHeaders) {
      const response = await fetch(`${origin}${path}`, { method: 'PUT', headers });
      expect(response.status).toBe(403);
      await response.body?.cancel();
    }
    expect(mutations).toBe(0);
    const response = await fetch(`${origin}${path}`, {
      method: 'PUT',
      headers: { 'X-Varynth-Host': hostToken },
    });
    expect(response.status).toBe(200);
    await response.body?.cancel();
    expect(mutations).toBe(1);
    for (const [suffix, method] of [
      [path, 'POST'],
      ['/api/native/arbitrary-file', 'PUT'],
    ]) {
      const denied = await fetch(`${origin}${suffix}`, {
        method,
        headers: { 'X-Varynth-Host': hostToken },
      });
      expect(denied.status).toBe(404);
      await denied.body?.cancel();
    }
    expect(mutations).toBe(1);
  });

  it('serves only the two constant sandbox assets without cookies while opaque-origin API calls remain denied', async () => {
    for (const path of ['/plugin-host.html', '/plugin-host.js']) {
      const response = await fetch(`${origin}${path}`, {
        headers: { Origin: 'null', 'Sec-Fetch-Site': 'cross-site' },
      });
      expect(response.status).toBe(200);
      expect(response.headers.get('set-cookie')).toBeNull();
      expect(await response.text()).toBe('controlled bootstrap');
    }
    const denied = await fetch(`${origin}/api/mutate`, {
      method: 'POST',
      headers: { Origin: 'null', 'Sec-Fetch-Site': 'cross-site' },
    });
    expect(denied.status).toBe(403);
    await denied.body?.cancel();
    expect(mutations).toBe(0);
  });
});
