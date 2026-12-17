# Manage design-system projects

Varynth keeps each design system in its own local project. Tokens, resolution
contexts, component records, documentation and preserved files travel together.
Saved changes create an immutable revision, so earlier definitions remain
available for inspection, restoration and export.

**Availability:** the local project workflow is implemented in source. Browser
and desktop acceptance, including restart and transfer, is recorded separately
by the integrated verification. Cloud collaboration and product accounts are not
part of this local workflow.

## Start with a separate project

Open **Projekte**, choose **Projekt anlegen**, enter a name and namespace, and select
**Projekt anlegen**. The namespace uses letters, digits, dots, underscores and
hyphens. The new project begins with an actual empty first revision and light/dark
contexts; it does not silently receive sample data.

The project catalog supports search and active/archived filters. Results follow
the search field while you type; **Enter** and **Suchen** search again. **Öffnen** opens
the project overview. It shows the actual resolved token count for the selected
context, the number of declared contexts, component records and Markdown
documents, with direct links to their working views. An unresolved count remains
unavailable instead of becoming an invented zero.

Project cards show the actual name, namespace, saved revision, update date and
archive status. **System importieren** starts a new receiving project and
continues directly to its import view.

**Kopieren** creates an independent project containing the
current definition and its referenced files, with new file identities and a new
history starting at revision 1. Later edits to either project do not change the
other. The copy does not include the source project's older revisions.

In project **Einstellungen**, change the name or namespace explicitly with
**Projekteinstellungen speichern**. **Archivieren** preserves every saved revision
and removes the project from the default active catalog. Archived projects remain
readable and exportable until permanently deleted. Use **Wiederherstellen**
before editing again.

### Permanently delete an archived project

Permanent deletion removes the project, every saved revision, all preserved
original imports and all its stored assets. There is no undo or recovery through
**Wiederherstellen** after deletion. Previously downloaded ZIPs and written
repository-folder exports remain; independent copies are unchanged.

1. Export any saved definitions and files you need before deleting. A project
   ZIP contains one selected revision, not the entire history; export other
   required revisions separately. No backup is created automatically.
2. Explicitly **Archivieren** an active project first. Deletion never archives
   an active project on your behalf.
3. In **Projekte**, select **Alle** or **Archiviert**. On the archived project's
   card, hold the trash control **Löschen** for three seconds until
   the hold completes. It appears beside **Wiederherstellen** and is absent
   from active cards. A short click does not submit deletion.
4. Successful deletion removes the card from the catalog. If the project was
   changed or restored meanwhile, deletion is refused and the catalog reloads;
   inspect its current state before trying again. A project already removed
   elsewhere is reported as missing.

The action is implemented in the local application. Its browser and integrated
acceptance are recorded separately in the
[verification ledger](../../development/verification.md).

## Import an existing system

1. Open the project's **Importieren** view and choose its input format.
2. Select a ZIP or related files. **Orbit-Beispiel auswählen** is an explicit
   alternative that loads a supplied example into the preview.
3. Select **Importvorschau prüfen**. Review recognized collections, components,
   preserved files, diagnostics and the before/after differences.
4. Correct any error diagnostics. Select **Import übernehmen** to save the
   reviewed input as the next revision.

Preview alone saves no project data. The final action reparses the selected
bytes and checks the current project revision again. Changing the files or format
requires a new preview. Supported choices represent recognized DTCG, Tokens
Studio, Claude Design, Mosaik and Varynth file profiles; selecting a vendor does
not promise compatibility with every export that vendor has produced.
**Figma-Transferdatei** accepts the file-based Varynth-Figma transfer profile and
uses the same preview and confirmation flow. This label does not establish an
authenticated Figma connection or verified compatibility with every Figma file.
Markdown-only imports preserve documentation without inventing typed token values.
Imported scripts and component bundles are retained as data and are not executed.

Differences show individual changed values matched to their token set, component
or document, with a total change count. The scrollable review shows at most 200
values and truncates long text at 1,000 characters. This presentation limit does
not truncate the proposal or its saved content. Starting **Importieren** without
a selected project first creates a project and then opens its import view.

