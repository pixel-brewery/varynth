# Desktop releases and downloads

**Document status: Implemented current state.** The release, promotion and
website workflows, installer creation and the publication tools exist in source.
No Varynth release has been published yet: the first release, the protected-main
push by the release App, Windows/Linux installers and native installation are
separate acceptance steps (see [Acceptance](#acceptance-and-open-prerequisites)).

Varynth publishes installer-only ARM64 releases for macOS, Windows and Linux.
GitHub Releases are the durable store for installers and version metadata. GitHub
Pages serves the landing page, its download section and the update feeds, rebuilt
from those Releases on every deployment. The in-app update check that reads the
feeds is owned by the desktop host and described in [desktop updates](updates.md); this page owns production and
publication.

## Release contract

| Item             | Contract                                                                                                                                                                                                                                                                                           |
| ---------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Repository       | `pixel-brewery/varynth`, immutable ID `1446474038`, public, default branch `main`. Every workflow job that can publish is bound to that ID and to `main`.                                                                                                                                          |
| Version          | Root `package.json` `version`, numeric `major.minor.patch`, each part ≤ 65535 (Windows version fields). Tag `v<version>`.                                                                                                                                                                          |
| Installers       | `Varynth-darwin-arm64-<version>.dmg`, `VarynthSetup.exe`, `varynth_<version>_arm64.deb`.                                                                                                                                                                                                           |
| Release assets   | Exactly the three installers, `manifest.json` and `varynth.ico`. Asset URL: `https://github.com/pixel-brewery/varynth/releases/download/v<version>/<name>`.                                                                                                                                        |
| Update origin    | Default `https://pixel-brewery.github.io/varynth`. The repository variable `VARYNTH_UPDATE_BASE_URL` may replace it with a credential-free HTTPS URL without query or fragment that equals the Pages `html_url`. Builds compile the resolved value into Electron Main.                             |
| Version manifest | `releases/<version>/manifest.json`: `{ schemaVersion: 1, version, sourceCommit, createdAt, files: [{ platform, architecture: 'arm64', name, bytes, sha256, url }] }`. `sourceCommit` is the tagged release commit; `sha256` is lowercase hex. The icon is `releases/<version>/shared/varynth.ico`. |
| Channel pointer  | `channels/<stable\|canary>/<darwin\|win32\|linux>/arm64/installer.json`: `{ schemaVersion: 1, version, platform, architecture: 'arm64', artifact: { name, bytes, sha256, url } }`.                                                                                                                 |
| Channels         | Stable is the release GitHub marks as **Latest**. Canary is the highest complete numeric release. Before the first release no channel files exist; the feeds answer HTTP 404.                                                                                                                      |
| Signatures       | macOS: ad-hoc bundle seal (`identity: '-'`), no Hardened Runtime, no notarization. Windows and Debian: unsigned. No certificate input is supported.                                                                                                                                                |

Published bytes are immutable. A release whose tag already exists, or whose
assets differ from its manifest, stops the run.

## Continuous release

[`release.yml`](../../../.github/workflows/release.yml) runs for every push to
`main` and for `workflow_dispatch` with `specifier` (`patch`, `minor`, `major`)
and an optional `source_sha`. A push whose complete diff the
[CI classifier](../../../tools/ci/ClassifyCiChanges.mjs) marks documentation-only
stops after classification. A manual dispatch always runs the full pipeline.
[`dependabot-merge.yml`](../../../.github/workflows/dependabot-merge.yml) dispatches
the release with `source_sha` set to its merge commit; a mismatch stops before
versioning.

The first release is an explicit owner decision. Until a stable `v*` tag exists,
pushes and `source_sha` dependency requests stop after classification with a
notice; only a manual dispatch without `source_sha` prepares a release. Automatic
patch releases start once the first release is published.

```mermaid
flowchart LR
    changes[changes] --> configure[configure]
    configure --> verify[verify: Ubuntu / macOS / Windows]
    configure --> macos[macOS arm64 DMG]
    configure --> windows[Windows arm64 Squirrel EXE]
    configure --> linux[Linux arm64 DEB]
    verify --> publish
    macos --> publish
    windows --> publish
    linux --> publish[publish: release-main]
    publish --> site[update-site: publish-pages.yml]
```

1. **configure** checks the repository identity and the Pages origin, then runs
   `nx release` exactly once. Without a stable `v*` tag it adds `--first-release`
   and starts from the committed version. Nx is configured with
   `adjustSemverBumpsForZeroMajorVersion: false`, so `minor` from `0.0.0` yields
   `0.1.0`. The result is one commit `chore(release): publish <version> [skip ci]`
   changing only `package.json`, `yarn.lock` and `CHANGELOG.md`, plus an annotated
   tag. Both travel to later jobs as an internal Git bundle; nothing is pushed yet.
2. **verify** runs `yarn verify:source` and `yarn build` on Ubuntu, macOS and
   Windows for that exact commit.
3. **macos**, **windows** and **linux** each check out the same commit on a native
   ARM64 runner (`macos-latest`, `windows-11-arm`, `ubuntu-24.04-arm`), build with
   `VARYNTH_UPDATE_BASE_URL`, package and verify the packaged version and compiled
   origin, then create the installer. macOS additionally runs the packaged-runtime
   probe, verifies the strict ad-hoc seal without the runtime flag and runs
   `hdiutil verify`. Linux checks the Debian package name, version and architecture.
   Native runners are required because packaging stages the host-installed runtime
   closure, which includes platform-specific native modules.
4. **publish** (environment `release-main`) requires `main` to still equal the
   triggering commit, re-verifies the bundle, prepares the assets and manifest and
   writes the release notes. It then requires the release App configuration: a
   missing `RELEASE_APP_ID` or `RELEASE_APP_PRIVATE_KEY` stops the run with an
   error before anything is pushed or published. Otherwise it mints a
   repository-scoped App token, atomically pushes the release commit to `main` and
   the tag, stages a draft Release with all five assets, verifies the draft by ID,
   publishes it as **Latest** and verifies the public download URLs.
5. **update-site** calls the Pages workflow with the new version as expected
   Stable and Canary.

The `[skip ci]` subject keeps the metadata commit from starting another release.
Registry access, Release APIs, Pages and workflow dispatch use the job's native
`GITHUB_TOKEN`; only the atomic push uses the App token.

Maintainers start releases from the command line with `yarn release:patch`,
`yarn release:minor` or `yarn release:major` (`gh workflow run release.yml`).
`yarn release:dry-run` previews the next patch version and changelog without
writing files, commits or tags. `yarn release:nx` exposes the configured Nx
command; it never publishes packages.

## Select Stable and refresh downloads

[`promote-release.yml`](../../../.github/workflows/promote-release.yml) is a manual
dispatch with a published `version`, running in the `stable` environment. It
downloads the version's manifest and every installer, compares bytes and SHA-256,
checks the GitHub Release assets against the manifest, marks the Release
**Latest** and rebuilds the site. Nothing is rebuilt or re-signed.

[`refresh-downloads.yml`](../../../.github/workflows/refresh-downloads.yml) reacts to
a published or edited Release by dispatching the Pages workflow on `main`. It does
not use data from the Release event. Releases published by the release workflow
use `GITHUB_TOKEN` and therefore do not trigger it; that workflow already refreshes
the site.

## Website and update feeds

[`publish-pages.yml`](../../../.github/workflows/publish-pages.yml) deploys on
changes to `site/`, `tools/release/`, the application icon or the workflow; on
dispatch (including the Dependabot `expected_head_sha` request); and as a
reusable workflow with `stable-version` and `advance-canary`. It:

1. validates the repository, the origin and the Actions build type of Pages;
2. reconstructs metadata from public Releases with
   [`CollectDownloadMetadata.mjs`](../../../tools/release/CollectDownloadMetadata.mjs),
   validating each release identity, manifest, asset digest and redirect host;
3. builds the complete site with
   [`BuildDownloadSite.mjs`](../../../tools/release/BuildDownloadSite.mjs): the
   reviewed `site/` files, the application icon, every version's manifest and icon
   and both channel pointers;
4. requires GitHub Latest to equal a requested Stable version (and Canary to equal
   it when `advance-canary` is set);
5. deploys one Pages artifact and fetches every deployed file to compare its bytes.

The landing page keeps its reviewed content. Two marked regions in
`site/index.html` (`varynth:availability` and `varynth:downloads`) are replaced by
[`RenderDownloadPage.mjs`](../../../tools/release/RenderDownloadPage.mjs) once a
release exists: the hero links to the downloads, and a script-free section lists
the three Stable installers with size and SHA-256, a newer Canary when present,
installation notes and the Releases archive. Without a release, the source page is
deployed unchanged. The static Content-Security-Policy stays in place.

## Installers

`apps/desktop/tools/package.mjs` stays the only packaging owner: it stages the
built desktop, backend and portal with the resolved runtime dependency closure and
runs Electron Packager for the host. On macOS it applies the ad-hoc seal with
`identityValidation: false` and Hardened Runtime disabled; the ad-hoc identity has
no Team ID, so library validation would reject the embedded Electron Framework.
The application directory is not an ASAR archive, as before.

[`installer.mjs`](../../../apps/desktop/tools/installer.mjs) (`yarn package:installer`)
wraps that recorded artifact with the matching Electron Forge maker, invoked
directly without the Forge CLI:

- **DMG** (`@electron-forge/maker-dmg`, UDZO): the app, an `/Applications` link and
  the passive text guide
  [`Read me first - Open Varynth.txt`](../../../apps/desktop/resources/macos/Read%20me%20first%20-%20Open%20Varynth.txt)
  in a 658 × 498 window. A transient `hdiutil detach` lost-mount failure is retried
  twice.
- **Squirrel EXE** (`@electron-forge/maker-squirrel`, no MSI): package `varynth`,
  `Varynth.exe`, setup icon `varynth.ico`. When an update origin is set, the
  Control Panel icon URL is `<origin>/releases/<version>/shared/varynth.ico`.
- **DEB** (`@electron-forge/maker-deb`): package `varynth`, binary `Varynth`,
  section `devel`, maintainer Pixel Brewery.

The tool refuses non-ARM64 hosts and a packaged version older than the workspace,
copies the single expected file to `.codex-work/native/installer/<name>` and
records its size and SHA-256 in `.codex-work/native/installer.json`. Maker
by-products (Squirrel `RELEASES` and `.nupkg`) are never published.

The macOS guide explains, in English and German, copying the app, the blocked
first launch, the app-specific **Privacy & Security → Open Anyway** approval and
its limits on managed Macs. It requires no Apple Developer membership and changes
no global security setting. It does not establish publisher trust.

## Acceptance and open prerequisites

The publication tools have colocated `node:test` specs (`yarn test:release-tooling`,
part of `yarn verify:source`), including a policy check of the workflows in
[`ValidateReleaseWorkflows.mjs`](../../../tools/release/ValidateReleaseWorkflows.mjs).
The CI package job creates and verifies the macOS DMG on every code change.

Before the first release the owner must:

- install the release App `5547670` for this repository and store
  `RELEASE_APP_PRIVATE_KEY` only in the `release-main` environment;
- add that App as the only bypass actor of the `main: pull requests and verified CI`
  ruleset, so its metadata push can reach protected `main`;
- dispatch the first release as `minor` (`yarn release:minor`), which publishes
  `0.1.0`.

Each release separately requires its successful workflow run, verified assets and
deployed feeds. The Windows Squirrel and Debian installers are built only in that
workflow; their installation, first start and uninstall need their own native
evidence. Squirrel starts the installed application with `--squirrel-*` lifecycle
arguments; handling them belongs to Electron Main. Gatekeeper approval of a
downloaded DMG needs a manual check on a Mac.

## Local implementation map

| Responsibility                                  | Owner                                                                                                                       |
| ----------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------- |
| Version, changelog and tag preparation          | `nx.json` `release`, `CHANGELOG.md`                                                                                         |
| Release, promotion, refresh and Pages workflows | `.github/workflows/`                                                                                                        |
| Host packaging and ad-hoc seal                  | `apps/desktop/tools/package.mjs`                                                                                            |
| Installer makers and macOS guide                | `apps/desktop/tools/installer.mjs`, `apps/desktop/resources/macos/`                                                         |
| Installer names, origin and version rules       | `tools/release/ReleaseContract.mjs`                                                                                         |
| Packaged version/origin check                   | `tools/release/VerifyReleasePackage.mjs`                                                                                    |
| Assets, manifest and channel pointers           | `tools/release/PrepareUpdatePublication.mjs`                                                                                |
| Release asset verification                      | `tools/release/VerifyPublishedReleaseAssets.mjs`                                                                            |
| Stable selection download check                 | `tools/release/FetchPublishedRelease.mjs`                                                                                   |
| Metadata reconstruction, site build and check   | `tools/release/CollectDownloadMetadata.mjs`, `BuildDownloadSite.mjs`, `RenderDownloadPage.mjs`, `VerifyPagesDeployment.mjs` |
