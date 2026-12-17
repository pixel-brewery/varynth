# Workspace and source owners

**Document status: Implemented current state.**

The owners below are present in the implementation. Their acceptance evidence is recorded separately in the [verification ledger](../../development/verification.md).
The historical `prototype/` remains an isolated design reference; its in-memory state
and simulations are not production domain or transport implementations.

## Application and library map

| Owner                              | Responsibility                                                                                                                                              |
| ---------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `apps/database`                    | Prisma schema, migrations, controlled seeds and database lifecycle commands/configuration.                                                                  |
| `apps/backend/api`                 | Thin process/IPC bootstrap and packaged path composition; it calls runtime's public entrypoints.                                                            |
| `apps/desktop`                     | Electron lifecycle, sandboxed window and controlled attachment to the shared local runtime.                                                                 |
| `apps/figma-plugin`                | File-based Figma development plugin; no product cloud or remote credentials.                                                                                |
| `apps/web/portal`                  | Angular bootstrap, root routes, environment configuration and composition of shell/feature providers.                                                       |
| `libs/backend/database`            | Generated Prisma client projection and Archipel database/repository integration.                                                                            |
| `libs/backend/core`                | Backend-only infrastructure contracts, transport/error helpers and cross-feature technical primitives.                                                      |
| `libs/backend/runtime`             | Reusable AppModule/Nest/Archipel assembly, OpenAPI, renderer/event hosting, startup configuration, data ownership, backend attachment and awaited shutdown. |
| `libs/backend/features/projects`   | First persisted feature: project use cases, entities, services, repositories, query factories, mapping and HTTP contracts.                                  |
| `libs/backend/features/assistance` | Session credentials, optional native/API inference and transient validated proposals.                                                                       |
| `libs/backend/features/plugins`    | Local packages, permission consent and canonical result validation.                                                                                         |
| `@pixel-brewery/presenter-angular` | Published Angular View, presenter lifecycle and command primitives consumed through the package's public entrypoint.                                        |
| `libs/frontend/core`               | Frontend transport/error handling, browser and host adapters, workspace/theme state and one multiplexed event connection.                                   |
| `libs/frontend/shell`              | Workspace frame, navigation, active-project context and shared layout state.                                                                                |
| `libs/frontend/features/projects`  | Project Views, presenters, Commands, Signal Forms and feature-owned generated API clients.                                                                  |

NGPEL Core supplies the download port, raw Web Storage access and the API result
types. Varynth's Angular transport adapter decodes and normalizes wire failures,
including Blob responses. NGPEL Forms supplies trimmed name validation within
Angular Signal Forms. NGPEL Router binds the token collection filter to the
activated URL.

The matching frontend Assistance and Plugins features own their Views, presenters and generated clients. Create further feature libraries when an implemented capability owns them. Do not
scaffold every simulated screen as a working feature or add a public-site app,
account layer or shared domain package merely to resemble another repository.

## Dependency and contract rules

Applications compose libraries; libraries never import application entry points.
Backend features consume backend core/database through explicit public exports.
The runtime exposes the actual application factory and receives absolute packaging
defaults from the executable host. It never imports `apps/backend/api`. Its
assembly consumes public feature modules; features consume core/database and do
not depend on runtime assembly, keeping that direction acyclic. The lightweight
`@varynth/backend-runtime/host` entry owns process admission without importing
Nest, persistence or feature implementations. Frontend features and shell consume
frontend core and declare the pinned `@pixel-brewery/presenter-angular` release as a package
dependency. Features expose public entry points for callers and keep their
repositories, queries and implementation folders private.

Backend/frontend source sharing is forbidden, including domain interfaces,
constants and validation schemas. OpenAPI-generated contracts are the bridge.
No `libs/shared` layer or parallel handwritten API client is introduced.

- Backend transport contracts live under the owning feature's
  `models/requests` and `models/responses`; use `Request`/`Response` naming.
- Use one runtime schema with an inferred type when the installed NestJS/Archipel
  validation, serialization and OpenAPI path supports it. Verify the complete wire
  response and generated consumer together; do not maintain duplicate contracts.
- Controllers own transport/mapping. Services own use cases and call repositories
  through `repository.execute(queryFactory(...))`. Prisma operations stay in the
  database/query boundary.
- Generate clients/models into `libs/frontend/features/<feature>/src/api/`.
  Generated files are read-only; fix their schema or generator and regenerate.
- A feature provider owns its generated `provide*Api` providers and accepts an
  explicit API root. Portal configuration composes feature providers, never their
  generated providers directly.

Use strict TypeScript, `I`-prefixed interfaces, `_`-prefixed private fields, focused
constructor injection and explicit package exports. Keep ordinary feature source
under `src/lib` and colocate meaningful specs with their production owner.

## Presentation and design contract

Concrete Angular `*View` classes have empty bodies. Stateful Views extend NGPEL
`View<Presenter>` and provide `VIEW_PRESENTER`. NGPEL binds that presenter's
initialization and disposal to the Angular View lifecycle. Varynth presenters
retain ownership of feature subscriptions, cancellation and localized error
feedback.

Presenters expose read-only signals, NGPEL Commands and Angular Signal Forms
field trees. Use `command` for synchronous work and `asyncCommand` for pending
operations. The asynchronous Command exposes `isExecuting()` and blocks
duplicate execution while pending. Its `execute()` starts work and returns
void. Await the feature operation or observe its state when completion matters.
Templates bind the public presenter members through Mosaik Angular controls.
Directives own DOM behavior and pipes own display transformations. Keep separate
TypeScript, HTML and SCSS files and use OnPush.

