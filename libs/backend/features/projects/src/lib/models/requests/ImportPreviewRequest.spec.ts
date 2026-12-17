import { describe, expect, it } from 'vitest';
import { IMPORT_LIMITS } from '../../../importers/ImportTypes.js';
import { ImportPreviewRequestSchema } from './ImportPreviewRequest.js';

const request = (base64: string) => ({ format: 'claude', files: [{ path: 'system.zip', base64 }] });

describe('ImportPreviewRequest', () => {
  it('validates a canonical upload at the full file limit without exhausting the regex stack', () => {
    const base64 = Buffer.alloc(IMPORT_LIMITS.fileBytes, 173).toString('base64');
    expect(ImportPreviewRequestSchema.safeParse(request(base64)).success).toBe(true);
  });

  it.each(['Zg', 'Zh==', 'Zg===', 'Zg==\n', 'Zm-v', 'Zg==junk'])(
    'rejects noncanonical base64 %j',
    (base64) => {
      expect(ImportPreviewRequestSchema.safeParse(request(base64)).success).toBe(false);
    },
  );

  it('rejects a canonical upload one byte over the file limit', () => {
    const base64 = Buffer.alloc(IMPORT_LIMITS.fileBytes + 1, 173).toString('base64');
    expect(ImportPreviewRequestSchema.safeParse(request(base64)).success).toBe(false);
  });
});
