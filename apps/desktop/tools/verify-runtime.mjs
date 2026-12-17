import { spawn } from 'node:child_process';
import { createHash, randomUUID } from 'node:crypto';
import { lstat, mkdir, readdir, readFile, realpath, writeFile } from 'node:fs/promises';
import { isAbsolute, join, relative, resolve, sep } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { build } from 'esbuild';

const root = fileURLToPath(new URL('../../../', import.meta.url));
let work;
let child;
let interrupted = false;
let timedOut = false;
let failureCode = 'PACKAGED_RUNTIME_VERIFICATION_FAILED';
let killTimer;
const stopChild = () => {
  if (!child) return;
  child.kill('SIGTERM');
  killTimer ??= setTimeout(() => child?.kill('SIGKILL'), 158_000);
};
const stop = () => {
  interrupted = true;
  stopChild();
};

try {
  if (process.argv.length !== 2)
    throw new Error('This verification accepts no arguments or existing data directory.');
  const manifest = JSON.parse(
    await readFile(join(root, '.codex-work/native/artifact.json'), 'utf8'),
  );
  if (
    manifest.application !== 'varynth' ||
    manifest.platform !== process.platform ||
    manifest.arch !== process.arch ||
    typeof manifest.artifact !== 'string' ||
    typeof manifest.resources !== 'string'
  )
    throw new Error('A matching host artifact is required.');
  const output = await realpath(join(root, '.codex-work/native/out'));
  const artifact = await admittedPath(root, manifest.artifact, output);
  const resources = await admittedPath(root, manifest.resources, artifact);
  const executable = join(
    artifact,
    process.platform === 'darwin'
      ? 'Varynth.app/Contents/MacOS/Varynth'
      : process.platform === 'win32'
        ? 'Varynth.exe'
        : 'Varynth',
  );
  if (!(await lstat(executable)).isFile())
    throw new Error('The packaged Electron executable is unavailable.');
  const backend = join(resources, 'backend/main.mjs');
  const renderer = join(resources, 'web');
  const migrations = join(resources, 'backend/migrations');
  for (const path of [
    backend,
    join(renderer, 'index.html'),
    join(renderer, 'plugin-host.js'),
    join(renderer, 'examples/orbit.varynth.zip'),
    join(migrations, 'migration_lock.toml'),
  ]) {
    if (!(await lstat(path)).isFile())
      throw new Error('The packaged runtime inputs are incomplete.');
  }
  const verification = join(root, '.codex-work/native/verification');
  await mkdir(verification, { recursive: true, mode: 0o700 });
  work = join(verification, randomUUID());
  await mkdir(work, { mode: 0o700 });
  const dataDirectory = join(work, 'data');
  await mkdir(dataDirectory, { mode: 0o700 });
  const harness = join(work, 'harness.mjs');
  const guard = join(work, 'artifact-module-guard.mjs');
  const backendBootstrap = join(work, 'packaged-backend.mjs');
  const configuration = join(work, 'input.json');
  const report = join(work, 'report.json');
  const guardUrl = pathToFileURL(guard).href;
  await writeFile(guard, moduleGuard(resources, [harness, guard, backendBootstrap]), {
    mode: 0o600,
  });
  await writeFile(
    backendBootstrap,
    `import ${JSON.stringify(guardUrl)};\nawait import(${JSON.stringify(pathToFileURL(backend).href)});\n`,
    { mode: 0o600 },
  );
  const contents = [
    `import ${JSON.stringify(guardUrl)};`,
    `import { BackendProcess } from ${JSON.stringify(join(root, 'apps/desktop/src/main/BackendProcess.ts'))};`,
    "import { createHash } from 'node:crypto';",
    "import { lstat, readFile, writeFile } from 'node:fs/promises';",
    "import { join } from 'node:path';",
    "import { isDeepStrictEqual } from 'node:util';",
    `await (${runPackagedProbe.toString()})(BackendProcess, isDeepStrictEqual);`,
  ].join('\n');
  // The harness bundles the one existing transport owner. Application/backend
  // implementation and dependencies are loaded only from the unpacked artifact.
  await build({
    stdin: { contents, sourcefile: 'packaged-runtime-verification.mjs', resolveDir: root },
    outfile: harness,
    bundle: true,
    platform: 'node',
    format: 'esm',
    target: 'node24',
    external: [guardUrl],
    logLevel: 'silent',
  });
  await writeFile(
    configuration,
    JSON.stringify(
      {
        backend,
        backendBootstrap,
        renderer,
        migrations,
        resources,
        dataDirectory,
        report,
        artifact: relative(root, artifact),
        data: relative(root, dataDirectory),
        inputHashes: {
          backend: await digestFile(backend),
          renderer: await digestFile(join(renderer, 'index.html')),
          pluginHost: await digestFile(join(renderer, 'plugin-host.js')),
          orbit: await digestFile(join(renderer, 'examples/orbit.varynth.zip')),
          migrations: await digestDirectory(migrations),
          transportOwner: await digestFile(join(root, 'apps/desktop/src/main/BackendProcess.ts')),
        },
      },
      null,
      2,
    ) + '\n',
    { mode: 0o600 },
  );
  process.on('SIGINT', stop);
  process.on('SIGTERM', stop);
  child = spawn(executable, [harness, configuration], {
    cwd: resources,
    env: { ...process.env, ELECTRON_RUN_AS_NODE: '1', NODE_PATH: '', NODE_OPTIONS: '' },
    stdio: ['ignore', 'ignore', 'ignore', 'ipc'],
    windowsHide: true,
  });
  const deadline = setTimeout(() => {
    timedOut = true;
    stopChild();
  }, 300_000);
  const outcome = await new Promise((complete) => {
    child.once('error', () => complete({ code: null, signal: 'spawn-failed' }));
    child.once('close', (code, signal) => complete({ code, signal }));
  });
  clearTimeout(deadline);
  clearTimeout(killTimer);
  child = undefined;
  const result = JSON.parse(await readFile(report, 'utf8'));
  if (
    interrupted ||
    timedOut ||
    outcome.code !== 0 ||
    outcome.signal ||
    result.application !== 'varynth' ||
    result.schemaVersion !== 1 ||
    result.status !== 'passed'
  ) {
    failureCode =
      typeof result.failure === 'string' && /^[A-Z0-9_]{1,80}$/.test(result.failure)
        ? result.failure
        : 'PACKAGED_RUNTIME_VERIFICATION_FAILED';
    throw new Error(failureCode);
  }
  process.stdout.write(
    `Packaged runtime verified: Orbit import, revision 3, ZIP round-trip, restart persistence and released claims.\nReport: ${relative(root, report)}\n`,
  );
} catch {
  process.exitCode = 1;
  process.stderr.write(
    `Packaged runtime verification failed (${failureCode}). No private launch or request data was logged.${work ? ` Task data preserved: ${relative(root, work)}` : ''}\n`,
  );
} finally {
  clearTimeout(killTimer);
  process.removeListener('SIGINT', stop);
  process.removeListener('SIGTERM', stop);
}

