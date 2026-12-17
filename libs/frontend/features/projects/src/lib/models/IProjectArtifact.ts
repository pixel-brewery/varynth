/** A stored asset or original source file of a project revision. */
export interface IProjectArtifact {
  readonly kind: 'asset' | 'original';
  readonly artifactId: string;
  readonly path: string;
}
