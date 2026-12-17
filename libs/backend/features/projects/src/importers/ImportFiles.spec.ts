import { zipSync } from 'fflate';
import { describe, expect, it } from 'vitest';
import { encodeText, readArchive } from './ImportFiles.js';
import { IMPORT_LIMITS } from './ImportTypes.js';

describe('ImportFiles archive boundary', () => {
  it.each([
    '../escape.json',
    '/absolute.json',
    'a\\b.json',
    'a/%2e%2e/b.json',
    '__proto__/value.json',
  ])('rejects archive path %s before returning any content', (path) => {
    expect(() => readArchive(zipSync({ [path]: encodeText('{}') }))).toThrow();
  });

  it('rejects advertised oversized entries before inflation', () => {
    const bytes = zipSync({ 'tokens.json': encodeText('{}') });
    const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
    const central = view.getUint32(bytes.length - 22 + 16, true);
    view.setUint32(central + 24, IMPORT_LIMITS.fileBytes + 1, true);
    expect(() => readArchive(bytes)).toThrow();
  });

  it('rejects content with a mismatching checksum', () => {
    const bytes = zipSync({ 'tokens.json': encodeText('{"example":1}') }, { level: 0 });
    bytes[30 + 'tokens.json'.length] = bytes[30 + 'tokens.json'.length]! ^ 1;
    expect(() => readArchive(bytes)).toThrow();
  });

  it('bounds actual deflate output when the directory understates its size', () => {
    const bytes = zipSync({ 'tokens.json': encodeText('a'.repeat(10_000)) });
    const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
    const central = view.getUint32(bytes.length - 22 + 16, true);
    view.setUint32(central + 24, 1, true);
    expect(() => readArchive(bytes)).toThrow();
  });

  it('preserves ordinary binary files without decoding or executing them', () => {
    const content = new Uint8Array([0, 255, 1, 2]);
    const result = readArchive(zipSync({ 'assets/font.woff2': content }));
    expect(result).toEqual([
      { path: 'assets/font.woff2', bytes: content, mediaType: 'font/woff2' },
    ]);
  });
});
