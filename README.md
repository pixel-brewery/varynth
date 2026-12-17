<p align="center">
  <img src=".github/assets/varynth-hero-v2.png" alt="Varynth graphite V mark beside an illustrated Orbit Demo token table and inspector with integrated macOS window controls" width="1200" />
</p>

# Varynth

**Designed to make systems make sense.**

Bring tokens, themes, components and documentation into one local workspace.
Understand the relationships. Review the changes. Keep the context.

[Workflow](#from-import-to-reviewed-change) · [Capabilities](#what-it-does) · [Run locally](#run-locally) · [Current status](#current-status) · [Architecture](#architecture-and-development) · [Documentation](docs/README.md)

> **Local development implementation.** Browser and Desktop share saved projects
> without a product account. The [verification record](docs/development/verification.md)
> separates completed local checks from remaining provider, Figma and platform acceptance.

## Why Varynth exists

A design system is more than a list of values. A color has a meaning, a theme
changes how it resolves, a component depends on it, and a guideline explains when
to use it. Those relationships are easy to lose when tokens, design files,
component catalogs and documentation live in separate places.

Varynth brings that context into a project you can inspect and change together.
Original definitions and imported files remain available alongside resolved
values, documented bindings and saved revisions. You can follow a proposed
change back to its starting point before deciding to keep it.

The current application runs locally in the browser and as an Electron desktop
app. Both use the same saved workspace. Cloud collaboration and a public plugin
store belong to later milestones.

## From import to reviewed change

| Step                         | Work in Varynth                                                                                                                                      |
| ---------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------- |
| **Start a project**          | Create an empty design-system project with its own name and namespace, or explicitly choose the supplied Orbit example.                              |
| **Bring in the context**     | Open the format-specific export guide, select a supported package, inspect recognized content, diagnostics and differences, then confirm the import. |
| **Understand the system**    | Explore tokens and aliases, compare declared theme contexts, and inspect component records, assets and documentation.                                |
| **Make a deliberate change** | Edit a token or document, or review a proposal from an activated local plugin or an explicitly configured assistant.                                 |
| **Review and keep it**       | Compare the proposed definition, save a new revision and export a project ZIP with its preserved sources and assets.                                 |

Saved projects remain on the device through the shared local backend. Unsaved
fields belong to the current window and can be lost on reload. Changes carry a
starting revision, so an outdated edit cannot silently overwrite a newer version.

The hero is an illustrated product composition using synthetic Orbit Demo data.
The selectable Orbit package contains 24 tokens, six aliases, two contexts, three
component records, documentation and an asset. It is never inserted automatically.

## What it does

- **Import with review.** Read recognized DTCG/Resolver 2025.10, Tokens Studio,
  [Claude Design packages](docs/product/projects/README.md#claude-design-packages),
  Mosaik and Varynth project profiles. Inspect diagnostics and
  mapping limits before committing; retain original bytes and unknown extensions.
- **Prepare the source files.** Six [export guides](docs/product/projects/README.md#find-the-right-export-files)
  explain supported file workflows, including the prepared Figma development
  transfer. Switching instructions preserves the selected files and import preview.
- **Inspect definitions and relationships.** Follow token paths, source values,
  resolved values and alias dependencies. Typed previews keep the value visible
  alongside its representation.
- **Compare theme contexts.** See how the same tokens resolve across selected
  contexts. The managed system's theme remains independent of Varynth's own
  light/dark appearance.
- **Keep the surrounding system.** Browse component metadata and explicit token
  bindings, supported static previews, assets and editable Markdown documents.
  Imported component source stays preserved as data.
- **Version and transfer.** Save immutable revisions, review differences and export
  a selected definition with its referenced originals and assets in a project ZIP.
  In Desktop, bind a repository parent to a managed
  [`design-system` folder](docs/product/projects/README.md#keep-a-saved-projection-in-a-repository-folder)
  that receives subsequent saved revisions as versionable files.
- **Extend deliberately.** Inspect a local plugin's fingerprint and permissions,
  activate it explicitly, and review its validated result. The accepted browser
  transformation path includes saving a proposal as a new revision.
- **Ask with context.** Optional assistance uses a selected project document,
  including valid unsaved edits, for an explicit explanation or proposal request.
  Responses enter the same project-review workflow.

See the [feature catalog](docs/features/index.md) for availability and the
[product handbook](docs/product/README.md) for limits and recovery.

## Run locally

The `@pixel-brewery` packages are public on GitHub Packages, which still requires
a GitHub token for installation. Use the supported Node version and pinned Yarn
version in [package.json](package.json). Supply an existing registry credential
as `GITHUB_TOKEN`, or use an already authenticated GitHub CLI. The installation
helper passes the credential to the package process without writing it into
project files.

```sh
yarn install:authenticated
yarn start
```

The launcher builds the API, portal and desktop in order, starts or attaches to
the local runtime, and opens a one-use link in the OS browser. It requires no
product account or separately installed database.

```sh
yarn start:desktop
yarn start --no-build
yarn start --no-build --no-open
```

`start:desktop` opens the Electron app. `--no-build` uses existing outputs;
`--no-open` keeps browser mode available for controlled checks without opening a
browser or printing a session link. Ctrl+C stops processes owned by that launcher.
An attached client leaves another host's runtime running; closing the runtime
owner disconnects its clients.

Projects default to the platform application-data directory. `VARYNTH_DATA_DIR`
can select an absolute private directory at startup. A project's repository
folder is a separate saved-revision projection; it does not relocate the shared
database or native profiles. The selected path is remembered locally, and
external file edits are not automatically imported. Workspace name, appearance
and panel widths belong to the current frontend profile. See
[workspace preferences](docs/product/workspace/README.md) and
[runtime recovery](docs/architecture/runtime/README.md) before changing storage
or investigating an existing owner.

## Current status

Real browser checks cover project creation, reviewed Orbit import, token editing,
ZIP export and persistence after runtime restart. The controlled Document Note
plugin completed isolated execution, server validation, version review and an
explicit save that remained present after reload. An unsigned macOS arm64 desktop
artifact opened and displayed the same saved project as the browser. The
[verification record](docs/development/verification.md) gives the exact scope.

API and native assistant connections are optional and start only on explicit
user actions. API keys stay in backend-session memory. Real provider login and
inference remain unverified; native Codex inference is unavailable because the
pinned adapter cannot enforce the required tool policy. See
[assistance](docs/product/assistance/README.md) for supported connection paths.

The [file-based Figma transfer](docs/product/figma-transfer/README.md) is a prepared
development plugin and import profile. Its native Figma run was deliberately
deferred until a Figma-issued development plugin ID is available.

Current Claude Design exports for Strivio, Mosaik, Symphony and FLAMOX365 completed
reviewed browser imports into separate projects at revision 2. A fresh macOS
Desktop launch displayed all four saved projects. Their preserved files, theme
contexts and Varynth ZIP round-trips were checked. These structured JSON packages
use declared themes and native inventory metadata; older CSS declaration profiles
and other vendor versions retain their own compatibility limits.

Browser checks cover all six export guides, preserved import selection/preview,
dialog keyboard navigation and light/dark presentation. All four imported token
views support selection and theme switching; counted warnings remain readable
without consuming the token table's viewport. The verification record retains
the known Mosaik dialog-label limitation and the precise acceptance scope.

Importer, exporter and checker plugin roles have source and fixture coverage;
the accepted browser execution uses the transform role.

The release pipeline publishes ARM64 installers for macOS (ad-hoc sealed, not
notarized DMG), Windows (unsigned Squirrel EXE) and Linux (unsigned DEB) on
[GitHub Releases](https://github.com/pixel-brewery/varynth/releases) and the
[project website](https://pixel-brewery.github.io/varynth/). No release has been
published yet; see [desktop releases](docs/architecture/desktop/releases.md).
Native installation on Windows/Linux and certificate-signed or notarized
installers remain outside the completed local milestone. Cloud accounts, collaboration and
a public plugin store are unavailable.

## Architecture and development

Varynth follows the agreed Strivio architecture: Nx/Yarn, Angular with Mosaik
Soho and Inter, feature-owned presenters and generated API clients, and a shared
NestJS/Archipel backend with Prisma/PGlite. Electron hosts the same interface.
One local runtime owns each data directory and its embedded database lifecycle.
Synapse owns native assistant integration; Archipel Intelligence composes API
inference. See the [architecture overview](docs/architecture/README.md) and
[source-owner map](docs/architecture/workspace/README.md).

Run the full local quality gate with `yarn verify`. It checks the pinned agent
skills, documentation, formatting, translations, UI sources, generated design
documents, lint rules, Prisma schema and generated API contracts. It then runs
type checks and tests, builds the applications, and exercises the local desktop
package with isolated data. `yarn verify:source` runs everything except the package
step. Changes reach `main` through pull requests once the `Repository Quality`
checks pass; see [CONTRIBUTING.md](CONTRIBUTING.md).

```sh
yarn format:check
yarn lint
yarn intl:analyze
yarn intl:lint
yarn intl:references
yarn ui:check
yarn typecheck
yarn test
yarn build
```

Use `yarn api:generate` after changing backend schemas. It captures the API and
generates the feature clients with Quivra. Use Node.js 26 or later for this tooling.
`yarn api:check` captures the current API and compares the tracked contracts and
clients without replacing them. Database migrations live under `apps/database`.

`yarn package` builds an ad-hoc sealed (not certificate-signed) host artifact under
ignored `.codex-work/native`. `yarn package:smoke` also runs the packaged runtime
probe, and `yarn make` wraps the ARM64 host artifact in its installer.
The Figma build produces a manifest template until supplied with a real plugin
ID; its [technical contract](docs/architecture/figma-transfer/README.md) describes
the development workflow.

[AGENTS.md](AGENTS.md) and the derived
[Varynth Architect](.agents/skills/varynth-architect/SKILL.md) apply the three
pinned Pixel Brewery foundations: Architect, Designer and Technical Writer.

## Documentation and design references

- [Product handbook](docs/product/README.md): projects, assistance, plugins and local preferences.
- [Feature catalog](docs/features/index.md): customer outcomes and availability.
- [Verification](docs/development/verification.md): completed checks and remaining acceptance.
- [Agreed plan](docs/plans/implementation.md): product scope and delivery boundaries.
- [Design foundations](docs/design/design-system.md) and [screen ledger](docs/design/screens.md): Mosaik baseline and original 16-screen design reference.
- [Varynth’s own design-system project](DESIGN-SYSTEM.md): saved tokens, components and source references, with instructions for restoring the project in Varynth.
- [Contributing](CONTRIBUTING.md) and [security policy](SECURITY.md): pull requests, CI, dependency updates and private vulnerability reports.
- [Project website](https://pixel-brewery.github.io/varynth/): public overview, built from `site/` by the Pages workflow.
- [Branding assets](.github/assets/README.md): application icon, README banner and project card with generation prompts.

The historical click-dummy remains in `prototype/`. Run `yarn design:preview` to
inspect its session-only simulations independently of the application.

Varynth is available under the [MIT license](LICENSE). Bundled
[third-party notices](THIRD_PARTY_NOTICES.md) are generated from installed
distributions by `yarn notices:generate` and included in the portal/native
artifact. The historical prototype retains its own notice bundle.
