import assert from 'node:assert/strict';
import { cp, mkdir, mkdtemp, readFile, rm, writeFile } from 'node:fs/promises';
import { dirname, join } from 'node:path';
import { test } from 'node:test';
import { fileURLToPath } from 'node:url';
import { API_FEATURES } from './ApiFeatures.ts';
import { checkApiArtifacts } from './checkApiArtifacts.mjs';

test('accepts complete matching contracts and clients', async (context) => {
  const { generated, maintained } = await createFixture(context);

  assert.equal(await checkApiArtifacts(generated, maintained), 10);
});

test('reports document and client drift while preserving the maintained tree', async (context) => {
  const { generated, maintained } = await createFixture(context);
  const missing = 'libs/frontend/features/projects/src/api/services/Client.ts';
  const manifest = 'libs/frontend/features/assistance/src/api/.quivra-manifest.json';
  const stale = 'libs/frontend/features/plugins/src/api/services/LegacyClient.ts';
  await writeFile(join(maintained, 'docs/api/openapi.json'), '{"version":"old"}');
  await writeFile(join(maintained, 'docs/api/plugins.openapi.json'), '{"paths":{}}');
  await rm(join(maintained, missing));
  await writeFile(join(maintained, manifest), '{"version":1,"files":{}}');
  await writeFile(join(maintained, stale), 'export class LegacyClient {}');

  await assert.rejects(checkApiArtifacts(generated, maintained), (error) => {
    assert.ok(error.message.includes('changed: docs/api/openapi.json'));
    assert.ok(error.message.includes('changed: docs/api/plugins.openapi.json'));
    assert.ok(error.message.includes(`missing: ${missing}`));
    assert.ok(error.message.includes(`changed: ${manifest}`));
    assert.ok(error.message.includes(`unexpected: ${stale}`));
    return true;
  });

  assert.equal(
    await readFile(join(maintained, 'docs/api/openapi.json'), 'utf8'),
    '{"version":"old"}',
  );
  assert.equal(await readFile(join(maintained, manifest), 'utf8'), '{"version":1,"files":{}}');
  assert.equal(await readFile(join(maintained, stale), 'utf8'), 'export class LegacyClient {}');
  await assert.rejects(readFile(join(maintained, missing)), { code: 'ENOENT' });
});

test('rejects incomplete generation even when the maintained feature document exists', async (context) => {
  const { generated, maintained } = await createFixture(context);
  await rm(join(generated, 'docs/api/projects.openapi.json'));

  await assert.rejects(
    checkApiArtifacts(generated, maintained),
    /Generation did not produce docs\/api\/projects\.openapi\.json/,
  );
});

async function createFixture(context) {
  const scratch = fileURLToPath(new URL('../../.codex-work/', import.meta.url));
  await mkdir(scratch, { recursive: true });
  const directory = await mkdtemp(join(scratch, 'contract-check-test-'));
  context.after(() => rm(directory, { recursive: true, force: true }));
  const generated = join(directory, 'generated');
  const maintained = join(directory, 'maintained');
  const files = new Map([['docs/api/openapi.json', '{"paths":{"/api/projects":{}}}']]);
  for (const feature of API_FEATURES) {
    const clientDirectory = `libs/frontend/features/${feature}/src/api`;
    files.set(`docs/api/${feature}.openapi.json`, `{"paths":{"/api/${feature}":{}}}`);
    files.set(
      `${clientDirectory}/.quivra-manifest.json`,
      '{"version":1,"files":{"services/Client.ts":"digest"}}',
    );
    files.set(`${clientDirectory}/services/Client.ts`, 'export class Client {}');
  }
  for (const [path, content] of files) {
    const file = join(generated, path);
    await mkdir(dirname(file), { recursive: true });
    await writeFile(file, content);
  }
  await cp(generated, maintained, { recursive: true });
  await writeFile(join(generated, 'libs/frontend/features/projects/src/api/.quivra.lock'), '');
  return { generated, maintained };
}
