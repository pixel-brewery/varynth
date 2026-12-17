/** A bounded Unicode filename cannot create headers or become a local path. */
export function artifactDisposition(path: string, inline: boolean): string {
  const name = Buffer.from((path.split('/').at(-1) || 'file').slice(0, 180), 'utf8').toString(
    'utf8',
  );
  const fallback = name.replace(/[^\x20-\x7e]|["\\]/g, '_');
  const encoded = encodeURIComponent(name).replace(
    /['()*]/g,
    (character) => `%${character.charCodeAt(0).toString(16).toUpperCase()}`,
  );
  return `${inline ? 'inline' : 'attachment'}; filename="${fallback}"; filename*=UTF-8''${encoded}`;
}