The file picker accepts at most 512 selected files, at most 16 MiB for one file
and 32 MiB together. A ZIP can contain at most 4,096 directory entries and 64 MiB
of expanded data; each expanded file is also bounded to 16 MiB. These archive
limits are separate from the number of selected uploads. Additional document and
file-reference limits still apply. Unsupported or damaged content is reported
for correction instead of being silently repaired.

### Find the right export files

In **Importieren**, the banner **Die passenden Quelldateien mitbringen** offers
**Exportanleitung öffnen**. The dialog opens with the current import format
selected and provides six guides: **Claude Design**, **Tokens Studio**, **DTCG**,
**Mosaik**, **Figma** and **Varynth**. Each explains where to start, how to obtain
the files, which files to select, how to review them in Varynth, and availability
and limits. Official-source links accompany the Claude and Tokens Studio guides.

| Guide         | Files and preparation                                                                                                                                                                                                                                                                                                                                                                                               |
| ------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Claude Design | Use the current web artifact's **Chat starten mit Claude** route for a read-only original-project export; see the package instructions below.                                                                                                                                                                                                                                                                       |
| Tokens Studio | In the Figma plugin, use **Tools → Export to file/folder → Multiple Files** for `Tokens.zip`, following the [official export guidance](https://documentation.tokens.studio/guides/migrating-from-tokens-studio-for-figma-plugin-to-the-tokens-studio-platform). Keep the required sets, `$themes.json` and `$metadata.json` together; supported combined JSON is also possible. Menu positions can vary by version. |
| DTCG          | Supply token JSON and any Resolver 2025.10 document with all locally referenced sets. Preserve relative paths; a ZIP retains nested paths more reliably than a loose selection.                                                                                                                                                                                                                                     |
| Mosaik        | Supply supported structured theme JSON with `name`, `layout`, `scheme` and `palette`, including light/dark data, or recognized generated `DESIGN.md` with optional `COMPONENTS.md`. TypeScript is not executed.                                                                                                                                                                                                     |
| Figma         | Use the prepared Varynth transfer development plugin and its versioned ZIP, rather than a general `.fig` file. A Figma-issued development plugin ID and real Figma acceptance remain outstanding.                                                                                                                                                                                                                   |
| Varynth       | Export the saved project with **Projekt-ZIP exportieren**, or a selected revision with **Diesen Stand exportieren**, then keep the whole project ZIP.                                                                                                                                                                                                                                                               |

Choosing another guide changes only the instructions. It preserves the actual
import format, selected files and an already computed preview, including its
ability to be applied. Set the actual format separately in the import form.
Reading the guides neither uploads files nor saves a revision. Keyboard focus
starts at the dialog title, stays inside for Tab/Shift+Tab, and returns to the
opener when Escape or **Anleitung schließen** closes it.

### Claude Design packages

Choose **Claude Design** for one of the recognized file profiles below. They
describe package data, without connecting Varynth to the Claude service or
promising compatibility with every export version.

For current original packages, open the design-system artifact in the Claude
web portal and choose **Chat starten mit Claude**. Ask Claude to use only its
official read-only artifact tools to export all original project files and binary
assets: one ZIP per system, plus a file list with paths, sizes and SHA-256 hashes.
Ask it to preserve bytes and directory structure, change no files, execute no
included code and report inaccessible or missing files. The guide's
**Beispielauftrag für Claude anzeigen** expands a ready-to-use request. Download
the resulting ZIPs; if Chrome blocks the requested multiple downloads, allow
**Mehrere Dateien herunterladen** for those downloads. Older bulk-download
screens can omit newer systems; there is no assumed universal export button.
The guide links the official [Claude Design introduction](https://support.claude.com/en/articles/14604416-get-started-with-claude-design)
and [transition guidance](https://support.claude.com/en/articles/17440474-move-from-standalone-claude-design-to-claude).

- **Structured JSON:** A version-1 `tokens.json` imports declared `color.themes`
  as actual resolution contexts. Current native packages include
  `project/design-system.json` version 3; its title supplies package identity when
  the token file has no name. Dark and Light remain separate when declared.
  Shared values belong to a base set.
  Literal colors, spacing, radii, thickness and durations receive supported
  types. Font families and style properties are mapped individually; a complete
  typography token is created only when all required values are present.
  Shadows, gradients and unsupported expressions remain text. Native inventory
  and an optional version-3 `manifest.json` retain package metadata. Available
  component README/API documents are merged by name. Declared components without
  individual documentation remain clearly marked catalog records. Assets are
  available only when their file bytes are included; missing data is reported.
- **Inventoried CSS package:** `_ds_manifest.json`, or `_ds_sync.json` declaring
  `shape: 'package'`, imports literal declarations grouped by source file and
  scope. It has one **Imported declarations** context. Scope groups mentioning
  light/dark remain namespaces, rather than working themes. Supported literal
  colors, `px`/`rem` dimensions, nonnegative `ms`/`s` durations and unitless
  numbers receive types; `var(...)`, `calc(...)` and other expressions stay text.
- **Earlier file profile:** The recognized README with supported token JSON or
  token Markdown remains available.

Text fallbacks use a Varynth/Terrazzo string extension that other token tools
must explicitly support. CSS variables and cascade are not evaluated. Available
Markdown becomes documentation. HTML previews and shared component bundles stay
preserved source; their presence does not create a working component or a raster
preview. No font loading or token bindings are inferred. Edits change the Varynth
definition without rewriting preserved sources or synchronizing with Claude.

Native asset inventories can name a logical project path while their bytes live
under `_assets/`. The importer retains the physical file path and bytes and links
the logical name through metadata. An absent logical-path file is not treated as
a missing asset when the corresponding supplied blob exists.

The following four current downloaded packages completed browser preview,
confirmation and persistence as separate projects at revision 2. A fresh macOS
Desktop launch displayed all four saved projects and revisions.

| Package   | Resolved tokens per theme | Component records | Documents | Assets | Originals |
| --------- | ------------------------- | ----------------- | --------- | ------ | --------- |
| Strivio   | 290                       | 154               | 158       | 8      | 335       |
| Mosaik    | 198                       | 383               | 384       | 0      | 789       |
| Symphony  | 191                       | 115               | 226       | 5      | 480       |
| FLAMOX365 | 232                       | 320               | 245       | 0      | 509       |

Original counts include the uploaded archive. FLAMOX365 includes 78 declared-only
component records without individual documentation; they are not claimed as
rendered implementations. Missing-document and missing-preview flags remain
visible in their metadata. Existing projects retained their revisions.

The accepted inputs comprise 2,122 original export entries checked against a local
SHA-256 inventory. Preserved-byte/context checks and Varynth ZIP round-trips passed
for all four. Earlier UI-copied text samples and inventoried CSS exports remain
separate evidence. These results establish the named packages, not all Claude
export versions; the [verification ledger](../../development/verification.md)
records the exact acceptance scope.

## Inspect and edit actual token values

In **Tokens**, choose a type or source collection in the main sidebar, search by
path/type, and choose a token. The selected sidebar filter is part of the URL.
The workspace contains the token list and a separately scrollable inspector.
Resolution warnings appear as a counted, initially closed **Hinweise zur
Auflösung** expander. Open it to read every diagnostic in a bounded scroll area;
errors remain expanded. The token list keeps its own usable scroll area even
when many warnings are present. Loading, saving, notices and errors remain
visible in the project-status area.
**Eigenschaften** puts the editor and resolved value first. Expand
**Quelldefinition und vollständige Werte** for the complete definitions and source path.
**Verwendung** shows documented component bindings and dependent tokens.
Colors use swatches of their resolved values. Supported dimensions, spacing,
radii, font values, typography and shadows have bounded visual specimens. A font
specimen identifies an exact loaded font, a generic family, or the application
font used as a fallback. The full values stay available in the source disclosure.
A focused diagram and full-path navigation show existing token relationships.
Duration and easing samples start with **Bewegung abspielen**, run for at most
two seconds and respect reduced-motion settings. Easing samples use a 500 ms
comparison duration.

The editor accepts scalar values, aliases such as `{color.brand.primary}` and
JSON for compound values. Hex colors become an explicit sRGB definition. Choose
**Token speichern** to validate the complete document in all declared contexts and
save a new revision. Invalid edits remain available for correction. An unchanged
token or metadata value does not create an extra revision.
Exact byte colors can appear as a compact hex definition without rounding
higher-precision source values. The picker edits direct byte colors; alias
definitions retain their reference editor. A representation sample does not
replace a complete source definition.
The authoring set follows the actual winning definition in the selected context,
so editing a dark override preserves the light definition. Inline resolver
definitions or references without an unambiguous direct source path remain
readable with an explanation and have no token-save control.

**Themes** compares values resolved in two selected contexts. A token absent from
one context is shown as absent. Selecting a managed context changes the design
system preview; it does not recolor Varynth's application shell. Application
appearance remains an independent light/dark preference.
The two compared contexts show separate swatch groups above the value table.
Each swatch shows a named color from its context.

## Read component, file and documentation records

**Komponenten** shows catalog records, metadata and documented token bindings
from the current snapshot. Documented property definitions and variants are
shown structurally; bindings show their actual resolved value in the selected
context, or its absence. A referenced preview image is shown when it is a
supported static raster. It does not execute imported component code or claim
that an image is the original interactive component implementation. Recognized
Button, Link and Badge catalog names can receive a clearly labelled Soho
specimen. The nearby bindings table shows their resolved project values.
The Default/Disabled selector changes the interactive specimen only.

**Assets** shows stored file references, media types and SHA-256 checksums.
Original imports are listed with their source paths. Download an asset or an
original individually, or retrieve the complete definition through the project
ZIP. Static PNG, JPEG and WebP images can receive a preview after file-header and
size checks. An unsupported format or decoding failure leaves the file available
for download. SVG and HTML remain downloads and are never executed as previews.
Search narrows the asset grid. **Details** selects the file's path, media type and
checksum in the side panel. The grid initially renders at most 24 matching
assets; **Weitere Assets anzeigen** reveals the next group.

**Dokumentation** lists the project's actual Markdown documents. Read the saved
text as a reading card, choose **Bearbeiten**, edit its Markdown field and select
**Dokument speichern**. Headings, paragraphs, lists and fenced code receive a
text-only reading projection; embedded HTML and links are not executed or loaded.
The projection is bounded to 200,000 characters and 500 blocks, with an explicit
limit hint. The editor and export preserve the full document. **Leseansicht**
hides the editor without discarding its draft. Editing does not update the saved
definition until the explicit save action succeeds.

## Review versions and proposals

**Versionen** lists immutable revisions, newest first. Select a revision in the
history navigation to review its document against the current revision. **Diesen Stand als
neue Revision übernehmen** restores its content by creating a new revision; it
does not erase the intervening history.

A **Kontrollpunkt** records the current saved definition with a message and
optional label. It can deliberately create a checkpoint without changing token
content. Pending token or documentation fields are not silently included in that
checkpoint; save or review those edits first.
Open **Kontrollpunkt** in the page header to reveal its message and label fields.

KI and plugins can provide a document proposal to this same review view.
**Vorschlag als neue Revision speichern** is an explicit action after comparing
the proposal. A changed project head or changed local working copy blocks an
outdated proposal. Producing or staging a proposal alone does not save it.
Changes to other drafts after staging also require a new review. Saving a
proposal only consumes token and Markdown edits that are represented in the saved
definition and remained unchanged while saving. Other edits, including metadata,
checkpoint text, later changes and pending import files, remain available as
drafts with their original revision.

## Keep drafts safe when another window changes the project

Token drafts retain their project, context, token and starting revision. Metadata,
Markdown and import previews are also retained while switching views in the
same window. They live in window memory; closing or reloading that window can
discard unsaved work. Saved revisions remain on disk until their project is
permanently deleted.

When another window saves, Varynth uses one live event connection to invalidate
the affected project. With no draft, it loads the new state. With an active draft,
it shows **Neuer Projektstand verfügbar** and preserves the entered values.
**Aktuellen Stand laden** reloads the saved state while retaining those drafts and
their original revision. Saving an outdated draft remains blocked. Use
**Projektentwürfe verwerfen** only when you intend to discard them and restart
from the newly loaded definition.

If a save races with another change, the conflict is visible and the losing edit
does not leave a partial revision or files. Keep the input, reload and reconcile
before trying again. A disconnected local service shows a retryable error rather
than replacing the project with sample content.

A permanent-deletion notification clears that project's window-local drafts,
staged proposals and working context. An open workspace returns to **Projekte**;
drafts for other projects are retained. This is different from a newer saved
revision, which preserves drafts for reconciliation. Keep any needed work before
confirming permanent deletion.

## Keep a saved projection in a repository folder

The **Projektordner** card in **Projekt-Einstellungen** associates its saved
definition with a local repository folder. PGlite remains the authoritative
project store; the folder is an output of saved revisions. File edits are not
automatically imported into Varynth, and unsaved token, document or metadata
fields are not written there.

1. Open the project's settings in Desktop and choose **Repository-Ordner
   auswählen**.
2. In the native directory dialog, select the repository parent. Varynth manages
   its `design-system` child; select the repository itself, not an arbitrary
   file or the private Varynth data directory.
3. Inspect **Verwalteter Ordner**, **Zuletzt geschriebener Stand** and **Aktueller
   gespeicherter Stand**. The first projection attempts to write the current
   saved revision. Its status distinguishes a finished write from pending work
   or a failure.
4. Later saved revisions request another projection automatically. Use **Ordner
   aktualisieren** for an explicit synchronization of the displayed saved head,
   or **Status aktualisieren** to reread the reported binding state. An outdated
   revision is refused; refresh before retrying.

| Status                        | Meaning and next action                                                                                                                          |
| ----------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------ |
| **Nicht zugeordnet**          | No destination is associated. Choose one in Desktop.                                                                                             |
| **Aktualisierung ausstehend** | A saved revision still needs projection. Pending work is recovered when the backend starts again.                                                |
| **Ordner aktuell**            | The last completed projection records the saved revision shown. This is not a continuous filesystem watch.                                       |
| **Dateikonflikt**             | Files differ from the managed baseline. Inspect the external edits; synchronization does not overwrite them or treat them as project changes.    |
| **Ausgabe fehlgeschlagen**    | The write could not finish. Inspect the displayed issue and folder access, then explicitly retry. The saved database revision remains available. |

The folder contains the version-1 `varynth.project.json` manifest, readable
token/resolver JSON, preserved original/asset bytes, an ownership marker and
`VARYNTH-README.md`. The manifest contains the authoritative saved definition;
the other JSON files are projections. It represents one saved definition,
rather than the project's complete history. Old unreferenced files can remain
without becoming an accessible revision history. Imported HTML and bundles stay
inert source data. The files can be reviewed and tracked by Git; Varynth does
not commit, push or change the repository's runtime theme configuration.

The destination is remembered locally across backend restarts, separately from
the portable design document. It is not carried by project ZIPs or copied into
an independently duplicated project. Browser clients using the same backend
can inspect, synchronize or detach an existing binding; choosing a directory
requires Desktop. Archived projects can also bind, synchronize or detach their
saved projection; these actions do not edit the archived design document.

An existing destination must be empty or carry this project's ownership marker;
another project's destination is refused. Unrelated files are preserved.
**Zuordnung lösen** stops automatic projection and preserves the written files;
permanently deleting the
database project also preserves these external exports. Cloning the folder does
not register a project or recreate its local binding in another Varynth workspace.
Resolving a conflict does not provide an automatic folder-to-project import.
If the selected parent disappears, synchronization reports its absence rather
than recreating that parent directory.
The [verification ledger](../../development/verification.md) distinguishes source
and controlled checks from an actual native selection and repository write.

## Export and transfer

**Projekt-ZIP exportieren** downloads the selected saved definition with its
referenced original imports and assets. A historical revision can also be
exported. Later edits do not replace that revision's preserved bytes.

To transfer it, create or select the receiving project, choose **Varynth
Projekt-ZIP**, inspect the preview and apply the import. The receiving project
owns new file identities. A ZIP carries one definition and its files; it does not
transfer catalog name/namespace or the full revision history. Preview and import
do not overwrite any other project.
