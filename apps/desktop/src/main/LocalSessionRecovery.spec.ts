import { describe, expect, it, vi } from 'vitest';
import type { IBackendLaunch } from './BackendProcess.js';
import { LocalSessionRecovery } from './LocalSessionRecovery.js';

const origin = 'http://127.0.0.1:4180';
const launch: IBackendLaunch = {
  application: 'varynth',
  origin,
  launchUrl: `${origin}/__host/launch?token=${'a'.repeat(43)}`,
  reused: true,
};
const problem = (code = 'LOCAL_SESSION_REQUIRED') =>
  new Response(JSON.stringify({ status: 403, code }), {
    status: 403,
    headers: { 'content-type': 'application/problem+json' },
  });
const nextTurn = () => new Promise<void>((resolve) => setImmediate(resolve));

function setup() {
  const ports = {
    origin: () => origin,
    active: () => true,
    probe: vi.fn(async () => problem()),
    requestAdmission: vi.fn(async () => launch),
    load: vi.fn(async (_launch: IBackendLaunch): Promise<void> => undefined),
    failed: vi.fn(),
  };
  return { ports, recovery: new LocalSessionRecovery(ports) };
}

describe('LocalSessionRecovery', () => {
  it('obtains a new authenticated launch after a session-denied main-page navigation', async () => {
    const { ports, recovery } = setup();

    expect(await recovery.onNavigation(`${origin}/projects`, 403)).toBe(true);

    expect(ports.probe).toHaveBeenCalledOnce();
    expect(ports.requestAdmission).toHaveBeenCalledOnce();
    expect(ports.load).toHaveBeenCalledOnce();
    expect(ports.load).toHaveBeenCalledWith(launch);
    expect(ports.failed).not.toHaveBeenCalled();
  });

  it('ignores successful pages, unrelated failures and foreign origins', async () => {
    const { ports, recovery } = setup();

    for (const [url, status] of [
      [`${origin}/projects`, 200],
      [`${origin}/projects`, 500],
      ['http://127.0.0.1:4181/', 403],
      ['https://foreign.invalid/', 403],
    ] as const) {
      expect(await recovery.onNavigation(url, status)).toBe(false);
    }

    expect(ports.probe).not.toHaveBeenCalled();
    expect(ports.requestAdmission).not.toHaveBeenCalled();
  });

  it('does not bypass an origin denial or an already admitted session', async () => {
    const { ports, recovery } = setup();
    ports.probe
      .mockResolvedValueOnce(problem('LOCAL_ORIGIN_DENIED'))
      .mockResolvedValueOnce(new Response('<html>Already admitted</html>', { status: 200 }));

    expect(await recovery.onNavigation(`${origin}/`, 403)).toBe(false);
    expect(await recovery.onNavigation(`${origin}/`, 403)).toBe(false);

    expect(ports.requestAdmission).not.toHaveBeenCalled();
    expect(ports.load).not.toHaveBeenCalled();
    expect(ports.failed).toHaveBeenCalledTimes(2);
  });

  it('rejects an oversized denial body before requesting any admission', async () => {
    const { ports, recovery } = setup();
    ports.probe.mockResolvedValue(
      new Response(JSON.stringify({ code: 'LOCAL_SESSION_REQUIRED', padding: 'x'.repeat(4_096) }), {
        status: 403,
        headers: { 'content-type': 'application/problem+json' },
      }),
    );

    expect(await recovery.onNavigation(`${origin}/`, 403)).toBe(false);

    expect(ports.requestAdmission).not.toHaveBeenCalled();
    expect(ports.failed).toHaveBeenCalledOnce();
  });

  it('coalesces overlapping denied navigations into one admission attempt', async () => {
    const { ports, recovery } = setup();
    let respond!: (response: Response) => void;
    ports.probe.mockImplementation(
      () =>
        new Promise<Response>((resolve) => {
          respond = resolve;
        }),
    );

    const first = recovery.onNavigation(`${origin}/projects`, 403);
    const second = recovery.onNavigation(`${origin}/`, 403);
    expect(second).toBe(first);
    respond(problem());

    expect(await first).toBe(true);
    expect(ports.requestAdmission).toHaveBeenCalledOnce();
    expect(ports.load).toHaveBeenCalledOnce();
  });

  it('never navigates after its window is disposed during the admission request', async () => {
    const { ports, recovery } = setup();
    ports.requestAdmission.mockImplementation(async () => {
      recovery.dispose();
      return launch;
    });

    expect(await recovery.onNavigation(`${origin}/`, 403)).toBe(false);

    expect(ports.load).not.toHaveBeenCalled();
    expect(ports.failed).not.toHaveBeenCalled();
  });

  it('reports a failed renewal once and permits a later explicit page reload to retry', async () => {
    const { ports, recovery } = setup();
    ports.requestAdmission.mockRejectedValueOnce(new Error('Unavailable runtime'));

    expect(await recovery.onNavigation(`${origin}/`, 403)).toBe(false);
    expect(ports.failed).toHaveBeenCalledOnce();
    expect(ports.load).not.toHaveBeenCalled();
    expect(await recovery.onNavigation(`${origin}/`, 403)).toBe(true);
    expect(ports.requestAdmission).toHaveBeenCalledTimes(2);
  });

  it('does not loop when the newly admitted navigation is also rejected', async () => {
    const { ports, recovery } = setup();
    ports.load.mockImplementation(async () => {
      void recovery.onNavigation(`${origin}/`, 403);
    });

    expect(await recovery.onNavigation(`${origin}/`, 403)).toBe(false);

    expect(ports.requestAdmission).toHaveBeenCalledOnce();
    expect(ports.failed).toHaveBeenCalledOnce();
  });

  it('cancels main-page response headers before probing or allowing a denied document to commit', async () => {
    const { ports, recovery } = setup();
    const order: string[] = [];
    ports.probe.mockImplementation(async () => {
      order.push('probe');
      return problem();
    });
    ports.load.mockImplementation(async () => {
      order.push('load');
    });
    const callback = vi.fn((response: { cancel?: boolean }) => {
      expect(response).toEqual({ cancel: true });
      order.push('cancel');
    });

    recovery.onHeadersReceived(
      { url: `${origin}/projects`, statusCode: 403, resourceType: 'mainFrame', webContentsId: 7 },
      7,
      callback,
    );

    expect(callback).toHaveBeenCalledOnce();
    expect(order).toEqual(['cancel']);
    expect(ports.probe).not.toHaveBeenCalled();
    expect(recovery.pending).toBe(true);
    await nextTurn();
    expect(order).toEqual(['cancel', 'probe', 'load']);
    expect(ports.requestAdmission).toHaveBeenCalledOnce();
    expect(recovery.pending).toBe(false);
  });

  it('leaves API, subframe, other-window, unknown-owner, foreign and successful responses untouched', async () => {
    const { ports, recovery } = setup();
    const page = {
      url: `${origin}/projects`,
      statusCode: 403,
      resourceType: 'mainFrame',
      webContentsId: 7,
    };
    for (const details of [
      { ...page, resourceType: 'xhr' },
      { ...page, resourceType: 'other' },
      { ...page, resourceType: 'subFrame' },
      { ...page, webContentsId: 8 },
      { ...page, webContentsId: undefined },
      { ...page, url: 'http://127.0.0.1:4181/projects' },
      { ...page, statusCode: 200 },
    ]) {
      const callback = vi.fn();
      recovery.onHeadersReceived(details, 7, callback);
      expect(callback).toHaveBeenCalledOnce();
      expect(callback).toHaveBeenCalledWith({});
    }

    await nextTurn();
    expect(ports.probe).not.toHaveBeenCalled();
    expect(ports.requestAdmission).not.toHaveBeenCalled();
  });

  it('does not schedule another admission when a fresh launch receives another denied page response', async () => {
    const { ports, recovery } = setup();
    const page = {
      url: `${origin}/projects`,
      statusCode: 403,
      resourceType: 'mainFrame',
      webContentsId: 7,
    };
    const rejected = vi.fn();
    ports.load.mockImplementation(async () => {
      recovery.onHeadersReceived(page, 7, rejected);
      throw new Error('Navigation cancelled before denied document commit');
    });

    recovery.onHeadersReceived(page, 7, vi.fn());
    await nextTurn();
    await nextTurn();

    expect(rejected).toHaveBeenCalledWith({ cancel: true });
    expect(ports.requestAdmission).toHaveBeenCalledOnce();
    expect(ports.failed).toHaveBeenCalledOnce();
    expect(recovery.pending).toBe(false);
  });

  it('disposes queued recovery before its next-turn probe and never starts native admission', async () => {
    const { ports, recovery } = setup();
    const callback = vi.fn();

    recovery.onHeadersReceived(
      { url: `${origin}/`, statusCode: 403, resourceType: 'mainFrame', webContentsId: 7 },
      7,
      callback,
    );
    recovery.dispose();
    await nextTurn();

    expect(callback).toHaveBeenCalledWith({ cancel: true });
    expect(ports.probe).not.toHaveBeenCalled();
    expect(ports.requestAdmission).not.toHaveBeenCalled();
    expect(recovery.pending).toBe(false);
  });

  it.each([
    {
      name: 'an admitted root',
      response: () => new Response('<html>Admitted</html>', { status: 200 }),
    },
    { name: 'a different denial', response: () => problem('LOCAL_ORIGIN_DENIED') },
    {
      name: 'invalid JSON',
      response: () =>
        new Response('{invalid', {
          status: 403,
          headers: { 'content-type': 'application/problem+json' },
        }),
    },
    {
      name: 'an oversized body',
      response: () =>
        new Response(
          JSON.stringify({ code: 'LOCAL_SESSION_REQUIRED', padding: 'x'.repeat(4_096) }),
          { status: 403, headers: { 'content-type': 'application/problem+json' } },
        ),
    },
    {
      name: 'a non-problem response',
      response: () =>
        new Response(JSON.stringify({ code: 'LOCAL_SESSION_REQUIRED' }), {
          status: 403,
          headers: { 'content-type': 'text/plain' },
        }),
    },
  ])(
    'reports a cancelled page once without admission or retry when the probe returns $name',
    async ({ response }) => {
      const { ports, recovery } = setup();
      ports.probe.mockResolvedValue(response());
      const callback = vi.fn();
      const page = {
        url: `${origin}/projects`,
        statusCode: 403,
        resourceType: 'mainFrame',
        webContentsId: 7,
      };

      recovery.onHeadersReceived(page, 7, callback);
      recovery.onHeadersReceived(page, 7, callback);
      await nextTurn();
      await nextTurn();

      expect(callback).toHaveBeenCalledTimes(2);
      expect(callback).toHaveBeenCalledWith({ cancel: true });
      expect(ports.probe).toHaveBeenCalledOnce();
      expect(ports.failed).toHaveBeenCalledOnce();
      expect(ports.requestAdmission).not.toHaveBeenCalled();
      expect(ports.load).not.toHaveBeenCalled();
      expect(recovery.pending).toBe(false);
    },
  );

  it('silently disposes a cancelled page while an unconfirmed probe is still pending', async () => {
    const { ports, recovery } = setup();
    let respond!: (response: Response) => void;
    ports.probe.mockImplementation(
      () =>
        new Promise<Response>((resolve) => {
          respond = resolve;
        }),
    );

    recovery.onHeadersReceived(
      { url: `${origin}/`, statusCode: 403, resourceType: 'mainFrame', webContentsId: 7 },
      7,
      vi.fn(),
    );
    await nextTurn();
    expect(ports.probe).toHaveBeenCalledOnce();
    recovery.dispose();
    respond(problem('LOCAL_ORIGIN_DENIED'));
    await nextTurn();

    expect(ports.failed).not.toHaveBeenCalled();
    expect(ports.requestAdmission).not.toHaveBeenCalled();
    expect(ports.load).not.toHaveBeenCalled();
    expect(recovery.pending).toBe(false);
  });
});
