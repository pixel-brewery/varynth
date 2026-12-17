import { spawn } from 'node:child_process';
import { randomUUID } from 'node:crypto';
import { mkdir, readFile, rm, stat } from 'node:fs/promises';
import { createRequire } from 'node:module';
import { dirname, isAbsolute, join, relative, resolve, sep } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { build } from 'esbuild';

const root = fileURLToPath(new URL('../../', import.meta.url));
const require = createRequire(import.meta.url);
const allowed = new Set(['--desktop', '--no-build', '--no-open', '--help', '-h']);
const arguments_ = new Set(process.argv.slice(2));
const children = new Set();
let backend;
let helperDirectory;
let stopping;
let resolveStopped;
const stopped = new Promise((resolve) => {
  resolveStopped = resolve;
});

class LauncherError extends Error {}

function status(message) {
  process.stdout.write(`Varynth: ${message}\n`);
}

async function main() {
  if ([...arguments_].some((value) => !allowed.has(value)))
    throw new LauncherError('Unknown option. Run yarn start --help.');
  if (arguments_.has('--help') || arguments_.has('-h')) {
    process.stdout.write(
      'Usage: yarn start [--desktop] [--no-build] [--no-open]\n\n--desktop   Launch the installed Electron distribution.\n--no-build  Use existing application build outputs.\n--no-open   Keep browser mode running without opening an OS browser.\n',
    );
    return;
  }

  process.on('SIGINT', onSignal);
  process.on('SIGTERM', onSignal);
  if (!arguments_.has('--no-build')) {
    for (const target of ['varynth-api:build', 'varynth-portal:build', 'varynth-desktop:build']) {
      status(`Building ${target}.`);
      const command = yarnCommand(['nx', 'run', target]);
      await run(
        command.executable,
        command.arguments,
        'build',
        `Build failed. Run yarn nx run ${target} for diagnostics.`,
      );
    }
  }
  if (stopping) return;
  const backendEntry = join(root, 'dist/apps/backend/api/main.mjs');
  const renderer = join(root, 'dist/apps/web/portal/browser');
  for (const path of [
    backendEntry,
    join(renderer, 'index.html'),
    join(root, 'dist/apps/desktop/main.mjs'),
    join(root, 'dist/apps/desktop/preload.cjs'),
  ]) {
    if (!(await stat(path)).isFile())
      throw new LauncherError('Application build outputs are missing. Run yarn build.');
  }

  if (arguments_.has('--desktop')) {
    const environment = { ...process.env };
    delete environment.ELECTRON_RUN_AS_NODE;
    const executable = await electronExecutable();
    status('Starting desktop. Native output is kept private.');
    await run(
      executable,
      [join(root, 'dist/apps/desktop')],
      'desktop',
      'The desktop process could not complete.',
      environment,
    );
    if (!stopping) status('Desktop closed.');
    return;
  }

  helperDirectory = join(root, '.codex-work/launcher', randomUUID());
  await mkdir(helperDirectory, { recursive: true, mode: 0o700 });
  const helper = join(helperDirectory, 'BackendProcess.mjs');
  // Compile the actual desktop host; this launcher owns no copy of its protocol.
  const hostBundle = await build({
    entryPoints: [join(root, 'apps/desktop/src/main/BackendProcess.ts')],
    outfile: helper,
    bundle: true,
    platform: 'node',
    format: 'esm',
    target: 'node24',
    packages: 'external',
    tsconfig: join(root, 'apps/desktop/tsconfig.app.json'),
    metafile: true,
    logLevel: 'silent',
  });
  if (
    Object.values(hostBundle.metafile.outputs).some((output) =>
      output.imports.some((entry) => entry.external && entry.path.startsWith('@varynth/')),
    )
  )
    throw new LauncherError('Workspace host dependencies were not bundled.');
  const { BackendProcess } = await import(pathToFileURL(helper).href);
  if (stopping) return;
  backend = new BackendProcess(
    backendEntry,
    { ...process.env, VARYNTH_RENDERER_DIR: renderer },
    () => {
      process.stderr.write('Varynth: The owned local runtime exited unexpectedly.\n');
      void stop(1);
    },
  );
  const launch = await backend.start();
  if (stopping) {
    await backend.stop();
    return;
  }
  status(
    `${launch.reused ? 'Attached to the existing' : 'Started the'} local runtime at ${launch.origin}.`,
  );
  if (!arguments_.has('--no-open')) {
    await openBrowser(launch.launchUrl);
    status('The OS browser was requested.');
  }
  if (launch.reused) {
    // stop() only disposes this short-lived attach bootstrap, never the existing owner.
    await backend.stop();
    status('Attached runtime remains owned by its original host.');
    return;
  }
  status('Press Ctrl+C to stop this owned runtime.');
  await stopped;
}

