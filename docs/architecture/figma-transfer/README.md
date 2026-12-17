# File-based Figma transfer

**Document status: Implemented current state.** Prepared development-transfer
implementation and backend import profile. The owner explicitly deferred native
Figma acceptance because no Figma-issued development plugin ID is available.
This is a recorded scope decision, not a failed Figma run or a requirement to
invent an ID. The controlled fixture does not establish native Figma execution.

## Boundary and activation

The transfer plugin reads explicitly selected local design data and downloads a
file. It has no product-cloud connection, backend session token, REST token,
provider key, credential discovery or login flow. The importer treats every
received byte as data. It never loads component code, scripts or remote URLs.

The manifest template declares Figma Design, Plugin API `1.0.0`, dynamic-page
document access and `networkAccess.allowedDomains: ["none"]`. No proposed,
private, current-user or team-library permission is requested. The development
ID must come from Figma; the repository contains no invented published plugin
identity. These fields follow the [official manifest contract](https://developers.figma.com/docs/plugins/manifest/).

The iframe uses Mosaik Soho, Inter, neutral foundations and a local light/dark
toggle. Theme initialization precedes component evaluation. Its code, font and
styles are bundled locally; CSP denies connections and remote resources.
Requests cross only Figma's main/iframe message channel. Only its parent window
and the current request identifier can deliver UI results; there is one active
read/export operation, no queue and no autonomous document scan. Figma's
[showUI](https://developers.figma.com/docs/plugins/api/properties/figma-showui/)
and [postMessage](https://developers.figma.com/docs/plugins/api/properties/figma-ui-postmessage/)
APIs own the iframe and serializable message transport.

## Explicit scope

**Datei und Auswahl lesen** reads local collection/mode metadata and the current
selection's component IDs/names. It does not read variable values. At export the
user chooses up to four local base collections and up to four context profiles.
Each profile must explicitly choose one existing mode for every chosen
collection. There is no automatically generated Cartesian product or inferred
light/dark naming convention. Extended collections are unsupported in v1 and
are disabled/rejected rather than interpreted as another override mechanism.

The exporter fetches variables only by IDs from the selected collections, in
batches of eight. It reads values only for the explicitly selected modes and
preserves aliases as IDs. It does not resolve aliases to fallback values, import
library variables or call `resolveForConsumer`. This follows the official
[variable API](https://developers.figma.com/docs/plugins/api/Variable/), whose
`valuesByMode` preserves aliases. Local style enumeration uses the asynchronous
APIs required by dynamic-page access; library styles are excluded by the
[local style contract](https://developers.figma.com/docs/plugins/api/figma/#getlocalpaintstylesasync).

Optional styles include local paint, text, effect and grid records. Optional
components include selected `COMPONENT`/`COMPONENT_SET` nodes and component
variants inside selected sets, with IDs, descriptions, component properties,
variant metadata and bounded existing descendant variable bindings. Instances,
entire-file component searches, executable implementations and private plugin
data are excluded. Selection changes between inspection and export reject the
operation. Metadata is the documented export subset, not a complete serialization
of every present/future Figma node property.

Optional [PNG export](https://developers.figma.com/docs/plugins/api/properties/nodes-exportasync/)
uses actual render bounds, including effects, to constrain scale on both axes.
Returned PNG headers/dimensions are checked again before a preview is included;
out-of-budget previews are skipped with a warning. The manifest is serialized
compactly on both sides of the producer budget check. Previews show the current
canvas appearance. The plugin does not modify nodes/modes to render each context
combination, so these PNGs never establish complete theme/variant previews.

## Versioned package

The profile accepts either one ZIP with a root `varynth.figma.json` or the same
manifest plus its ordinary asset files. A manifest without assets can be imported
as JSON. The plugin's download is a ZIP. This is Varynth's application contract,
not Figma's official `.fig` file format or a universal third-party export format.

```json
{
  "format": "varynth-figma-transfer",
  "version": 1,
  "source": {
    "fileName": "Example",
    "pageId": "page-1",
    "pageName": "Design",
    "exportedAt": "2026-01-01T00:00:00.000Z"
  },
  "contexts": [{ "id": "context_1", "label": "Light", "modes": { "brand": "mode-light" } }],
  "collections": [
    {
      "id": "brand",
      "name": "Brand",
      "key": "example-brand",
      "defaultModeId": "mode-light",
      "modes": [{ "id": "mode-light", "name": "Light" }]
    }
  ],
  "variables": [
    {
      "id": "primary",
      "name": "Color/Primary",
      "collectionId": "brand",
      "resolvedType": "COLOR",
      "description": "Primary color",
      "valuesByMode": { "mode-light": { "r": 0, "g": 0, "b": 0, "a": 1 } },
      "key": "example-primary",
      "scopes": ["ALL_SCOPES"],
      "codeSyntax": {},
      "hiddenFromPublishing": false
    }
  ],
  "styles": [],
  "components": [],
  "assets": [],
  "diagnostics": [],
  "extensions": {}
}
```

Additional fields remain intact in the original manifest and snapshot extension.
`styles` contain `id`, `name`, `type`, optional description and JSON `value`.
`components` contain `id`, `name`, type, description, JSON `properties`, explicit
`{nodeId, property, variableId}` bindings and optional `previewPath`. Assets are
`{path, mediaType:"image/png", byteLength}` records whose bytes live at
`assets/previews/<safe-name>.png`. Export diagnostics carry bounded `code` and
`message`; extensions remain JSON data.

Unknown versions, duplicate IDs, missing collection modes and malformed records
reject. Every context's selected mode must exist in that collection. Declared
assets must exist with matching length, image/png media type when supplied, PNG
signature/IHDR and bounded dimensions. This checks headers and budgets, not a
complete independent PNG decoder. Safe path checks reject traversal and remote
locations. Extra files are preserved with a diagnostic and never executed.

## DTCG normalization and losses

| Input                                                                                    | Normalized behavior                                                     |
| ---------------------------------------------------------------------------------------- | ----------------------------------------------------------------------- |
| COLOR variable                                                                           | DTCG sRGB color with alpha                                              |
| FLOAT variable                                                                           | Unitless DTCG number; no dimension/duration inference from names/scopes |
| Supported alias to selected variable of the same type                                    | Real DTCG alias, resolved in each explicit context                      |
| STRING, BOOLEAN or unknown variable type                                                 | Original data and warning; no invented DTCG type/value                  |
| Alias to unselected/unsupported/type-mismatched variable                                 | Original data and warning; no guessed value                             |
| One visible solid normal-blend paint                                                     | DTCG color; a supported bound color remains an alias                    |
| Bound paint with additional opacity, gradients/multiple paints, typography/effects/grids | Original style data and warning                                         |
| Component variable binding                                                               | Explicit token path when mapped; otherwise raw binding and diagnostic   |

Each chosen collection/mode becomes a token set. A genuine DTCG `2025.10`
resolver has one modifier per collection; the profiles supply all its input
choices explicitly. Shared styles form a base set. Stable generated token paths
include source IDs; original names/IDs remain metadata. The canonical Terrazzo
boundary resolves aliases and detects cycles/errors. There is no parallel
application override algorithm.

All raw manifest fields, unknown extensions and original/asset bytes are retained
by the existing import/source-blob contract. A native project ZIP can round-trip
that normalized document and original transfer. Semantic errors remain preview
diagnostics and the ordinary transactional import command rejects errors.
Warnings make partial mappings visible. No partial import is described as a
complete Figma design-system synchronization.

## Limits and lifecycle

V1 permits four collections, four explicit contexts, 2,048 variables, 256 local
styles, 24 exported component records, 256 bindings and 512 traversed descendants
per component. Inspection is capped at 128 collections. It emits at most eight
PNG previews, each at most 256 KiB and 256 pixels on either axis. Manifest limit:
2 MiB; expanded selected transfer data: 4 MiB. The generic bounded ZIP reader
checks paths/directory sizes before inflation; it never extracts to disk.

A main operation has a 30-second deadline and retains its occupied slot until
the underlying Figma promise settles. Figma export/read APIs provide no abort
signal here: timeout invalidates the result and prevents overlapping jobs,
rather than claiming to cancel the host's rendering. Closing the plugin ends its
owned UI/run. Nothing edits the document, publishes, authenticates or calls a
Varynth backend. Download URLs are revoked after use.

## Build, evidence and deliberately deferred host acceptance

The root-owned runner uses `varynth-figma-plugin:typecheck` for isolated main/UI
TypeScript contexts and `varynth-figma-plugin:build`. The build writes only
`.codex-work/figma-plugin`. Without `--plugin-id=<Figma-issued ID>`, it emits code,
self-contained UI and a manifest **template**, which is not claimed loadable.
With an actual development ID it emits `manifest.json`; no publication occurs.

The source uses official `@figma/plugin-typings` `1.142.0`, pinned by the workspace
owner. The UI's notices include full available dependency/font notices. The
installed `mosaik-icons` distribution declares MIT but omits a license file; the
artifact records that distribution finding without attributing another package's
copyright notice to it. Private QA does not establish release readiness.

The hand-authored `apps/figma-plugin/fixtures/orbit-transfer` package is controlled
synthetic evidence, with a one-pixel PNG. Backend specs cover exact context/alias
resolution, unknown fields and bytes, native ZIP round-trip, missing aliases,
cycles, versions, mode completeness, path/PNG/variable limits and non-execution
of extra JavaScript. Static UI checks and root-owned build/type checks are
separate from native Figma execution. No real Figma file, personal account or
authentication was accessed during this work. The current delivery is a prepared
development transfer; it does not claim installation or a successful run in the
Figma host. The owner has deliberately deferred that acceptance. If resumed with
an actual Figma-issued development ID and an authorized test file, it must cover
installation, the native plugin UI, export of the selected data and import of
that resulting package end to end. This document does not preempt the workspace's
ongoing Browser/Desktop verification; its evidence remains in the
[verification ledger](../../development/verification.md).

Implementation owners: `apps/figma-plugin` owns the main, UI, build and sample
package; `libs/backend/features/projects/src/importers/Figma*` owns validation and
normalization. Existing import/revision/blob commands own persistence and CAS.
