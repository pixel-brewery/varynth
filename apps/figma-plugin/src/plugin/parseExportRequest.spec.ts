import { describe, expect, it } from 'vitest';
import { parseExportRequest } from './parseExportRequest';

const request = {
  collectionIds: ['brand'],
  contexts: [{ id: 'context_1', label: 'Light', modes: { brand: 'light' } }],
  includeStyles: false,
  includeComponents: false,
  includePreviews: false,
  componentIds: [],
};
describe('parseExportRequest', () => {
  it('accepts explicit profile selections and preserves boolean choices without enabling optional reads', () => {
    expect(parseExportRequest(request)).toEqual(request);
  });
  it('rejects missing mode selections, coerced flags, duplicate collections and unbounded profiles', () => {
    expect(parseExportRequest({ ...request, contexts: [] })).toBeNull();
    expect(
      parseExportRequest({ ...request, contexts: [{ ...request.contexts[0], modes: {} }] }),
    ).toBeNull();
    expect(parseExportRequest({ ...request, includeStyles: 'true' })).toBeNull();
    expect(parseExportRequest({ ...request, collectionIds: ['brand', 'brand'] })).toBeNull();
    expect(
      parseExportRequest({
        ...request,
        contexts: Array.from({ length: 5 }, (_, index) => ({
          ...request.contexts[0],
          id: `context_${index}`,
        })),
      }),
    ).toBeNull();
  });
});
