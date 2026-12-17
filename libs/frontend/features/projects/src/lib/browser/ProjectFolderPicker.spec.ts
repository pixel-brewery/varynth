import '@angular/compiler';
import { DOCUMENT, Injector } from '@angular/core';
import { describe, expect, it, vi } from 'vitest';
import { ProjectFolderPicker } from './ProjectFolderPicker';

describe('ProjectFolderPicker', () => {
  it('has no picker authority in a browser', async () => {
    const injector = Injector.create({
      providers: [ProjectFolderPicker, { provide: DOCUMENT, useValue: { defaultView: {} } }],
    });
    const picker = injector.get(ProjectFolderPicker);

    expect(picker.available).toBe(false);
    expect(await picker.choose('project', 7)).toEqual({
      cancelled: false,
      errorCode: 'DESKTOP_REQUIRED',
    });
    injector.destroy();
  });

  it('passes only project identity and saved revision to the explicit Desktop chooser', async () => {
    const choose = vi.fn().mockResolvedValue({ cancelled: true });
    const injector = Injector.create({
      providers: [
        ProjectFolderPicker,
        {
          provide: DOCUMENT,
          useValue: {
            defaultView: { varynthHost: { kind: 'desktop', chooseProjectFolder: choose } },
          },
        },
      ],
    });
    const picker = injector.get(ProjectFolderPicker);

    expect(picker.available).toBe(true);
    expect(await picker.choose('project', 7)).toEqual({ cancelled: true });
    expect(choose).toHaveBeenCalledExactlyOnceWith({ projectId: 'project', expectedRevision: 7 });
    injector.destroy();
  });

  it('rejects malformed host results instead of claiming a successful binding', async () => {
    const choose = vi.fn().mockResolvedValue({ cancelled: 'no' });
    const injector = Injector.create({
      providers: [
        ProjectFolderPicker,
        {
          provide: DOCUMENT,
          useValue: {
            defaultView: { varynthHost: { kind: 'desktop', chooseProjectFolder: choose } },
          },
        },
      ],
    });

    await expect(injector.get(ProjectFolderPicker).choose('project', 7)).rejects.toThrow(
      'FOLDER_PICKER_INVALID_RESULT',
    );
    injector.destroy();
  });
});
