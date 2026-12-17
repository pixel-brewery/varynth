/** A metadata proposal; the expected revision is supplied separately. */
export interface IProjectMetadataUpdate {
  name?: string;
  namespace?: string;
  archived?: boolean;
}
