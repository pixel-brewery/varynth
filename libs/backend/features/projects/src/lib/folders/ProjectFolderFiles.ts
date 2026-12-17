import { createHash, randomUUID } from 'node:crypto';
import { constants } from 'node:fs';
import { lstat, mkdir, open, opendir, realpath, rename, rm } from 'node:fs/promises';
import { dirname, isAbsolute, join, parse, resolve, sep } from 'node:path';
import { assertSafePath } from '../../domain/index.js';
import { IMPORT_LIMITS } from '../../importers/ImportTypes.js';
import { ProjectError } from '../models/errors/ProjectError.js';

const ownerPath = '.varynth-folder.json';
const manifestPath = 'varynth.project.json';
const readmePath = 'VARYNTH-README.md';
const readme =
  '# Varynth design-system projection\n\nThis directory contains an exact saved Varynth project projection for version control.\nThe native snapshot is varynth.project.json; preserved originals and assets are referenced there.\nToken JSON and the resolver are readable projections of that snapshot. Components and Markdown\ndocuments are stored in its document field. Editing these projected files does not edit Varynth.\nExternal changes are preserved and block synchronization until reconciled. Detaching or deleting\nthe Varynth project preserves this directory. Old unreferenced files are not garbage-collected.\nZip the contents of this directory to import the native snapshot as a Varynth project.\n';

/** Scoped file projection with immutable artifacts and a manifest-last commit point. */
export class ProjectFolderFiles {
  /** Resolves the granted parent without creating, adopting or repairing any files. */
  public async target(parentDirectory: string, projectId: string): Promise<string> {
    if (
      !isAbsolute(parentDirectory) ||
      parentDirectory.length > 4000 ||
      parentDirectory.includes('\0')
    ) {
      throw new ProjectError(
        'FOLDER_UNAVAILABLE',
        'Select an existing absolute repository directory.',
      );
    }
    if (
      resolve(parentDirectory)
        .split(sep)
        .some((part) => /^(?:\.git|\.hg|\.svn)$/i.test(part))
    )
      throw new ProjectError(
        'FOLDER_UNAVAILABLE',
        'Select a repository directory outside version-control internals.',
      );
    if (!(await directory(parentDirectory, false)))
      throw new ProjectError(
        'FOLDER_UNAVAILABLE',
        'The selected repository directory is unavailable.',
      );
    const target = join(await realpath(parentDirectory), 'design-system');
    await this.inspect(target, projectId);
    return target;
  }

  /** Adds only owned metadata and enforces the same portable archive budgets. */
  public entries(
    projectId: string,
    portable: Record<string, Uint8Array>,
  ): Record<string, Uint8Array> {
    if (Object.hasOwn(portable, ownerPath) || Object.hasOwn(portable, readmePath)) throw conflict();
    const files = {
      ...portable,
      [ownerPath]: ownerBytes(projectId),
      [readmePath]: new TextEncoder().encode(readme),
    };
    if (Object.keys(files).length > IMPORT_LIMITS.archiveEntries)
      throw new ProjectError('FOLDER_LIMIT', 'The folder projection contains too many files.');
    const paths = new Set<string>();
    let size = 0;
    for (const [path, bytes] of Object.entries(files)) {
      safePath(path);
      const normalized = path.normalize('NFC').toLowerCase();
      if (paths.has(normalized)) throw conflict();
      paths.add(normalized);
      size += bytes.byteLength;
      if (bytes.byteLength > IMPORT_LIMITS.fileBytes || size > IMPORT_LIMITS.expandedBytes)
        throw new ProjectError(
          'FOLDER_LIMIT',
          'The folder projection exceeds its file or total byte limit.',
        );
    }
    for (const path of paths) {
      const parts = path.split('/');
      for (let index = 1; index < parts.length; index++)
        if (paths.has(parts.slice(0, index).join('/'))) throw conflict();
    }
    return files;
  }

  public hashes(files: Record<string, Uint8Array>): Record<string, string> {
    return Object.fromEntries(Object.entries(files).map(([path, bytes]) => [path, digest(bytes)]));
  }

  /** Accepts only baseline or journaled intended bytes; unknown files are never overwritten or deleted. */
  public async write(
    root: string,
    projectId: string,
    baseline: Record<string, string>,
    files: Record<string, Uint8Array>,
    check: () => void,
  ): Promise<void> {
    check();
    await this.inspect(root, projectId);
    if (!(await directory(root, true, root))) throw unavailable();
    const wanted = this.hashes(files);
    for (const path of new Set([...Object.keys(baseline), ...Object.keys(wanted)])) {
      check();
      await verify(root, path, baseline[path], wanted[path]);
    }
    const paths = [
      ownerPath,
      ...Object.keys(files)
        .filter((path) => path !== ownerPath && path !== manifestPath)
        .sort(),
      manifestPath,
    ];
    for (const path of paths) {
      check();
      if (path === manifestPath) {
        // A partial multi-file update remains pending; only complete intended
        // data files may become visible through the new authoritative manifest.
        for (const [written, hash] of Object.entries(wanted)) {
          if (written !== manifestPath && (await fileHash(root, written)) !== hash)
            throw conflict();
        }
      }
      const actual = await verify(root, path, baseline[path], wanted[path]);
      if (actual !== wanted[path])
        await atomicWrite(root, path, files[path]!, baseline[path], wanted[path]!, check);
    }
  }

