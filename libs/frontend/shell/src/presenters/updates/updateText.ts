// #region Imports
import type { DesktopUpdateNotice, DesktopUpdateState } from '@varynth/frontend-core';
import { updatesLoc } from '../../locale/updates.de';
// #endregion

/** Replaces `{name}` placeholders of a catalog entry. */
export function formatUpdateText(entry: string, values: Record<string, string>): string {
  return entry.replace(/\{(\w+)\}/g, (match, key: string) => values[key] ?? match);
}

export function updatePercent(progress: number): string {
  return String(Math.round(progress * 100));
}

/** German status sentence for every update state; no raw host error reaches the view. */
export function updateStatusText(state: DesktopUpdateState | undefined): string {
  const status = updatesLoc.status;
  if (!state) return status.loading;
  switch (state.kind) {
    case 'disabled':
      return {
        development: status.development,
        'not-configured': status.notConfigured,
        'unsupported-platform': status.unsupportedPlatform,
        'unsupported-architecture': status.unsupportedArchitecture,
      }[state.reason];
    case 'idle':
      return state.lastCheckedAt ? status.upToDate : status.idle;
    case 'checking':
      return status.checking;
    case 'available':
      return formatUpdateText(status.available, { version: state.targetVersion });
    case 'downloading':
      return formatUpdateText(status.downloading, {
        version: state.targetVersion,
        percent: updatePercent(state.progress),
      });
    case 'ready':
      return formatUpdateText(status.ready, { version: state.targetVersion });
    case 'failed':
      return {
        CHECK_FAILED: status.checkFailed,
        DOWNLOAD_FAILED: status.downloadFailed,
        INSTALL_FAILED: status.installFailed,
      }[state.code];
  }
}

export function updateNoticeText(notice: DesktopUpdateNotice): {
  readonly text: string;
  readonly variant: 'success' | 'info' | 'warning' | 'danger';
} {
  const text = updatesLoc.notice;
  switch (notice) {
    case 'up-to-date':
      return { text: text.upToDate, variant: 'success' };
    case 'channel-changed':
      return { text: text.channelChanged, variant: 'info' };
    case 'channel-busy':
      return { text: text.channelBusy, variant: 'warning' };
    case 'install-deferred':
      return { text: text.installDeferred, variant: 'info' };
    case 'not-available':
      return { text: text.notAvailable, variant: 'warning' };
    case 'request-failed':
      return { text: text.requestFailed, variant: 'danger' };
  }
}
