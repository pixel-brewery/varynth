# Desktop updates

**Document status: Implemented current state.** Main-owned update checks, the
verified in-app installer download, installation handoff, the preload bridge and
the renderer surfaces exist with colocated unit tests. No Varynth release has been
published yet, so a real channel check, a download from GitHub Releases and an
installation on macOS or Windows have not been exercised. The
[release pipeline](releases.md) owns publication; this page owns the
installed application's side of that contract. The user workflow is described in
[Keep Varynth up to date](../../product/updates/README.md).

## Distribution contract

Updates are installer-only. There is no Squirrel, ZIP or native auto-update feed.
Only ARM64 installers are published.

| Item              | Contract                                                                                                 |
| ----------------- | -------------------------------------------------------------------------------------------------------- |
| Origin            | Compiled into Main; default `https://pixel-brewery.github.io/varynth`                                    |
| Origin override   | Build-time `VARYNTH_UPDATE_BASE_URL`; HTTPS, no credentials, query or fragment; unset/empty → default    |
| Channel pointer   | `GET <origin>/channels/<stable\|canary>/<darwin\|win32>/arm64/installer.json`                            |
| Pointer request   | No query string, `Accept: application/json`, `cache: 'no-cache'`, 15-second deadline, 16 KiB body        |
| Pointer schema    | `{ schemaVersion: 1, version, platform, architecture: 'arm64', artifact: { name, bytes, sha256, url } }` |
| Version           | Numeric `major.minor.patch`, every component at most 65535                                               |
| macOS installer   | `Varynth-darwin-arm64-<version>.dmg`                                                                     |
| Windows installer | `VarynthSetup.exe`                                                                                       |
| Artifact URL      | Exactly `https://github.com/pixel-brewery/varynth/releases/download/v<version>/<name>`                   |

`apps/desktop/tools/build.mjs` validates the origin and fails the build for an
invalid override. Main parses the compiled value again. A missing pointer (HTTP 404)
means the channel has no release yet and is reported as up to date. Any other
non-success status, a redirect away from HTTPS, a platform or architecture
mismatch, a file name other than the expected one or an artifact URL that differs
from the exact GitHub Release URL fails the check. The manifest's `sha256` must be
lower-case hexadecimal; `bytes` is a positive integer of at most 4 GiB.

## Runtime lifecycle

`UpdateCoordinator` in Electron Main owns an exhaustive state union:

| State         | Additional data                   | Meaning                                               |
| ------------- | --------------------------------- | ----------------------------------------------------- |
| `disabled`    | `reason`                          | No checks run                                         |
| `idle`        | optional `lastCheckedAt`          | No newer installer, or no check completed yet         |
| `checking`    | —                                 | The channel pointer is being read                     |
| `available`   | `targetVersion`                   | A newer installer can be downloaded                   |
| `downloading` | `targetVersion`, `progress` (0–1) | The installer is streamed and hashed                  |
| `ready`       | `targetVersion`, `downloadedAt`   | A verified installer waits for `Restart to update`    |
| `failed`      | `code`                            | `CHECK_FAILED`, `DOWNLOAD_FAILED` or `INSTALL_FAILED` |

Every state also carries `currentVersion` and `channel`. Disabled reasons are
checked in this order: `development` (unpackaged build), `unsupported-platform`
(not macOS or Windows; Linux packages are updated by the operating system's
package manager), `unsupported-architecture` (not ARM64) and `not-configured`
(no valid origin). Raw errors, URLs, file paths and digests never enter a state.

Main checks 15 seconds after the first window has loaded, then hourly, after system
resume and screen unlock, and one second after a channel change. A check is skipped
while one is running, during a download and while an installer is ready. A newer
pointer version produces `available`; the running or an older version produces
`idle`. A channel change is refused while `checking` or `downloading`; otherwise it
discards an available or already downloaded installer.

The selected channel is a Main-owned host preference stored in
`<desktop profile>/update-settings.json` as `{ "version": 1, "channel": ... }`.
It is written atomically with mode `0600`. Missing, oversized or invalid content
selects Stable. It is not part of the shared workspace database or project files.

### In-app installer download

`download` is accepted only in `available`. Main answers `started` and publishes
progress; a repeated request during the same download does not start a second
transfer. The adapter:

1. Re-validates the retained version, file name and exact release URL.
2. Creates `<OS temp>/varynth-updates` with mode `0700`, requires a private,
   non-symlinked directory owned by the current user (POSIX) and removes earlier
   entries.
3. Creates a fresh `<version>-<random>` directory and opens the file exclusively
   with mode `0600`.
4. Fetches with redirects followed; a non-success status, missing body, final URL
   other than HTTPS or a mismatching uncompressed `Content-Length` fails before
   writing.
5. Streams and hashes with SHA-256, aborting once more bytes arrive than declared
   or no chunk arrives for 60 seconds.
6. Requires exactly the declared size and digest. Any failure or cancellation
   removes the whole fresh directory.

Progress is published at most once per whole percent and at most every 150 ms.
Failure publishes `DOWNLOAD_FAILED`; the next check offers the update again. The
verified path stays in Main memory only, so a restart does not reuse it.

### Installation

`install` is accepted only in `ready` and is single-flight. Main cannot see unsaved
renderer input, so it first shows a native confirmation with **Beenden und
aktualisieren** and the default **Später**. **Später** answers `deferred` and keeps
the ready installer and the runtime unchanged. After confirmation Main:

