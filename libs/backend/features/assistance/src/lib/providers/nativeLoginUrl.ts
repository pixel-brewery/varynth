import type { NativeConnectionId } from '../models/entities/NativeConnectionId.js';

/** Mirrors the pinned Synapse 0.0.6 driver host/path policy without exposing other provider URLs. */
export function nativeLoginUrl(
  value: string | undefined,
  connectionId: NativeConnectionId,
): string | null {
  if (!value) return null;
  try {
    const url = new URL(value);
    if (
      url.protocol !== 'https:' ||
      url.username ||
      url.password ||
      (url.port && url.port !== '443')
    )
      return null;
    const allowed =
      connectionId === 'codex-native'
        ? url.hostname === 'auth.openai.com' &&
          (url.pathname.startsWith('/oauth/authorize') || url.pathname.includes('/device'))
        : [
            'claude.com',
            'claude.ai',
            'console.anthropic.com',
            'platform.claude.com',
            'platform.anthropic.com',
          ].includes(url.hostname) && /\/oauth\/authorize/u.test(url.pathname);
    return allowed ? url.href : null;
  } catch {
    return null;
  }
}