  private async inspect(root: string, projectId: string): Promise<void> {
    if (!(await directory(root, false))) return;
    const marker = await fileHash(root, ownerPath, 4096);
    if (marker !== undefined) {
      if (marker !== digest(ownerBytes(projectId))) throw conflict();
      return;
    }
    const entries = await opendir(root);
    try {
      if (await entries.read()) throw conflict();
    } finally {
      await entries.close();
    }
  }
}

function ownerBytes(projectId: string): Uint8Array {
  return new TextEncoder().encode(
    JSON.stringify({ format: 'varynth-folder', version: 1, projectId }, null, 2) + '\n',
  );
}

function safePath(path: string): void {
  try {
    assertSafePath(path);
  } catch {
    throw conflict();
  }
  if (
    path
      .split('/')
      .some(
        (part) =>
          /^(?:\.git|\.hg|\.svn)$/i.test(decodeURIComponent(part)) ||
          /[:]/.test(part) ||
          /[. ]$/.test(part),
      )
  )
    throw conflict();
}

function destination(root: string, path: string): string {
  safePath(path);
  const target = resolve(root, ...path.split('/'));
  if (!target.startsWith(root + sep)) throw conflict();
  return target;
}

/** Every existing ancestor is checked; managed symlinks are never followed. */
async function directory(path: string, create: boolean, managedRoot?: string): Promise<boolean> {
  const absolute = resolve(path);
  let current = parse(absolute).root;
  for (const segment of absolute.slice(current.length).split(sep).filter(Boolean)) {
    current = join(current, segment);
    let metadata;
    try {
      metadata = await lstat(current);
    } catch (error) {
      if (!hasCode(error, 'ENOENT')) throw error;
      if (
        !create ||
        !managedRoot ||
        (current !== managedRoot && !current.startsWith(managedRoot + sep))
      )
        return false;
      try {
        await mkdir(current, { mode: 0o755 });
        await syncDirectory(dirname(current));
      } catch (creation) {
        if (!hasCode(creation, 'EEXIST')) throw creation;
      }
      metadata = await lstat(current);
    }
    if (metadata.isSymbolicLink() || !metadata.isDirectory()) throw conflict();
  }
  return true;
}

async function fileHash(
  root: string,
  path: string,
  limit = IMPORT_LIMITS.fileBytes,
): Promise<string | undefined> {
  const target = destination(root, path);
  if (!(await directory(dirname(target), false))) return undefined;
  let handle;
  try {
    handle = await open(target, constants.O_RDONLY | constants.O_NOFOLLOW | constants.O_NONBLOCK);
  } catch (error) {
    if (hasCode(error, 'ENOENT')) return undefined;
    if (hasCode(error, 'ELOOP')) throw conflict();
    throw error;
  }
  try {
    const metadata = await handle.stat();
    if (!metadata.isFile() || metadata.size > limit) throw conflict();
    const hash = createHash('sha256');
    const buffer = Buffer.alloc(64 * 1024);
    let total = 0;
    for (;;) {
      const { bytesRead } = await handle.read(buffer, 0, buffer.length, null);
      if (!bytesRead) break;
      total += bytesRead;
      if (total > limit) throw conflict();
      hash.update(buffer.subarray(0, bytesRead));
    }
    return hash.digest('hex');
  } finally {
    await handle.close();
  }
}

async function verify(
  root: string,
  path: string,
  previous: string | undefined,
  intended: string | undefined,
): Promise<string | undefined> {
  const actual = await fileHash(root, path);
  if (
    previous !== undefined
      ? actual !== previous && (intended === undefined || actual !== intended)
      : actual !== undefined && actual !== intended
  )
    throw conflict();
  return actual;
}

async function atomicWrite(
  root: string,
  path: string,
  bytes: Uint8Array,
  previous: string | undefined,
  intended: string,
  check: () => void,
): Promise<void> {
  const target = destination(root, path);
  if (!(await directory(dirname(target), true, root))) throw unavailable();
  const temporary = join(dirname(target), `.varynth-write-${randomUUID()}.tmp`);
  const handle = await open(
    temporary,
    constants.O_CREAT | constants.O_EXCL | constants.O_WRONLY | constants.O_NOFOLLOW,
    0o644,
  );
  try {
    try {
      await handle.writeFile(bytes);
      await handle.sync();
    } finally {
      await handle.close();
    }
    check();
    await directory(dirname(target), false);
    await verify(root, path, previous, intended);
    await rename(temporary, target);
    await syncDirectory(dirname(target));
  } finally {
    await rm(temporary, { force: true });
  }
}

function digest(bytes: Uint8Array): string {
  return createHash('sha256').update(bytes).digest('hex');
}
async function syncDirectory(path: string): Promise<void> {
  // Windows cannot open a directory for fsync; NTFS journals the preceding rename itself.
  if (process.platform === 'win32') return;
  const handle = await open(path, constants.O_RDONLY | constants.O_NOFOLLOW);
  try {
    await handle.sync();
  } finally {
    await handle.close();
  }
}
function hasCode(error: unknown, code: string): boolean {
  return !!error && typeof error === 'object' && 'code' in error && error.code === code;
}
function conflict(): ProjectError {
  return new ProjectError(
    'FOLDER_CONFLICT',
    'The managed folder contains external changes, a symlink or files owned by another project. Existing files were preserved.',
    409,
  );
}
function unavailable(): ProjectError {
  return new ProjectError(
    'FOLDER_UNAVAILABLE',
    'The selected repository directory is unavailable. Choose its current location before synchronizing.',
  );
}
