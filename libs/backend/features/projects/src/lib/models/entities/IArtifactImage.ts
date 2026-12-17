/** A bounded static raster format verified from the preserved bytes. */
export interface IArtifactImage {
  mediaType: 'image/png' | 'image/jpeg' | 'image/webp';
  width: number;
  height: number;
}
