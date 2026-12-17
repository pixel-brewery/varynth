// #region Imports
import { createHash, randomBytes, timingSafeEqual } from 'node:crypto';
import type { NextFunction, Request, Response } from 'express';
// #endregion

interface ILocalSession {
  readonly abort: AbortController;
  readonly timer: NodeJS.Timeout;
}

/** Owns bounded technical sessions for one loopback runtime; it is not a product account. */
export class LocalHostAccess {
  // #region Fields
  private _origin: string | undefined;
  private _closed = false;
  private readonly _launches = new Map<string, number>();
  private readonly _sessions = new Map<string, ILocalSession>();
  private readonly _requests = new WeakMap<Request, ILocalSession>();
  private readonly _cookieName: string;
  // #endregion

  // #region Ctor
  public constructor(
    private readonly _instanceId: string,
    private readonly _controlToken: string,
  ) {
    this._cookieName = `varynth_${_instanceId.replaceAll('-', '')}`;
  }
  // #endregion

  // #region Methods
  /** Sets the actual bound origin once; port zero is resolved before publishing the descriptor. */
  public bind(origin: string): void {
    const parsed = new URL(origin);
    if (
      this._origin ||
      parsed.protocol !== 'http:' ||
      parsed.hostname !== '127.0.0.1' ||
      parsed.origin !== origin
    ) {
      throw new Error('The local runtime must bind once to an explicit IPv4 loopback origin.');
    }
    this._origin = origin;
  }

  /** Creates a single-use, two-minute browser capability without exposing the host control secret. */
  public requestLaunchUrl(): string {
    if (this._closed || !this._origin) throw new Error('The local runtime is not ready.');
    const now = Date.now();
    for (const [key, expires] of this._launches) if (expires <= now) this._launches.delete(key);
    if (this._launches.size >= 64) throw new Error('Too many unconsumed local launch links.');
    const token = randomBytes(32).toString('base64url');
    this._launches.set(digest(token), now + 120_000);
    return `${this._origin}/__host/launch?token=${token}`;
  }

