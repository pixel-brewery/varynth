import type { IArtifactImage } from '../models/entities/IArtifactImage.js';

const maximumBytes = 16 * 1024 * 1024;
const maximumSide = 8192;
const maximumPixels = 16 * 1024 * 1024;

function dimensions(
  mediaType: IArtifactImage['mediaType'],
  width: number,
  height: number,
): IArtifactImage | null {
  return Number.isInteger(width) &&
    Number.isInteger(height) &&
    width > 0 &&
    height > 0 &&
    width <= maximumSide &&
    height <= maximumSide &&
    width * height <= maximumPixels
    ? { mediaType, width, height }
    : null;
}

/** Only static raster headers with bounded decoded dimensions may become previews. */
export function inspectRasterImage(bytes: Uint8Array, declaredType: string): IArtifactImage | null {
  if (bytes.length < 12 || bytes.length > maximumBytes) return null;
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  const ascii = (offset: number, length: number): string =>
    String.fromCharCode(...bytes.subarray(offset, offset + length));
  const mediaType = declaredType.trim().toLowerCase();
  if (mediaType === 'image/png') {
    if (
      ![137, 80, 78, 71, 13, 10, 26, 10].every((byte, index) => bytes[index] === byte) ||
      bytes.length < 33 ||
      view.getUint32(8) !== 13 ||
      ascii(12, 4) !== 'IHDR'
    )
      return null;
    let offset = 8;
    let chunks = 0;
    while (offset + 12 <= bytes.length && ++chunks <= 4096) {
      const length = view.getUint32(offset);
      const kind = ascii(offset + 4, 4);
      if (offset + length + 12 > bytes.length || kind === 'acTL') return null;
      offset += length + 12;
      if (kind === 'IEND')
        return offset === bytes.length
          ? dimensions('image/png', view.getUint32(16), view.getUint32(20))
          : null;
    }
    return null;
  }
  if (mediaType === 'image/jpeg') {
    if (bytes[0] !== 0xff || bytes[1] !== 0xd8) return null;
    let offset = 2;
    let segments = 0;
    while (offset + 4 <= bytes.length && ++segments <= 4096) {
      if (bytes[offset++] !== 0xff) return null;
      while (bytes[offset] === 0xff) offset++;
      const marker = bytes[offset++];
      if (marker === undefined || marker === 0xd9 || marker === 0xda) return null;
      if (marker === 1 || (marker >= 0xd0 && marker <= 0xd8)) continue;
      if (offset + 2 > bytes.length) return null;
      const length = view.getUint16(offset);
      if (length < 2 || offset + length > bytes.length) return null;
      if ([0xc0, 0xc1, 0xc2].includes(marker))
        return length >= 8
          ? dimensions('image/jpeg', view.getUint16(offset + 5), view.getUint16(offset + 3))
          : null;
      offset += length;
    }
    return null;
  }
  if (mediaType === 'image/webp') {
    if (
      ascii(0, 4) !== 'RIFF' ||
      ascii(8, 4) !== 'WEBP' ||
      view.getUint32(4, true) + 8 !== bytes.length ||
      bytes.length < 20
    )
      return null;
    const kind = ascii(12, 4);
    const length = view.getUint32(16, true);
    if (20 + length > bytes.length) return null;
    if (kind === 'VP8X' && length >= 10) {
      if ((bytes[20]! & 2) !== 0) return null;
      const u24 = (offset: number): number =>
        bytes[offset]! + bytes[offset + 1]! * 256 + bytes[offset + 2]! * 65536;
      return dimensions('image/webp', u24(24) + 1, u24(27) + 1);
    }
    if (kind === 'VP8L' && length >= 5 && bytes[20] === 0x2f) {
      const packed = view.getUint32(21, true);
      return dimensions('image/webp', (packed & 0x3fff) + 1, ((packed >>> 14) & 0x3fff) + 1);
    }
    if (
      kind === 'VP8 ' &&
      length >= 10 &&
      bytes[23] === 0x9d &&
      bytes[24] === 1 &&
      bytes[25] === 0x2a
    )
      return dimensions(
        'image/webp',
        view.getUint16(26, true) & 0x3fff,
        view.getUint16(28, true) & 0x3fff,
      );
  }
  return null;
}
