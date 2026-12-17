import { isAbsolute, join } from 'node:path';
import { readRuntimeDescriptor } from '../RuntimeDescriptor.js';
import { LocalRuntimeError } from '../LocalRuntimeError.js';

/** Submit only a native-selected destination to the authenticated existing runtime. */
export async function bindProjectFolder(
  origin: string,
  dataDirectory: string,
  projectId: string,
  expectedRevision: number,
  parentDirectory: string,
): Promise<void> {
  if (
    !isAbsolute(dataDirectory) ||
    !isAbsolute(parentDirectory) ||
    parentDirectory.length > 4096 ||
    parentDirectory.includes('\0') ||
    !/^[a-f\d-]{36}$/i.test(projectId) ||
    !Number.isSafeInteger(expectedRevision) ||
    expectedRevision < 1
  ) {
    throw new LocalRuntimeError(
      'FOLDER_UNAVAILABLE',
      'The native project-folder intent is invalid.',
    );
  }
  const descriptor = await readRuntimeDescriptor(join(dataDirectory, 'runtime.json'));
  if (!descriptor || descriptor.origin !== origin)
    throw new LocalRuntimeError('FOLDER_UNAVAILABLE', 'The native runtime identity changed.');
  const response = await fetch(`${descriptor.origin}/api/native/project-folders/${projectId}`, {
    method: 'PUT',
    redirect: 'error',
    signal: AbortSignal.timeout(60_000),
    headers: { 'X-Varynth-Host': descriptor.controlToken, 'Content-Type': 'application/json' },
    body: JSON.stringify({ parentDirectory, expectedRevision }),
  });
  if (response.ok) {
    await response.body?.cancel();
    return;
  }
  let code = 'FOLDER_UNAVAILABLE';
  const reader = response.body?.getReader();
  if (reader) {
    const chunks: Uint8Array[] = [];
    let size = 0;
    try {
      for (;;) {
        const next = await reader.read();
        if (next.done) break;
        size += next.value.byteLength;
        if (size > 16_384) break;
        chunks.push(next.value);
      }
      if (size <= 16_384) {
        const problem: unknown = JSON.parse(Buffer.concat(chunks).toString('utf8'));
        if (
          problem &&
          typeof problem === 'object' &&
          'code' in problem &&
          typeof problem.code === 'string' &&
          [
            'FOLDER_CONFLICT',
            'FOLDER_UNAVAILABLE',
            'FOLDER_LIMIT',
            'REVISION_CONFLICT',
            'PROJECT_ARCHIVED',
            'PROJECT_NOT_FOUND',
          ].includes(problem.code)
        )
          code = problem.code;
      }
    } catch {
      /* Preserve the bounded safe fallback, never a private provider/body detail. */
    } finally {
      await reader.cancel().catch(() => undefined);
    }
  }
  throw new LocalRuntimeError(
    code,
    'The native project-folder operation could not complete. Existing files were preserved.',
  );
}
