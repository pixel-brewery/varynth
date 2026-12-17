/** Desktop update state as published by Main; the browser host has no update bridge. */
export type DesktopUpdateChannel = 'stable' | 'canary';
export type DesktopUpdateDisabledReason =
  'development' | 'not-configured' | 'unsupported-platform' | 'unsupported-architecture';
export type DesktopUpdateFailure = 'CHECK_FAILED' | 'DOWNLOAD_FAILED' | 'INSTALL_FAILED';

interface IDesktopUpdateBase {
  readonly currentVersion: string;
  readonly channel: DesktopUpdateChannel;
  readonly lastCheckedAt?: string;
}

export type DesktopUpdateState =
  | (IDesktopUpdateBase & {
      readonly kind: 'disabled';
      readonly reason: DesktopUpdateDisabledReason;
    })
  | (IDesktopUpdateBase & { readonly kind: 'idle' | 'checking' })
  | (IDesktopUpdateBase & { readonly kind: 'available'; readonly targetVersion: string })
  | (IDesktopUpdateBase & {
      readonly kind: 'downloading';
      readonly targetVersion: string;
      readonly progress: number;
    })
  | (IDesktopUpdateBase & {
      readonly kind: 'ready';
      readonly targetVersion: string;
      readonly downloadedAt: string;
    })
  | (IDesktopUpdateBase & { readonly kind: 'failed'; readonly code: DesktopUpdateFailure });

/** The preload's bounded update intents. No URL, path or digest crosses this bridge. */
export interface IDesktopUpdateBridge {
  get(): Promise<unknown>;
  check(): Promise<unknown>;
  download(): Promise<unknown>;
  setChannel(channel: DesktopUpdateChannel): Promise<unknown>;
  install(): Promise<unknown>;
  subscribe(listener: (state: unknown) => void): () => void;
}

const version = /^\d{1,5}\.\d{1,5}\.\d{1,5}$/;
const timestamp = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(?:\.\d{1,3})?Z$/;
const reasons = [
  'development',
  'not-configured',
  'unsupported-platform',
  'unsupported-architecture',
];
const failures = ['CHECK_FAILED', 'DOWNLOAD_FAILED', 'INSTALL_FAILED'];

/** Re-validates a host-supplied state; the renderer never trusts bridge output blindly. */
export function parseDesktopUpdateState(value: unknown): DesktopUpdateState | undefined {
  if (value === null || typeof value !== 'object' || Array.isArray(value)) return undefined;
  const record = value as Record<string, unknown>;
  const { kind, currentVersion, channel, lastCheckedAt, targetVersion } = record;
  if (
    typeof currentVersion !== 'string' ||
    !currentVersion ||
    currentVersion.length > 64 ||
    (channel !== 'stable' && channel !== 'canary') ||
    (lastCheckedAt !== undefined &&
      (typeof lastCheckedAt !== 'string' || !timestamp.test(lastCheckedAt)))
  )
    return undefined;
  const base = {
    currentVersion,
    channel,
    ...(typeof lastCheckedAt === 'string' ? { lastCheckedAt } : {}),
  } as const;
  const target =
    typeof targetVersion === 'string' && version.test(targetVersion) ? targetVersion : undefined;
  switch (kind) {
    case 'disabled':
      return typeof record['reason'] === 'string' && reasons.includes(record['reason'])
        ? { ...base, kind, reason: record['reason'] as DesktopUpdateDisabledReason }
        : undefined;
    case 'idle':
    case 'checking':
      return { ...base, kind };
    case 'available':
      return target ? { ...base, kind, targetVersion: target } : undefined;
    case 'downloading': {
      const progress = record['progress'];
      return target && typeof progress === 'number' && progress >= 0 && progress <= 1
        ? { ...base, kind, targetVersion: target, progress }
        : undefined;
    }
    case 'ready': {
      const downloadedAt = record['downloadedAt'];
      return target && typeof downloadedAt === 'string' && timestamp.test(downloadedAt)
        ? { ...base, kind, targetVersion: target, downloadedAt }
        : undefined;
    }
    case 'failed':
      return typeof record['code'] === 'string' && failures.includes(record['code'])
        ? { ...base, kind, code: record['code'] as DesktopUpdateFailure }
        : undefined;
    default:
      return undefined;
  }
}
