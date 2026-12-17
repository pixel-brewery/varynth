import { readFile } from 'node:fs/promises';
import { describe, expect, it } from 'vitest';
import { isTransferDownload } from './isTransferDownload';

describe('isTransferDownload', () => {
  it('accepts the controlled transfer contract and typed asset bytes without requiring Figma execution', async () => {
    const transfer: unknown = JSON.parse(
      await readFile(
        new URL('../../fixtures/orbit-transfer/varynth.figma.json', import.meta.url),
        'utf8',
      ),
    );
    const bytes = new Uint8Array(
      await readFile(
        new URL('../../fixtures/orbit-transfer/assets/previews/component_1.png', import.meta.url),
      ),
    );
    expect(
      isTransferDownload({
        transfer,
        assets: [{ path: 'assets/previews/component_1.png', bytes }],
      }),
    ).toBe(true);
  });
  it('rejects incomplete parent messages, arbitrary asset paths and unbounded byte buffers', async () => {
    const transfer: unknown = JSON.parse(
      await readFile(
        new URL('../../fixtures/orbit-transfer/varynth.figma.json', import.meta.url),
        'utf8',
      ),
    );
    expect(
      isTransferDownload({
        transfer: { format: 'varynth-figma-transfer', version: 1 },
        assets: [],
      }),
    ).toBe(false);
    expect(isTransferDownload({ transfer: null, assets: [] })).toBe(false);
    expect(
      isTransferDownload({
        transfer,
        assets: [{ path: 'https://untrusted.invalid/script', bytes: new Uint8Array(1) }],
      }),
    ).toBe(false);
    expect(
      isTransferDownload({
        transfer,
        assets: [
          { path: 'assets/previews/component_1.png', bytes: new Uint8Array(256 * 1024 + 1) },
        ],
      }),
    ).toBe(false);
  });
});
