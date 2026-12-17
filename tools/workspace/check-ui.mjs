import { spawnSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { relative, sep } from 'node:path';

const run = spawnSync(
  'python3',
  [
    '-B',
    '.agents/skills/designer/scripts/check_design.py',
    '--app',
    '--json',
    'libs/frontend',
    'apps/web/portal/src',
    'apps/figma-plugin/src/ui',
  ],
  { encoding: 'utf8', maxBuffer: 8 * 1024 * 1024 },
);
if (run.error) throw run.error;
if (run.status !== 0 && run.status !== 1) {
  throw new Error(run.stderr || 'The Designer source check did not finish.');
}

// The reviewed baseline uses repository-relative POSIX paths on every platform.
const repositoryPath = (path) => relative(process.cwd(), path).split(sep).join('/');

const result = JSON.parse(run.stdout);
const existing = JSON.parse(readFileSync(new URL('./ui-baseline.json', import.meta.url), 'utf8'));
const counts = new Map();
const failures = [];
for (const finding of result.findings) {
  const path = repositoryPath(finding.path);
  const key = [path, finding.rule, finding.message].join(' | ');
  const count = (counts.get(key) ?? 0) + 1;
  counts.set(key, count);
  if (count > (existing[key] ?? 0)) {
    failures.push(`${path}:${finding.line} ${finding.rule} ${finding.message}`);
  }
}

for (const path of result.checked_files.filter((file) => file.endsWith('.html'))) {
  const source = readFileSync(path, 'utf8');
  for (const [tag] of source.matchAll(/<mosaik-toggle-switch\b[\s\S]*?>/g)) {
    if (!/\[variant\]\s*=\s*"\s*'primary'\s*"/.test(tag)) {
      failures.push(
        `${repositoryPath(path)}: Mosaik Toggle Switch requires [variant]="'primary'".`,
      );
    }
  }
}

if (failures.length) {
  console.error(failures.join('\n'));
  process.exitCode = 1;
}
console.log(
  `UI: ${result.files} source files, ${result.components} Mosaik references, ${result.findings.length} Designer findings (${failures.length} outside the reviewed baseline).`,
);
