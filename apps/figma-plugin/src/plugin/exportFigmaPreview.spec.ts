import { readFile } from 'node:fs/promises';
import { describe, expect, it, vi } from 'vitest';
import { exportFigmaPreview } from './exportFigmaPreview';

async function png(): Promise<Uint8Array> {
  return new Uint8Array(
    await readFile(
      new URL('../../fixtures/orbit-transfer/assets/previews/component_1.png', import.meta.url),
    ),
  );
}

describe('exportFigmaPreview', () => {
  it('scales the actual rendered extent including effects and retains a bounded host PNG', async () => {
    const bytes = await png();
    const exportAsync = vi.fn(async () => bytes);
    // A small nominal component can have a much larger render extent from effects.
    const result = await exportFigmaPreview({
      absoluteRenderBounds: { width: 512, height: 128 },
      exportAsync,
    });
    expect(exportAsync).toHaveBeenCalledWith({
      format: 'PNG',
      constraint: { type: 'SCALE', value: 0.5 },
    });
    expect(result).toBe(bytes);
  });
  it('skips a host PNG outside the pixel contract even when its byte count is small', async () => {
    const bytes = await png();
    new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength).setUint32(16, 257);
    expect(
      await exportFigmaPreview({
        absoluteRenderBounds: { width: 200, height: 100 },
        exportAsync: async () => bytes,
      }),
    ).toBeNull();
    const exportAsync = vi.fn(async () => bytes);
    expect(await exportFigmaPreview({ absoluteRenderBounds: null, exportAsync })).toBeNull();
    expect(exportAsync).not.toHaveBeenCalled();
  });
});
