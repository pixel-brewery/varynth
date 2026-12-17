# Versioned design-system projects

**Document status: Implemented current state — backend and frontend source. Runtime and generated-client evidence is maintained in the [verification ledger](../../development/verification.md).**

## Guarantees and ownership

The local project API manages independent catalogs of design-system documents.
Each project has a positive head revision and an actual immutable snapshot at
that revision. Creating a project creates both records in one transaction.
Snapshots preserve token sets as raw DTCG JSON, one DTCG 2025.10 resolver, named
resolution contexts, component metadata and token bindings, Markdown documents,
original-file and asset references, and extensions. A snapshot is data; imported
component bundles and scripts are never executed.

The API host owns local request admission, HTTP security, technical sessions and
the one database lifecycle. This feature adds no product account. Browser and
desktop clients consume the same routes and generated contracts. Persistence uses
one PostgreSQL-compatible embedded engine behind Prisma and the public Archipel
repository transaction contract; a replacement must preserve relational
transactions, unique revision numbers and atomic conditional head updates.

## HTTP contract

The host supplies the `/api` prefix. Inputs are closed objects: unknown fields,
invalid IDs, invalid bounds and malformed bodies fail validation with `422`.
Project names are trimmed, nonempty and at most 200 characters. Namespaces are
trimmed, at most 160 characters and contain letters, digits, dots, underscores or
hyphens, beginning with a letter or digit. Project and file identities are UUIDs.

| Method and path below `/api/projects`  | Input and outcome                                                                                                                                                                                             |
| -------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `GET /`                                | `filter=active\|archived\|all` (default `active`), optional name/namespace search `q` (200 characters), `limit=1..100` (default 50). Returns newest updated projects first, with ID as tie breaker.           |
| `POST /`                               | `{name, namespace}` creates an empty document with light/dark contexts at revision 1; returns `201`.                                                                                                          |
| `GET /:id`                             | Project metadata and its head document.                                                                                                                                                                       |
| `PATCH /:id`                           | `{expectedRevision, name?, namespace?, archived?}` with at least one proposed field.                                                                                                                          |
| `DELETE /:id`                          | Required query `expectedRevision`, a positive integer. Deletes only the matching archived project; returns `200` with payload `{id, deleted:true}`.                                                           |
| `POST /:id/duplicate`                  | `{expectedRevision, name?, namespace?}` copies the current document into a new project at revision 1; returns `201`.                                                                                          |
| `GET /:id/revisions`                   | Newest revision metadata first, `limit=1..100` (default 50), optional exclusive `before` revision. `nextBefore` continues the history.                                                                        |
| `GET /:id/revisions/:revision`         | Metadata and document at an exact positive revision.                                                                                                                                                          |
| `POST /:id/revisions`                  | `{expectedRevision, document, message, label?}` validates and commits a checkpoint; returns the new project head with `201`. Message is trimmed, nonempty and at most 2,000 characters; label is at most 160. |
| `PATCH /:id/tokens`                    | `{expectedRevision, setId, path, value}` updates one declared source token and validates every context before committing.                                                                                     |
| `GET /:id/contexts/:contextId`         | Optional `revision`; resolves actual token values, raw values, source identities, alias references and diagnostics.                                                                                           |
| `POST /import/preview`                 | `{format, files:[{path, mediaType?, base64}]}` returns a document proposal, diagnostics and file metadata without persistence.                                                                                |
| `POST /:id/import`                     | Preview fields plus `expectedRevision`; reparses the supplied bytes and atomically commits the document and its files.                                                                                        |
| `GET /:id/export`                      | Optional `revision`; downloads `application/zip` with a safe attachment name and `Cache-Control: no-store`.                                                                                                   |
| `GET /:id/folder`                      | Returns the private local folder-binding state; reads do not inspect, repair or write repository files.                                                                                                       |
| `POST /:id/folder/sync`                | `{expectedRevision}` explicitly projects that saved head into its existing host-granted folder; returns updated binding state.                                                                                |
| `DELETE /:id/folder`                   | Detaches the binding and returns unbound state while preserving all written files.                                                                                                                            |
| `GET /:id/artifacts/:kind/:artifactId` | Required positive `revision`, `kind=asset\|original`, and `mode=download\|preview` (default `download`). Reads only a file referenced by that exact snapshot and owned by the project.                        |

JSON success bodies contain `{success:true, status, data, timestamp}`. Runtime
serialization validates the full envelope. OpenAPI publishes the payload schema
for the frontend transport's required `data` extraction; the generated consumer
and actual wire contract must be verified together. Binary downloads use no JSON
envelope. Dates are UTC ISO strings on the wire and date values internally.

## Revision and ownership policy

Every mutating use case runs through a repository transaction. Changes that
produce a revision for an existing project read the head, check `expectedRevision`
and archive policy, and verify each file reference's ID, path, media type and SHA-256 against records
owned by that project. A conditional head update and the next snapshot insertion
commit together. Failed validation, stale revisions or missing references leave
no partial head, revision or imported files.

- A stale expected revision returns `409 REVISION_CONFLICT`, including for a
  proposed no-op. The client must reload and reconcile its proposal.
