import { z } from 'zod';

const claudeHosts = new Set([
  'claude.com',
  'claude.ai',
  'console.anthropic.com',
  'platform.claude.com',
  'platform.anthropic.com',
]);
const authState = z.object({
  data: z.object({
    operationId: z.uuid(),
    state: z.string(),
    expiresAt: z.number(),
    interaction: z.object({ url: z.string().nullable() }).nullable(),
  }),
});

/** Mirrors the installed native drivers' official destinations, with no arbitrary scheme/host fallback. */
export function allowedNativeAuthUrl(value: unknown): string | undefined {
  if (typeof value !== 'string' || value.length > 8192) return undefined;
  try {
    const url = new URL(value);
    if (
      url.protocol !== 'https:' ||
      url.username ||
      url.password ||
      (url.port && url.port !== '443')
    )
      return undefined;
    const oauth = url.pathname === '/oauth/authorize' || url.pathname === '/oauth/authorize/';
    const codexDevice = [
      '/device',
      '/device/',
      '/codex/device',
      '/codex/device/',
      '/oauth/device',
      '/oauth/device/',
    ].includes(url.pathname);
    return (claudeHosts.has(url.hostname) && oauth) ||
      (url.hostname === 'auth.openai.com' && (oauth || codexDevice))
      ? url.href
      : undefined;
  } catch {
    return undefined;
  }
}

/** A marked click must still match the currently waiting, unexpired backend-owned interaction. */
export function isCurrentNativeAuthLink(
  value: unknown,
  operationId: string,
  destination: string,
  now = Date.now(),
): boolean {
  const parsed = authState.safeParse(value);
  if (!parsed.success) return false;
  const state = parsed.data.data;
  return (
    state.operationId === operationId &&
    state.state === 'waiting' &&
    state.expiresAt > now &&
    allowedNativeAuthUrl(state.interaction?.url) === destination
  );
}
