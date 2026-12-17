import { execFile } from 'node:child_process';
import { mkdir, mkdtemp, readFile, rm, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { promisify } from 'node:util';
import sharp from 'sharp';

if (process.platform !== 'darwin')
  throw new Error(
    'Native ICNS regeneration requires macOS iconutil. Other hosts use the committed exports.',
  );
const directory = new URL('../../apps/desktop/assets/icons/', import.meta.url);
const source = await readFile(new URL('varynth.svg', directory));
const sizes = [16, 24, 32, 48, 64, 128, 256, 512, 1024];
const images = new Map();

for (const size of sizes) {
  images.set(size, await sharp(source, { density: 144 }).resize(size, size).png().toBuffer());
}

await writeFile(new URL('varynth.png', directory), images.get(1024));

// Each ICO entry contains a PNG; dimensions of 256 are encoded as zero.
const icoSizes = sizes.filter((size) => size <= 256);
const icoHeader = Buffer.alloc(6 + icoSizes.length * 16);
icoHeader.writeUInt16LE(1, 2);
icoHeader.writeUInt16LE(icoSizes.length, 4);
let offset = icoHeader.length;
for (const [index, size] of icoSizes.entries()) {
  const entry = 6 + index * 16;
  const png = images.get(size);
  icoHeader[entry] = size === 256 ? 0 : size;
  icoHeader[entry + 1] = size === 256 ? 0 : size;
  icoHeader.writeUInt16LE(1, entry + 4);
  icoHeader.writeUInt16LE(32, entry + 6);
  icoHeader.writeUInt32LE(png.length, entry + 8);
  icoHeader.writeUInt32LE(offset, entry + 12);
  offset += png.length;
}
await writeFile(
  new URL('varynth.ico', directory),
  Buffer.concat([icoHeader, ...icoSizes.map((size) => images.get(size))]),
);

// Use Apple's encoder: PNG-only small ICNS chunks decode incorrectly in Finder.
const scratch = fileURLToPath(new URL('../../.codex-work/icons/', import.meta.url));
await mkdir(scratch, { recursive: true });
const temporary = await mkdtemp(join(scratch, 'varynth-'));
try {
  const iconset = join(temporary, 'Varynth.iconset');
  await mkdir(iconset);
  for (const points of [16, 32, 128, 256, 512]) {
    for (const scale of [1, 2]) {
      const suffix = scale === 2 ? '@2x' : '';
      await writeFile(
        join(iconset, `icon_${points}x${points}${suffix}.png`),
        images.get(points * scale),
      );
    }
  }
  await promisify(execFile)('iconutil', [
    '--convert',
    'icns',
    '--output',
    fileURLToPath(new URL('varynth.icns', directory)),
    iconset,
  ]);
} finally {
  await rm(temporary, { recursive: true, force: true });
}
console.log(`Generated PNG, ICO and ICNS from ${fileURLToPath(new URL('varynth.svg', directory))}`);
