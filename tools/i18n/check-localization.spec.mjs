import assert from 'node:assert/strict';
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { test } from 'node:test';
import { checkLocalization } from './check-localization.mjs';

const scratch = fileURLToPath(new URL('../../.codex-work/', import.meta.url));

function fixture(context) {
  mkdirSync(scratch, { recursive: true });
  const root = mkdtempSync(join(scratch, 'i18n-'));
  context.after(() => rmSync(root, { recursive: true, force: true }));
  const write = (file, contents) => {
    const path = join(root, file);
    mkdirSync(dirname(path), { recursive: true });
    writeFileSync(path, contents);
  };
  write('libs/frontend/locale/de.ts', "export const copy = { save: 'Speichern' } as const;");
  write('apps/desktop/src/loc.ts', "export const nativeCopy = { title: 'Varynth' } as const;");
  write(
    'apps/figma-plugin/src/loc.de.ts',
    "export const transferCopy = { export: 'Exportieren' } as const;",
  );
  return { root, write };
}

test('discovers each runtime surface and accepts nested catalog data', (context) => {
  // arrange
  const { root, write } = fixture(context);
  write(
    'libs/frontend/locale/guides.de.ts',
    `
    import type { IGuide } from '../IGuide';
    export const guides: readonly IGuide[] = [{ title: 'Import', steps: ['Datei wählen'], links: [] }];
  `,
  );

  // act
  const result = checkLocalization('analyze', root);

  // assert
  assert.deepEqual(result.errors, []);
  assert.equal(result.counts.catalogs, 4);
  assert.equal(result.counts.strings, 5);
});

test('reports absent surfaces, invalid catalog values and TypeScript syntax errors', (context) => {
  // arrange
  const { root, write } = fixture(context);
  rmSync(join(root, 'apps/desktop/src/loc.ts'));
  write('libs/frontend/locale/de.ts', "export const copy = { save: () => 'Speichern' };");
  write('apps/figma-plugin/src/loc.de.ts', 'export const transferCopy = { export: };');

  // act
  const result = checkLocalization('analyze', root);

  // assert
  assert.equal(result.errors.length, 3);
  assert.ok(result.errors.some((error) => error.includes('Desktop: no German locale catalog')));
  assert.ok(
    result.errors.some((error) => error.includes('Expected a string, array or object literal')),
  );
  assert.ok(result.errors.some((error) => error.includes('Expression expected')));
});

test('lints decoded duplicate keys and blank copy inside nested catalog entries', (context) => {
  // arrange
  const { root, write } = fixture(context);
  write(
    'libs/frontend/locale/de.ts',
    `
    export const copy = { cards: [{ title: 'Erste', 'title': 'Zweite', hint: '  ' }] } as const;
  `,
  );

  // act
  const result = checkLocalization('lint', root);

  // assert
  assert.equal(result.errors.length, 2);
  assert.ok(result.errors.some((error) => error.includes('Duplicate locale key "title"')));
  assert.ok(result.errors.some((error) => error.includes('Empty locale value')));
});

test('checks static Angular and TypeScript references against their own catalog', (context) => {
  // arrange
  const { root, write } = fixture(context);
  write(
    'libs/frontend/locale/other.de.ts',
    "export const other = { otherOnly: 'Andere' } as const;",
  );
  write(
    'libs/frontend/Presenter.ts',
    `
    import { copy } from './locale/de';
    export class Presenter { public get loc() { return copy; } }
  `,
  );
  write(
    'libs/frontend/View.ts',
    `
    import { Presenter } from './Presenter';
    @Component({templateUrl: './View.html'})
    export class ExampleView extends View<Presenter> {}
  `,
  );
  write(
    'libs/frontend/View.html',
    `
    <!-- {{ presenter.loc.comment }} -->
    @if (presenter.loc.otherOnly) {
      <button [title]="presenter.loc['save']">{{ presenter.loc[key] }}</button>
    }
    @switch (choice) {
      @default { {{ presenter.loc.save }} }
    }
  `,
  );
  write(
    'apps/desktop/src/main.ts',
    `
    import { nativeCopy as labels } from './loc.js';
    const known = labels.title;
    const missing = labels['typo'];
    function local(labels: { localKey: string }) { return labels.localKey; }
  `,
  );

  // act
  const result = checkLocalization('references', root);

  // assert
  assert.equal(result.counts.references, 5);
  assert.equal(result.counts.dynamic, 1);
  assert.equal(result.errors.length, 2);
  assert.match(result.errors[0], /main\.ts:\d+:\d+ Unknown locale key "typo"/);
  assert.match(result.errors[1], /View\.html:\d+:\d+ Unknown locale key "otherOnly"/);
});

test('fails when a source import still refers to a removed catalog', (context) => {
  // arrange
  const { root, write } = fixture(context);
  write(
    'apps/figma-plugin/src/main.ts',
    "import { removedCopy } from './removed.de'; removedCopy.label;",
  );

  // act
  const result = checkLocalization('references', root);

  // assert
  assert.equal(result.errors.length, 1);
  assert.match(result.errors[0], /Cannot resolve locale catalog import "\.\/removed\.de"/);
});
