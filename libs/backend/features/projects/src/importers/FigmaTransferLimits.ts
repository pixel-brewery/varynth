/** Shared transfer-v1 ceilings, also documented by the development plugin. */
export const FIGMA_TRANSFER_LIMITS = Object.freeze({
  manifestBytes: 2 * 1024 * 1024,
  totalBytes: 4 * 1024 * 1024,
  collections: 4,
  contexts: 4,
  variables: 2_048,
  styles: 256,
  components: 24,
  bindingsPerComponent: 256,
  previews: 8,
  previewBytes: 256 * 1024,
  previewPixels: 256,
});
