import { Injectable } from '@angular/core';

/** A package file is JSON data; this adapter never imports, evaluates or attaches its source. */
@Injectable()
export class PluginFiles {
  public async read(files: readonly File[]): Promise<unknown> {
    if (
      files.length !== 1 ||
      !files[0]?.name.toLowerCase().endsWith('.varynth-plugin.json') ||
      files[0].size > 2 * 1024 * 1024
    )
      throw new Error('PLUGIN_FILE_INVALID');
    return JSON.parse(await files[0].text());
  }

  public async readJson(files: readonly File[]): Promise<{ name: string; text: string }> {
    const file = files[0];
    if (
      files.length !== 1 ||
      !file ||
      !file.name.toLowerCase().endsWith('.json') ||
      file.name.length > 160 ||
      file.size > 2 * 1024 * 1024
    )
      throw new Error('PLUGIN_INPUT_INVALID');
    const text = new TextDecoder('utf-8', { fatal: true, ignoreBOM: true }).decode(
      await file.arrayBuffer(),
    );
    JSON.parse(text.replace(/^\uFEFF/, ''));
    return { name: file.name, text };
  }
}
