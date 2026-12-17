// #region Imports

import { MakerDMG } from '@electron-forge/maker-dmg';
import { strict as assert } from 'node:assert';
import { statSync } from 'node:fs';
import { describe, it } from 'node:test';
import { CreateInstallerMaker } from './installer.mjs';

// #endregion

const version = '0.1.0';

describe('desktop installer makers', () => {
  it('keeps the app, the Applications link and the readable first-launch guide in the DMG', async () => {
    // arrange
    const maker = CreateInstallerMaker({ platform: 'darwin', version });

    // act
    await maker.prepareConfig('arm64');
    const contents = maker.config.contents({ appPath: '/tmp/Varynth.app' });

    // assert
    assert.equal(maker.name, 'dmg');
    assert.equal(maker.config.name, 'Varynth-darwin-arm64-0.1.0');
    assert.equal(maker.config.format, 'UDZO');
    assert.deepEqual(maker.config.additionalDMGOptions.window.size, { width: 658, height: 498 });
    assert.deepEqual(
      contents.map(({ x, y, type }) => ({ x, y, type })),
      [
        { x: 320, y: 120, type: 'file' },
        { x: 192, y: 344, type: 'file' },
        { x: 448, y: 344, type: 'link' },
      ],
    );
    assert.ok(contents[0].path.endsWith('Read me first - Open Varynth.txt'));
    assert.ok(statSync(contents[0].path).size > 1000);
    assert.equal(contents[1].path, '/tmp/Varynth.app');
    assert.equal(contents[2].path, '/Applications');
    assert.ok(statSync(maker.config.icon).isFile());
  });

  it('retries only the lost-mount detach failure', async () => {
    // arrange
    const maker = CreateInstallerMaker({ platform: 'darwin', version });
    await maker.prepareConfig('arm64');
    const original = MakerDMG.prototype.make;
    const lostMount = new Error(
      'Command failed: hdiutil detach /Volumes/Varynth\nhdiutil: detach failed - No such file or directory',
    );
    const outcomes = [];

    // act
    try {
      for (const failures of [
        [lostMount, lostMount],
        [lostMount, lostMount, lostMount],
        [new Error('copy')],
      ]) {
        let calls = 0;
        MakerDMG.prototype.make = async () => {
          const failure = failures[calls++];
          if (failure) throw failure;
          return ['/out/dmg/arm64/Varynth-darwin-arm64-0.1.0.dmg'];
        };
        try {
          outcomes.push({ result: await maker.make({ makeDir: '/out' }), calls });
        } catch (error) {
          outcomes.push({ failed: error === failures.at(-1), calls });
        }
      }
    } finally {
      MakerDMG.prototype.make = original;
    }

    // assert
    assert.deepEqual(outcomes, [
      { result: ['/out/dmg/arm64/Varynth-darwin-arm64-0.1.0.dmg'], calls: 3 },
      { failed: true, calls: 3 },
      { failed: true, calls: 1 },
    ]);
  });

  it('names the unsigned Windows installer and serves its Control Panel icon from the update origin', async () => {
    // arrange
    const maker = CreateInstallerMaker({
      platform: 'win32',
      version,
      updateBaseUrl: 'https://pixel-brewery.github.io/varynth/',
    });

    // act
    await maker.prepareConfig('arm64');

    // assert
    assert.equal(maker.name, 'squirrel');
    assert.equal(maker.config.setupExe, 'VarynthSetup.exe');
    assert.equal(maker.config.exe, 'Varynth.exe');
    assert.doesNotMatch(maker.config.name, /-/u);
    assert.equal(
      maker.config.iconUrl,
      'https://pixel-brewery.github.io/varynth/releases/0.1.0/shared/varynth.ico',
    );
    for (const option of [
      'windowsSign',
      'certificateFile',
      'certificatePassword',
      'signWithParams',
    ]) {
      assert.equal(option in maker.config, false, option);
    }
    assert.throws(
      () =>
        CreateInstallerMaker({
          platform: 'win32',
          version,
          updateBaseUrl: 'http://example.invalid',
        }),
      /credential-free HTTPS/u,
    );
  });

  it('installs the packaged executable from the Debian package', async () => {
    // arrange
    const maker = CreateInstallerMaker({ platform: 'linux', version });

    // act
    await maker.prepareConfig('arm64');

    // assert
    assert.equal(maker.name, 'deb');
    assert.equal(maker.config.options.name, 'varynth');
    assert.equal(maker.config.options.bin, 'Varynth');
    assert.ok(statSync(maker.config.options.icon).isFile());
    assert.throws(() => CreateInstallerMaker({ platform: 'freebsd', version }), /no installer/u);
  });
});