  /** Runs before parsers, routes and static assets; denied calls cannot reach product mutations. */
  public readonly middleware = (request: Request, response: Response, next: NextFunction): void => {
    response.setHeader('Referrer-Policy', 'no-referrer');
    response.setHeader('Cache-Control', 'no-store');
    if (!this._origin || this._closed) return deny(response, 503, 'LOCAL_RUNTIME_UNAVAILABLE');
    const origin = new URL(this._origin);
    const hosts = request.rawHeaders.filter(
      (_value, index) => index % 2 === 0 && request.rawHeaders[index]?.toLowerCase() === 'host',
    );
    const requestOrigin = request.get('origin');
    const fetchSite = request.get('sec-fetch-site');
    if (hosts.length !== 1 || request.get('host') !== origin.host) {
      return deny(response, 403, 'LOCAL_ORIGIN_DENIED');
    }
    let url: URL;
    try {
      url = new URL(request.originalUrl || request.url, this._origin);
    } catch {
      return deny(response, 400, 'LOCAL_REQUEST_INVALID');
    }
    if (url.origin !== this._origin) return deny(response, 403, 'LOCAL_ORIGIN_DENIED');

    // These two credential-free constants contain no project/session data. Opaque sandbox
    // scripts may have Origin:null and cross-site Fetch Metadata; all other routes fail closed.
    if (
      (url.pathname === '/plugin-host.html' || url.pathname === '/plugin-host.js') &&
      (request.method === 'GET' || request.method === 'HEAD')
    )
      return next();
    if (
      (requestOrigin !== undefined && requestOrigin !== this._origin) ||
      (fetchSite !== undefined && fetchSite !== 'same-origin' && fetchSite !== 'none')
    )
      return deny(response, 403, 'LOCAL_ORIGIN_DENIED');

    // A selected repository destination is a native-host grant, never a browser path field.
    if (url.pathname.startsWith('/api/native/')) {
      if (!this.isHostRequest(request)) return deny(response, 403, 'LOCAL_HOST_DENIED');
      if (
        request.method !== 'PUT' ||
        !/^\/api\/native\/project-folders\/[a-f\d-]{36}$/i.test(url.pathname)
      )
        return deny(response, 404, 'LOCAL_ROUTE_UNKNOWN');
      return next();
    }

    if (url.pathname === '/__host/status' || url.pathname === '/__host/launches') {
      if (
        requestOrigin !== undefined ||
        !matches(request.get('x-varynth-host'), this._controlToken)
      ) {
        return deny(response, 403, 'LOCAL_HOST_DENIED');
      }
      if (url.pathname === '/__host/status' && request.method === 'GET') {
        response.json({
          application: 'varynth',
          version: 1,
          instanceId: this._instanceId,
          ready: true,
        });
        return;
      }
      if (url.pathname === '/__host/launches' && request.method === 'POST') {
        try {
          response.status(201).json({ launchUrl: this.requestLaunchUrl() });
        } catch {
          deny(response, 429, 'LOCAL_LAUNCH_LIMIT');
        }
        return;
      }
      return deny(response, 405, 'LOCAL_METHOD_DENIED');
    }
    if (url.pathname === '/__host/launch' && request.method === 'GET') {
      const token = url.searchParams.get('token');
      const key = token ? digest(token) : '';
      const expires = this._launches.get(key);
      this._launches.delete(key);
      if (!expires || expires <= Date.now()) return deny(response, 403, 'LOCAL_LAUNCH_EXPIRED');
      if (this._sessions.size >= 128) return deny(response, 429, 'LOCAL_SESSION_LIMIT');
      const sessionToken = randomBytes(32).toString('base64url');
      const sessionKey = digest(sessionToken);
      const abort = new AbortController();
      const timer = setTimeout(() => this.removeSession(sessionKey), 43_200_000);
      timer.unref();
      this._sessions.set(sessionKey, { abort, timer });
      response.setHeader(
        'Set-Cookie',
        `${this._cookieName}=${sessionToken}; Path=/; HttpOnly; SameSite=Strict; Max-Age=43200`,
      );
      response.redirect(303, '/');
      return;
    }
    if (url.pathname.startsWith('/__host/')) return deny(response, 404, 'LOCAL_ROUTE_UNKNOWN');
    const cookie = readCookie(request.get('cookie'), this._cookieName);
    const sessionKey = cookie ? digest(cookie) : '';
    const session = this._sessions.get(sessionKey);
    if (!session) return deny(response, 403, 'LOCAL_SESSION_REQUIRED');
    this._requests.set(request, session);
    if (url.pathname === '/api/local-session/logout' && request.method === 'POST') {
      this.removeSession(sessionKey);
      response.setHeader(
        'Set-Cookie',
        `${this._cookieName}=; Path=/; HttpOnly; SameSite=Strict; Max-Age=0`,
      );
      response.status(204).end();
      return;
    }
    next();
  };

  /** Lets a streaming transport terminate when its session expires, logs out or shuts down. */
  public getSessionSignal(request: Request): AbortSignal {
    const session = this._requests.get(request);
    if (!session) throw new Error('A local session is required.');
    return session.abort.signal;
  }

  /** Native-only grants require the private startup credential and cannot originate in a renderer. */
  public isHostRequest(request: Request): boolean {
    return (
      !this._closed &&
      !!this._origin &&
      request.get('origin') === undefined &&
      matches(request.get('x-varynth-host'), this._controlToken)
    );
  }

  /** Cancels every session and releases all timers before the HTTP server closes. */
  public close(): void {
    this._closed = true;
    this._launches.clear();
    for (const key of this._sessions.keys()) this.removeSession(key);
  }

  private removeSession(key: string): void {
    const session = this._sessions.get(key);
    if (!session) return;
    this._sessions.delete(key);
    clearTimeout(session.timer);
    session.abort.abort();
  }
  // #endregion
}

function digest(value: string): string {
  return createHash('sha256').update(value).digest('hex');
}

function matches(actual: string | undefined, expected: string): boolean {
  if (!actual || actual.length > 128) return false;
  return timingSafeEqual(Buffer.from(digest(actual), 'hex'), Buffer.from(digest(expected), 'hex'));
}

function readCookie(header: string | undefined, name: string): string | undefined {
  const values = header
    ?.split(';')
    .map((item) => item.trim())
    .filter((item) => item.startsWith(`${name}=`));
  return values?.length === 1 ? values[0]?.slice(name.length + 1) : undefined;
}

function deny(response: Response, status: number, code: string): void {
  response
    .status(status)
    .type('application/problem+json')
    .json({
      type: 'about:blank',
      title: status === 503 ? 'Local runtime unavailable' : 'Local access denied',
      status,
      code,
    });
}