1. Re-reads the installer and requires the declared size and SHA-256 again. A
   changed file publishes `INSTALL_FAILED` and answers `not-ready` without stopping
   anything.
2. Stops scheduled checks and rejects further update requests.
3. Logs out its window session and stops only the runtime this desktop owns through
   the existing `BackendProcess` shutdown. An attached desktop never stops a
   browser-owned runtime.
4. Opens the verified installer with the operating system (`shell.openPath`): macOS
   mounts the DMG, Windows runs the setup program. Only files in a direct child
   directory of the download root can be opened.
5. Quits the application.

Stopping the runtime first prevents a newly installed instance from attaching to a
runtime that is still shutting down or failing the single-instance lock. If runtime
cleanup cannot be confirmed, the installer is not opened. In that case, and when
the operating system cannot open the installer, Main shows a native error and
quits; the next launch offers the update again. Browser clients attached to a
desktop-owned runtime lose their connection, as on every desktop quit.

### Windows installer lifecycle

The Windows setup program is a Squirrel.Windows installer. Squirrel starts the
installed executable with exactly one lifecycle flag. Main handles it before it
sets the application name, creates the profile, takes the single-instance lock,
opens a window or starts a runtime:

| Flag                                       | Action                                                        |
| ------------------------------------------ | ------------------------------------------------------------- |
| `--squirrel-install`, `--squirrel-updated` | `..\Update.exe --createShortcut=<executable name>`, then quit |
| `--squirrel-uninstall`                     | `..\Update.exe --removeShortcut=<executable name>`, then quit |
| `--squirrel-obsolete`                      | Quit immediately                                              |

`Update.exe` is resolved one directory above `app-<version>\Varynth.exe`. Main
quits once the helper closes or fails, or immediately if it cannot be spawned. Other
platforms and ordinary launches ignore these flags. After `--squirrel-firstrun`,
the first update check runs after 10 seconds instead of 15. No third-party startup
package is used.

## Renderer bridge

The sandboxed preload adds a frozen `updates` object to `window.varynthHost`:
`get()`, `check()`, `download()`, `setChannel(channel)`, `install()` and
`subscribe(listener) → unsubscribe`. It rejects unknown channels before IPC and
parses every response and pushed state against the contract in
`apps/desktop/src/contracts/UpdateContract.ts`; unknown keys are rejected. Main
accepts the requests only from the current window's main frame at the admitted
runtime origin. The browser surface has no bridge; the renderer re-validates the
state before using it.

| Request        | Response                                                 |
| -------------- | -------------------------------------------------------- |
| `get`, `check` | Update state                                             |
| `download`     | `{ outcome: 'started' \| 'not-available' }`              |
| `setChannel`   | `{ accepted: boolean, state }`                           |
| `install`      | `{ outcome: 'installing' \| 'deferred' \| 'not-ready' }` |

`DesktopUpdates` in `libs/frontend/core` shares the state with the header action
and the settings card in `libs/frontend/shell`. The header shows the compact
download action while `available`, a filling Mosaik button with the percentage
while `downloading`, **Jetzt aktualisieren** while `ready` and a pointer
to the settings for download or installation failures. The **Updates** card on
**Einstellungen** shows the status, installed version, last check, release channel,
the manual check and the same download/install actions.

## Local implementation map

| Responsibility                          | Owner                                                                      |
| --------------------------------------- | -------------------------------------------------------------------------- |
| IPC contract and validation             | `apps/desktop/src/contracts/UpdateContract.ts`                             |
| State machine and schedule              | `apps/desktop/src/main/updates/UpdateCoordinator.ts`                       |
| Channel pointer, download, verification | `apps/desktop/src/main/updates/InstallerUpdateFeed.ts`                     |
| Installation sequence                   | `apps/desktop/src/main/updates/DesktopUpdateHost.ts`                       |
| Channel preference                      | `apps/desktop/src/main/updates/UpdateSettingsStore.ts`                     |
| Squirrel lifecycle flags                | `apps/desktop/src/main/squirrel/SquirrelStartup.ts`                        |
| Window wiring, dialogs, power events    | `apps/desktop/src/main/main.ts`                                            |
| Bridge                                  | `apps/desktop/src/preload/main.ts`                                         |
| Origin define                           | `apps/desktop/tools/build.mjs`                                             |
| Renderer state                          | `libs/frontend/core/src/desktop/DesktopUpdates.ts`                         |
| Header action and settings card         | `libs/frontend/shell/src/views/updates`, `views/info/WorkspaceUpdatesView` |

## Verification and remaining acceptance

Colocated tests cover the contract parsers, origin validation, manifest validation
including untrusted names and URLs, private streaming with progress, removal of
partial and earlier downloads, size/digest/redirect failures, cancellation, opening
only owned installers, the disabled reasons, schedule, channel changes, progress
throttling, failure recovery, the confirmation/verification/stop/open/quit order,
deferral, the Squirrel lifecycle flag mapping and the renderer store. These tests use synthetic responses.

Release acceptance must additionally check the live channel pointers, download the
published installers from GitHub, install on macOS ARM64 (ad-hoc signed DMG) and
Windows ARM64, confirm that the runtime stopped before the installer opened, that
saved projects and the channel preference survive, and that x64 and Linux builds
show their disabled reason.