- An unchanged metadata or token update returns the current head without adding
  a revision or emitting an invalidation. An explicit checkpoint intentionally
  creates a revision even when its document is identical.
- Archiving creates a revision. Archived projects retain all reads, resolution,
  history and exports until permanently deleted. Further content/metadata writes
  and duplication fail with `409 PROJECT_ARCHIVED`.
  Restoring is a metadata update containing only `archived:false` and its expected
  revision; rename after restoration in a subsequent revision. Permanent deletion
  is a separate archived-project lifecycle operation described below.
- A duplicate copies only the current document and referenced bytes. It assigns
  new project, original-file and asset IDs and rewrites snapshot references. It
  does not copy history or move the source head.
- Revisions and file contents are immutable application policy. There is no
  individual update/deletion route or automatic garbage collection. Explicit
  whole-project deletion removes its owned history and files transactionally.
  Direct database access is an internal privileged boundary.

Each successful mutation of the saved project emits one advisory
`{type:'projects.invalidated', projectId, revision, reason}` after commit. Reasons
are `created`, `metadata`, `revision`, `token`, `imported`, `duplicated` or `deleted`.
The host consumes one observable for its central SSE connection. Failed saved-project
writes and no-ops emit nothing. This is an in-process invalidation stream, not a durable event log;
clients reread authoritative state after reconnecting.
Folder-state changes additionally use `reason:'folder'` at the current head
without creating another project revision.

## Archive-first permanent deletion

Deletion requires an existing project, an exact positive expected head revision
and an archived state. It does not archive implicitly, create a replacement
revision or export a backup. A stale revision returns `409 REVISION_CONFLICT`;
an active project at the matching revision returns `409 PROJECT_NOT_ARCHIVED`.
A missing project, including a repeated successful-delete request, returns
`404 PROJECT_NOT_FOUND`.

Inside one repository transaction, read the project and check these conditions.
Before removing children, acquire the parent write lock through a conditional
update matching its ID, expected revision and nonnull archive timestamp. The
update retains the same revision; a failed match returns a conflict. A concurrent
restore must win this gate first or wait for deletion to commit. Explicitly
delete all owned revision, original-import and asset rows, then the parent.
Existing content `Restrict` foreign keys remain in place. The private folder
binding is removed with its parent, while already projected repository files
remain untouched. A failure rolls back database removals. Other projects,
including independent duplicates with their own file identities, are untouched.

After commit, publish one `deleted` invalidation carrying the last saved
revision. Consumers must handle its reason even when that revision is not
greater than their local head. The workspace store clears that project's
drafts, staged proposals and current working context. An open project workspace
invalidates pending reads/previews, clears its project/navigation state and
returns to the catalog; other project drafts remain. The catalog reloads on
the existing event connection. These are advisory notifications, not a durable
deletion tombstone or a new saved revision.

The catalog exposes the delete control only on archived cards, visible through
the all/archived filters. The public Mosaik PressButton completes a 3,000 ms
hold before invoking the generated `deleteProject` client with the card's
revision. The presenter rechecks that the current card is still archived at
that revision and serializes the mutation with other catalog actions. Active
cards retain their explicit archive step. Success reloads the catalog; `409`
or `404` preserves a visible error and refreshes its authoritative state.
No separate confirmation route, automatic archive, backup or undo is implied.

