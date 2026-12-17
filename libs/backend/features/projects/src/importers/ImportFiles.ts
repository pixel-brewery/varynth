import { createHash, randomUUID } from 'node:crypto';
import { inflateRawSync } from 'node:zlib';
import { assertSafeJson, assertSafePath, DesignDomainError } from '../domain/index.js';
import type { JsonObject } from '../domain/index.js';
import { IMPORT_LIMITS } from './ImportTypes.js';
import type { IImportArtifact, IImportFile } from './ImportTypes.js';

export const sha256 = (bytes: Uint8Array): string =>
  createHash('sha256').update(bytes).digest('hex');
export const encodeText = (value: string): Uint8Array => new TextEncoder().encode(value);

export function readText(bytes: Uint8Array): string {
  try {
    return new TextDecoder('utf-8', { fatal: true }).decode(bytes);
  } catch {
    throw new DesignDomainError('INVALID_ENCODING', 'Text files must contain valid UTF-8.');
  }
}

export function readJson(file: IImportFile): JsonObject {
  let value: unknown;
  try {
    value = JSON.parse(readText(file.bytes));
  } catch (error) {
    if (error instanceof DesignDomainError) throw error;
    throw new DesignDomainError('INVALID_JSON', `File ${file.path} does not contain valid JSON.`);
  }
  assertSafeJson(value);
  if (!value || typeof value !== 'object' || Array.isArray(value))
    throw new DesignDomainError('INVALID_JSON', `File ${file.path} must contain a JSON object.`);
  return value;
}

export function mediaType(path: string): string {
  const extension = path.split('.').at(-1)?.toLowerCase() ?? '';
  return (
    (
      {
        json: 'application/json',
        md: 'text/markdown',
        svg: 'image/svg+xml',
        png: 'image/png',
        jpg: 'image/jpeg',
        jpeg: 'image/jpeg',
        webp: 'image/webp',
        woff: 'font/woff',
        woff2: 'font/woff2',
        ttf: 'font/ttf',
        otf: 'font/otf',
        pdf: 'application/pdf',
        zip: 'application/zip',
      } as Record<string, string>
    )[extension] ?? 'application/octet-stream'
  );
}

export function makeArtifact(file: IImportFile): IImportArtifact {
  assertSafePath(file.path);
  return {
    id: randomUUID(),
    path: file.path,
    bytes: Uint8Array.from(file.bytes),
    mediaType: file.mediaType ?? mediaType(file.path),
    sha256: sha256(file.bytes),
  };
}

/** Validate input before any archive decompression or source interpretation. */
export function validateFiles(files: IImportFile[]): void {
  if (!Array.isArray(files) || !files.length || files.length > IMPORT_LIMITS.inputFiles)
    throw new DesignDomainError('IMPORT_LIMIT', 'Choose a bounded set of input files.');
  let total = 0;
  const paths = new Set<string>();
  for (const file of files) {
    assertSafePath(file.path);
    if (!(file.bytes instanceof Uint8Array))
      throw new DesignDomainError('INVALID_FILE', 'Input content must be bytes.');
    if (paths.has(file.path.normalize('NFC')))
      throw new DesignDomainError('DUPLICATE_PATH', 'Input paths must be unique.');
    paths.add(file.path.normalize('NFC'));
    total += file.bytes.byteLength;
    if (total > IMPORT_LIMITS.inputBytes)
      throw new DesignDomainError('IMPORT_LIMIT', 'The input exceeds the upload limit.');
  }
}

interface IZipEntry {
  path: string;
  method: number;
  compressedSize: number;
  originalSize: number;
  crc: number;
  start: number;
  directory: boolean;
}

const crcTable = Uint32Array.from({ length: 256 }, (_, value) => {
  let result = value;
  for (let bit = 0; bit < 8; bit++)
    result = result & 1 ? 0xedb88320 ^ (result >>> 1) : result >>> 1;
  return result >>> 0;
});
function crc32(bytes: Uint8Array): number {
  let result = 0xffffffff;
  for (const byte of bytes) result = crcTable[(result ^ byte) & 0xff]! ^ (result >>> 8);
  return (result ^ 0xffffffff) >>> 0;
}

/**
 * Read a bounded, non-encrypted, single-volume ZIP without extracting to disk.
 * Central-directory limits precede inflation. Node's maxOutputLength also bounds
 * the actual deflate output, rather than trusting the ZIP's advertised size.
 */
