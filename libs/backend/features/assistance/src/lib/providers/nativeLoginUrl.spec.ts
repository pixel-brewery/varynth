import { describe, expect, it } from 'vitest';
import { nativeLoginUrl } from './nativeLoginUrl.js';

describe('nativeLoginUrl', () => {
  it('retains every Claude OAuth host currently accepted by the pinned public driver', () => {
    for (const host of [
      'claude.com',
      'claude.ai',
      'console.anthropic.com',
      'platform.claude.com',
      'platform.anthropic.com',
    ]) {
      const url = `https://${host}/oauth/authorize?state=controlled-test`;
      expect(nativeLoginUrl(url, 'claude-native')).toBe(url);
    }
    expect(nativeLoginUrl('https://auth.openai.com/codex/device', 'codex-native')).toBe(
      'https://auth.openai.com/codex/device',
    );
  });
  it('rejects cross-driver hosts, unrelated paths and credential-bearing or non-HTTPS URLs', () => {
    expect(nativeLoginUrl('https://claude.com/account', 'claude-native')).toBeNull();
    expect(nativeLoginUrl('https://claude.com/oauth/authorize', 'codex-native')).toBeNull();
    expect(nativeLoginUrl('https://auth.openai.com/codex/device', 'claude-native')).toBeNull();
    expect(nativeLoginUrl('https://untrusted.invalid/oauth/authorize', 'claude-native')).toBeNull();
    expect(nativeLoginUrl('https://secret@claude.com/oauth/authorize', 'claude-native')).toBeNull();
    expect(nativeLoginUrl('http://claude.com/oauth/authorize', 'claude-native')).toBeNull();
    expect(nativeLoginUrl('https://claude.com:444/oauth/authorize', 'claude-native')).toBeNull();
  });
});