function yarnCommand(arguments_) {
  const entry = process.env.npm_execpath;
  if (entry && /(?:^|[\\/])yarn(?:-[\d.]+)?\.(?:c?js|mjs)$/.test(entry))
    return { executable: process.execPath, arguments: [entry, ...arguments_] };
  // All arguments are fixed Nx target identifiers, never user text or launch data.
  return process.platform === 'win32'
    ? {
        executable: process.env.ComSpec || 'cmd.exe',
        arguments: ['/d', '/s', '/c', `yarn.cmd ${arguments_.join(' ')}`],
      }
    : { executable: 'yarn', arguments: arguments_ };
}

async function electronExecutable() {
  // Requiring electron itself can auto-download a missing binary in its installed loader.
  const directory = dirname(require.resolve('electron/package.json'));
  const entry = (await readFile(join(directory, 'path.txt'), 'utf8')).trim();
  const distribution = join(directory, 'dist');
  const executable = resolve(distribution, entry);
  const local = relative(distribution, executable);
  if (
    !entry ||
    isAbsolute(entry) ||
    !local ||
    local === '..' ||
    local.startsWith(`..${sep}`) ||
    isAbsolute(local) ||
    !(await stat(executable)).isFile()
  ) {
    throw new LauncherError(
      'The installed Electron distribution is unavailable. Install dependencies explicitly.',
    );
  }
  return executable;
}

async function openBrowser(url) {
  const command =
    process.platform === 'darwin'
      ? ['open', [url]]
      : process.platform === 'win32'
        ? ['rundll32.exe', ['url.dll,FileProtocolHandler', url]]
        : ['xdg-open', [url]];
  await run(
    command[0],
    command[1],
    'opener',
    'The OS browser could not be requested. Use --no-open for controlled QA.',
  );
}

async function run(executable, arguments_, kind, failure, environment = process.env) {
  if (stopping) return;
  const child = spawn(executable, arguments_, {
    cwd: root,
    env: environment,
    stdio: ['ignore', 'ignore', 'ignore'],
    windowsHide: true,
  });
  let resolveExit;
  const record = {
    child,
    kind,
    exited: false,
    exit: new Promise((resolve) => {
      resolveExit = resolve;
    }),
  };
  children.add(record);
  try {
    const outcome = await new Promise((resolve) => {
      child.once('error', () => {
        if (child.pid === undefined) {
          record.exited = true;
          resolveExit();
        }
        resolve({ failed: true });
      });
      child.once('exit', (code) => {
        record.exited = true;
        resolveExit();
        resolve({ failed: code !== 0 });
      });
    });
    if (outcome.failed && !stopping) throw new LauncherError(failure);
  } finally {
    if (record.exited) children.delete(record);
  }
}

async function exitsWithin(record, milliseconds) {
  if (record.exited) return true;
  let timer;
  try {
    return await Promise.race([
      record.exit.then(() => true),
      new Promise((resolve) => {
        timer = setTimeout(() => resolve(false), milliseconds);
      }),
    ]);
  } finally {
    clearTimeout(timer);
  }
}

async function stopChild(record) {
  if (record.exited) return;
  record.child.kill('SIGTERM');
  if (await exitsWithin(record, record.kind === 'desktop' ? 158_000 : 3_000)) return;
  record.child.kill('SIGKILL');
  if (!(await exitsWithin(record, 3_000)))
    throw new LauncherError('The owned child process could not be stopped.');
}

function onSignal() {
  void stop(0);
}

function stop(exitCode) {
  process.exitCode = Math.max(process.exitCode || 0, exitCode);
  stopping ??= (async () => {
    status('Stopping owned processes.');
    try {
      await Promise.all([...children].map(stopChild));
      await backend?.stop();
      status('Owned processes stopped.');
    } catch {
      process.exitCode = 1;
      process.stderr.write(
        'Varynth: Shutdown could not be confirmed. Existing data and claims were preserved.\n',
      );
    } finally {
      resolveStopped();
    }
  })();
  return stopping;
}

try {
  await main();
} catch (error) {
  if (stopping) await stopping;
  else {
    process.stderr.write(
      `Varynth: ${error instanceof LauncherError ? error.message : 'Startup failed. No private details were logged.'}\n`,
    );
    await stop(1);
  }
} finally {
  process.removeListener('SIGINT', onSignal);
  process.removeListener('SIGTERM', onSignal);
  if (helperDirectory)
    await rm(helperDirectory, { recursive: true, force: true }).catch(() => {
      process.exitCode = 1;
      process.stderr.write('Varynth: Temporary launcher files could not be removed.\n');
    });
}
