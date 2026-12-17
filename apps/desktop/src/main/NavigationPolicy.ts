/** Allows only the already authenticated runtime origin, without URL credentials or foreign schemes. */
export function isRuntimeUrl(value: string, origin: string): boolean {
  try {
    const url = new URL(value);
    return url.protocol === 'http:' && url.origin === origin && !url.username && !url.password;
  } catch {
    return false;
  }
}

/** The Mosaik component destination opens in the OS browser after a trusted renderer click. */
export function allowedExternalUrl(value: unknown): string | undefined {
  if (typeof value !== 'string' || value.length > 2048) return undefined;
  try {
    const url = new URL(value);
    return url.origin === 'https://beta.mosaik.breadstone.de' && !url.username && !url.password
      ? url.href
      : undefined;
  } catch {
    return undefined;
  }
}

const importGuideUrls = new Set([
  'https://support.claude.com/en/articles/14604416-get-started-with-claude-design',
  'https://support.claude.com/en/articles/17440474-move-from-standalone-claude-design-to-claude',
  'https://documentation.tokens.studio/guides/migrating-from-tokens-studio-for-figma-plugin-to-the-tokens-studio-platform',
]);

/** Only the three fixed import-guide documents may be opened after an explicit trusted click. */
export function allowedImportGuideUrl(value: unknown): string | undefined {
  if (typeof value !== 'string' || value.length > 2_048) return undefined;
  try {
    const url = new URL(value);
    return url.protocol === 'https:' &&
      !url.username &&
      !url.password &&
      importGuideUrls.has(url.href)
      ? url.href
      : undefined;
  } catch {
    return undefined;
  }
}

/** Downloads remain scoped to the application's origin, including its explicit Blob exports. */
export function isRuntimeDownload(value: string, origin: string): boolean {
  try {
    return (
      isRuntimeUrl(value, origin) ||
      (new URL(value).protocol === 'blob:' && new URL(value).origin === origin)
    );
  } catch {
    return false;
  }
}
