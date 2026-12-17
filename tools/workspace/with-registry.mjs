import { spawn, spawnSync } from 'node:child_process';
const [command, ...args] = process.argv.slice(2);
if (!command) throw new Error('Supply a command, for example yarn install --immutable.');
const environment = { ...process.env };
if (!environment.GITHUB_TOKEN) {
  const authentication = spawnSync('gh', ['auth', 'token', '--hostname', 'github.com'], {
    encoding: 'utf8',
    stdio: ['ignore', 'pipe', 'pipe'],
  });
  if (authentication.status !== 0 || !authentication.stdout.trim())
    throw new Error(
      'GitHub Packages authentication is unavailable. Sign in explicitly through GitHub CLI.',
    );
  environment.GITHUB_TOKEN = authentication.stdout.trim();
}
const child = spawn(command, args, { env: environment, stdio: 'inherit' });
child.once('error', () => {
  process.exitCode = 1;
});
child.once('exit', (code) => {
  process.exitCode = code ?? 1;
});
