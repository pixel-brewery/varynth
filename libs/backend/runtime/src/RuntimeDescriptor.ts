// #region Imports
import { constants } from 'node:fs';
import { open, rm } from 'node:fs/promises';
import { z } from 'zod';
import { LocalRuntimeError } from './LocalRuntimeError.js';
// #endregion

export const DescriptorSchema = z.strictObject({
  version: z.literal(1),
  application: z.literal('varynth'),
  instanceId: z.uuid(),
  pid: z.int().positive(),
  origin: z.string().max(64).refine(isLoopbackOrigin),
  controlToken: z.string().regex(/^[A-Za-z0-9_-]{43}$/),
});

/** Private same-user rendezvous contract. Unknown/stale descriptors are preserved for inspection. */
export type IRuntimeDescriptor = z.output<typeof DescriptorSchema>;

/** Reads only bounded, host-owned regular files and rejects redirects to non-loopback destinations. */
export async function readRuntimeDescriptor(path: string): Promise<IRuntimeDescriptor | undefined> {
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
    ) {
      throw new LocalRuntimeError(
        'RUNTIME_DESCRIPTOR_UNSAFE',
        'The local runtime descriptor is not a private host-owned regular file.',
      );
    }
    const buffer = Buffer.alloc(4097);
    const { bytesRead } = await handle.read(buffer, 0, buffer.length, 0);
    if (bytesRead > 4096)
      throw new LocalRuntimeError(
        'RUNTIME_DESCRIPTOR_UNSAFE',
        'The local runtime descriptor exceeds its size limit.',
      );
    let value: unknown;
    try {
      value = JSON.parse(buffer.subarray(0, bytesRead).toString('utf8'));
    } catch (cause) {
      throw new LocalRuntimeError(
        'RUNTIME_DESCRIPTOR_INVALID',
        'The local runtime descriptor is not valid JSON.',
        cause,
      );
    }
    const result = DescriptorSchema.safeParse(value);
    if (!result.success)
      throw new LocalRuntimeError(
        'RUNTIME_DESCRIPTOR_INVALID',
        'The local runtime descriptor has an unsupported structure.',
      );
    return result.data;
  } finally {
    await handle.close();
  }
}

/** Creates a descriptor exclusively; callers must already own the separate startup claim. */
export async function writeRuntimeDescriptor(
  path: string,
  value: IRuntimeDescriptor,
): Promise<void> {
  const handle = await open(path, 'wx', 0o600);
  try {
    await handle.writeFile(JSON.stringify(value));
    await handle.sync();
  } finally {
    await handle.close();
  }
}

/** Removes only this runtime's descriptor after all owned resources have closed. */
export async function removeRuntimeDescriptor(path: string, instanceId: string): Promise<void> {
  const descriptor = await readRuntimeDescriptor(path);
  if (descriptor?.instanceId !== instanceId) {
    throw new LocalRuntimeError(
      'RUNTIME_DESCRIPTOR_CHANGED',
      'The runtime descriptor changed; its state was preserved.',
    );
  }
  await rm(path);
}

function isLoopbackOrigin(value: string): boolean {
  try {
    const url = new URL(value);
    return (
      url.protocol === 'http:' &&
      url.hostname === '127.0.0.1' &&
      url.origin === value &&
      !url.username &&
      !url.password
    );
  } catch {
    return false;
  }
}

function hasCode(error: unknown, code: string): boolean {
  return error !== null && typeof error === 'object' && 'code' in error && error.code === code;
}
