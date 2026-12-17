// #region Imports
import { fork, type ChildProcess } from 'node:child_process';
import { dirname, isAbsolute } from 'node:path';
import { z } from 'zod';
import { bindProjectFolder } from '@varynth/backend-runtime/host-client';
// #endregion

const LaunchSchema = z
  .strictObject({
    application: z.literal('varynth'),
    origin: z.string().max(64),
    launchUrl: z.string().max(256),
    reused: z.boolean(),
    dataDirectory: z.string().max(4096).refine(isAbsolute).optional(),
  })
  .refine((value) => {
    try {
      const origin = new URL(value.origin);
      const launch = new URL(value.launchUrl);
      return (
        origin.protocol === 'http:' &&
        origin.hostname === '127.0.0.1' &&
        origin.origin === value.origin &&
        launch.origin === value.origin &&
        launch.pathname === '/__host/launch' &&
        !launch.hash &&
        !launch.username &&
        !launch.password &&
        /^[A-Za-z0-9_-]{43}$/.test(launch.searchParams.get('token') ?? '')
      );
    } catch {
      return false;
    }
  });

/** Private one-use launch data; callers must never log or persist it. */
export type IBackendLaunch = z.output<typeof LaunchSchema>;

interface IChildState {
  readonly child: ChildProcess;
  readonly exit: Promise<void>;
  readonly startedAt: number;
  exited: boolean;
  exitCode: number | null | undefined;
  exitSignal: NodeJS.Signals | null | undefined;
  ready: boolean;
  reused: boolean;
  stopRequested: boolean;
}

/** Owns its exact bootstrap child and gracefully closes only a backend started by that child. */
export class BackendProcess {
  private readonly _records = new Set<IChildState>();
  private _starting: Promise<IBackendLaunch> | undefined;
  private _latestLaunch: IBackendLaunch | undefined;
  private _renewing: Promise<IBackendLaunch> | undefined;
  private _stopping: Promise<void> | undefined;
  private _stopRequested = false;

  public constructor(
    private readonly _entry: string,
    private readonly _environment: NodeJS.ProcessEnv,
    private readonly _unexpectedExit: () => void,
  ) {}

  public start(): Promise<IBackendLaunch> {
    if (this._stopRequested && !this._starting) return Promise.reject(cancelledStartup());
    this._starting ??= this.startChild();
    return this._starting;
  }

  /** Obtain a fresh one-use admission through the same authenticated runtime bootstrap. */
  public renewAdmission(): Promise<IBackendLaunch> {
    if (this._stopRequested) return Promise.reject(cancelledStartup());
    this._renewing ??= (async () => {
      await this.start();
      if (this._stopRequested) throw cancelledStartup();
      return this.startChild();
    })().finally(() => {
      this._renewing = undefined;
    });
    return this._renewing;
  }

  /** The selected directory never crosses the renderer; the host alone reads its private control credential. */
  public async bindProjectFolder(
    projectId: string,
    expectedRevision: number,
    parentDirectory: string,
  ): Promise<void> {
    await this.start();
    const launch = this._latestLaunch;
    if (this._stopRequested || !launch?.dataDirectory)
      throw new Error('Native folder selection requires the current local runtime.');
    await bindProjectFolder(
      launch.origin,
      launch.dataDirectory,
      projectId,
      expectedRevision,
      parentDirectory,
    );
  }

  public stop(): Promise<void> {
    this._stopRequested = true;
    this._stopping ??= (async () => {
      const results = await Promise.allSettled(
        [...this._records].map((record) => this.stopChild(record)),
      );
      const errors = results.flatMap((result) =>
        result.status === 'rejected' ? [result.reason as unknown] : [],
      );
      if (errors.length === 1) throw errors[0];
      if (errors.length)
        throw new AggregateError(errors, 'Owned local runtime cleanup could not be confirmed.');
    })();
    return this._stopping;
  }

  private async stopChild(record: IChildState): Promise<void> {
    if (record.exited) {
      confirmGracefulExit(record);
      return;
    }
    requestShutdown(record);
    // Initialization cannot be force-cancelled safely while a migration owns its
    // directory claim. Retain the two-minute start budget, then allow cleanup.
    const remainingStartup = record.ready
      ? 0
      : Math.max(0, record.startedAt + 120_000 - Date.now());
    if (await exitsWithin(record, remainingStartup + 28_000)) {
      confirmGracefulExit(record);
      return;
    }
    // This is our exact bootstrap child, never a PID discovered from a reused descriptor.
    record.child.kill('SIGTERM');
    if (await exitsWithin(record, 3000)) {
      confirmGracefulExit(record);
      return;
    }
    record.child.kill('SIGKILL');
    if (!(await exitsWithin(record, 3000)))
      throw new Error('The owned local runtime process could not be stopped.');
    throw new Error(
      'The owned local runtime required force termination. Cleanup could not be confirmed; claims may remain.',
    );
  }

