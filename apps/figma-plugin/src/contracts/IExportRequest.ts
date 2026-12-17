/** Every selected collection has one explicitly chosen mode in each requested context. */
export interface IExportRequest {
  collectionIds: string[];
  contexts: { id: string; label: string; modes: Record<string, string> }[];
  includeStyles: boolean;
  includeComponents: boolean;
  includePreviews: boolean;
  componentIds: string[];
}
