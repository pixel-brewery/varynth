import { readdir, readFile, stat } from 'node:fs/promises';
import { resolve, dirname, relative, extname } from 'node:path';
import { fileURLToPath } from 'node:url';
const root = fileURLToPath(new URL('../../', import.meta.url));
const files = [];
async function visit(dir) {
  for (const item of await readdir(dir, { withFileTypes: true })) {
    const path = resolve(dir, item.name);
    if (item.isDirectory() && item.name !== 'previews') await visit(path);
    else if (item.isFile() && extname(path) === '.md') files.push(path);
  }
}
await visit(resolve(root, 'docs'));
files.push(resolve(root, 'README.md'), resolve(root, 'AGENTS.md'));
const errors = [];
const slug = (text) =>
  text
    .toLowerCase()
    .replace(/<[^>]*>/g, '')
    .replace(/[^\p{L}\p{N}\s_-]/gu, '')
    .replace(/\s/g, '-');
for (const file of files) {
  const content = await readFile(file, 'utf8');
  for (const match of content.matchAll(/!?\[[^\]]*\]\(([^)\s]+)(?:\s+"[^"]*")?\)/g)) {
    const raw = match[1].replace(/^<|>$/g, '');
    if (/^[a-z][a-z0-9+.-]*:/i.test(raw)) continue;
    const [path, anchor] = raw.split('#');
    const target = path ? resolve(dirname(file), decodeURIComponent(path)) : file;
    if (!target.startsWith(root)) {
      errors.push(`${relative(root, file)}: link escapes the repository`);
      continue;
    }
    try {
      await stat(target);
      if (anchor && extname(target) === '.md') {
        const headings = [...(await readFile(target, 'utf8')).matchAll(/^#{1,6}\s+(.+)$/gm)].map(
          (m) => slug(m[1]),
        );
        if (!headings.includes(decodeURIComponent(anchor)))
          errors.push(`${relative(root, file)}: missing anchor ${raw}`);
      }
    } catch {
      errors.push(`${relative(root, file)}: missing link ${raw}`);
    }
  }
  if (
    file.includes('/docs/architecture/') &&
    /\/README\.md$/.test(file) &&
    relative(root, file) !== 'docs/architecture/README.md' &&
    !/Document status:\s*(Implemented current state|Binding target architecture|Migration contract)/i.test(
      content,
    )
  )
    errors.push(`${relative(root, file)}: missing document status`);
}
const catalogFiles = await readdir(resolve(root, 'docs/features'));
if (catalogFiles.some((name) => name !== 'index.md'))
  errors.push('docs/features must contain the single consolidated index.md only');
if (errors.length) {
  console.error(errors.join('\n'));
  process.exitCode = 1;
} else
  console.log(
    `${files.length} documentation files: local links, anchors, status markers and catalog location passed.`,
  );
