# Local plugin SDK

**Document status: Binding target architecture.** Package persistence, API,
sandbox host and review UI have source implementations. Coordinated typechecks,
tests and actual browser/desktop isolation acceptance remain pending.

## Scope and trust

A local package declares one importer, exporter, check or transform over explicitly
selected data.
Its backend owner stores code strictly as data. Installation is separate from
activation; execution is separate from transient proposal validation; persistence
uses only the existing project revision compare-and-swap. No plugin code executes
in Node, the Angular realm or a preload. No npm dependency, remote package fetch,
automatic update, UI extension or public store exists in this SDK version.

The boundary is Browser/Electron portal → credential-free opaque sandbox frame →
one dedicated Worker. Only the selected snapshot and installed source cross into
execution. Backend credentials, technical session cookies, provider profiles,
project catalogs and original file bytes do not cross that boundary. The user-facing
workflow is canonical in [Local plugins](../../product/plugins/README.md).

## Package and consent contract

The file suffix is `.varynth-plugin.json`. Its JSON object is exactly:

```json
{
  "schemaVersion": 1,
  "manifest": {
    "id": "example.team.transform",
    "version": "1.0.0",
    "name": "Example transform",
    "description": "Explain what the selected project will be used for.",
    "apiVersion": 1,
    "kind": "transform",
    "permissions": ["project:read", "proposal:write"]
  },
  "source": "export default function transform(document) { return { document, message: 'Review this proposal.' }; }"
}
```

Unknown fields, unsupported versions/kinds and additional, missing or duplicate
permissions fail closed. Exactly two permissions are required for the selected role:

| Kind        | Permissions                         | Worker input                           | Validated result                  |
| ----------- | ----------------------------------- | -------------------------------------- | --------------------------------- |
| `transform` | `project:read`, `proposal:write`    | Selected snapshot                      | `{document,message?}`             |
| `importer`  | `input:read`, `proposal:write`      | Selected parsed JSON, not project data | `{document,message?}`             |
| `exporter`  | `project:read`, `file:write`        | Selected snapshot                      | `{file:{name,mediaType,content}}` |
| `check`     | `project:read`, `diagnostics:write` | Selected snapshot                      | `{diagnostics:[...]}`             |

IDs are bounded lowercase dotted identifiers; versions
use three numeric parts with an optional bounded prerelease suffix. Names and
descriptions are bounded text. Source is at most 256 KiB UTF-8; a file is at most
2 MiB, including JSON escaping.

The backend derives SHA-256 from canonical schema-version, manifest and exact
decoded source. Canonicalization normalizes only permission order; JSON container
whitespace has no identity. Preview returns the manifest, fingerprint and byte
count without storing or evaluating code. Installation reparses the package and
requires both the exact fingerprint and exact permission set confirmed by the
caller. The UI additionally requires explicit consent. Packages install disabled.

Installed content is immutable under `(plugin ID, version)` and fingerprint.
Installing identical content is idempotent, including its existing state. There
are 64 unique retained slots, enforced by a database range check and unique index;
removed records keep their slots. Simultaneous slot contention cannot create a
65th record. A conflicting install fails and can be explicitly retried.
Enable/disable, soft removal and restore change state only. Removal forces disabled;
restoration starts disabled. Changed package content needs a new version/slot.

## Isolated execution protocol

The parent creates one hidden `sandbox="allow-scripts"` iframe without
`allow-same-origin`, requires credentialless iframe support and gives it a fresh
256-bit run nonce in its URL fragment. Unsupported browsers fail closed without a
cookie-bearing fallback. Main-frame CSP is unchanged. Two constant bootstrap
assets are public only after the exact runtime Host check; they contain no business
or credential data and cannot access any API without normal local admission.

