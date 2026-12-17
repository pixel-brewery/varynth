import { randomUUID } from 'node:crypto';
import { mkdir, readdir, readFile, rm, stat, writeFile } from 'node:fs/promises';
import { join, resolve } from 'node:path';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { UpdateSettingsStore } from './UpdateSettingsStore.js';

let profile: string;
beforeEach(async () => {
  profile = resolve('.codex-work/in-app-updates/settings', randomUUID());
  await mkdir(profile, { recursive: true, mode: 0o700 });
});
afterEach(async () => {
  await rm(profile, { recursive: true, force: true });
});

describe('UpdateSettingsStore', () => {
  it('defaults to Stable and persists the selected channel privately', async () => {
    const store = new UpdateSettingsStore(profile);
    expect(store.readChannel()).toBe('stable');
    store.writeChannel('canary');
    expect(new UpdateSettingsStore(profile).readChannel()).toBe('canary');
    expect(JSON.parse(await readFile(join(profile, 'update-settings.json'), 'utf8'))).toEqual({
      version: 1,
      channel: 'canary',
    });
    expect(await readdir(profile)).toEqual(['update-settings.json']);
    if (process.platform !== 'win32')
      expect((await stat(join(profile, 'update-settings.json'))).mode & 0o777).toBe(0o600);
  });

  it.each([
    '{',
    '{"version":2,"channel":"canary"}',
    '{"version":1,"channel":"nightly"}',
    `{"version":1,"channel":"canary","padding":"${'x'.repeat(5000)}"}`,
  ])('falls back to Stable for unreadable content', async (content) => {
    await writeFile(join(profile, 'update-settings.json'), content);
    expect(new UpdateSettingsStore(profile).readChannel()).toBe('stable');
  });

  it('rejects unknown channels', () => {
    expect(() => new UpdateSettingsStore(profile).writeChannel('nightly' as 'stable')).toThrow();
  });
});
