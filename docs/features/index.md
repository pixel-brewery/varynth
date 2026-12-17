# Varynth feature catalog

This catalog describes local customer outcomes in the development application.
The [verification ledger](../development/verification.md) records the exact checks
and remaining acceptance work. A real browser run has covered project creation,
the explicit Orbit import, a token change saved as revision 3, ZIP export and
reopening after a local-runtime restart. The controlled documentation-note
transformation has also completed isolated execution, output validation, version
comparison and an explicit save as revision 4, which remained visible after
reload. Browser acceptance covers that transform role; other plugin roles retain
source and controlled-fixture evidence.

Four current Claude Design exports—Strivio, Mosaik, Symphony and FLAMOX365—completed
reviewed browser imports and persistence as separate projects at revision 2;
a fresh macOS Desktop launch displayed them. Original-entry hashes, resolved
contexts and project-ZIP round-trips passed for the supplied packages.

Varynth provider authentication/inference remains unverified. The owner
deliberately deferred native Figma acceptance because no
Figma-issued development plugin ID is available. Cloud collaboration, product
accounts and a public plugin store are outside this catalog. The
[historical design prototype](../design/screens.md) is separate from these local
application paths.

## Design-system work

### Local projects and saved revisions

Keep each design system in a separate project and reopen its saved definition
without creating a product account.

- **Project creation:** Start an empty project with its own name, namespace and initial revision; examples are never seeded automatically.
- **Explicit example import:** Choose the Orbit package for review, then save its 24 tokens, six aliases, two contexts and three component records into the selected project.
- **Durable changes:** Saved imports and token edits produce new revisions. The verified local project remains available after its runtime restarts.
- **Shared saved workspace:** Browser and Desktop consume the same local workspace; unsaved fields remain window-specific. Full native-client acceptance is recorded separately.
- **Parent navigation:** Follow the workspace or matching project breadcrumb to the catalog or project overview. The current page is not linked, global pages omit stale project ancestry, and navigation saves no revision.
- **Archive-first permanent removal:** Archive a project, then complete an explicit hold to remove its saved history and stored project files. Independently copied projects and written repository exports remain; export needed revisions beforehand.

**Availability:** Local project workflows; no product-cloud account. Permanent removal is available only for archived projects at their expected revision. See the [project handbook](../product/projects/README.md) for draft, conflict, archive and deletion behavior; integrated acceptance is recorded separately.

### Token editing in context

Inspect a token's definition and resolved value, then make a deliberate change
against the current project revision.

- **Actual definitions:** Select collections and tokens, search their paths, and inspect source values, aliases and resolved results from the imported document.
- **Context-specific values:** Inspect declared light/dark or other managed contexts independently of the application's appearance.
- **Readable diagnostics:** Expand counted resolution warnings without losing the token list; complete warning contents remain scrollable and errors stay visible.
- **Validated edits:** Save a scalar, alias or compound token value only after document validation. Invalid values remain editable; an outdated revision requires reconciliation.
- **Revision continuity:** A successful edit creates the next saved revision and keeps the preserved source definition available for comparison.

**Availability:** Editing requires an active project and an unambiguous authoring source. Unresolved or unsupported definitions remain visible without a fabricated editable value.

### Reviewable project exchange

Move a design-system definition and its preserved files through a reviewed import
or a portable project ZIP.

- **Preview before import:** Inspect recognized content, diagnostics and differences before explicitly applying a package. Errors block the commit; changing the input requires another preview.
- **Source-file guidance:** Open six format-specific export guides with required files, review steps and limits. Switching guides preserves the actual import format, selected files and computed preview.
- **Original content retained:** Supported imports preserve original bytes, unknown extensions and referenced assets. Imported scripts and component code remain data.
- **Current Claude packages:** Import the accepted structured packages with their declared themes, README/API component documentation and native asset references. Declared-only components retain missing-data flags; HTML previews and bundles remain source data.
- **Project backups:** Export a selected saved definition and its referenced originals/assets as a versioned project ZIP.
- **Repository folder projection:** Choose a repository in Desktop and keep its current saved definition projected into a managed `design-system` folder. Inspect or synchronize an existing binding from Browser; external edits become conflicts, and detaching preserves the files.
- **Scoped transfer:** Import that ZIP into a receiving project through the same preview and confirmation path. The archive transfers one definition and its files, rather than the entire revision history or catalog identity.

**Availability:** Recognized file profiles have explicit limits in the [import and export workflow](../product/projects/README.md#import-an-existing-system). The four accepted [Claude packages](../product/projects/README.md#claude-design-packages) are structured JSON/native-v3 inputs. Inventoried CSS profiles keep scope namespaces in one declaration context; their evidence is separate. Profile support does not establish universal vendor-export compatibility or a live Figma connection.

## Controlled local extensions

### Local package inspection and activation

Review a package's identity and requested rights before allowing it into the local
workspace.

- **Inspectable packages:** View name, version, declared role, fingerprint and exact rights from a local JSON package; unsupported versions or rights are rejected.
- **Explicit consent:** Installation requires confirmation of the inspected fingerprint and permissions. Installed packages start disabled and need a separate activation.
- **Visible lifecycle:** Package cards expose enabled, disabled and removed states, with details and explicit management actions.

**Availability:** Local package profiles cover importers, exporters, checks and transformations. There is no public download store or automatic update service. Limits and role-specific results are documented in the [plugin handbook](../product/plugins/README.md).

### Isolated proposal review

Run an activated local extension with selected input, inspect its validated
result and explicitly save an accepted proposal through project version review.

- **Deliberate execution:** Choose a package and target project. The controlled accepted path runs a local transformation with the selected snapshot, without provider credentials or other projects.
- **Validated result:** A complete document proposal is checked before it becomes reviewable. Execution and preview do not save a project revision.
- **Existing project review:** Hand off the proposal to the project's version comparison, then explicitly save it as a new revision. The accepted documentation-note transformation produced revision 4 and remained saved after reload.

**Availability:** Completed browser evidence uses the controlled SDK documentation-note transformation. Importer, exporter and checker roles have source/fixture coverage; their browser acceptance remains separate. This does not certify arbitrary third-party code or all browsers. Execution requires the application's supported isolation environment.

## Workspace preferences

### Profile-specific workspace settings

Adapt the local application frame while keeping managed design-system values
separate.

- **Workspace label:** Save a nonblank display name of up to 80 characters for the current local profile; project names and namespaces are unchanged.
- **Application appearance:** Switch Mosaik Soho between light and dark immediately, independently of the managed project's selected context.
- **Working space:** Resize the navigation sidebar and token inspector within their supported bounds; widths are remembered per profile when local storage is available. Token collection filters live in the sidebar.

**Availability:** Browser acceptance confirmed name save/reload, invalid-name blocking, feedback invalidation and both resized panes after reload. These preferences belong to the current frontend origin and browser/Desktop profile, rather than the shared project database or project ZIP. See [workspace preferences](../product/workspace/README.md) for storage and recovery limits.
