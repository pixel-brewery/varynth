/** Transfer-v1 budgets; changes must stay compatible with the backend's validated profile. */
export const FIGMA_LIMITS = Object.freeze({
  collections: 4,
  contexts: 4,
  variables: 2_048,
  styles: 256,
  components: 24,
  bindingsPerComponent: 256,
  visitedNodesPerComponent: 512,
  previews: 8,
  previewBytes: 256 * 1024,
  previewPixels: 256,
  manifestBytes: 2 * 1024 * 1024,
  totalBytes: 4 * 1024 * 1024,
  operationTimeoutMs: 30_000,
});