export function readArchive(bytes: Uint8Array): IImportFile[] {
  if (bytes.length < 22 || bytes.length > IMPORT_LIMITS.inputBytes)
    throw new DesignDomainError('ARCHIVE_LIMIT', 'The ZIP exceeds archive limits.');
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  const u16 = (offset: number): number => view.getUint16(offset, true);
  const u32 = (offset: number): number => view.getUint32(offset, true);
  try {
    let end = bytes.length - 22;
    const minimum = Math.max(0, bytes.length - 65_557);
    while (end >= minimum && u32(end) !== 0x06054b50) end--;
    if (end < minimum || end + 22 + u16(end + 20) !== bytes.length)
      throw new DesignDomainError('INVALID_ARCHIVE', 'The ZIP end record is invalid.');
    const count = u16(end + 10);
    const centralSize = u32(end + 12);
    const centralStart = u32(end + 16);
    if (
      u16(end + 4) !== 0 ||
      u16(end + 6) !== 0 ||
      u16(end + 8) !== count ||
      count === 0xffff ||
      centralSize === 0xffffffff ||
      centralStart === 0xffffffff
    ) {
      throw new DesignDomainError(
        'UNSUPPORTED_ARCHIVE',
        'Encrypted, multi-volume and ZIP64 archives are not supported.',
      );
    }
    if (count > IMPORT_LIMITS.archiveEntries || centralStart + centralSize !== end)
      throw new DesignDomainError('ARCHIVE_LIMIT', 'The ZIP directory exceeds its limits.');
    const entries: IZipEntry[] = [];
    const paths = new Set<string>();
    let offset = centralStart;
    let total = 0;
    for (let index = 0; index < count; index++) {
      if (offset + 46 > end || u32(offset) !== 0x02014b50)
        throw new DesignDomainError('INVALID_ARCHIVE', 'The ZIP directory is invalid.');
      const flags = u16(offset + 8);
      const method = u16(offset + 10);
      const compressedSize = u32(offset + 20);
      const originalSize = u32(offset + 24);
      const nameLength = u16(offset + 28);
      const next = offset + 46 + nameLength + u16(offset + 30) + u16(offset + 32);
      if (
        next > end ||
        flags & 1 ||
        ![0, 8].includes(method) ||
        u16(offset + 34) !== 0 ||
        ((u32(offset + 38) >>> 16) & 0xf000) === 0xa000
      ) {
        throw new DesignDomainError(
          'UNSUPPORTED_ARCHIVE',
          'The ZIP entry uses unsupported encryption, compression or links.',
        );
      }
      const name = readText(bytes.subarray(offset + 46, offset + 46 + nameLength));
      const directory = name.endsWith('/');
      const path = directory ? name.slice(0, -1) : name;
      assertSafePath(path);
      const normalized = path.normalize('NFC');
      if (paths.has(normalized))
        throw new DesignDomainError('DUPLICATE_PATH', 'The ZIP contains duplicate paths.');
      paths.add(normalized);
      total += originalSize;
      if (originalSize > IMPORT_LIMITS.fileBytes || total > IMPORT_LIMITS.expandedBytes)
        throw new DesignDomainError('ARCHIVE_LIMIT', 'The expanded ZIP exceeds its limits.');
      const local = u32(offset + 42);
      if (
        local + 30 > centralStart ||
        u32(local) !== 0x04034b50 ||
        u16(local + 8) !== method ||
        u16(local + 6) !== flags
      )
        throw new DesignDomainError('INVALID_ARCHIVE', 'The local ZIP header is inconsistent.');
      const localNameLength = u16(local + 26);
      const start = local + 30 + localNameLength + u16(local + 28);
      if (
        start + compressedSize > centralStart ||
        readText(bytes.subarray(local + 30, local + 30 + localNameLength)) !== name
      )
        throw new DesignDomainError('INVALID_ARCHIVE', 'The ZIP entry location is inconsistent.');
      entries.push({
        path,
        method,
        compressedSize,
        originalSize,
        crc: u32(offset + 16),
        start,
        directory,
      });
      offset = next;
    }
    if (offset !== end)
      throw new DesignDomainError('INVALID_ARCHIVE', 'The ZIP directory has trailing entries.');
    return entries
      .filter((entry) => !entry.directory)
      .map((entry) => {
        const compressed = bytes.subarray(entry.start, entry.start + entry.compressedSize);
        const content =
          entry.method === 0
            ? Uint8Array.from(compressed)
            : Uint8Array.from(
                inflateRawSync(compressed, { maxOutputLength: entry.originalSize + 1 }),
              );
        if (content.length !== entry.originalSize || crc32(content) !== entry.crc)
          throw new DesignDomainError(
            'INVALID_ARCHIVE',
            'A ZIP entry failed its size or checksum check.',
          );
        return { path: entry.path, bytes: content, mediaType: mediaType(entry.path) };
      });
  } catch (error) {
    if (error instanceof DesignDomainError) throw error;
    throw new DesignDomainError(
      'INVALID_ARCHIVE',
      'The ZIP could not be decoded within its limits.',
    );
  }
}

export const isArchive = (file: IImportFile): boolean =>
  /\.zip$/i.test(file.path) || (file.bytes[0] === 0x50 && file.bytes[1] === 0x4b);
