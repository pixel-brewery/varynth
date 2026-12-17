// #region Imports

import { randomUUID } from 'node:crypto';
import { copyFile, lstat, mkdir, readFile, readdir, rename, rm, writeFile } from 'node:fs/promises';
import { dirname, extname, isAbsolute, relative, resolve, sep } from 'node:path';
import { fileURLToPath } from 'node:url';
import { isDeepStrictEqual } from 'node:util';
import { InstallerPointer } from './PrepareUpdatePublication.mjs';
import { releaseChannels } from './ReleaseContract.mjs';
import { RenderDownloadPage } from './RenderDownloadPage.mjs';

// #endregion

const maximumMetadataBytes = 64 * 1024 * 1024;
const maximumMetadataFiles = 20000;
const maximumSiteBytes = 16 * 1024 * 1024;
const siteExtensions = new Set(['.html', '.css', '.webp', '.png', '.svg', '.ico', '.txt']);

/**
 * Builds the complete GitHub Pages artifact: landing page, download section, immutable
 * version metadata and the Stable/Canary channel pointers.
 *
 * Nothing depends on an earlier deployment. Every file is rebuilt from the reviewed
 * `site/` source and the metadata reconstructed from GitHub Releases.
 *
 * @param {{siteDirectory: string, iconPath: string, sourceDirectory: string, outputDirectory: string, workspace?: string}} options
 * Reviewed site source, application icon, collected metadata and a dedicated output below `.codex-work/`.
 * @returns {Promise<{outputDirectory: string, stable: string | null, canary: string | null, releaseCount: number}>} The generated publication identity.
 * @public
 */
export async function BuildDownloadSite({
  siteDirectory,
  iconPath,
  sourceDirectory,
  outputDirectory,
  workspace = resolve('.'),
}) {
  const siteRoot = resolve(workspace, siteDirectory);
  const source = resolve(workspace, sourceDirectory);
  const output = resolve(workspace, outputDirectory);
  await validateOutput(workspace, output, [siteRoot, source]);
  await requireDirectory(source, 'Download metadata');
  await requireDirectory(siteRoot, 'The site source');
  const catalogPath = resolve(source, 'catalog.json');
  const catalogStat = await lstat(catalogPath);
  if (
    !catalogStat.isFile() ||
    catalogStat.isSymbolicLink() ||
    catalogStat.size > maximumMetadataBytes
  ) {
    throw new Error('The download catalog must be an ordinary, bounded metadata file.');
  }
  const catalog = JSON.parse(await readFile(catalogPath, 'utf8'));
  const siteFiles = await readSite(siteRoot);
  const template = siteFiles.get('index.html');
  if (!template) throw new Error('The site source has no index.html.');
  const html = RenderDownloadPage(template.toString('utf8'), catalog);
  const metadata = await readReleaseMetadata(source);
  for (const release of catalog.releases) {
    const stored = metadata.get(`releases/${release.version}/manifest.json`);
    if (
      !stored ||
      !metadata.has(`releases/${release.version}/shared/varynth.ico`) ||
      !isDeepStrictEqual(JSON.parse(stored.toString('utf8')), release.manifest)
    ) {
      throw new Error(`Release ${release.version} does not match its preserved version metadata.`);
    }
  }
  if (metadata.size !== catalog.releases.length * 2) {
    throw new Error('The preserved metadata contains a version outside the catalog.');
  }

  const staging = `${output}.building-${randomUUID()}`;
  try {
    await mkdir(staging, { recursive: true });
    for (const [path, bytes] of [...siteFiles, ...metadata]) {
      const destination = resolve(staging, path);
      await mkdir(dirname(destination), { recursive: true });
      await writeFile(destination, bytes);
    }
    await writeFile(resolve(staging, 'index.html'), html, 'utf8');
    await mkdir(resolve(staging, 'assets'), { recursive: true });
    await copyFile(resolve(workspace, iconPath), resolve(staging, 'assets', 'varynth-icon.png'));
    for (const channel of releaseChannels) {
      const release = catalog.releases.find((candidate) => candidate.version === catalog[channel]);
      if (!release) continue;
      for (const file of release.manifest.files) {
        const directory = resolve(staging, 'channels', channel, file.platform, file.architecture);
        await mkdir(directory, { recursive: true });
        await writeFile(
          resolve(directory, 'installer.json'),
          `${JSON.stringify(InstallerPointer(release.version, file), undefined, 2)}\n`,
          'utf8',
        );
      }
    }
    // The earlier artifact remains untouched until the complete replacement exists.
    await validateOutput(workspace, output, [siteRoot, source]);
    await rm(output, { recursive: true, force: true });
    await rename(staging, output);
  } finally {
    await rm(staging, { recursive: true, force: true });
  }

  return {
    outputDirectory: output,
    stable: catalog.stable,
    canary: catalog.canary,
    releaseCount: catalog.releases.length,
  };
}