async function admittedPath(base, value, parent) {
  if (isAbsolute(value)) throw new Error('Artifact paths must be relative.');
  const path = await realpath(resolve(base, value));
  const local = relative(parent, path);
  if (!local || local === '..' || local.startsWith(`..${sep}`) || isAbsolute(local))
    throw new Error('An artifact path escaped its owner.');
  return path;
}

async function digestFile(path) {
  return createHash('sha256')
    .update(await readFile(path))
    .digest('hex');
}

async function digestDirectory(directory) {
  const entries = [];
  const visit = async (path, prefix = '') => {
    for (const entry of (await readdir(path, { withFileTypes: true })).sort((left, right) =>
      left.name.localeCompare(right.name),
    )) {
      const name = prefix + entry.name;
      if (entry.isDirectory()) await visit(join(path, entry.name), name + '/');
      else if (entry.isFile()) entries.push([name, await digestFile(join(path, entry.name))]);
      else throw new Error('Migration inputs must be regular files and directories.');
    }
  };
  await visit(directory);
  return createHash('sha256').update(JSON.stringify(entries)).digest('hex');
}

function moduleGuard(resources, entries) {
  return `import { registerHooks } from 'node:module';
import { isAbsolute, relative, sep } from 'node:path';
import { fileURLToPath } from 'node:url';
const resources=${JSON.stringify(resources)};
const entries=new Set(${JSON.stringify(entries)});
Object.defineProperty(globalThis,Symbol.for('varynth.packaged-module-guard'),{value:resources,writable:false,configurable:false});
registerHooks({resolve(specifier,context,nextResolve){
  const result=nextResolve(specifier,context);
  if(result.url.startsWith('node:')) return result;
  if(result.url.startsWith('file:')){
    const path=fileURLToPath(result.url);
    const local=relative(resources,path);
    if(entries.has(path)||(local&&local!=='..'&&!local.startsWith('..'+sep)&&!isAbsolute(local))) return result;
  }
  throw new Error('PACKAGED_MODULE_OUTSIDE_ARTIFACT');
}});
`;
}

