import { compileBackend } from '../backend/compile.mjs';
import { mkdir, mkdtemp, rm } from 'node:fs/promises';
import { join } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { checkApiArtifacts } from './checkApiArtifacts.mjs';
import { generateApiClients } from './generate.mjs';

const workspace = fileURLToPath(new URL('../../', import.meta.url));
const options = process.argv.slice(2);
const checking = options.length === 1 && options[0] === '--check';
if (options.length && !checking) throw new Error('Supported option: --check.');

const scratch = join(workspace, '.codex-work', 'contracts');
await mkdir(scratch, { recursive: true, mode: 0o700 });
const directory = await mkdtemp(join(scratch, checking ? 'check-' : 'capture-'));
try {
  const outfile = join(directory, 'capture.mjs');
  await compileBackend({ entry: join(workspace, 'tools/contracts/capture.ts'), outfile });
  const { captureApiDocuments } = await import(pathToFileURL(outfile).href);
  const output = checking ? join(directory, 'artifacts') : workspace;
  await captureApiDocuments(workspace, output);
  if (checking) {
    await generateApiClients(output);
    const count = await checkApiArtifacts(output, workspace);
    console.log(`API drift check passed for ${count} artifacts.`);
  }
} finally {
  await rm(directory, { recursive: true, force: true });
}
