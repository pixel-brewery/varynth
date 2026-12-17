import { randomUUID } from 'node:crypto';
import { access, mkdir, readFile, readdir, rm, stat, symlink, writeFile } from 'node:fs/promises';
import { join, resolve } from 'node:path';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { ProjectFolderFiles } from './ProjectFolderFiles.js';

const text = (value: string) => new TextEncoder().encode(value);

describe('ProjectFolderFiles', () => {
  let parent: string;
  let projectId: string;
  let files: ProjectFolderFiles;

  beforeEach(async () => {
    parent = resolve('.codex-work', 'folder-file-tests', randomUUID());
    await mkdir(parent, { recursive: true });
    projectId = randomUUID();
    files = new ProjectFolderFiles();
  });
  afterEach(async () => {
    await rm(parent, { recursive: true, force: true });
  });

  it('resolves an empty managed destination without creating it and writes non-executable files', async () => {
    const root = await files.target(parent, projectId);
    await expect(access(root)).rejects.toThrow();
    const entries = files.entries(projectId, {
      'tokens/base.json': text('{"value":8}'),
      'varynth.project.json': text('{"revision":1}'),
    });

    await files.write(root, projectId, {}, entries, () => undefined);

    expect(await readFile(join(root, 'tokens/base.json'), 'utf8')).toBe('{"value":8}');
    expect(await readFile(join(root, 'varynth.project.json'), 'utf8')).toBe('{"revision":1}');
    expect((await stat(join(root, 'tokens/base.json'))).mode & 0o111).toBe(0);
    expect(await readFile(join(root, 'VARYNTH-README.md'), 'utf8')).toContain(
      'Editing these projected files does not edit Varynth.',
    );
  });

  it('rejects foreign nonempty folders and version-control internals without adopting or changing them', async () => {
    const root = join(parent, 'design-system');
    await mkdir(root);
    await writeFile(join(root, 'foreign.txt'), 'Keep this file.');

    await expect(files.target(parent, projectId)).rejects.toMatchObject({
      code: 'FOLDER_CONFLICT',
    });
    await expect(files.target(join(parent, '.git'), projectId)).rejects.toMatchObject({
      code: 'FOLDER_UNAVAILABLE',
    });

    expect(await readdir(root)).toEqual(['foreign.txt']);
    expect(await readFile(join(root, 'foreign.txt'), 'utf8')).toBe('Keep this file.');
  });

  it('preserves an externally modified managed file and does not advance the manifest', async () => {
    const root = await files.target(parent, projectId);
    const before = files.entries(projectId, {
      'tokens/base.json': text('before'),
      'varynth.project.json': text('manifest-before'),
    });
    await files.write(root, projectId, {}, before, () => undefined);
    await writeFile(join(root, 'tokens/base.json'), 'External change');
    const after = files.entries(projectId, {
      'tokens/base.json': text('after'),
      'varynth.project.json': text('manifest-after'),
    });

    await expect(
      files.write(root, projectId, files.hashes(before), after, () => undefined),
    ).rejects.toMatchObject({ code: 'FOLDER_CONFLICT' });

    expect(await readFile(join(root, 'tokens/base.json'), 'utf8')).toBe('External change');
    expect(await readFile(join(root, 'varynth.project.json'), 'utf8')).toBe('manifest-before');
  });

  it('recovers partial intended bytes while preserving the old manifest and unknown files until completion', async () => {
    const root = await files.target(parent, projectId);
    const before = files.entries(projectId, {
      'tokens/base.json': text('before'),
      'preserved/original/old.bin': text('old'),
      'varynth.project.json': text('manifest-before'),
    });
    await files.write(root, projectId, {}, before, () => undefined);
    await writeFile(join(root, 'unmanaged.txt'), 'Unmanaged');
    const after = files.entries(projectId, {
      'tokens/base.json': text('after'),
      'preserved/original/new.bin': text('new'),
      'varynth.project.json': text('manifest-after'),
    });
    // This is the durable state left after a crash between data-file replacement and manifest replacement.
    await writeFile(join(root, 'tokens/base.json'), 'after');

    await files.write(root, projectId, files.hashes(before), after, () => undefined);

    expect(await readFile(join(root, 'varynth.project.json'), 'utf8')).toBe('manifest-after');
    expect(await readFile(join(root, 'preserved/original/old.bin'), 'utf8')).toBe('old');
    expect(await readFile(join(root, 'unmanaged.txt'), 'utf8')).toBe('Unmanaged');
    expect((await readdir(root)).some((path) => path.startsWith('.varynth-write-'))).toBe(false);
  });

  it('rejects root and nested symlinks without writing through them', async () => {
    const outside = join(parent, 'outside');
    await mkdir(outside);
    await symlink(outside, join(parent, 'design-system'), 'dir');
    await expect(files.target(parent, projectId)).rejects.toMatchObject({
      code: 'FOLDER_CONFLICT',
    });
    await rm(join(parent, 'design-system'));
    const root = await files.target(parent, projectId);
    const before = files.entries(projectId, { 'varynth.project.json': text('before') });
    await files.write(root, projectId, {}, before, () => undefined);
    await symlink(outside, join(root, 'tokens'), 'dir');
    const after = files.entries(projectId, {
      'tokens/base.json': text('after'),
      'varynth.project.json': text('after'),
    });

    await expect(
      files.write(root, projectId, files.hashes(before), after, () => undefined),
    ).rejects.toMatchObject({ code: 'FOLDER_CONFLICT' });

    expect(await readdir(outside)).toEqual([]);
    expect(await readFile(join(root, 'varynth.project.json'), 'utf8')).toBe('before');
  });

  it('does not recreate a repository parent that disappeared after binding', async () => {
    const repository = join(parent, 'repository');
    await mkdir(repository);
    const root = await files.target(repository, projectId);
    await rm(repository, { recursive: true });

    await expect(
      files.write(
        root,
        projectId,
        {},
        files.entries(projectId, { 'varynth.project.json': text('after') }),
        () => undefined,
      ),
    ).rejects.toMatchObject({ code: 'FOLDER_UNAVAILABLE' });

    await expect(access(repository)).rejects.toThrow();
  });

  it('rejects filesystem-colliding and reserved projected paths before writing', () => {
    expect(() =>
      files.entries(projectId, { 'Tokens/a.json': text('one'), 'tokens/A.json': text('two') }),
    ).toThrowError(expect.objectContaining({ code: 'FOLDER_CONFLICT' }));
    expect(() =>
      files.entries(projectId, { tokens: text('one'), 'tokens/a.json': text('two') }),
    ).toThrowError(expect.objectContaining({ code: 'FOLDER_CONFLICT' }));
    expect(() => files.entries(projectId, { '.git/config': text('untrusted') })).toThrowError(
      expect.objectContaining({ code: 'FOLDER_CONFLICT' }),
    );
  });
});
