// #region Imports

import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { parse } from 'yaml';

// #endregion

const repositoryGuard = "github.repository_id == '1446474038'";
const certificateInputs =
  /\b(?:APPLE_SIGNING_IDENTITY|APPLE_API_[A-Z0-9_]+|MACOS_CERTIFICATE_[A-Z0-9_]+|WINDOWS_CERTIFICATE_[A-Z0-9_]+|WINDOWS_SIGN_WITH_PARAMS|osxNotarize|windowsSign|certificateFile|certificatePassword|signWithParams)\b/u;
const nativeRunners = {
  macos: 'macos-latest',
  windows: 'windows-11-arm',
  linux: 'ubuntu-24.04-arm',
};

/**
 * Validates the release, Pages, promotion and refresh workflows against the publication policy.
 *
 * @param {{release: string, pages: string, promote: string, refresh: string, ci: string}} sources Workflow YAML sources.
 * @returns {string[]} Human-readable policy violations.
 * @public
 */
export function ValidateReleaseWorkflows(sources) {
  const violations = [];
  const workflows = {};
  for (const [name, source] of Object.entries(sources)) {
    try {
      workflows[name] = parse(source);
    } catch (error) {
      violations.push(`The ${name} workflow is not valid YAML: ${String(error)}`);
    }
  }
  if (violations.length) return violations;

  for (const [name, workflow] of Object.entries(workflows)) {
    if (workflow.env?.GH_TOKEN || workflow.env?.GITHUB_TOKEN) {
      violations.push(
        `${name}: repository credentials must be scoped to the steps that need them.`,
      );
    }
    for (const [jobName, job] of Object.entries(workflow.jobs ?? {})) {
      if (job?.env?.GH_TOKEN || job?.env?.GITHUB_TOKEN) {
        violations.push(`${name}.${jobName}: repository credentials must be scoped to steps.`);
      }
      if (job?.uses && !job.uses.startsWith('./.github/workflows/')) {
        violations.push(`${name}.${jobName}: reusable workflows must be local.`);
      }
      for (const step of job?.steps ?? []) {
        if (step.uses && !/^actions\/[a-z-]+@[a-f0-9]{40}$/u.test(step.uses)) {
          violations.push(`${name}.${jobName}: actions must use an immutable official commit.`);
        }
        if (
          step.uses?.startsWith('actions/checkout@') &&
          step.with?.['persist-credentials'] !== false
        ) {
          violations.push(`${name}.${jobName}: checkouts must not persist repository credentials.`);
        }
        if (/secrets\.[A-Z_]*TOKEN/u.test(JSON.stringify(step.env ?? {}))) {
          violations.push(`${name}.${jobName}: use the short-lived job token, not a token secret.`);
        }
      }
    }
    if (name !== 'ci') {
      const guarded = Object.values(workflow.jobs ?? {}).filter((job) => !job.uses && !job.needs);
      if (guarded.some((job) => !String(job.if ?? '').includes(repositoryGuard))) {
        violations.push(`${name}: entry jobs must be bound to the immutable repository ID.`);
      }
    }
  }

  const release = workflows.release;
  const jobs = release.jobs ?? {};
  const releaseSource = sources.release;
  if (certificateInputs.test(releaseSource)) {
    violations.push('release: certificate signing and notarization inputs are not supported.');
  }
  if (!String(jobs.configure?.if ?? '').includes("github.ref == 'refs/heads/main'")) {
    violations.push('release: preparation must be limited to main.');
  }
  if (
    !String(jobs.configure?.if ?? '').includes("needs.changes.outputs.release_allowed == 'true'") ||
    !stepRun(jobs.changes, 'Defer automatic releases until the first explicit release').includes(
      'release_allowed=false',
    )
  ) {
    violations.push('release: the first release must be an explicit dispatch.');
  }
  const preflight = stepRun(
    jobs.configure,
    'Require the public release repository and configured update site',
  );
  if (
    !preflight.includes("repository.full_name !== 'pixel-brewery/varynth'") ||
    !preflight.includes('repository.private') ||
    !preflight.includes('VARYNTH_UPDATE_BASE_URL')
  ) {
    violations.push(
      'release: publication must require the public repository and its Pages origin.',
    );
  }
  if (!stepRun(jobs.configure, 'Resolve the semantic release').includes('--first-release')) {
    violations.push('release: the first release must use Nx --first-release without tags.');
  }
  for (const [jobName, runner] of Object.entries(nativeRunners)) {
    const job = jobs[jobName];
    if (job?.['runs-on'] !== runner) {
      violations.push(
        `release.${jobName}: installers must be built on the native ${runner} runner.`,
      );
    }
    if (job?.env?.VARYNTH_UPDATE_BASE_URL !== '${{ needs.configure.outputs.update-base-url }}') {
      violations.push(`release.${jobName}: builds must compile the resolved update origin.`);
    }
    if (
      !(job?.steps ?? []).some((step) => step.run === 'node tools/release/VerifyReleasePackage.mjs')
    ) {
      violations.push(
        `release.${jobName}: the packaged version and update origin must be verified.`,
      );
    }
  }
  const macosVerification = stepRun(jobs.macos, 'Verify macOS application and disk image');
  if (
    !macosVerification.includes('codesign --verify --deep --strict') ||
    !macosVerification.includes("grep -q '^Signature=adhoc$'") ||
    !macosVerification.includes('flags=.*runtime') ||
    !macosVerification.includes('hdiutil verify')
  ) {
    violations.push(
      'release.macos: the ad-hoc seal, absent Hardened Runtime and DMG must be verified.',
    );
  }
  const publish = jobs.publish;
  if (publish?.environment !== 'release-main') {
    violations.push('release.publish: publication must run in the release-main environment.');
  }
  for (const required of ['configure', 'verify', 'macos', 'windows', 'linux']) {
    if (!(publish?.needs ?? []).includes(required)) {
      violations.push(`release.publish: publication must wait for ${required}.`);
    }
  }
  const names = (publish?.steps ?? []).map((step) => step.name);
  const order = [
    'Require the current main revision',
    'Verify the exact prepared version, changelog, commit and tag',
    'Recheck the release publication preconditions',
    'Require the release app configuration',
    'Create the release push token',
    'Publish the release commit and tag',
    'Stage the GitHub release',
    'Verify the staged release assets',
    'Publish the verified release and select Stable',
    'Confirm every advertised asset is published',
  ].map((name) => names.indexOf(name));
  if (
    order.some((index) => index < 0) ||
    order.some((index, at) => at > 0 && index <= order[at - 1])
  ) {
    violations.push(
      'release.publish: verification, App configuration, push and release must stay ordered.',
    );
  }
  const appStep = stepRun(publish, 'Require the release app configuration');
  if (
    !appStep.includes('::error title=Release app is not configured::') ||
    !appStep.includes('exit 1')
  ) {
    violations.push('release.publish: a missing release App must stop before publication.');
  }
  if (jobs['update-site']?.uses !== './.github/workflows/publish-pages.yml') {
    violations.push('release: a release must refresh the website through the Pages workflow.');
  }

  if (workflows.promote.jobs?.promote?.environment !== 'stable') {
    violations.push('promote: selecting Stable must run in the stable environment.');
  }
  if (
    !workflows.pages.on?.workflow_call ||
    !workflows.pages.on?.workflow_dispatch?.inputs?.expected_head_sha
  ) {
    violations.push(
      'pages: the publisher must be reusable and accept the dependency merge source.',
    );
  }
  const ciPackage = stepRun(workflows.ci.jobs?.package, 'Create and verify macOS installer');
  if (!ciPackage.includes('yarn package:installer') || !ciPackage.includes('hdiutil verify')) {
    violations.push('ci: the package job must create and verify the macOS installer.');
  }
  return violations;
}

function stepRun(job, name) {
  return String((job?.steps ?? []).find((step) => step.name === name)?.run ?? '');
}

/**
 * Reads the repository workflows that this policy covers.
 *
 * @param {string} [root] Workspace root.
 * @returns {{release: string, pages: string, promote: string, refresh: string, ci: string}} Workflow sources.
 * @public
 */
export function ReadReleaseWorkflows(root = resolve('.')) {
  const read = (file) => readFileSync(resolve(root, '.github/workflows', file), 'utf8');
  return {
    release: read('release.yml'),
    pages: read('publish-pages.yml'),
    promote: read('promote-release.yml'),
    refresh: read('refresh-downloads.yml'),
    ci: read('ci.yml'),
  };
}

if (process.argv[1] && fileURLToPath(import.meta.url) === resolve(process.argv[1])) {
  const violations = ValidateReleaseWorkflows(ReadReleaseWorkflows());
  if (violations.length) {
    process.stderr.write(`${violations.join('\n')}\n`);
    process.exitCode = 1;
  } else {
    process.stdout.write('Release workflows satisfy the publication policy.\n');
  }
}
