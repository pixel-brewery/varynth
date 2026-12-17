import { describe, expect, it, vi } from 'vitest';
import { ProjectFolderPicker } from './ProjectFolderPicker.js';

const projectId = 'a232a9cf-0104-4fd1-9f9e-6d025fdfe93a';
const intent = { projectId, expectedRevision: 2 };
function setup() {
  const options = {
    origin: () => 'http://127.0.0.1:4180',
    currentUrl: () => `http://127.0.0.1:4180/projects/${projectId}/settings`,
    active: () => true,
    selectDirectory: vi
      .fn<() => Promise<string | null>>()
      .mockResolvedValue('/controlled/repository'),
    bindDirectory: vi
      .fn<(id: string, revision: number, directory: string) => Promise<void>>()
      .mockResolvedValue(undefined),
  };
  return { options, picker: new ProjectFolderPicker(options) };
}

describe('ProjectFolderPicker', () => {
  it('uses only the native selected directory with the exact visible saved project identity', async () => {
    const { options, picker } = setup();
    expect(await picker.choose(intent)).toEqual({ cancelled: false });
    expect(options.bindDirectory).toHaveBeenCalledExactlyOnceWith(
      projectId,
      2,
      '/controlled/repository',
    );
  });

  it.each([
    null,
    { ...intent, path: '/renderer-injected' },
    { ...intent, expectedRevision: 0 },
    { ...intent, projectId: '../outside' },
  ])(
    'rejects malformed or renderer-supplied destinations before opening a native dialog',
    async (input) => {
      const { options, picker } = setup();
      expect(await picker.choose(input)).toEqual({
        cancelled: false,
        errorCode: 'FOLDER_UNAVAILABLE',
      });
      expect(options.selectDirectory).not.toHaveBeenCalled();
      expect(options.bindDirectory).not.toHaveBeenCalled();
    },
  );

  it.each([
    'https://foreign.invalid',
    'http://127.0.0.1:4180/projects/other/settings',
    'http://127.0.0.1:4180/connections',
  ])('requires the admitted project settings route: %s', async (url) => {
    const { options, picker } = setup();
    options.currentUrl = () => url;
    expect((await picker.choose(intent)).errorCode).toBe('FOLDER_UNAVAILABLE');
    expect(options.selectDirectory).not.toHaveBeenCalled();
  });

  it('cancels without writes when the native dialog is dismissed or the window leaves the project', async () => {
    const { options, picker } = setup();
    options.selectDirectory.mockResolvedValueOnce(null);
    expect(await picker.choose(intent)).toEqual({ cancelled: true });
    options.selectDirectory.mockImplementationOnce(async () => {
      options.currentUrl = () => 'http://127.0.0.1:4180/projects';
      return '/controlled/repository';
    });
    expect(await picker.choose(intent)).toEqual({ cancelled: true });
    expect(options.bindDirectory).not.toHaveBeenCalled();
  });

  it('allows one native dialog at a time and releases admission after cancellation', async () => {
    const { options, picker } = setup();
    let resolve!: (directory: string | null) => void;
    options.selectDirectory.mockImplementationOnce(
      () =>
        new Promise((complete) => {
          resolve = complete;
        }),
    );
    const first = picker.choose(intent);
    expect(await picker.choose(intent)).toEqual({ cancelled: false, errorCode: 'FOLDER_BUSY' });
    resolve(null);
    await first;
    expect(await picker.choose(intent)).toEqual({ cancelled: false });
    expect(options.bindDirectory).toHaveBeenCalledTimes(1);
  });

  it('returns a bounded safe conflict code and redacts unknown native failures', async () => {
    const { options, picker } = setup();
    options.bindDirectory.mockRejectedValueOnce(
      Object.assign(new Error('Private directory detail.'), { code: 'FOLDER_CONFLICT' }),
    );
    expect(await picker.choose(intent)).toEqual({ cancelled: false, errorCode: 'FOLDER_CONFLICT' });
    options.bindDirectory.mockRejectedValueOnce(new Error('Private host credentials or paths.'));
    expect(await picker.choose(intent)).toEqual({
      cancelled: false,
      errorCode: 'FOLDER_UNAVAILABLE',
    });
  });
});
