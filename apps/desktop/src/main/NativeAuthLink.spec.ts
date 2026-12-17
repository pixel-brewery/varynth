import { describe, expect, it } from 'vitest';
import { allowedNativeAuthUrl, isCurrentNativeAuthLink } from './NativeAuthLink.js';

describe('NativeAuthLink', () => {
  const operationId = '82cb3c77-448c-4473-a87d-d528a0748a03';
  const destination = 'https://auth.openai.com/codex/device';
  it('allows only official HTTPS native driver routes without URL credentials or foreign ports', () => {
    expect(allowedNativeAuthUrl(destination)).toBe(destination);
    expect(allowedNativeAuthUrl('https://claude.ai/oauth/authorize?state=fake')).toBe(
      'https://claude.ai/oauth/authorize?state=fake',
    );
    for (const value of [
      'https://auth.openai.com.foreign.invalid/codex/device',
      'http://auth.openai.com/codex/device',
      'https://secret@claude.ai/oauth/authorize',
      'https://claude.ai:444/oauth/authorize',
      'https://claude.ai/unrelated',
      'https://chatgpt.com/',
      'file:///private',
    ])
      expect(allowedNativeAuthUrl(value)).toBeUndefined();
  });
  it('requires the exact live interaction rather than opening a caller-supplied provider URL', () => {
    const data = {
      operationId,
      state: 'waiting',
      expiresAt: 20,
      interaction: { url: destination },
    };
    expect(isCurrentNativeAuthLink({ data }, operationId, destination, 10)).toBe(true);
    expect(
      isCurrentNativeAuthLink(
        { data: { ...data, state: 'cancelled' } },
        operationId,
        destination,
        10,
      ),
    ).toBe(false);
    expect(isCurrentNativeAuthLink({ data }, operationId, destination, 30)).toBe(false);
    expect(
      isCurrentNativeAuthLink({ data }, operationId, 'https://claude.ai/oauth/authorize', 10),
    ).toBe(false);
  });
});
