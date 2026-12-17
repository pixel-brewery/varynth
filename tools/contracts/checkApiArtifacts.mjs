import { lstat, readFile, readdir } from 'node:fs/promises';
import { join, posix } from 'node:path';
import { API_FEATURES } from './ApiFeatures.ts';

/**
 * Compares fresh API documents, generated clients and their ownership manifests.
 *
 * @param {string} generated Root of the isolated artifact tree.
 * @param {string} maintained Root of the workspace with the maintained artifacts.
 * @returns {Promise<number>} Number of matching files.
 */
export async function checkApiArtifacts(generated, maintained) {
  const differences = [];
  let count = 0;
  const compare = async (path) => {
    const [expected, existing] = await Promise.all([
      readArtifact(generated, path),
      readArtifact(maintained, path),
    ]);
    if (!expected) throw new Error(`Generation did not produce ${path}.`);
    if (!existing) differences.push(`missing: ${path}`);
    else if (!expected.equals(existing)) differences.push(`changed: ${path}`);
    count++;
  };

  await compare('docs/api/openapi.json');
  for (const feature of API_FEATURES) {
    await compare(`docs/api/${feature}.openapi.json`);
    const directory = `libs/frontend/features/${feature}/src/api`;
    const [freshFiles, maintainedFiles] = await Promise.all([
      listFiles(generated, directory),
      listFiles(maintained, directory),
    ]);
    const manifest = posix.join(directory, '.quivra-manifest.json');
    if (!freshFiles.includes(manifest) || freshFiles.length < 2) {
      throw new Error(`Generation did not produce a complete ${feature} client.`);
    }
    const freshPaths = new Set(freshFiles);
    for (const path of freshFiles.sort()) await compare(path);
    for (const path of maintainedFiles.sort()) {
      if (!freshPaths.has(path)) differences.push(`unexpected: ${path}`);
    }
  }

  if (differences.length) {
    throw new Error(
      `API artifacts differ. Run yarn gen:api and review obsolete files.\n${differences.join('\n')}`,
    );
  }
  return count;
}

async function readArtifact(root, path) {
  const file = join(root, path);
  const information = await optionalStat(file);
  if (!information) return undefined;
  if (!information.isFile()) throw new Error(`Expected a regular API artifact at ${path}.`);
  return readFile(file);
}

async function listFiles(root, path) {
  const directory = join(root, path);
  const information = await optionalStat(directory);
  if (!information) return [];
  if (!information.isDirectory()) throw new Error(`Expected an API directory at ${path}.`);
  const files = [];
  for (const entry of await readdir(directory, { withFileTypes: true })) {
    if (entry.isFile() && entry.name === '.quivra.lock') continue;
    // Artifact paths stay repository-relative POSIX paths on every platform.
    const child = posix.join(path, entry.name);
    if (entry.isDirectory()) files.push(...(await listFiles(root, child)));
    else if (entry.isFile()) files.push(child);
    else throw new Error(`Expected a regular API artifact at ${child}.`);
  }
  return files;
}

async function optionalStat(path) {
  try {
    return await lstat(path);
  } catch (error) {
    if (error.code === 'ENOENT') return undefined;
    throw error;
  }
}
