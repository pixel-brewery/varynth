import { FIGMA_LIMITS } from '../contracts/FigmaLimits';

interface IPreviewNode {
  readonly absoluteRenderBounds: { readonly width: number; readonly height: number } | null;
  exportAsync(settings: ExportSettingsImage): Promise<Uint8Array>;
}

/** Optional host preview: rendered effects count toward scale, and host PNG bytes must satisfy the importer contract. */
export async function exportFigmaPreview(node: IPreviewNode): Promise<Uint8Array | null> {
  const bounds = node.absoluteRenderBounds;
  if (
    !bounds ||
    !Number.isFinite(bounds.width) ||
    !Number.isFinite(bounds.height) ||
    bounds.width <= 0 ||
    bounds.height <= 0
  )
    return null;
  const scale = Math.min(
    1,
    FIGMA_LIMITS.previewPixels / bounds.width,
    FIGMA_LIMITS.previewPixels / bounds.height,
  );
  const bytes = await node.exportAsync({
    format: 'PNG',
    constraint: { type: 'SCALE', value: scale },
  });
  if (
    bytes.length < 24 ||
    bytes.length > FIGMA_LIMITS.previewBytes ||
    ![137, 80, 78, 71, 13, 10, 26, 10].every((value, index) => bytes[index] === value) ||
    String.fromCharCode(...bytes.slice(12, 16)) !== 'IHDR'
  )
    return null;
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  const width = view.getUint32(16);
  const height = view.getUint32(20);
  return width > 0 &&
    height > 0 &&
    width <= FIGMA_LIMITS.previewPixels &&
    height <= FIGMA_LIMITS.previewPixels
    ? bytes
    : null;
}
