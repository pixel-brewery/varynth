import { describe, expect, it } from 'vitest';
import {
  allowedExternalUrl,
  allowedImportGuideUrl,
  isRuntimeDownload,
  isRuntimeUrl,
} from './NavigationPolicy.js';

describe('NavigationPolicy', () => {
  const origin = 'http://127.0.0.1:4180';
  it('keeps navigation and downloads within the exact authenticated origin', () => {
    expect(isRuntimeUrl(`${origin}/projects/fixture`, origin)).toBe(true);
    for (const value of [
      'https://foreign.invalid',
      'http://localhost:4180',
      'http://127.0.0.1:4181',
      'file:///private/data',
      'javascript:alert(1)',
      'http://user:secret@127.0.0.1:4180',
    ])
      expect(isRuntimeUrl(value, origin)).toBe(false);
    expect(isRuntimeDownload(`blob:${origin}/fixture`, origin)).toBe(true);
    expect(isRuntimeDownload('blob:https://foreign.invalid/fixture', origin)).toBe(false);
  });
  it('allows only the intended HTTPS Mosaik destination in the OS browser', () => {
    expect(allowedExternalUrl('https://beta.mosaik.breadstone.de/components')).toBe(
      'https://beta.mosaik.breadstone.de/components',
    );
    for (const value of [
      'https://beta.mosaik.breadstone.de.foreign.invalid',
      'http://beta.mosaik.breadstone.de',
      'https://secret@beta.mosaik.breadstone.de',
      'file:///private',
      'mailto:somebody@example.invalid',
      null,
    ])
      expect(allowedExternalUrl(value)).toBeUndefined();
  });
  it('allows only the three fixed import guides without sibling paths or redirect arguments', () => {
    const guides = [
      'https://support.claude.com/en/articles/14604416-get-started-with-claude-design',
      'https://support.claude.com/en/articles/17440474-move-from-standalone-claude-design-to-claude',
      'https://documentation.tokens.studio/guides/migrating-from-tokens-studio-for-figma-plugin-to-the-tokens-studio-platform',
    ];
    for (const url of guides) expect(allowedImportGuideUrl(url)).toBe(url);
    for (const url of [
      `${guides[0]}/sibling`,
      `${guides[0]}?redirect=https://foreign.invalid`,
      `${guides[0]}#other`,
      'https://support.claude.com/en/articles/another-page',
      'https://documentation.tokens.studio/guides/another-page',
      guides[0]!.replace('https:', 'http:'),
      guides[0]!.replace('support.claude.com', 'support.claude.com.foreign.invalid'),
      guides[0]!.replace('https://', 'https://user:secret@'),
      'https://foreign.invalid',
      null,
    ])
      expect(allowedImportGuideUrl(url)).toBeUndefined();
  });
});
