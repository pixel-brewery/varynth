/** A portable, fully materialized project revision. */
export interface IProjectArchive {
  bytes: Uint8Array;
  filename: string;
  revision: number;
}