The iframe element enforces the opaque sandbox. Its host has a separate restrictive
response CSP: no connections,
images, media, fonts, forms, child frames or object content; scripts allow only its
exact controlled bootstrap and Blob modules; workers allow only Blob URLs. Frame
ancestors are restricted to the exact runtime origin. CORP allows the opaque frame
to load these two constants; all other assets and APIs retain normal admission.
The response intentionally has no CSP `sandbox` directive: Blob workers inherit
the creator's policy, and CSP blocks Worker initialization when that directive
sets the sandboxed-origin flag. The iframe never receives `allow-same-origin`;
both trusted frame and Worker bootstrap require an opaque `null` origin before
accepting selected input or importing plugin source. See the
[CSP sandbox initialization algorithm](https://w3c.github.io/webappsec-csp/#sandbox-initialization).

The parent accepts messages only from that exact iframe window, with origin `null`
and the matching nonce. The frame accepts only its exact parent window/origin and
nonce, starts once, and creates exactly one classic Worker with a fixed trusted
bootstrap. Only source and the
selected input are passed to that Worker. The default export receives the role's
input and returns its JSON result synchronously or asynchronously. A transform uses:

```typescript
export default function transform(
  document: DesignDocument,
): { document: unknown; message?: string } | Promise<{ document: unknown; message?: string }>;
```

The trusted Worker bootstrap captures its output/serialization primitives before
importing code. It removes networking, subworker, messaging-channel, storage and
navigator capabilities from the global and prototype chain, failing closed when
sealing is unsupported. CSP independently blocks external imports and connections.
Code is imported only as a local Blob module. The trusted output channel serializes
a JSON result and enforces an 8-MiB UTF-8 bound; the frame and parent independently
check that bound. Raw plugin errors are replaced with stable safe failures.

One execution is allowed per window. A three-second parent deadline includes
bootstrap and Worker execution. Cancel, timeout, route disposal, completion and
error remove the iframe, terminate its Worker and revoke controlled Blob URLs.
No retry or restart happens automatically. Browser Workers provide neither OS
process isolation nor a portable hard heap/CPU quota. The three-second termination
deadline, input/output admission bounds and single-Worker restriction do not
guarantee that a malicious local package cannot exhaust its renderer's memory.
Version 1 retains explicit local-package consent and makes no stronger process or
resource sandbox claim. Input size is checked before cloning a working snapshot
and before posting to the frame. Output is checked in the trusted Worker wrapper
before posting, then checked again before parent JSON parsing or model use.

## Proposal validation and consistency

Uploaded packages and Worker documents enter HTTP as unknown JSON; the single
owned package/domain parsers establish their concrete types. The validated wire
responses publish their authoritative runtime schemas through OpenAPI. There is
no second frontend copy of document validation and no unchecked cast of Worker
output into a trusted document.

One role-aware result-preview API checks the installed fingerprint and enabled/nonremoved state,
the active project's expected head revision, the project schema and token/resolver
semantics. It rejects invented or foreign asset/source references: every retained
reference must exactly match a reference already owned by that project. Result
size, including message, is at most 8 MiB. Proposal envelopes permit only `document`
and an optional nonempty message of at most 200 characters.

Importer input is one strictly decoded UTF-8 JSON file of at most 2 MiB. The Worker
receives parsed JSON only. The backend preserves its original text, filename,
SHA-256 and immutable plugin identity under a bounded
`varynth.pluginImport.<sha256>` document extension before preview. Preserved source
counts toward the proposal's 8-MiB limit. This adds no blob-write or alternate commit
path; binary/multifile plugin imports are unsupported.

Exporter results contain a bounded basename, one of `application/json`, `text/plain`,
`text/css` or `text/markdown`, and UTF-8 text content. File structure/size is validated;
the SDK does not prove the syntax or usefulness of arbitrary exported text. No
backend file is written: a separate user click creates the browser download. Check
results contain at most 500 diagnostics with bounded code/message/path and severity
`info`, `warning` or `error`. They are transient and render as escaped text, with no
project mutation. These roles cannot return a proposal under another role's rights.

Proposal preview returns a transient revision-bound proposal. It writes no project,
revision, blob, event or package state. The parent verifies that the selected
context and captured working copy remain current before offering review. The
project store stages a clone; its Versions workflow owns diff, stale/dirty checks
and the separate explicit revision save. That save validates the document and
blob ownership again. A concurrent project edit produces a visible conflict.

Package/state commits publish advisory `{type:'plugins.invalidated',pluginId,reason}`
after commit through the existing central SSE hub. No second stream, polling,
replay or durable delivery is promised. Reconnecting clients reread the catalog.
Read/preview failures emit no mutation invalidation.

## Local implementation map

| Responsibility                                     | Owner                                                                                                                                                                              |
| -------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Ordered schema and retained slots                  | `apps/database/prisma/models/LocalPlugin.prisma`, migration `202611050002_local_plugins`                                                                                           |
| Package schema and fingerprint                     | `libs/backend/features/plugins/src/lib/domain/PluginPackage.ts`                                                                                                                    |
| Policy and read-only proposal validation           | `libs/backend/features/plugins/src/lib/services/PluginsService.ts`                                                                                                                 |
| Transactions and typed queries                     | `libs/backend/features/plugins/src/lib/queries/PluginQueryFactory.ts`                                                                                                              |
| API, mapping and invalidations                     | `libs/backend/features/plugins`                                                                                                                                                    |
| Root composition                                   | `PluginsModule`, `providePluginsFeature(apiRoot)`, `pluginRoutes`                                                                                                                  |
| Parent isolation/lifecycle adapter                 | `libs/frontend/features/plugins/src/lib/browser/BrowserPluginRunner.ts`                                                                                                            |
| Credential-free frame and trusted Worker bootstrap | `apps/web/portal/public/plugin-host.html`, `plugin-host.js`                                                                                                                        |
| Package consent and transient review UI            | `state/PluginCatalog.ts`, `state/PluginPackageInspection.ts` and `state/PluginRun.ts`, provided per page by `providePlugins()`; one Presenter per view under `presenters/plugins`. |
| Known standalone example                           | `libs/frontend/features/plugins/examples/document-note.varynth-plugin.json`                                                                                                        |

## Verification obligations

Colocated tests cover byte bounds, exact permissions, canonical fingerprints and
absence of Node execution; real embedded persistence and reopening; immutable
versions, enable/remove/restore and the 64-record cap; invalid/stale/foreign-reference
results with no project commits; post-commit package events; SDK envelope checks;
and `Origin:null` credential-free bootstrap admission while APIs remain denied.

Actual browser and unpacked Electron acceptance must inspect the opaque/credentialless
frame, CSP and exact-source handshake; deliberately run the known example; verify
transient diff and explicit revision save; exercise timeout/cancellation and prove
termination without a second Worker or unauthorized network access. Those checks
must be recorded separately from source tests. No foreign plugin, native login or
provider execution is established by this feature's fixtures.
