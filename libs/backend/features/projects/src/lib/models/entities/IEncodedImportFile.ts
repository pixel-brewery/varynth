/** Bounded transport-neutral input for the base64 upload adapter. */
export interface IEncodedImportFile {
  path: string;
  mediaType?: string;
  base64: string;
}
