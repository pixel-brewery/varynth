# Contributing to Varynth

Varynth is maintained under Pixel Brewery. Issues, pull requests and security reports
use [pixel-brewery/varynth](https://github.com/pixel-brewery/varynth). Contributions are
accepted under the [MIT License](LICENSE) and the [Code of Conduct](CODE_OF_CONDUCT.md).

## Building from source

Requirements:

- Node.js 24.15 or newer and Corepack; the root manifest pins the Yarn version.
- Python 3 for the repository agent configuration check.
- A GitHub token with `read:packages` for the pinned `@pixel-brewery` dependencies.

Mosaik, Archipel, Synapse, NGPEL and Presenter are installed from GitHub Packages. A
sibling source checkout is not required. Public GitHub npm packages still require
registry authentication. Supply an existing token through `GITHUB_TOKEN`, or use an
already authenticated GitHub CLI; never commit a token or put one in a pull request,
log or screenshot.

```bash
corepack enable
yarn install:authenticated
yarn start
```

`yarn start` builds the API, portal and desktop, starts or attaches to the local
runtime and opens a one-use link in the browser. `yarn start:desktop` opens the
Electron app. See [Run locally](README.md#run-locally) for data directories and
runtime ownership; use isolated data directories when verifying changes.

## Making a change

Read [AGENTS.md](AGENTS.md), the local `varynth-architect` skill and the
[agreed plan](docs/plans/implementation.md) first.

- Implement in database → backend → frontend order. Schema and migrations belong to
  `apps/database`; backend and frontend feature libraries stay separate.
- Backend changes update the OpenAPI contract and the generated feature clients with
  `yarn api:generate`; `yarn api:check` must pass.
- Use Mosaik components and the Presenter/Command/Signal Forms patterns for frontend
  changes. Apply the Varynth Designer skill to every UI decision.
- Imported code is data. Assistance and plugin activation stay explicit user actions.
- Documentation must describe the implemented behavior.

## Verification

```bash
yarn verify:source
yarn package:smoke
```

`verify:source` covers agent configuration, documentation links, formatting,
localization, UI rules, design references, lint, database and API contracts, tooling
specs, types and unit tests. `package:smoke` builds an ad-hoc sealed (not
certificate-signed) host package and starts its runtime. `yarn verify` runs both. Use `yarn nx show project <project> --json` to
find a focused target.

For documentation-only pull requests, merge groups and pushes, CI classifies the
complete diff before installing dependencies. Prose, documentation artwork and license
notices only run the documentation link check, and the three OS contexts report a
lightweight explanation on Linux. Code, configuration, agent instructions, generated
design references (`DESIGN.md`, `COMPONENTS.md`, `DESIGN-SYSTEM.md`, `design-system/`)
and mixed changes retain the complete pipeline. Manual runs and unavailable history
also run everything. The classifier is
[tools/ci/ClassifyCiChanges.mjs](tools/ci/ClassifyCiChanges.mjs).

## Pull requests and dependency updates

`main` accepts changes only through pull requests. Branch from `main`, use
conventional commit subjects and keep changes focused. Follow the pull request
template and update the owning documentation when a contract or workflow changes.
The `Repository Quality` workflow reports these required contexts:

- `Agents, Format, Lint, Typecheck, Test and Build (ubuntu-latest)`
- `Agents, Format, Lint, Typecheck, Test and Build (macos-latest)`
- `Agents, Format, Lint, Typecheck, Test and Build (windows-latest)`
- `Package smoke test`
- `Quality Gate`

The three source-quality jobs run `yarn verify:source` and `yarn build` as one OS
matrix with `fail-fast: false`. The package smoke test runs on macOS.
Documentation-only changes keep all three matrix contexts as explanation jobs and
skip the package smoke test. `Quality Gate` requires a successful classification and
documentation check and then accepts exactly the selected lightweight path or the
complete successful path.

Force-push and deletion of `main` are blocked, and `v*` tags cannot be deleted.
Required approving reviews are zero because `RueDeRennes` is the sole maintainer.

Dependabot checks npm packages and GitHub Actions weekly and groups related package
families. A Dependabot pull request whose required checks are green is squash-merged
by [dependabot-merge.yml](.github/workflows/dependabot-merge.yml), which runs when
`Repository Quality` finishes and hourly. A merge made with `GITHUB_TOKEN` starts no
push workflows, so the workflow then dispatches CI and, when its paths changed, the
project website with the merge commit.

## Website

The [project website](https://pixel-brewery.github.io/varynth/) is the static page in
`site/` plus a download section generated from published releases.
[publish-pages.yml](.github/workflows/publish-pages.yml) rebuilds the complete site
from GitHub Releases and deploys it to GitHub Pages when `site/`, `tools/release/`, the
workflow or the application icon changes on `main`, after every release or Stable
selection, and when a release is edited. Before the first release the source page is
deployed unchanged. Keep the two marked `varynth:` regions in `site/index.html`; the
generator replaces them, and the static Content-Security-Policy must stay.

## Releases

Every non-documentation push to `main` publishes a patch release of the desktop
application: ARM64 installers for macOS (DMG), Windows (Squirrel EXE) and Linux (DEB).
Automatic releases start after the first release, which is always dispatched
explicitly. Explicit releases are dispatched from `main`:

```bash
yarn release:patch
yarn release:minor
yarn release:major
yarn release:dry-run
```

`release:dry-run` previews the next version and changelog with Nx without writing
files, commits or tags. Never create versions, tags or GitHub Releases by hand: the
[release workflow](.github/workflows/release.yml) prepares one metadata-only commit
(`package.json`, `yarn.lock`, `CHANGELOG.md`) and tag, verifies and builds it on
native ARM64 runners, and only then pushes commit and tag atomically through the
dedicated release App and publishes the Release. The App token is used for nothing
else; its private key lives only in the `release-main` environment. Without that
configuration the run stops before publication.

The macOS app has an ad-hoc seal and is not notarized; Windows and Debian installers
are unsigned. GitHub **Latest** is the Stable channel and the highest release is
Canary. [promote-release.yml](.github/workflows/promote-release.yml) selects an older
published version as Stable without rebuilding it. `yarn make` builds the local host
installer under `.codex-work/native/installer` for verification only. The root
`package.json` keeps `private: true` because the application is not published as an
npm package. See [desktop releases](docs/architecture/desktop/releases.md) for the
complete contract and the owner prerequisites.

## Security and reference repositories

Report vulnerabilities through [SECURITY.md](SECURITY.md), never in a public issue.

Reference checkouts of other Pixel Brewery projects are material for maintainers, not
installation dependencies. Contributors without access should describe the intended
behavior in their pull request. Copyright, upstream provenance and third-party license
notices remain part of the source.