The [existing design contract](../../design/design-system.md) binds Mosaik Soho,
Inter, both app appearances and token-based controls/layout. App appearance and
the managed system's theme remain independent. The prototype establishes visual
intent; its fixtures and simulated side effects must be replaced by real feature
calls when the production route is implemented.

## Development catalog connection

The canonical `.vscode/mcp.json` declares one Mosaik catalog named `mosaik`,
using stdio with `command: "yarn"`, `args: ["exec", "mosaik-mcp"]` and
`cwd: "${workspaceFolder}"`. The development dependency is pinned exactly to
`@pixel-brewery/mosaik-mcp@0.1.261`; installation uses the existing GitHub
Packages configuration. Startup and calls use installed files without a package
download, registry credentials, API or database.

All seven project clients carry the same installed binary in their native shape:

| Client                     | Configuration           | Local launch contract                                                                                       |
| -------------------------- | ----------------------- | ----------------------------------------------------------------------------------------------------------- |
| VS Code / Copilot          | `.vscode/mcp.json`      | Canonical `servers.mosaik`, stdio and workspace-root cwd                                                    |
| Codex desktop, CLI and IDE | `.codex/config.toml`    | Yarn command/args, cwd `.`, 30-second startup and 60-second tool timeout                                    |
| Claude Code                | `.mcp.json`             | `mcpServers.mosaik`, explicit stdio; root `CLAUDE.md` imports `AGENTS.md` and routes to the native Designer |
| GitHub Copilot CLI         | `.github/mcp.json`      | `mcpServers.mosaik`, stdio and `tools: ["*"]`                                                               |
| Cursor                     | `.cursor/mcp.json`      | `mcpServers.mosaik`, Yarn command/args                                                                      |
| Gemini CLI                 | `.gemini/settings.json` | `mcpServers.mosaik`, cwd `.`, 60-second timeout; context includes `AGENTS.md`                               |
| OpenCode                   | `opencode.json`         | Local command `['yarn', 'exec', 'mosaik-mcp']`, enabled and 30-second timeout                               |

These small client definitions are maintained directly; there is no new
synchronization framework. Update their Mosaik entries together when changing the
canonical registry. Preserve unrelated server entries, client preferences and
sandbox policies. The existing `yarn verify:skills` / `tools/workspace/check-skills.py` checks all seven shapes and
rejects missing definitions, HTTP/download drift, disabled entries, incompatible
client-specific fields and the legacy duplicate alias. The colocated
`tools/workspace/check-skills.spec.py` exercises these negative boundaries. The check also retains the
three pinned foundation/provenance checks.

Start local clients from the trusted project root, load the project instructions
and approve/reconnect the named server through each client's existing mechanism.
A configuration on disk does not inject tools into an already-running session or
prove a successful connection. Verify the real initialization/tool discovery
separately after configuration changes.

The native Designer's shared mandatory catalog procedure runs through this local
package. Report its version and compare installed component/theme APIs with the
snapshot before using them. There is no active HTTP catalog dependency or
fallback. Failed consultation follows the shared retry/pause boundary. The
snapshot provides public documentation, templates, recipes, validation and local
exports; it does not establish deployed freshness or provide authenticated cloud
mutations/model inference. This changes developer tooling, not product behavior,
domain events or automatic mail.

## Root verification

`yarn verify` is the complete local automated gate. The root scripts use the shared
command names for formatting, lint, locale analysis, locale lint, translation
references, UI source checks, type checks, tests, builds and local packaging.

`yarn verify` is `yarn verify:source` followed by `yarn package:smoke`. CI runs
`verify:source` and `build` on Linux, macOS and Windows and the package smoke test
on macOS; [CONTRIBUTING.md](../../../CONTRIBUTING.md#pull-requests-and-dependency-updates)
lists the required checks and the documentation-only path.

- `format:check` applies the repository Prettier rules to authored files. Pinned
  vendor files, generated artifacts and local project projections retain their
  owning tool's representation. `format` explicitly rewrites authored files.
- `intl:analyze`, `intl:lint` and `intl:references` validate the existing typed
  German catalogs. The reference scan resolves static catalog lookups in TS and
  Angular templates. The application type checks cover typed dynamic lookups.
- `ui:check` runs the pinned Mosaik Designer source checker and checks the primary
  variant on Mosaik Toggle Switches. The reviewed diagnostic inventory records
  the narrow existing cases for semantic elements, platform/layout rules,
  technical elements and domain specimens. New findings or increases fail the
  check. `design:md-check` separately verifies the generated documents.
- `api:check` captures the initialized API with isolated data, generates clients
  with the pinned Quivra package and compares the documents, feature clients and
  their ownership manifests. A mismatch exits with the affected paths.
  `api:generate` updates the maintained artifacts using the same feature profile.
- `package:smoke` builds the applications, packages for the current host, and
  exercises the actual packaged backend with disposable data. `test:e2e` and
  `e2e` expose the same packaged HTTP journey. Browser interaction, the native
  window and Figma-host acceptance retain their own verification paths.

## Local runtime and evidence

Use one backend/PGlite owner per data directory, with a lock and a verified
attachment path. Startup validates configuration and database compatibility before
accepting clients; a second client attaches or receives an actionable failure.
Shutdown drains owned requests, writes and assistant work before closing storage.
Failed startup or cleanup must not silently replace or reset existing data.

Browser and Desktop use the same API. Bind locally and enforce allowed
Host/Origin values and technical local sessions; these are runtime access controls,
not product accounts. Keep credentials, runtime caches and personal data outside
tracked source and project exports. Operational ports and commands come from
Varynth's actual configuration, not Strivio's development environment.

Deliver database, then backend, then frontend. Each stage records its actual
checks and limits before the next consumes it. Durable product capabilities enter
the [feature catalog](../../features/index.md) only after the real user path,
including persistence/reload where applicable, is verified.
