import type { IArtifactImage } from './IArtifactImage.js';

/** One immutable file owned and referenced by an exact project revision. */
export interface IProjectArtifact {
  name: string;
  mediaType: string;
  sha256: string;
  bytes: Uint8Array;
  image: IArtifactImage | null;
}
