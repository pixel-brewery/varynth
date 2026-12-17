// #region Imports

import { execFileSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { strict as assert } from 'node:assert';
import { afterEach, beforeEach, describe, it } from 'node:test';
import { ClassifyCiChanges } from './ClassifyCiChanges.mjs';

// #endregion

let root;
let base;

function git(...args) {
  return execFileSync('git', args, { cwd: root, encoding: 'utf8' }).trim();
}

function write(path, value = 'Updated documentation.\n') {
  mkdirSync(dirname(join(root, path)), { recursive: true });
  writeFileSync(join(root, path), value);
}

function commit() {
  git('add', '--all');
  git(
    '-c',
    'user.name=CI test',
    '-c',
    'user.email=ci-test@example.invalid',
    '-c',
    'commit.gpgsign=false',
    'commit',
    '--quiet',
    '-m',
    'Fixture change',
  );
  return git('rev-parse', 'HEAD');
}

function classify(head, from = base) {
  return ClassifyCiChanges(
    { eventName: 'push', event: { before: from, after: head } },
    { cwd: root },
  );
}

beforeEach(() => {
  root = mkdtempSync(join(tmpdir(), 'varynth-ci-scope-'));
  git('init', '--quiet');
  write('README.md', '# Example\n');
  write('docs/guide.md', '# Guide\n');
  write('libs/example/src/entry.ts', 'export const example = true;\n');
  base = commit();
});

afterEach(() => rmSync(root, { recursive: true, force: true }));

describe('documentation-only CI classification', () => {
  for (const path of [
    'README.md',
    'CONTRIBUTING.md',
    'SECURITY.md',
    'docs/guide.md',
    'docs/screen.png',
    '.github/assets/hero.webp',
    'libs/example/README.md',
    'LICENSE',
  ]) {
    it(`skips heavy verification for documentation path ${path}`, () => {
      write(path);
      const result = classify(commit());

      assert.equal(result.documentationOnly, true);
      assert.equal(result.documentationChanged, path.startsWith('docs/'));
    });
  }

  for (const path of [
    'libs/example/src/entry.ts',
    'docs/config.json',
    '.github/workflows/ci.yml',
    '.github/assets/notes.md',
    '.agents/skills/example/SKILL.md',
    'AGENTS.md',
    'CLAUDE.md',
    'DESIGN.md',
    'COMPONENTS.md',
    'DESIGN-SYSTEM.md',
    'design-system/README.md',
    'site/index.html',
    'apps/desktop/assets/icons/varynth.png',
  ]) {
    it(`keeps full verification for executable, operational, generated or unknown path ${path}`, () => {
      write(path);

      assert.equal(classify(commit()).documentationOnly, false);
    });
  }

  it('includes all commits in a multi-commit push', () => {
    write('libs/example/src/entry.ts', 'export const example = false;\n');
    commit();
    write('README.md');
    const head = commit();

    assert.equal(classify(head).documentationOnly, false);
  });

  it('compares a pull request against its merge base rather than unrelated target changes', () => {
    git('checkout', '--quiet', '-b', 'feature');
    write('docs/guide.md');
    const head = commit();
    git('checkout', '--quiet', '-');
    write('libs/example/src/entry.ts', 'export const example = false;\n');
    const target = commit();

    const result = ClassifyCiChanges(
      {
        eventName: 'pull_request',
        event: { pull_request: { base: { sha: target }, head: { sha: head } } },
      },
      { cwd: root },
    );

    assert.equal(result.documentationOnly, true);
    assert.equal(result.documentationChanged, true);
  });

  it('requires full verification for manual and unknown events', () => {
    const result = ClassifyCiChanges({ eventName: 'workflow_dispatch', event: {} }, { cwd: root });

    assert.equal(result.documentationOnly, false);
  });

  it('requires full verification for an initial push', () => {
    write('README.md');
    const head = commit();

    assert.equal(classify(head, '0'.repeat(40)).documentationOnly, false);
  });

  it('requires full verification for an empty diff', () => {
    assert.equal(classify(base).documentationOnly, false);
  });
});
