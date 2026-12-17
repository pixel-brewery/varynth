import '@angular/compiler';
import { InjectionToken, Injector } from '@angular/core';
import { DIALOG_REF, DIALOG_REF_DATA } from '@pixel-brewery/mosaik-elements-angular/cdk/overlays';
import { describe, expect, it, vi } from 'vitest';
import type { IImportHelpDialogData } from '../../models/IImportHelpDialogData';
import { ImportHelpDialogPresenter } from './ImportHelpDialogPresenter';

// The overlay entry point renders into the document; only its dialog tokens matter here.
vi.mock('@pixel-brewery/mosaik-elements-angular/cdk/overlays', () => ({
  DIALOG_REF: new InjectionToken('DIALOG_REF'),
  DIALOG_REF_DATA: new InjectionToken('DIALOG_REF_DATA'),
}));

function create(data: IImportHelpDialogData) {
  const dialog = { close: vi.fn() };
  const injector = Injector.create({
    providers: [
      { provide: DIALOG_REF, useValue: dialog },
      { provide: DIALOG_REF_DATA, useValue: data },
      { provide: ImportHelpDialogPresenter },
    ],
  });
  return { presenter: injector.get(ImportHelpDialogPresenter), dialog };
}

describe('ImportHelpDialogPresenter', () => {
  it('opens on the guide of the format the import form names', () => {
    const { presenter } = create({ format: 'figma' });

    expect(presenter.guide()?.format).toBe('figma');
  });

  it('switches guides only to known formats', () => {
    const { presenter } = create({ format: 'dtcg' });

    presenter.selectGuideCommand.execute('mosaik');
    presenter.selectGuideCommand.execute('unknown' as IImportHelpDialogData['format']);

    expect(presenter.format()).toBe('mosaik');
  });

  it('closes its own dialog', () => {
    const { presenter, dialog } = create({ format: 'dtcg' });

    presenter.closeCommand.execute();

    expect(dialog.close).toHaveBeenCalledOnce();
  });
});