/** This function is bundled with BackendProcess and run by the packaged executable. */
async function runPackagedProbe(BackendProcess, isDeepStrictEqual) {
  let owner;
  let cookie = '';
  let origin = '';
  let cancelled = false;
  let unexpected = false;
  let configuration;
  const requests = new AbortController();
  const requestSignal = (milliseconds = 15_000) =>
    AbortSignal.any([requests.signal, AbortSignal.timeout(milliseconds)]);
  const result = {
    application: 'varynth',
    schemaVersion: 1,
    status: 'running',
    checks: [],
    startedAt: new Date().toISOString(),
  };
  class ProbeError extends Error {
    constructor(code) {
      super(code);
      this.code = code;
    }
  }
  const check = (condition, code) => {
    if (!condition) throw new ProbeError(code);
  };
  const hash = (bytes) => createHash('sha256').update(bytes).digest('hex');
  const stop = () => {
    cancelled = true;
    requests.abort();
    void owner?.stop().catch(() => undefined);
  };
  process.on('SIGINT', stop);
  process.on('SIGTERM', stop);
  process.on('disconnect', stop);
  try {
    configuration = JSON.parse(await readFile(process.argv[2], 'utf8'));
    result.artifact = configuration.artifact;
    result.data = configuration.data;
    result.inputHashes = configuration.inputHashes;
    result.host = {
      electron: process.versions.electron,
      node: process.versions.node,
      platform: process.platform,
      arch: process.arch,
    };
    check(!!process.versions.electron, 'PACKAGED_ELECTRON_REQUIRED');
    check(
      globalThis[Symbol.for('varynth.packaged-module-guard')] === configuration.resources,
      'ARTIFACT_MODULE_GUARD_REQUIRED',
    );
    const environment = {
      ...process.env,
      NODE_OPTIONS: '',
      NODE_PATH: '',
      VARYNTH_DATA_DIR: configuration.dataDirectory,
      VARYNTH_PORT: '0',
      VARYNTH_RENDERER_DIR: configuration.renderer,
      VARYNTH_MIGRATIONS_DIR: configuration.migrations,
    };

    async function bytes(response, limit = 16 * 1024 * 1024) {
      const reader = response.body?.getReader();
      check(!!reader, 'HTTP_BODY_REQUIRED');
      const chunks = [];
      let total = 0;
      try {
        for (;;) {
          const part = await reader.read();
          if (part.done) break;
          total += part.value.byteLength;
          check(total <= limit, 'HTTP_RESPONSE_LIMIT');
          chunks.push(part.value);
        }
      } finally {
        await reader.cancel();
      }
      return Buffer.concat(chunks);
    }
    async function request(path, method = 'GET', body, expected = 200) {
      check(!cancelled && !unexpected, 'PROBE_CANCELLED');
      result.lastOperation = `${method} ${path.replace(/[a-f0-9-]{36}/gi, ':id')}`;
      const response = await fetch(origin + path, {
        method,
        redirect: 'error',
        signal: requestSignal(),
        headers: {
          Cookie: cookie,
          Origin: origin,
          ...(body === undefined ? {} : { 'Content-Type': 'application/json' }),
        },
        ...(body === undefined ? {} : { body: JSON.stringify(body) }),
      });
      const contents = await bytes(response);
      if (response.status !== expected) {
        result.apiFailure = { status: response.status };
        try {
          const problem = JSON.parse(contents.toString('utf8'));
          if (typeof problem.code === 'string' && /^[A-Z0-9_]{1,80}$/.test(problem.code))
            result.apiFailure.code = problem.code;
        } catch {
          /* No raw error body enters the report. */
        }
        throw new ProbeError('API_RESPONSE_STATUS');
      }
      const envelope = JSON.parse(contents.toString('utf8'));
      check(
        envelope.success === true && envelope.status === expected && envelope.data !== undefined,
        'API_RESPONSE_ENVELOPE',
      );
      return envelope.data;
    }
    async function start() {
      check(!cancelled, 'PROBE_CANCELLED');
      owner = new BackendProcess(configuration.backendBootstrap, environment, () => {
        unexpected = true;
      });
      const launch = await owner.start();
      check(!launch.reused && new URL(launch.origin).port !== '4180', 'DEDICATED_RUNTIME_REQUIRED');
      origin = launch.origin;
      const response = await fetch(launch.launchUrl, {
        redirect: 'manual',
        signal: requestSignal(),
      });
      check(
        response.status === 303 && response.headers.get('location') === '/',
        'PRIVATE_LAUNCH_REJECTED',
      );
      const cookies = response.headers.getSetCookie();
      check(
        cookies.length === 1 &&
          /; HttpOnly;/i.test(cookies[0]) &&
          /; SameSite=Strict;/i.test(cookies[0]),
        'LOCAL_SESSION_REQUIRED',
      );
      cookie = cookies[0].split(';')[0];
      check(/^varynth_[a-f0-9]+=[A-Za-z0-9_-]{43}$/.test(cookie), 'LOCAL_SESSION_INVALID');
      await response.body?.cancel();
    }
    async function close() {
      if (cookie && !cancelled && !unexpected) {
        const logout = await fetch(origin + '/api/local-session/logout', {
          method: 'POST',
          headers: { Cookie: cookie, Origin: origin },
          redirect: 'error',
          signal: requestSignal(3000),
        });
        check(logout.status === 204, 'LOCAL_LOGOUT_FAILED');
        await logout.body?.cancel();
      }
      cookie = '';
      await owner.stop();
      owner = undefined;
      for (const path of ['runtime.json', '.runtime.lock', '.database.varynth-database.lock']) {
        let present = true;
        try {
          await lstat(join(configuration.dataDirectory, path));
        } catch (error) {
          if (error?.code === 'ENOENT') present = false;
          else throw error;
        }
        check(!present, 'RUNTIME_CLAIM_REMAINS');
      }
      check(
        (await lstat(join(configuration.dataDirectory, 'database'))).isDirectory(),
        'PERSISTENT_DATABASE_MISSING',
      );
    }
    function canonical(document) {
      const value = structuredClone(document);
      for (const field of ['sourceRefs', 'assetRefs'])
        for (const reference of value[field]) delete reference.id;
      return value;
    }
    function verifyOrbit(document) {
      check(
        document.tokenSets.length === 2 &&
          document.contexts.length === 2 &&
          document.components.length === 3 &&
          document.documents.length === 2,
        'ORBIT_DOCUMENT_SHAPE',
      );
      check(
        document.sourceRefs.length === 4 &&
          document.assetRefs.length === 1 &&
          document.extensions['dev.varynth']?.example === 'orbit',
        'ORBIT_PRESERVATION_SHAPE',
      );
    }
    async function verifyContexts(project, revision, spacing) {
      const contexts = [];
      for (const context of ['light', 'dark']) {
        const resolved = await request(
          `/api/projects/${project.id}/contexts/${context}?revision=${revision}`,
        );
        check(
          resolved.contextId === context &&
            resolved.tokens.length === 24 &&
            resolved.tokens.filter((token) => token.references.length > 0).length === 6 &&
            !resolved.diagnostics.some((entry) => entry.severity === 'error'),
          'ORBIT_CONTEXT_RESOLUTION',
        );
        const brand = resolved.tokens.find((token) => token.path === 'color.brand.primary');
        const reference = context === 'light' ? 'color.blue.600' : 'color.blue.500';
        const literal = resolved.tokens.find((token) => token.path === reference);
        check(
          brand &&
            literal &&
            brand.setId === (context === 'light' ? 'base' : 'dark') &&
            brand.sourcePath === `tokens/${context === 'light' ? 'base' : 'dark'}.tokens.json` &&
            brand.rawValue === `{${reference}}` &&
            brand.references.includes(reference) &&
            isDeepStrictEqual(brand.value, literal.value),
          'ORBIT_RETURNED_TOKEN_PROVENANCE',
        );
        const space = resolved.tokens.find((token) => token.path === 'space.2');
        check(
          space?.setId === 'base' &&
            space.sourcePath === 'tokens/base.tokens.json' &&
            isDeepStrictEqual(space.value, { value: spacing, unit: 'px' }),
          'ORBIT_TOKEN_VALUE',
        );
        contexts.push(resolved);
      }
      check(
        !isDeepStrictEqual(
          contexts[0].tokens.find((token) => token.path === 'color.brand.primary').value,
          contexts[1].tokens.find((token) => token.path === 'color.brand.primary').value,
        ),
        'ORBIT_THEME_SEPARATION',
      );
    }

    await start();
    const denied = await fetch(origin + '/api/projects', {
      redirect: 'error',
      signal: requestSignal(),
    });
    check(denied.status === 403, 'API_REQUIRES_SESSION');
    await denied.body?.cancel();
    const renderer = await fetch(origin + '/', {
      headers: { Cookie: cookie },
      redirect: 'error',
      signal: requestSignal(),
    });
    check(
      renderer.status === 200 &&
        hash(await bytes(renderer, 2 * 1024 * 1024)) === configuration.inputHashes.renderer,
      'PACKAGED_RENDERER_MISMATCH',
    );
    const bootstrap = await fetch(origin + '/plugin-host.js', {
      redirect: 'error',
      signal: requestSignal(),
    });
    check(
      bootstrap.status === 200 &&
        hash(await bytes(bootstrap, 256 * 1024)) === configuration.inputHashes.pluginHost,
      'PACKAGED_PLUGIN_HOST_MISMATCH',
    );
    check((await request('/api/plugins')).items.length === 0, 'PLUGIN_MIGRATION_REQUIRED');
    result.checks.push(
      'packaged-node-module-isolation',
      'packaged-renderer',
      'protected-api',
      'packaged-migrations',
    );
    const orbitResponse = await fetch(origin + '/examples/orbit.varynth.zip', {
      headers: { Cookie: cookie },
      redirect: 'error',
      signal: requestSignal(),
    });
    check(orbitResponse.status === 200, 'PACKAGED_ORBIT_MISSING');
    const orbit = await bytes(orbitResponse, 32 * 1024 * 1024);
    check(hash(orbit) === configuration.inputHashes.orbit, 'PACKAGED_ORBIT_MISMATCH');
    const files = [
      { path: 'orbit.varynth.zip', mediaType: 'application/zip', base64: orbit.toString('base64') },
    ];
    const created = await request(
      '/api/projects',
      'POST',
      { name: 'Orbit packaged verification', namespace: 'orbit-packaged-verification' },
      201,
    );
    check(
      /^[a-f0-9-]{36}$/i.test(created.id) && created.currentRevision === 1,
      'PROJECT_CREATION_FAILED',
    );
    const preview = await request('/api/projects/import/preview', 'POST', {
      format: 'varynth',
      files,
    });
    verifyOrbit(preview.document);
    check(
      !preview.diagnostics.some((entry) => entry.severity === 'error'),
      'ORBIT_PREVIEW_INVALID',
    );
    check(
      (await request(`/api/projects/${created.id}`)).currentRevision === 1,
      'PREVIEW_MUTATED_PROJECT',
    );
    const imported = await request(`/api/projects/${created.id}/import`, 'POST', {
      expectedRevision: 1,
      format: 'varynth',
      files,
    });
    verifyOrbit(imported.document);
    check(imported.currentRevision === 2, 'IMPORT_REVISION_FAILED');
    check(
      isDeepStrictEqual(canonical(preview.document), canonical(imported.document)),
      'IMPORT_PREVIEW_DRIFT',
    );
    await verifyContexts(imported, 2, 8);
    const updated = await request(`/api/projects/${created.id}/tokens`, 'PATCH', {
      expectedRevision: 2,
      setId: 'base',
      path: 'space.2',
      value: { value: 10, unit: 'px' },
    });
    check(updated.currentRevision === 3, 'TOKEN_REVISION_FAILED');
    await verifyContexts(updated, 3, 10);
    result.checks.push(
      'orbit-preview-without-mutation',
      'orbit-import-revision',
      'light-dark-resolution',
      'returned-authoring-provenance',
      'explicit-token-revision',
    );
    for (const [kind, references] of [
      ['original', updated.document.sourceRefs],
      ['asset', updated.document.assetRefs],
    ]) {
      for (const reference of references) {
        const response = await fetch(
          `${origin}/api/projects/${created.id}/artifacts/${kind}/${reference.id}?revision=3&mode=download`,
          {
            headers: { Cookie: cookie, Origin: origin },
            redirect: 'error',
            signal: requestSignal(),
          },
        );
        check(
          response.status === 200 &&
            response.headers.get('content-disposition')?.startsWith('attachment;') &&
            hash(await bytes(response)) === reference.sha256,
          'PRESERVED_ARTIFACT_MISMATCH',
        );
      }
    }
    const exportedResponse = await fetch(`${origin}/api/projects/${created.id}/export?revision=3`, {
      headers: { Cookie: cookie, Origin: origin },
      redirect: 'error',
      signal: requestSignal(),
    });
    check(
      exportedResponse.status === 200 &&
        exportedResponse.headers.get('content-type')?.startsWith('application/zip'),
      'ZIP_EXPORT_FAILED',
    );
    const exported = await bytes(exportedResponse, 32 * 1024 * 1024);
    const roundTrip = await request('/api/projects/import/preview', 'POST', {
      format: 'varynth',
      files: [
        {
          path: 'roundtrip.varynth.zip',
          mediaType: 'application/zip',
          base64: exported.toString('base64'),
        },
      ],
    });
    check(
      !roundTrip.diagnostics.some((entry) => entry.severity === 'error') &&
        isDeepStrictEqual(canonical(roundTrip.document), canonical(updated.document)),
      'ZIP_ROUND_TRIP_DRIFT',
    );
    check(
      (await request(`/api/projects/${created.id}`)).currentRevision === 3,
      'ZIP_PREVIEW_MUTATED_PROJECT',
    );
    await writeFile(join(configuration.dataDirectory, '..', 'exported.varynth.zip'), exported, {
      mode: 0o600,
    });
    result.checks.push('preserved-original-and-asset-bytes', 'zip-export-preview-round-trip');
    await close();
    result.checks.push('first-shutdown-released-claims');
    await start();
    const restored = await request(`/api/projects/${created.id}`);
    check(
      restored.currentRevision === 3 && isDeepStrictEqual(restored.document, updated.document),
      'RESTART_SNAPSHOT_DRIFT',
    );
    await verifyContexts(restored, 3, 10);
    result.checks.push('restart-same-project-and-revision', 'restart-resolution-and-provenance');
    await close();
    result.checks.push('second-shutdown-released-claims');
    check(
      hash(await readFile(configuration.backend)) === configuration.inputHashes.backend,
      'ARTIFACT_CHANGED_DURING_VERIFICATION',
    );
    check(!cancelled && !unexpected, 'PROBE_CANCELLED');
    result.status = 'passed';
    result.revision = 3;
  } catch (error) {
    result.status = 'failed';
    result.failure = error instanceof ProbeError ? error.code : 'PACKAGED_RUNTIME_PROBE_FAILED';
    process.exitCode = 1;
  } finally {
    requests.abort();
    try {
      await owner?.stop();
    } catch {
      result.status = 'failed';
      result.failure = 'PACKAGED_RUNTIME_CLEANUP_UNCONFIRMED';
      process.exitCode = 1;
    }
    result.finishedAt = new Date().toISOString();
    if (configuration)
      await writeFile(configuration.report, JSON.stringify(result, null, 2) + '\n', {
        mode: 0o600,
      });
    process.removeListener('SIGINT', stop);
    process.removeListener('SIGTERM', stop);
    process.removeListener('disconnect', stop);
  }
}