  private async startChild(): Promise<IBackendLaunch> {
    const child = fork(this._entry, ['--print-launch-url'], {
      execPath: process.execPath,
      execArgv: [],
      cwd: dirname(this._entry),
      env: { ...this._environment, ELECTRON_RUN_AS_NODE: '1' },
      stdio: ['ignore', 'pipe', 'pipe', 'ipc'],
      windowsHide: true,
    });
    let resolveExit!: () => void;
    const record: IChildState = {
      child,
      exit: new Promise<void>((resolve) => {
        resolveExit = resolve;
      }),
      startedAt: Date.now(),
      exited: false,
      exitCode: undefined,
      exitSignal: undefined,
      ready: false,
      reused: false,
      stopRequested: false,
    };
    this._records.add(record);
    child.once('exit', (code, signal) => {
      record.exited = true;
      record.exitCode = code;
      record.exitSignal = signal;
      resolveExit();
      if (record.ready && record.reused && code === 0 && !signal) this._records.delete(record);
      if (record.ready && !record.reused && !record.stopRequested && !this._stopRequested)
        this._unexpectedExit();
    });
    child.on('error', () => {
      if (child.pid === undefined) {
        record.exited = true;
        resolveExit();
      }
    });
    child.on('message', (message: unknown) => {
      if ((this._stopRequested || record.stopRequested) && isBootingAcknowledgement(message))
        requestShutdown(record);
    });
    // Provider/native output is never forwarded into renderer or ordinary desktop logs.
    child.stderr?.resume();
    try {
      return await new Promise<IBackendLaunch>((resolve, reject) => {
        let buffer = '';
        let settled = false;
        const timer = setTimeout(
          () => finish(new Error('The local runtime did not become ready within two minutes.')),
          120_000,
        );
        const finish = (error?: Error, launch?: IBackendLaunch): void => {
          if (settled) return;
          settled = true;
          clearTimeout(timer);
          child.removeListener('error', onError);
          child.removeListener('close', onExit);
          child.stdout?.removeListener('data', onData);
          child.stdout?.resume();
          buffer = '';
          if (error) reject(error);
          else if (launch) resolve(launch);
        };
        const onError = (): void => finish(new Error('The local runtime process could not start.'));
        const onExit = (): void =>
          finish(
            this._stopRequested
              ? cancelledStartup()
              : new Error(
                  'The local runtime exited before readiness. Existing data and claims were preserved.',
                ),
          );
        const onData = (chunk: Buffer): void => {
          buffer += chunk.toString('utf8');
          if (Buffer.byteLength(buffer, 'utf8') > 8192)
            return finish(new Error('The local runtime returned invalid startup data.'));
          const end = buffer.indexOf('\n');
          if (end < 0) return;
          try {
            const launch = LaunchSchema.parse(JSON.parse(buffer.slice(0, end)));
            record.ready = true;
            record.reused = launch.reused;
            if (this._stopRequested || record.stopRequested) {
              requestShutdown(record);
              finish(cancelledStartup());
              return;
            }
            this._latestLaunch = launch;
            finish(undefined, launch);
          } catch {
            finish(new Error('The local runtime returned invalid startup data.'));
          }
        };
        child.once('error', onError);
        // close follows stdout drain; a short-lived attach bootstrap may exit before its data event.
        child.once('close', onExit);
        child.stdout?.on('data', onData);
      });
    } catch (error) {
      // A failed admission attempt must not stop an already running owned backend.
      await this.stopChild(record);
      throw error;
    }
  }
}

function requestShutdown(record: IChildState): void {
  record.stopRequested = true;
  if (!record.reused && !record.exited && record.child.connected)
    record.child.send({ type: 'varynth:shutdown', version: 1 }, () => undefined);
}

function isBootingAcknowledgement(message: unknown): boolean {
  return (
    message !== null &&
    typeof message === 'object' &&
    'type' in message &&
    message.type === 'varynth:booting' &&
    'version' in message &&
    message.version === 1 &&
    Object.keys(message).length === 2
  );
}

function cancelledStartup(): Error {
  return Object.assign(new Error('The local runtime startup was cancelled.'), {
    code: 'BACKEND_START_CANCELLED',
  });
}

function confirmGracefulExit(record: IChildState): void {
  if (record.child.pid !== undefined && (record.exitCode !== 0 || record.exitSignal)) {
    throw new Error(
      'The owned local runtime exited without confirmed cleanup. Existing claims were preserved.',
    );
  }
}

async function exitsWithin(record: IChildState, milliseconds: number): Promise<boolean> {
  if (record.exited) return true;
  let timer: NodeJS.Timeout | undefined;
  try {
    return await Promise.race([
      record.exit.then(() => true),
      new Promise<false>((resolve) => {
        timer = setTimeout(() => resolve(false), milliseconds);
      }),
    ]);
  } finally {
    if (timer) clearTimeout(timer);
  }
}
