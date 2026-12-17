/**
 * Private desktop update contract between Main, the sandboxed preload and the renderer bridge.
 * Only these bounded values cross the preload: never URLs, file paths, digests or raw errors.
 */

export const updateChannels = ['stable', 'canary'] as const;
export type UpdateChannel = (typeof updateChannels)[number];

export const updateDisabledReasons = [
  'development',
  'not-configured',
  'unsupported-platform',
  'unsupported-architecture',
] as const;
export type UpdateDisabledReason = (typeof updateDisabledReasons)[number];

export const updateFailureCodes = ['CHECK_FAILED', 'DOWNLOAD_FAILED', 'INSTALL_FAILED'] as const;
export type UpdateFailureCode = (typeof updateFailureCodes)[number];

interface IUpdateStateBase {
  readonly currentVersion: string;
  readonly channel: UpdateChannel;
  /** ISO timestamp of the last completed manifest check. */
  readonly lastCheckedAt?: string;
}

export type UpdateState =
  | (IUpdateStateBase & { readonly kind: 'disabled'; readonly reason: UpdateDisabledReason })
  | (IUpdateStateBase & { readonly kind: 'idle' })
  | (IUpdateStateBase & { readonly kind: 'checking' })
  | (IUpdateStateBase & { readonly kind: 'available'; readonly targetVersion: string })
  | (IUpdateStateBase & {
      readonly kind: 'downloading';
      readonly targetVersion: string;
      /** Verified share between 0 and 1. */
      readonly progress: number;
    })
  | (IUpdateStateBase & {
      readonly kind: 'ready';
      readonly targetVersion: string;
      readonly downloadedAt: string;
    })
  | (IUpdateStateBase & { readonly kind: 'failed'; readonly code: UpdateFailureCode });

export type UpdateStateKind = UpdateState['kind'];

export interface IUpdateDownloadResult {
  readonly outcome: 'started' | 'not-available';
}

export interface IUpdateInstallResult {
  readonly outcome: 'installing' | 'deferred' | 'not-ready';
}

export interface IUpdateChannelResult {
  readonly accepted: boolean;
  readonly state: UpdateState;
}

/** IPC channel names; requests are invoked, the state is pushed to the exact window. */
export const updateIpc = {
  get: 'varynth:updates:get',
  check: 'varynth:updates:check',
  download: 'varynth:updates:download',
  setChannel: 'varynth:updates:set-channel',
  install: 'varynth:updates:install',
  state: 'varynth:updates:state',
} as const;

const numericVersion = /^\d{1,5}\.\d{1,5}\.\d{1,5}$/;
const isoTimestamp = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(?:\.\d{1,3})?Z$/;

/** Numeric major.minor.patch; every component fits the Windows file-version range. */
export function isReleaseVersion(value: unknown): value is string {
  return (
    typeof value === 'string' &&
    numericVersion.test(value) &&
    value.split('.').every((part) => Number(part) <= 65_535)
  );
}

export function isUpdateChannel(value: unknown): value is UpdateChannel {
  return typeof value === 'string' && (updateChannels as readonly string[]).includes(value);
}

/** Strictly parses a state; unknown keys, unbounded strings and out-of-range values are rejected. */
export function parseUpdateState(value: unknown): UpdateState | undefined {
  if (!isRecord(value) || typeof value['kind'] !== 'string') return undefined;
  const kind = value['kind'];
  const currentVersion = value['currentVersion'];
  const channel = value['channel'];
  const lastCheckedAt = value['lastCheckedAt'];
  if (
    typeof currentVersion !== 'string' ||
    !currentVersion.length ||
    currentVersion.length > 64 ||
    !isUpdateChannel(channel) ||
    (lastCheckedAt !== undefined && !isTimestamp(lastCheckedAt))
  )
    return undefined;
  const base = {
    currentVersion,
    channel,
    ...(lastCheckedAt === undefined ? {} : { lastCheckedAt: lastCheckedAt as string }),
  };
  const allowed = ['kind', 'currentVersion', 'channel', 'lastCheckedAt'];
  const exact = (...extra: string[]): boolean =>
    Object.keys(value).every((key) => allowed.includes(key) || extra.includes(key));
  switch (kind) {
    case 'disabled': {
      const reason = value['reason'];
      if (!exact('reason') || !(updateDisabledReasons as readonly unknown[]).includes(reason))
        return undefined;
      return { ...base, kind, reason: reason as UpdateDisabledReason };
    }
    case 'idle':
    case 'checking':
      return exact() ? { ...base, kind } : undefined;
    case 'available': {
      const targetVersion = value['targetVersion'];
      if (!exact('targetVersion') || !isReleaseVersion(targetVersion)) return undefined;
      return { ...base, kind, targetVersion };
    }
    case 'downloading': {
      const targetVersion = value['targetVersion'];
      const progress = value['progress'];
      if (
        !exact('targetVersion', 'progress') ||
        !isReleaseVersion(targetVersion) ||
        typeof progress !== 'number' ||
        !Number.isFinite(progress) ||
        progress < 0 ||
        progress > 1
      )
        return undefined;
      return { ...base, kind, targetVersion, progress };
    }
    case 'ready': {
      const targetVersion = value['targetVersion'];
      const downloadedAt = value['downloadedAt'];
      if (
        !exact('targetVersion', 'downloadedAt') ||
        !isReleaseVersion(targetVersion) ||
        !isTimestamp(downloadedAt)
      )
        return undefined;
      return { ...base, kind, targetVersion, downloadedAt };
    }
    case 'failed': {
      const code = value['code'];
      if (!exact('code') || !(updateFailureCodes as readonly unknown[]).includes(code))
        return undefined;
      return { ...base, kind, code: code as UpdateFailureCode };
    }
    default:
      return undefined;
  }
}

export function parseDownloadResult(value: unknown): IUpdateDownloadResult | undefined {
  return isRecord(value) &&
    Object.keys(value).length === 1 &&
    (value['outcome'] === 'started' || value['outcome'] === 'not-available')
    ? { outcome: value['outcome'] }
    : undefined;
}

export function parseInstallResult(value: unknown): IUpdateInstallResult | undefined {
  return isRecord(value) &&
    Object.keys(value).length === 1 &&
    (value['outcome'] === 'installing' ||
      value['outcome'] === 'deferred' ||
      value['outcome'] === 'not-ready')
    ? { outcome: value['outcome'] }
    : undefined;
}

export function parseChannelResult(value: unknown): IUpdateChannelResult | undefined {
  if (!isRecord(value) || Object.keys(value).length !== 2 || typeof value['accepted'] !== 'boolean')
    return undefined;
  const state = parseUpdateState(value['state']);
  return state ? { accepted: value['accepted'], state } : undefined;
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return value !== null && typeof value === 'object' && !Array.isArray(value);
}

function isTimestamp(value: unknown): value is string {
  return typeof value === 'string' && isoTimestamp.test(value) && !Number.isNaN(Date.parse(value));
}
