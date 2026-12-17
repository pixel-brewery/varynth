// #region Imports
import { chmodSync, lstatSync, readFileSync, renameSync, rmSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { isUpdateChannel, type UpdateChannel } from '../../contracts/UpdateContract.js';
// #endregion

const fileName = 'update-settings.json';
const byteLimit = 4096;

/**
 * Persists the selected update channel in the desktop profile. It is host-local and never part
 * of the shared workspace database. Unreadable or foreign content falls back to Stable.
 */
export class UpdateSettingsStore {
  private readonly _path: string;

  public constructor(profileDirectory: string) {
    this._path = join(profileDirectory, fileName);
  }

  public readChannel(): UpdateChannel {
    try {
      const metadata = lstatSync(this._path);
      if (!metadata.isFile() || metadata.size > byteLimit) return 'stable';
      const value: unknown = JSON.parse(readFileSync(this._path, 'utf8'));
      if (
        value !== null &&
        typeof value === 'object' &&
        'version' in value &&
        value.version === 1 &&
        'channel' in value &&
        isUpdateChannel(value.channel)
      )
        return value.channel;
    } catch {
      /* A missing or damaged file selects the default channel. */
    }
    return 'stable';
  }

  public writeChannel(channel: UpdateChannel): void {
    if (!isUpdateChannel(channel)) throw new Error('Unknown update channel.');
    const temporary = `${this._path}.${process.pid}.tmp`;
    try {
      writeFileSync(temporary, `${JSON.stringify({ version: 1, channel }, null, 2)}\n`, {
        encoding: 'utf8',
        mode: 0o600,
        flag: 'w',
      });
      chmodSync(temporary, 0o600);
      renameSync(temporary, this._path);
    } catch (error) {
      rmSync(temporary, { force: true });
      throw error;
    }
  }
}
