import { build } from 'esbuild';
import { mkdir, readFile, writeFile, readdir, unlink } from 'node:fs/promises';

await mkdir(new URL('../prototype/assets/', import.meta.url), { recursive: true });
for (const name of await readdir('prototype/assets')) {
  if (/^(components-|chunk-|workspace-).*\.js$/.test(name))
    await unlink(`prototype/assets/${name}`);
}
await build({
  entryPoints: ['prototype/src/bootstrap.js'],
  outdir: 'prototype/assets',
  bundle: true,
  format: 'esm',
  splitting: true,
  minify: true,
  sourcemap: false,
  target: ['es2022'],
  legalComments: 'eof',
  logLevel: 'info',
});

const portable = await build({
  entryPoints: ['prototype/src/bootstrap.js'],
  bundle: true,
  format: 'iife',
  minify: true,
  write: false,
  target: ['es2022'],
  legalComments: 'eof',
});
let css = await readFile('prototype/styles.css', 'utf8');
for (const name of ['inter-latin-wght-normal.woff2', 'inter-latin-ext-wght-normal.woff2']) {
  const font = await readFile(`prototype/assets/fonts/${name}`);
  css = css.replace(`./assets/fonts/${name}`, `data:font/woff2;base64,${font.toString('base64')}`);
}
const mark = await readFile('prototype/assets/mark.svg', 'utf8');
const notices = (await readFile('prototype/assets/THIRD_PARTY_NOTICES.md', 'utf8')).replace(
  /<\/script/gi,
  '<\\/script',
);
const script = portable.outputFiles[0].text.replace(/<\/script/gi, '<\\/script');
let html = await readFile('prototype/index.html', 'utf8');
html = html
  .replace('./assets/mark.svg', `data:image/svg+xml,${encodeURIComponent(mark)}`)
  .replace('<link rel="stylesheet" href="./styles.css">', () => `<style>${css}</style>`)
  .replace('<script type="module" src="./assets/bootstrap.js"></script>', '');
// Function replacements preserve literal dollar signs in bundled JavaScript.
// The classic inline script runs after the document exists, including from file://.
html = html.replace(
  '</body>',
  () =>
    `<script type="text/plain" id="third-party-notices">${notices}</script><script>${script}</script></body>`,
);
await writeFile('prototype/Varynth.html', html);
console.log('Portable offline prototype: prototype/Varynth.html');
