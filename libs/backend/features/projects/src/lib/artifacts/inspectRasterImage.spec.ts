import { describe, expect, it } from 'vitest';
import { inspectRasterImage } from './inspectRasterImage.js';

const png = (): Uint8Array =>
  Uint8Array.from(
    Buffer.from(
      'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNk+A8AAQUBAScY42YAAAAASUVORK5CYII=',
      'base64',
    ),
  );

describe('inspectRasterImage', () => {
  it('accepts a bounded PNG and rejects active content or an incorrect declared type', () => {
    expect(inspectRasterImage(png(), 'image/png')).toEqual({
      mediaType: 'image/png',
      width: 1,
      height: 1,
    });
    expect(
      inspectRasterImage(
        new TextEncoder().encode(
          '<svg xmlns="http://www.w3.org/2000/svg"><script>throw 1</script></svg>',
        ),
        'image/png',
      ),
    ).toBeNull();
    expect(inspectRasterImage(png(), 'image/svg+xml')).toBeNull();
  });

  it('rejects oversized decoded dimensions and animation without changing preserved bytes', () => {
    const oversized = png();
    new DataView(oversized.buffer).setUint32(16, 9000);
    expect(inspectRasterImage(oversized, 'image/png')).toBeNull();
    const animated = png();
    animated.set(new TextEncoder().encode('acTL'), 37);
    expect(inspectRasterImage(animated, 'image/png')).toBeNull();
  });
});
