import { describe, expect, it } from 'vitest';
import {
  isReleaseVersion,
  parseChannelResult,
  parseDownloadResult,
  parseInstallResult,
  parseUpdateState,
} from './UpdateContract.js';

const base = { currentVersion: '1.2.3', channel: 'stable' } as const;

describe('UpdateContract', () => {
  it.each([
    { ...base, kind: 'disabled', reason: 'unsupported-architecture' },
    { ...base, kind: 'idle', lastCheckedAt: '2026-12-17T10:00:00.000Z' },
    { ...base, kind: 'checking' },
    { ...base, channel: 'canary', kind: 'available', targetVersion: '1.3.0' },
    { ...base, kind: 'downloading', targetVersion: '1.3.0', progress: 0.42 },
    {
      ...base,
      kind: 'ready',
      targetVersion: '1.3.0',
      downloadedAt: '2026-12-17T10:01:00.000Z',
    },
    { ...base, kind: 'failed', code: 'DOWNLOAD_FAILED' },
  ])('accepts the bounded $kind state', (state) => {
    expect(parseUpdateState(state)).toEqual(state);
  });

  it.each([
    null,
    { ...base, kind: 'idle', url: 'https://example.test/installer.dmg' },
    { ...base, kind: 'ready', targetVersion: '1.3.0', downloadedAt: 'yesterday' },
    { ...base, kind: 'ready', targetVersion: '1.3.0', downloadedAt: 'x', path: '/tmp/a' },
    { ...base, kind: 'downloading', targetVersion: '1.3.0', progress: 1.5 },
    { ...base, kind: 'available', targetVersion: '1.3.0-beta.1' },
    { ...base, kind: 'failed', code: 'CHECK_FAILED', message: 'raw error' },
    { ...base, kind: 'disabled', reason: 'policy' },
    { ...base, channel: 'nightly', kind: 'idle' },
    { ...base, currentVersion: 'x'.repeat(65), kind: 'idle' },
    { ...base, kind: 'unknown' },
  ])('rejects states that are malformed or carry distribution details', (state) => {
    expect(parseUpdateState(state)).toBeUndefined();
  });

  it('accepts only numeric versions within the Windows version range', () => {
    expect(isReleaseVersion('65535.0.1')).toBe(true);
    expect(isReleaseVersion('65536.0.1')).toBe(false);
    expect(isReleaseVersion('1.2')).toBe(false);
    expect(isReleaseVersion('v1.2.3')).toBe(false);
  });

  it('parses only the documented request outcomes', () => {
    expect(parseDownloadResult({ outcome: 'started' })).toEqual({ outcome: 'started' });
    expect(parseDownloadResult({ outcome: 'opened' })).toBeUndefined();
    expect(parseInstallResult({ outcome: 'deferred' })).toEqual({ outcome: 'deferred' });
    expect(parseInstallResult({ outcome: 'installing', path: '/tmp' })).toBeUndefined();
    expect(parseChannelResult({ accepted: true, state: { ...base, kind: 'idle' } })).toEqual({
      accepted: true,
      state: { ...base, kind: 'idle' },
    });
    expect(parseChannelResult({ accepted: true, state: { kind: 'idle' } })).toBeUndefined();
  });
});