The [product workflow](../../product/projects/README.md#permanently-delete-an-archived-project)
owns the permanence and backup instructions. One ZIP preserves one selected
snapshot, not the entire removed history. Source implementation alone does not
establish browser or native deletion acceptance; completed checks belong in the
[verification ledger](../../development/verification.md).

## Import, validation and transfer

Import formats are `dtcg`, `tokens-studio`, `claude`, `mosaik`, `figma` and `varynth`.
These select explicit file profiles, not universal compatibility promises.
Preview can return error diagnostics; committing such a proposal is rejected.
Commit reparses bytes and reruns document validation, so edited client previews
cannot introduce trusted files. SHA-256 is computed in the backend from bytes.
References to another project's files or altered reference hashes return
`422 INVALID_BLOB_REFERENCE`.

Uploads contain canonical base64, safe project-relative paths, at most 512
selected files, at most 16 MiB per uploaded file and 32 MiB total decoded input.
The request schema bounds the encoded length, then checks decoded size and exact
base64 re-encoding. It avoids the repeated-group regular expression that caused
V8 stack exhaustion on large payloads. The common importer checks these byte
budgets again.
ZIP parsing has an independent limit of 4,096 central-directory entries,
including directory entries, with at most 64 MiB expanded in total and 16 MiB
per expanded file. A canonical snapshot can reference at most 4,096 originals
and 512 assets; preserving the uploaded ZIP itself also consumes an original
reference. These limits are cumulative, rather than interchangeable.

Archive parsing rejects traversal, duplicate paths, links, encryption and
unsupported structures, and checks sizes and CRCs before accepting bytes. The
host's HTTP body limit must accommodate base64 overhead while retaining a finite
bound. No parser reads arbitrary filesystem paths or fetches referenced network
resources.

The native v1 ZIP carries one exact document, usable token/resolver JSON and
referenced original-file and asset bytes with checksums. Import validates the
manifest and hashes and assigns new file identities for the receiving project.
It does not transfer catalog name/namespace or revision history. Historical
exports read the selected immutable snapshot and its original bytes even after
later edits; ZIP container timestamps are not a byte-identity guarantee.
Unsupported or corrupt manifests are rejected, never silently repaired.

### Read-only import guidance

The import view offers six localized guides keyed by the existing format union:
`dtcg`, `tokens-studio`, `claude`, `mosaik`, `figma` and `varynth`. A guide contains
its format/label, starting location, export steps, required files, import steps,
availability/limits, optional prompt and public-source links. These are local
informational content, not adapters or executable instructions.

Opening help passes the form's current format to the dialog as its starting
guide. The dialog presenter keeps its own guide-selection signal: switching
guides must not write the actual format model, replace selected file bytes,
invalidate a computed preview or disable its apply command. No help action starts
an import, backend request, provider call or project revision. Source links open
only through explicit user navigation. Route changes (`closeOnNavigation`) and
workspace-presenter disposal close the dialog. The
[product workflow](../../product/projects/README.md#find-the-right-export-files)
owns the export instructions, including the current Claude web route and the
Figma development-ID and host-acceptance prerequisite.

The help is a separate dialog, `views/dialogs/ImportHelpDialogView` with
`presenters/dialogs/ImportHelpDialogPresenter`, opened only through the root
`services/ImportHelpDialog` service on Mosaik's `DialogService`; the portal root
registers `provideDialogs()`. The header, scrollable content and footer use
Mosaik's dialog slot templates, and Mosaik's dialog portal owns the backdrop,
Escape and outside-click closing, focus trapping, initial focus and returning
focus to the opener. The workspace View declares no dialog and no focus code.

### Claude structured-JSON profile

The structured adapter recognizes one package-relative `tokens.json` with
`version: 1` and `color.themes`/`color.tokens` arrays. It requires a nonempty
string `name`, or a sibling native `design-system.json` with `v: 3` and a
nonempty `title`. The latter identifies the current FLAMOX365 package, whose
token JSON has no name. Current original ZIPs place these files under
`project/`. Token mapping does not require README or a manifest. Multiple
matching token sources fail; a filename alone does not establish the profile.

The native `project/design-system.json` inventory is distinct from an optional
UI-generated `manifest.json`. If supplied, the latter must declare
`manifestVersion: 3` and a safe `files` inventory of at most 4,096 paths. Native
inventory fields, including `assetGroups`, `blobs`, `docs` and unknown fields,
are preserved without being treated as executable instructions.

Declared theme IDs and names create the actual resolution contexts, up to 128.
Each context supplies `{theme: <id>}` to the real DTCG 2025.10 resolver. Shared
values populate a base set; values keyed by declared themes populate separate
theme sets selected through the resolver's modifier. A themed value must include
every declared theme. This mapping uses explicit JSON structure, independently
of the inventoried CSS profile's scope namespaces and single declaration context.
Original token names remain under their category paths.

| Input category                          | Supported projection                                                                                                                                                                                                   |
| --------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Color                                   | Supported literal colors become sRGB values with alpha.                                                                                                                                                                |
| Spacing, radius and thickness           | Explicit `px`/`rem` literals become dimensions; units are not guessed.                                                                                                                                                 |
| Duration                                | Nonnegative `ms`/`s` literals become durations.                                                                                                                                                                        |
| Font families and styles                | Literal family stacks become `fontFamily` arrays. Style family, size, weight, line height and letter spacing receive supported individual tokens.                                                                      |
| Composite typography                    | Created only from a known family and complete supported size, weight, line-height and letter-spacing values. Same-unit line height can yield a ratio; `em` letter spacing converts only against an explicit font size. |
| Shadow, gradient and unsupported values | Exact source data remains available, with a `string` fallback through the existing Varynth/Terrazzo extension. No standard DTCG semantic type or missing value is invented.                                            |

Available Markdown becomes documentation. Component records merge optional
manifest declarations with supplied `components/<Name>/README.md` and
`api/components/<Name>.md` by name. README is the preferred description when
both exist, and the API path is retained. Declared components without either
document remain catalog records with `recordKind: 'declared-component'` and
`missingDoc: true`. Every record has an explicit `missingPreview` flag. Supplied
HTML is only `previewSourcePath`; it is neither a raster preview nor executed.
A shared bundle or type-declaration path is recorded only when its bytes exist.
Preview-only entries without a declaration or documentation do not invent
components. Summaries and original declarations are retained, with no inferred
token bindings.

Native `assetGroups` is a dictionary whose file entries can identify blobs. The
inventory resolves an included logical `project/assets/<group>/<name>` file or
its physical `_assets/<blob-id>.<extension>` counterpart. Ambiguous physical
matches fail. `availableAssets` retains physical `path`, `logicalPath`, name,
group, blob identity and original metadata without renaming paths or bytes.
Missing logical aliases do not create false missing-asset warnings when the
physical blob is present. Missing bytes remain unavailable and are counted;
the adapter never downloads them. The outer importer owns actual file/media
classification, UUID references and immutable artifacts.

The complete token JSON and its usage/metadata fields remain under
`dev.varynth.claudeStructured`, alongside the full native `designSystem` and
`designSystemSource`, optional UI manifest, availability metadata and missing
counts. In FLAMOX365, 78 declared-only components therefore remain visible
without claiming individual documentation or working previews. The adapter
reports profile, raw-value, incomplete-typography and missing-file limitations.
Recognized malformed data throws `INVALID_CLAUDE_STRUCTURED`. It performs no
source execution, font loading or outbound fetch. Bounds include 20,000
token/style records per inventory, 256 type groups and 5,000 merged components.
Optional UI-manifest asset-group/file arrays are each bounded to 512; native
dictionaries remain subject to the common JSON/input and canonical snapshot
budgets, including the 512 asset-reference limit.

### Claude inventoried-package profile

The CSS package adapter recognizes two inventoried shapes, independently of the
structured-JSON profile and the earlier README plus supported
`tokens.json`/`api/tokens.md` profile. Recognition
and projection consume JSON, Markdown and CSS syntax as data. They do not import
JavaScript modules, render HTML cards, evaluate CSS or fetch resources.

| Shape        | Required recognition and source checks                                                                                                                                                                                                                                    |
| ------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Manifest     | One package prefix containing `_ds_manifest.json` with a recognized `tokens`, `components` or `cards` array. Declared source paths must be safe, package-relative and present.                                                                                            |
| Sync package | `_ds_sync.json` with `shape: 'package'`. Without a manifest, require README, a nonempty `sourceHashes` inventory and complete component source/description/type trios. Each referenced file must exist and each declared digest must have the accepted hexadecimal shape. |

Markers at conflicting package prefixes fail. A recognized malformed package
fails explicitly rather than falling through to an unrelated profile. Supplied
inventory digests are retained metadata, not a verified cryptographic attestation;
the backend independently computes SHA-256 for preserved originals and assets.

Manifest token records require a CSS custom-property name, literal source value
and `definedIn` reference, with optional scope/kind metadata. When no manifest
token inventory is provided, the adapter parses custom-property declarations
from package CSS using a parser with no plugins or runtime. Source-map loading
is disabled and relative CSS imports are not followed. Rule and at-rule ancestry
becomes the declaration's scope label. A token set corresponds
to one source file. Its DTCG document also nests values beneath a source-hash
namespace and then a scope namespace, keeping equal property names separate
when the resolver merges sets. Repeated declarations in that same namespace
receive stable ordinal suffixes instead of a fabricated cascade winner.

Literal hex and `rgb(...)`/`rgba(...)` colors, finite `px`/`rem` dimensions,
nonnegative `ms`/`s` durations and finite unitless numbers map only where their
syntax is unambiguous. Other values retain their exact raw text through the
existing Varynth/Terrazzo `string` extension. This is not a standard DTCG token
type and requires a compatible consumer. Declared semantic kinds do not force
an invented type. Token extensions
retain original property name, raw value, source path, scope and declaration
ordinal, plus supplied kind/importance where available.

Resolution uses the actual DTCG 2025.10 resolver with local file references and
one context: ID `default`, label `Imported declarations`. All source sets remain
namespaced declarations in that context. Scope groups are not live themes, and
neither CSS `var()`/`calc()` nor selector specificity, source order or media-query
conditions become evaluated token overrides. Diagnostics make these limitations
and remaining string values visible.

Package Markdown becomes canonical documentation. Inventoried component sources
retain their descriptions and related source/type/card paths as metadata.
Component cards can enrich those records or create catalog-only records;
foundation/theme/template cards remain package metadata. No token bindings are
invented. The original manifest/sync inventory and recognized optional package
metadata remain in `dev.varynth.claudePackage` extensions; token declaration
metadata uses `dev.varynth.claudeCss`. Original files and assets still pass through
the common immutable-artifact boundary.

The profile additionally bounds token records to 20,000, token source files to
256 and each component/card inventory to 5,000. Values are limited to 65,536
UTF-16 code units and scope labels to 4,096. Canonical document bounds, including
at most 5,000 combined component records, 2,000 Markdown documents and the common
JSON complexity budget, remain in force. Older CSS-package samples establish
their observed file shapes; they are separate from the current structured-JSON
acceptance and do not acquire its browser evidence.

### Observed package acceptance

The four current original ZIPs for Strivio, Mosaik, Symphony and FLAMOX365 passed
browser preview and explicit commit into separate projects at revision 2. A
fresh macOS Desktop launch displayed all four saved projects, while existing
projects retained their revisions. The [project handbook](../../product/projects/README.md#claude-design-packages)
lists the accepted token, component, document, asset and original-file counts.
Their 2,122 original export entries were checked against a local SHA-256
inventory; preserved-byte/context checks and native Varynth ZIP round-trips
passed for all four. The multi-megabyte HTTP request regression is covered by a
512 KiB real-HTTP preview/commit case after the canonical-base64 validation fix.
Exact check outcomes remain in the [verification ledger](../../development/verification.md).

Earlier collected inputs include UI-copied source text with separately
downloaded assets and older downloaded CSS packages. Original-file retention
and backend SHA-256 identify their supplied bytes; neither certifies UI-copied
text as an original download. Those samples, other vendor versions and other
profile paths retain separate acceptance requirements. No live Claude
synchronization or universal export compatibility follows from these imports.

## Repository folder projection

PGlite remains authoritative for projects and saved revisions. A private
`ProjectFolder` record associates one project with one unique absolute destination,
its last synchronized revision, safe error and hash journal. The binding is not
part of `DesignDocument`, ZIPs or duplicate-project metadata. Its path is visible
through the admitted local state API. Projection receives only the saved design
document and its referenced artifacts; it does not collect the runtime database,
technical sessions or native assistant profiles.

The state response is `{projectId, state, path, currentRevision, syncedRevision,
error}`. `state` is `unbound`, `pending`, `synced`, `conflict` or `error`; path and
synced revision are nullable. Revisions are positive integers, path is bounded
to 4,096 characters, and a nullable error contains a code of at most 80 and
message of at most 500 characters. GET reads only database state. `synced` means
the recorded revision matches the head with no pending journal or error; it is
not a fresh scan or continuous watch of external files.

Only the [native picker](../desktop/README.md#native-project-folder-selection)
can grant a new parent directory through private host admission. Public project
routes accept no filesystem path. Resolve the existing selected parent and
manage only its `design-system` child. Reject non-directory/symlink ancestors,
a nonempty unowned target, or an ownership marker for another project.
If the selected parent disappears, report its absence rather than recreating it.
`.varynth-folder.json` identifies the managed project; it contains no host path
or credentials. Browser can inspect/sync/detach an existing binding. Archived
saved projects retain these projection operations because they do not edit the
design document. Sync and initial binding require the exact expected head;
detachment removes only local association state.

The canonical native v1 package is materialized by the same exporter as ZIP:
pretty-printed `varynth.project.json`, readable token files and resolver,
`preserved/original/<id>-<sha256>.bin` and corresponding asset entries. The
manifest's complete document is authoritative; companion token/resolver files
are projections rather than filesystem overrides. Components and Markdown stay
in that document. `VARYNTH-README.md` explains the output's one-way semantics.
Original and asset bytes remain checksum-verified, with immutable names; no
imported HTML, JavaScript or instructions are executed. No Git command is run.

After saved-project events, a single serialized worker projects the latest head.
Startup scans private binding records for a head/revision mismatch or pending
journal, so a missed advisory event does not lose work. Before touching files,
persist journal version 1 with baseline path/hash pairs and an exact pending
revision plus its intended hashes. Recovery first finishes that revision from
its immutable database snapshot, then can project the latest head. Recovered
content must reproduce the journal's intended hashes.

Each managed replacement checks baseline or already-intended bytes. A failing
baseline/intended-hash check, ownership conflict or symlink stops the write with
`FOLDER_CONFLICT`; there is no automatic reverse import or force overwrite.
Files use temporary siblings, fsync and rename followed by directory fsync.
Publish the canonical manifest
last, after checking every intended data file, then record the synchronized
revision and new baseline. This is not one atomic transaction across database
and directory: an interrupted multi-file update remains pending and resumable.
Unknown files and obsolete unreferenced files are preserved, not garbage-collected.

Current projection budgets are 4,096 entries including the ownership marker and
README, 16 MiB per file and 64 MiB in total. Retained obsolete/foreign files can
occupy additional disk space. Reject traversal, reserved VCS segments, ambiguous
case/Unicode paths, file/directory collisions and unsafe destination components.
The queue admits at most
64 commands; worker scans use pages/batches of 32 and rescan overflow rather than
silently losing durable work. Shutdown stops admission and waits up to 15 seconds
for owned work; its pending journal survives interrupted completion.

Initial binding and explicit sync await their attempt. A file error does not
roll back the saved project revision; it records a safe recoverable failure.
`REVISION_CONFLICT`, `FOLDER_UNBOUND`, `FOLDER_BINDING_CHANGED` and invalid private
state return conflicts; unavailable paths and output budgets produce mapped
safe errors. Detach waits behind admitted work and preserves files. Deleting
the project removes its binding metadata through the dedicated FK cascade and
also preserves those external exports. There is no bidirectional folder-backed
project, automatic theme integration or complete revision-history export.

Folder invalidations refresh the dedicated child presenter even at the same
head; they do not reload project forms, replace drafts or resolve tokens again.
The [product workflow](../../product/projects/README.md#keep-a-saved-projection-in-a-repository-folder)
owns visible actions and recovery. Native selection, real repository output and
restart persistence require their own evidence in the verification ledger.

## Source provenance and presentation

Context resolution uses the canonical resolver's merge order, including selected
modifiers. The returned `setId` identifies the winning authoring definition,
not its alias target. Terrazzo's post-merge source filename is synthetic; it is
not used to select a token set. Parser input clones carry opaque per-definition
origin markers through the actual merge. These markers are never persisted or
included in responses. Editable definitions require an exact original token
path match. Inline resolver definitions and reparented references without that
match return an empty `setId`; clients show them read-only. Updates continue to
require a nonempty declared source set and validate every context.

Alias/dependency JSON pointers are normalized through the resolved token index
to actual token paths and deduplicated. Unresolved source pointers are not
presented as navigation targets. The frontend's diagram shows at most four
references and four reverse dependencies; full navigation lists remain available.

The Inspector passes typed resolved colors to read-only Mosaik ColorSwatch
components. Finite, bounded dimension, typography and shadow data feeds isolated
noninteractive SVG specimens. The font directive uses an exact loaded family or
an explicit generic family and reports a fallback when neither is available.
The source disclosure retains the complete definition. Separate SVGs show a
cubic Bézier curve, bounded timing and token relationships. A dedicated directive
owns the timing playback. It starts on an explicit action, lasts at most 2,000 ms
and cancels on selection, disposal or a reduced-motion change. Easing uses a
500 ms reference duration. The app theme continues to come from the Soho provider.

Review differences match token sets, contexts, components and documents by ID,
and file references by path. They recurse to changed leaves and ignore file IDs
that only changed through an independent import. Shape changes retain both the
previous primitive and bounded composite representation. The review counts all
changes, shows at most 200 rows, and bounds each displayed value to 1,000
characters. Neither the canonical document nor committed content is truncated.

## Frontend navigation and draft boundaries

The shell consumes project selection and navigation metadata, never a feature's
document, presenter or generated API model. The frontend Core owns
`WorkspaceContext`: `selected` contains `{id, name, revision, counts?}`;
`navigation` contains `{projectId, items, note?}`. Each item has
`{id, label, icon, href, active, count?}`. Counts are presentation metadata from
the loaded snapshot and successful context resolution, not persisted totals.
An unresolved token count is omitted. The catalog does not fetch a document per
card to manufacture missing metrics or brand previews.

Projects publishes its contribution only while the Tokens section is active.
The shell renders these items in its existing sidebar directly beneath Tokens.
The resulting layout has the outer navigation, token list and inspector; there
is no additional collection column. `setNavigation` accepts a contribution only
for the currently selected project. Section changes, project changes and disposal
clear the feature's contribution; metadata writes run outside reactive tracking.
The shell follows the feature-owned `href` through the router without importing
the Projects feature.

The public filter URL is `/projects/:id/tokens?collection=...`. An absent or empty
value selects all tokens. NGPEL Router's query parameter signal reads the
activated URL and preserves unrelated query parameters when writing the filter.
Generated links use `type:color`, `type:typography`,
`type:spacing`, `type:radius`, `type:other`, or `set:<setId>`; values are URL-encoded.
Type facets classify actual resolved types and dimension paths. Source facets
match the returned authoring `setId`, so their counts can differ by context.
The reader also accepts an unprefixed source-set ID. Filter changes read local
resolved data and do not create revisions or trigger a new import.

The shell and inspector use public Mosaik splits. Their slotted regions fill the
available height and own separate scroll regions. Core restores panel widths
after the containing split has settled: sidebar bounds are 192–320 px and
inspector bounds 280–480 px. Device-local preferences survive reload when browser
storage is available; an unavailable preference store retains usable window
defaults. These preferences never modify the managed design-system document.

Token-resolution warnings use a counted, initially closed public Mosaik
Expander; complete diagnostics remain in a bounded, independently scrollable
region. Errors are expanded. The diagnostic region is limited to the smaller
of `25dvh` and 22 theme spacing units. The token table owns the remaining flex
height with a minimum of 12 spacing units, 96 px in the Soho baseline;
headers, status and other siblings do not shrink. The project-status region
renders actual loading/saving, notices and error messages rather than consuming
an empty placeholder. Real browser checks exercised all four imported token
views, selection and declared light/dark contexts. At 980 × 640, even 67 expanded
warnings retained a 96 px token-table viewport and a bounded diagnostic region.
These layout bounds change no diagnostics, token values or save rules.

The public `ProjectWorkspaceStore.current` remains a cloned working-copy context
with its project ID, base revision, document and draft/stale/invalid/import flags.
Assistance and plugins use this seam and `stageProposal`, then navigate to the
Versions review. Changing a filter, inspector tab or reader/editor mode does not
commit or discard edits. Project-scoped token, Markdown, metadata, checkpoint
and import drafts retain their original revision in window memory. An external
invalidation reloads a clean view or marks an active draft stale. Explicit saves
continue through the same generated clients and backend compare-and-swap path;
proposal fingerprint checks and targeted consumption of included, unchanged
drafts remain in force.

## Markdown reader and color-input compatibility

Markdown has one canonical string in the snapshot and editor model. The reading
projection uses plain text blocks for headings, paragraphs, list entries and
fenced code. Angular text interpolation renders their contents; imported HTML,
scripts and link destinations are not interpreted or fetched. The reader
processes at most 200,000 source characters and renders at most 500 text blocks,
with an explicit limit hint. This limit does not truncate the editor, revision,
proposal or export. While editing, the projection reads the unsaved model;
returning to read mode hides the field without clearing its draft. Only explicit
save commits Markdown, with the same base-revision and stale-state protection.

The Mosaik 0.1.185 public `IColorChangedEventDetail` declaration describes an
object with a `color` string. That distribution's `ColorPickerElement` instead
emits the selected string directly from `onEditorChange`. The feature therefore
narrows the event at its input boundary: a string or an object containing a
string `color` is accepted only when it is a six- or eight-digit hex color;
other payloads produce visible validation feedback. The picker is configured
for hex output with its alternate-format inputs hidden. The dependency is not
patched, and no cast bypasses runtime validation.

Only an editable direct definition can receive picker changes. Aliases retain
their reference editor. Byte-equivalent supported sRGB values receive a compact
hex editor projection; higher-precision values retain JSON input. Picker events
update the local form model, not persistence. The subsequent save uses the same
token request, context validation and conditional revision update as text edits.

## Owned artifact reads and raster previews

An artifact read first loads the requested immutable snapshot and finds its
reference in the selected asset/original collection. It then requires project
ownership and equality of path, media type and stored SHA-256, and recomputes the
hash from the stored bytes. An absent reference returns `404
ARTIFACT_NOT_REFERENCED`; missing or mismatched preserved content returns `409
ARTIFACT_INTEGRITY`. Reads do not repair data, create revisions or emit events.

Downloads use `application/octet-stream` and a safe attachment filename.
`mode=preview` accepts assets only, with matching PNG/JPEG/WebP signatures,
bounded header structure and dimensions: at most 16 MiB, 8,192 pixels per side
and 16,777,216 pixels total. APNG/WebP animation is rejected. Header verification
does not establish complete decoding; browser decode failure is a visible
preview failure, with the original still downloadable. Unsupported previews
return `422 UNSUPPORTED_PREVIEW`. SVG/HTML never receive inline delivery.
Successful reads set `Cache-Control: no-store`, `X-Content-Type-Options: nosniff`
and a `default-src 'none'; sandbox` content security policy. Only verified raster
bytes receive an inline image media type. The UI creates/revokes temporary Blob
URLs, cancels obsolete preview requests and never loads a metadata URL directly.
Component preview paths must match an existing snapshot asset reference exactly.

## Failures and recovery

| Failure                                              | Result and recovery                                                                                                                                  |
| ---------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------- |
| Missing project, revision or context                 | `404`; reread the catalog or select an existing revision/context.                                                                                    |
| Stale proposal                                       | `409 REVISION_CONFLICT`; reload and reconcile before retrying with the new head.                                                                     |
| Archived write                                       | `409 PROJECT_ARCHIVED`; restore using the current revision first.                                                                                    |
| Permanent deletion of an active project              | `409 PROJECT_NOT_ARCHIVED`; explicitly archive first after preserving any needed data. A changed/restored revision instead fails the revision check. |
| Invalid input, token resolution, import or reference | `422`; correct the proposal using preview/diagnostics, with no saved partial state.                                                                  |
| Missing persisted head snapshot                      | `409 PROJECT_STATE_INVALID`; preserve data and investigate storage. Reads never repair it.                                                           |
| Storage failure                                      | The transaction rolls back. The host owns safe error reporting and database lifecycle recovery.                                                      |

## Implementation map and verification

| Responsibility                                    | Current owner                                                                                                                                                                                                                                                                                                                                                                                 |
| ------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Public feature and event seams                    | `ProjectsModule`, `ProjectsService`, `ProjectEventsService` in `libs/backend/features/projects/src/lib`.                                                                                                                                                                                                                                                                                      |
| Request/response schemas and projection           | Feature `models/requests`, `models/responses`, `ProjectMappingProfile` and typed mapping keys.                                                                                                                                                                                                                                                                                                |
| Persistence and CAS                               | `ProjectsRepository` and `ProjectQueryFactory`; database schema/migrations remain in `apps/database`.                                                                                                                                                                                                                                                                                         |
| Folder projection and recovery                    | `ProjectFoldersService`, `ProjectFolderQueryFactory`, `ProjectFolderFiles` and `ProjectFolderJournal`; `ProjectFolder` is host-local persistence outside the canonical document.                                                                                                                                                                                                              |
| Portable file materialization                     | `importers/ProjectArchive.ts` exports canonical files once for ZIP and directory projection; native v1 import remains compatible with prior manifest entry paths.                                                                                                                                                                                                                             |
| Permanent deletion                                | `DeleteProjectRequest`/`DeleteProjectResponse`, `ProjectsController`, `ProjectsService` and `ProjectQueryFactory.delete`; existing FK restrictions and post-commit `deleted` events remain authoritative.                                                                                                                                                                                     |
| DTCG and file profiles                            | Feature `domain` and `importers`; HTTP schemas do not replace semantic validation.                                                                                                                                                                                                                                                                                                            |
| Inventoried Claude package projection             | Feature `importers/ClaudePackageProfile.ts`; common import orchestration retains original bytes and validates every context.                                                                                                                                                                                                                                                                  |
| Structured Claude themes and token mapping        | Feature `importers/ClaudeStructuredProfile.ts`; declared themes use the actual resolver, with explicit raw-value and incomplete-typography diagnostics.                                                                                                                                                                                                                                       |
| Structured Claude component and asset inventory   | Feature `importers/ClaudeStructuredInventory.ts`; native v3 metadata, README/API merging, declared-only flags and logical-to-physical blob mapping remain distinct from executable previews.                                                                                                                                                                                                  |
| Native runtime and SSE                            | Backend API/runtime composition outside this feature.                                                                                                                                                                                                                                                                                                                                         |
| Artifact admission and delivery                   | `ProjectQueryFactory.artifact`, `ProjectsService.artifact`, `ProjectArtifactsController` and `inspectRasterImage`.                                                                                                                                                                                                                                                                            |
| Window drafts, review and representation samples  | Frontend Projects presenters, stores, pure formatting helpers and browser directives.                                                                                                                                                                                                                                                                                                         |
| Window route, contribution and edit orchestration | `presenters/ProjectWorkspacePresenter.ts` composes the route, server events and shell navigation; `state/provideProjectWorkspace.ts` scopes `ProjectWorkspaceSession` and the focused editors (`ProjectTokenEditor`, `ProjectDocumentEditor`, `ProjectMetadataEditor`, `ProjectCheckpointEditor`, `ProjectImportFlow`, `ProjectRevisionHistory`, `ProjectWorkingCopy`) to one workspace View. |
| Workspace panels and sections                     | `views/workspace/*View` with one Presenter each under `presenters/workspace`; Views stay empty and read only the narrow signals and Commands of their Presenter. Reusable inputs-only controls live in `components/`.                                                                                                                                                                         |
| Import-help content and selection                 | `models/IImportGuide.ts`, `loc/importGuides.de.ts`, `ImportHelpDialogPresenter` (select guide, close) and the workspace open Command; guide selection stays separate from import inputs.                                                                                                                                                                                                      |
| Import-help dialog and focus lifecycle            | `services/ImportHelpDialog` opens `views/dialogs/ImportHelpDialogView` through Mosaik `DialogService`; Mosaik's dialog portal owns focus trap, initial focus and opener return.                                                                                                                                                                                                               |
| Token diagnostics and status layout               | `TokenCatalogView`, `TokenDiagnosticsView` and `WorkspaceStatusView` with their Presenters; bounded warning Expander, visible errors and nonzero table viewport.                                                                                                                                                                                                                              |
| Public working-copy and proposal seam             | `ProjectWorkspaceStore`, `IProjectWorkingCopy` and `IProjectProposal`, exported by `@varynth/frontend-projects`.                                                                                                                                                                                                                                                                              |
| Catalog and creation page                         | `views/ProjectCatalogView` composes `views/catalog` (`ProjectCreateView`, `ProjectCatalogToolbarView`, `ProjectGridView`) with one Presenter each under `presenters/catalog`; the page-scoped `state/ProjectCatalogSession` owns the list, filter, search, creation form, one mutation at a time and invalidation reloads.                                                                    |
| Deletion UI and consumers                         | `ProjectGridPresenter`/`ProjectGridView` own the PressButton and the page-scoped `ProjectCatalogSession` owns the generated-client call; `ProjectWorkspaceStore`, `ProjectWorkspacePresenter`, `ProjectWorkspaceSession` and `isProjectInvalidation` handle the deletion notification.                                                                                                        |
| Generic sidebar metadata and rendering            | `libs/frontend/core/src/workspace/WorkspaceContext.ts`, `IWorkspaceNavigation`, `IWorkspaceNavigationItem`; `libs/frontend/shell/src/ShellViewPresenter.ts` and `ShellView.html`.                                                                                                                                                                                                             |
| Device-local split layout                         | Core `layout/PaneSizeDirective.ts` and `theme/ThemePreferences.ts`; Projects owns the list/inspector composition.                                                                                                                                                                                                                                                                             |
| Text-only reading and editable-value projections  | Frontend Projects `formatting/markdownPreview.ts`, `tokenText.ts`, `TokenTextPipe.ts` and `tokenValue.ts`.                                                                                                                                                                                                                                                                                    |
| Color event compatibility                         | `ProjectTokenEditor.chooseColor` input narrowing and the public Mosaik ColorPicker binding in `TokenValueEditorView`.                                                                                                                                                                                                                                                                         |

Colocated real-PGlite service specs cover initial revisions, project separation,
archive/no-op behavior, one CAS winner with no losing blobs/events, file ownership,
independent duplication and historical ZIP restoration. HTTP specs exercise the
real validation pipe, serializer, safe conflict mapping and OpenAPI projection.
The resolved-source regression imports the explicit Orbit ZIP, edits using its
returned authoring set, preserves the other context and rejects an outdated
revision without an event. Artifact specs cover exact-revision ownership,
corruption without repair and unsupported/spoofed previews. Frontend helper
regressions cover bounded representation samples, actual component bindings,
bounded graph edges and identity-aware review limits.
Additional reading-projection specs cover inert Markdown text and its input
and block budgets, including a paragraph flushed at the limit, compact exact-byte
colors and preservation of higher-precision editable
values. These presentation changes introduce no additional persistence schema,
provider calls, cloud requirements or domain events.
Their configured target is `backend-projects:test`; execution is reported by the
coordinating runner; frontend helper tests use `frontend-projects:test`.
Browser/desktop use, generated-client extraction, admission
controls and native packaging require their own integrated acceptance evidence.
The [verification ledger](../../development/verification.md) records completed
runs and remaining scope. This page alone makes no customer-facing
production-availability claim.
