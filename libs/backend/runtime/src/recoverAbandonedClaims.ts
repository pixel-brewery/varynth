// #region Imports
import { databaseClaimPath } from '@varynth/backend-database';
import { constants } from 'node:fs';
import { open, rm } from 'node:fs/promises';
import { join } from 'node:path';
import { z } from 'zod';
import { LocalRuntimeError } from './LocalRuntimeError.js';
import { DescriptorSchema } from './RuntimeDescriptor.js';
// #endregion

const StartupClaimSchema = z.strictObject({
  application: z.literal('varynth'),
  version: z.literal(1),
  pid: z.int().positive(),
  instanceId: z.uuid(),
});
const DatabaseClaimSchema = z.strictObject({
  version: z.literal(1),
  pid: z.int().positive(),
  owner: z.uuid(),
});

interface IRecordedClaim {
  readonly path: string;
  readonly content: string;
  readonly pid: number;
}

/**
 * Clears the database claim, startup claim and descriptor once every recorded owner has exited.
 *
 * Recovery happens only when each present file is a recognized private claim whose process no
 * longer exists on this host. A running, inaccessible or reused process identifier, an unknown
 * file or a claim that changes while it is removed preserves everything. Database contents are
 * never touched.
 *
 * @param directory - The canonical runtime data directory.
 * @returns Whether abandoned claims were found and removed.
 * @throws LocalRuntimeError when a claim changed during removal; the remaining claims are preserved.
 */
export async function recoverAbandonedClaims(directory: string): Promise<boolean> {
  let claims: IRecordedClaim[];
  try {
    claims = (
      await Promise.all([
        readClaim(databaseClaimPath(join(directory, 'database')), DatabaseClaimSchema),
        readClaim(join(directory, '.runtime.lock'), StartupClaimSchema),
        readClaim(join(directory, 'runtime.json'), DescriptorSchema),
      ])
    ).filter((claim) => claim !== undefined);
  } catch {
    return false;
  }
  if (!claims.length || claims.some(({ pid }) => isRunning(pid))) return false;
  // Remove the engine claim first; the startup claim and descriptor keep admission closed until last.
  for (const claim of claims) {
    const current = await readClaim(claim.path, z.unknown()).catch(() => undefined);
    if (current?.content !== claim.content)
      throw new LocalRuntimeError(
        'RUNTIME_CLAIM_CHANGED',
        'A recorded runtime claim changed during recovery; the remaining state was preserved.',
      );
    await rm(claim.path);
  }
  return true;
}

async function readClaim(
  path: string,
  schema: z.ZodType<unknown>,
): Promise<IRecordedClaim | undefined> {
  let handle: Awaited<ReturnType<typeof open>>;
  try {
    handle = await open(path, constants.O_RDONLY | constants.O_NOFOLLOW | constants.O_NONBLOCK);
  } catch (error) {
    if (hasCode(error, 'ENOENT')) return undefined;
    throw error;
  }
  try {
    const metadata = await handle.stat();
    if (
      !metadata.isFile() ||
      metadata.size > 4096 ||
      (process.platform !== 'win32' &&
        ((metadata.mode & 0o077) !== 0 || metadata.uid !== process.getuid?.()))
    )
      throw new Error('The claim is not a private host-owned regular file.');
    const buffer = Buffer.alloc(4097);
    const { bytesRead } = await handle.read(buffer, 0, buffer.length, 0);
    if (bytesRead > 4096) throw new Error('The claim exceeds its size limit.');
    const content = buffer.subarray(0, bytesRead).toString('utf8');
    const value: unknown = JSON.parse(content);
    schema.parse(value);
    const pid = z.object({ pid: z.int().positive() }).safeParse(value);
    return { path, content, pid: pid.success ? pid.data.pid : 0 };
  } finally {
    await handle.close();
  }
}

/** Errs toward running: this process, an inaccessible process and any unexpected answer all count. */
function isRunning(pid: number): boolean {
  if (pid <= 0 || pid === process.pid) return true;
  try {
    process.kill(pid, 0);
    return true;
  } catch (error) {
    return !hasCode(error, 'ESRCH');
  }
}

function hasCode(error: unknown, code: string): boolean {
  return error !== null && typeof error === 'object' && 'code' in error && error.code === code;
}
