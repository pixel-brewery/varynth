export interface IMarkdownBlock {
  kind: 'heading' | 'paragraph' | 'code' | 'list';
  text: string;
  level: number;
}

/** A text-only Markdown reading projection; HTML and URLs are never interpreted. */
export function markdownPreview(markdown: string): {
  blocks: IMarkdownBlock[];
  truncated: boolean;
} {
  const source = markdown.slice(0, 200_000);
  const blocks: IMarkdownBlock[] = [];
  let pending: string[] = [];
  let inCode = false;
  const flush = (): void => {
    if (pending.length) {
      blocks.push({ kind: inCode ? 'code' : 'paragraph', text: pending.join('\n'), level: 0 });
      pending = [];
    }
  };
  for (const line of source.split(/\r?\n/)) {
    if (blocks.length >= 500) break;
    if (/^\s*```/.test(line)) {
      flush();
      inCode = !inCode;
      continue;
    }
    if (inCode) {
      pending.push(line);
      continue;
    }
    if (!line.trim()) {
      flush();
      continue;
    }
    const heading = /^(#{1,6})\s+(.+)$/.exec(line);
    if (heading) {
      flush();
      if (blocks.length < 500)
        blocks.push({ kind: 'heading', level: heading[1]!.length, text: heading[2]! });
    } else if (/^\s*[-*+]\s+/.test(line)) {
      flush();
      if (blocks.length < 500)
        blocks.push({ kind: 'list', level: 0, text: line.replace(/^\s*[-*+]\s+/, '') });
    } else pending.push(line);
  }
  if (blocks.length < 500) flush();
  return { blocks, truncated: markdown.length > source.length || blocks.length >= 500 };
}
