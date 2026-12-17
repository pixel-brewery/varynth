import { readFile } from 'node:fs/promises';
import { join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { generate } from '@pixel-brewery/quivra';
import { API_FEATURES } from './ApiFeatures.ts';

const workspace = fileURLToPath(new URL('../../', import.meta.url));
const profile = fileURLToPath(new URL('./templates/profile.json', import.meta.url));

/**
 * Generates each feature client from the captured contract in an artifact tree.
 *
 * @param {string} output Root containing docs/api and receiving generated clients.
 */
export async function generateApiClients(output = workspace) {
  for (const feature of API_FEATURES) {
    const specification = join(output, 'docs', 'api', `${feature}.openapi.json`);
    const contract = JSON.parse(await readFile(specification, 'utf8'));
    if (
      !contract.paths ||
      !Object.keys(contract.paths).some((path) => path.startsWith('/api/' + feature))
    ) {
      throw new Error(`No ${feature} operations in the generated backend contract.`);
    }
    await generate({
      spec: specification,
      profile,
      out: join(output, 'libs/frontend/features', feature, 'src/api'),
    });
    console.log(`${feature}: clients generated from the backend OpenAPI document.`);
  }
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  await generateApiClients();
}
