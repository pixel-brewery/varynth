import { build } from 'esbuild';
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { dirname, join, resolve, sep } from 'node:path';

const app = dirname(fileURLToPath(import.meta.url));
const root = resolve(app, '../..');
const output = resolve(root, '.codex-work/figma-plugin');
if (!output.startsWith(join(root, '.codex-work') + sep))
  throw new Error('Build output must remain in the checkout scratch directory.');
const argument = process.argv.slice(2).find((value) => value.startsWith('--plugin-id='));
const pluginId = argument?.slice('--plugin-id='.length);
if (pluginId !== undefined && !/^\d{1,30}$/u.test(pluginId))
  throw new Error('Use only the development plugin ID issued by Figma.');
await mkdir(output, { recursive: true });
const compile = async (entry, platform) => {
  const result = await build({
    entryPoints: [join(app, entry)],
    bundle: true,
    write: false,
    platform,
    format: 'iife',
    target: 'es2020',
    minify: true,
    legalComments: 'inline',
    tsconfig: join(app, platform === 'neutral' ? 'tsconfig.plugin.json' : 'tsconfig.ui.json'),
  });
  return result.outputFiles[0].text;
};
const main = await compile('src/plugin/main.ts', 'neutral');
const ui = await compile('src/ui/main.ts', 'browser');
const font = await readFile(join(root, 'prototype/assets/fonts/inter-latin-wght-normal.woff2'));
const notices = await readFile(join(root, 'prototype/assets/THIRD_PARTY_NOTICES.md'), 'utf8');
const css = `@font-face{font-family:Inter;font-style:normal;font-weight:100 900;font-display:swap;src:url(data:font/woff2;base64,${font.toString('base64')}) format('woff2');}\n${await readFile(join(app, 'src/ui/ui.css'), 'utf8')}`;
const html = (await readFile(join(app, 'src/ui/ui.html'), 'utf8'))
  .replace('/* VARYNTH_STYLE */', () => css)
  .replace('/* VARYNTH_SCRIPT */', () => ui.replace(/<\/script/gi, '<\\/script'));
await writeFile(join(output, 'code.js'), main);
await writeFile(join(output, 'ui.html'), html);
const manifest = JSON.parse(await readFile(join(app, 'manifest.template.json'), 'utf8'));
await writeFile(
  join(output, pluginId ? 'manifest.json' : 'manifest.template.json'),
  JSON.stringify({ ...manifest, ...(pluginId ? { id: pluginId } : {}) }, null, 2) + '\n',
);
const licenses = [];
for (const dependency of [
  '@pixel-brewery/mosaik-elements-foundation',
  '@pixel-brewery/mosaik-themes',
  '@pixel-brewery/mosaik-icons',
  'fflate',
  'reflect-metadata',
]) {
  const directory = join(root, 'node_modules', dependency);
  const metadata = JSON.parse(await readFile(join(directory, 'package.json'), 'utf8'));
  let license;
  for (const name of ['LICENSE', 'LICENSE.md', 'LICENSE.txt']) {
    try {
      license = await readFile(join(directory, name), 'utf8');
      break;
    } catch (error) {
      if (error?.code !== 'ENOENT') throw error;
    }
  }
  if (!license && dependency === '@pixel-brewery/mosaik-icons' && metadata.license === 'MIT') {
    licenses.push(
      `# ${dependency} ${metadata.version}\n\nDeclared package license: MIT. The installed distribution contains no license file. This distribution omission remains an upstream finding; no other package's notice is attributed to these files. Repository metadata: ${metadata.repository?.url ?? 'not supplied'}.\n`,
    );
    continue;
  }
  if (!license) throw new Error(`Missing shipped license for ${dependency}.`);
  licenses.push(`# ${dependency} ${metadata.version}\n\n${license}`);
}
await writeFile(
  join(output, 'THIRD_PARTY_NOTICES.md'),
  `${licenses.join('\n\n')}\n\n# Existing font and prototype provenance\n\n${notices}`,
);
process.stdout.write(
  pluginId
    ? 'Development plugin artifacts written with the supplied Figma ID. No publication performed.\n'
    : 'Code/UI built. manifest.template.json requires your Figma-issued development ID before import.\n',
);