async function validateOutput(workspace, output, inputs) {
  const outputRelative = relative(resolve(workspace, '.codex-work'), output);
  if (!outputRelative || isOutside(outputRelative)) {
    throw new Error('VARYNTH_PAGES_OUTPUT must be a dedicated directory below .codex-work/.');
  }
  for (const input of inputs) {
    if (!isOutside(relative(input, output)) || !isOutside(relative(output, input))) {
      throw new Error('Site, metadata and publication directories must not overlap.');
    }
  }
  let current = output;
  while (current !== workspace && current !== dirname(current)) {
    const entry = await lstat(current).catch((error) => {
      if (error?.code === 'ENOENT') return undefined;
      throw error;
    });
    if (entry && (entry.isSymbolicLink() || !entry.isDirectory())) {
      throw new Error('The publication output path must contain only ordinary directories.');
    }
    current = dirname(current);
  }
}

async function requireDirectory(path, label) {
  const entry = await lstat(path);
  if (!entry.isDirectory() || entry.isSymbolicLink()) {
    throw new Error(`${label} must be a directory without symbolic links.`);
  }
}

async function readSite(root) {
  const files = new Map();
  let total = 0;
  await visit('');
  return files;

  async function visit(directory) {
    for (const entry of await readdir(resolve(root, directory), { withFileTypes: true })) {
      const path = directory ? `${directory}/${entry.name}` : entry.name;
      if (entry.isSymbolicLink())
        throw new Error(`The site source must not contain links: ${path}.`);
      if (entry.isDirectory()) {
        if (['releases', 'channels'].includes(path)) {
          throw new Error(`The site source must not provide generated ${path}/ content.`);
        }
        await visit(path);
        continue;
      }
      if (!entry.isFile() || !siteExtensions.has(extname(entry.name).toLowerCase())) {
        throw new Error(`Unsupported site source file: ${path}.`);
      }
      const bytes = await readFile(resolve(root, path));
      total += bytes.length;
      if (total > maximumSiteBytes) throw new Error('The site source exceeds its size limit.');
      files.set(path, bytes);
    }
  }
}

async function readReleaseMetadata(source) {
  const files = new Map();
  let totalBytes = 0;
  const releases = resolve(source, 'releases');
  if (!(await lstat(releases).catch(() => undefined))) return files;
  await visit('releases');
  return files;

  async function visit(path) {
    const fullPath = resolve(source, path);
    const entry = await lstat(fullPath);
    if (entry.isSymbolicLink())
      throw new Error('Release metadata must not contain symbolic links.');
    if (entry.isDirectory()) {
      if (!/^releases(?:\/\d+\.\d+\.\d+(?:\/shared)?)?$/u.test(path)) {
        throw new Error(`Unexpected release metadata directory: ${path}.`);
      }
      const children = await readdir(fullPath);
      if (children.length > maximumMetadataFiles) {
        throw new Error('Release metadata exceeds the file count limit.');
      }
      for (const child of children.sort()) await visit(`${path}/${child}`);
      return;
    }
    if (
      !entry.isFile() ||
      !/^releases\/\d+\.\d+\.\d+\/(?:manifest\.json|shared\/varynth\.ico)$/u.test(path)
    ) {
      throw new Error(`Unexpected release metadata file: ${path}.`);
    }
    totalBytes += entry.size;
    if (totalBytes > maximumMetadataBytes || files.size >= maximumMetadataFiles) {
      throw new Error('Release metadata exceeds the publication size or file count limit.');
    }
    files.set(path, await readFile(fullPath));
  }
}

function isOutside(path) {
  return path === '..' || path.startsWith(`..${sep}`) || isAbsolute(path);
}

if (process.argv[1] && fileURLToPath(import.meta.url) === resolve(process.argv[1])) {
  const result = await BuildDownloadSite({
    siteDirectory: 'site',
    iconPath: 'apps/desktop/assets/icons/varynth.png',
    sourceDirectory: process.env['VARYNTH_PAGES_SOURCE'] ?? '.codex-work/release/pages-source',
    outputDirectory: process.env['VARYNTH_PAGES_OUTPUT'] ?? '.codex-work/release/pages',
  });
  process.stdout.write(`${JSON.stringify({ event: 'download.site.built', ...result })}\n`);
}
