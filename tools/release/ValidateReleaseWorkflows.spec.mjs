// #region Imports

import { strict as assert } from 'node:assert';
import { fileURLToPath } from 'node:url';
import { describe, it } from 'node:test';
import { ReadReleaseWorkflows, ValidateReleaseWorkflows } from './ValidateReleaseWorkflows.mjs';

// #endregion

const workflows = ReadReleaseWorkflows(fileURLToPath(new URL('../../', import.meta.url)));

describe('release workflow policy', () => {
  it('accepts the checked-in workflows', () => {
    assert.deepEqual(ValidateReleaseWorkflows(workflows), []);
  });

  it('rejects certificate signing, foreign runners and a reordered publication', () => {
    // arrange
    const release = workflows.release
      .replace('runs-on: windows-11-arm', 'runs-on: windows-latest')
      .replace(
        "echo 'macOS bundles use ad-hoc sealing without Apple certificates or notarization.'",
        'echo "$APPLE_SIGNING_IDENTITY"',
      )
      .replace('- name: Require the release app configuration', '- name: Check the App');

    // act
    const violations = ValidateReleaseWorkflows({ ...workflows, release });

    // assert
    assert.ok(
      violations.includes(
        'release: certificate signing and notarization inputs are not supported.',
      ),
    );
    assert.ok(
      violations.includes(
        'release.windows: installers must be built on the native windows-11-arm runner.',
      ),
    );
    assert.ok(
      violations.includes(
        'release.publish: verification, App configuration, push and release must stay ordered.',
      ),
    );
  });

  it('rejects unpinned actions, persisted credentials and unguarded entry jobs', () => {
    // arrange
    const refresh = workflows.refresh.replace("github.repository_id == '1446474038' && ", '');
    const pages = workflows.pages
      .replace('persist-credentials: false', 'persist-credentials: true')
      .replace(
        'actions/deploy-pages@368f82528645a54fb793d4d04e342629a3f51346',
        'actions/deploy-pages@v5',
      );

    // act
    const violations = ValidateReleaseWorkflows({ ...workflows, refresh, pages });

    // assert
    assert.ok(
      violations.includes('refresh: entry jobs must be bound to the immutable repository ID.'),
    );
    assert.ok(
      violations.includes('pages.publish: checkouts must not persist repository credentials.'),
    );
    assert.ok(violations.includes('pages.publish: actions must use an immutable official commit.'));
  });
});
