# Adapt your local workspace

The global **Einstellungen** page controls Varynth's local display name and
appearance. These preferences belong to this browser or Desktop profile. They do
not rename a project, change its tokens or create a shared team workspace.

## Name the workspace

Open **Einstellungen** at the bottom of the navigation. Edit **Name des
Arbeitsbereichs**, then choose **Einstellungen übernehmen**. A nonblank name of at
most 80 characters is required. Leading and trailing spaces are removed. An
unchanged name cannot be saved again.

The saved label appears in the navigation header and local workspace page. Long
workspace and project labels are shortened visually in the breadcrumb; their
complete text remains in the hover title. Changing the field to a different name
hides the earlier saved confirmation until that name is applied.
**Aktives Projekt** is read-only here. To rename a design-system project or change
its namespace, use that project's **Projekt-Einstellungen** instead; see the
[project handbook](../projects/README.md).

The label is stored in this frontend profile when local browser storage is
available. Restricting or clearing that storage can return the label to
`Workspace`. It does not delete the separately saved projects. Other already-open
windows do not receive live preference updates.

## Navigate between workspace and project

Use the breadcrumb in the header to move to a parent location:

- The workspace-name link opens **Projekte**. It uses the display name saved in
  **Einstellungen**.
- On a project page, the matching project-name link opens that project's
  **Übersicht**.
- The last entry identifies the current page and is not a link.

Global pages such as **Verbindungen**, **Plugins** and **Einstellungen** show
the workspace and current page without borrowing ancestry from a previously
selected project. Parent entries are links that support keyboard navigation;
following them changes the page without saving drafts or creating a revision.
On macOS Desktop, they remain interactive within the draggable header. The
[verification ledger](../../development/verification.md) records integrated
browser and native acceptance separately from this navigation contract.

## Change appearance and panel widths

Use **Darstellung wechseln** in the header or **App-Oberfläche** section to switch
between light and dark. The change is immediate and does not need
**Einstellungen übernehmen**. The interface keeps its Mosaik Soho and Inter
foundation; this is not an arbitrary theme editor.

Drag the navigation sidebar divider or the token inspector divider to adjust
their widths. Token collection filters are part of the outer sidebar, rather
than a separate resizable column. Supported minimum and maximum sizes keep the
working regions usable. Both widths are remembered independently within the
local profile when storage is available.

Browser and Desktop can use the same saved projects while retaining different
appearance and panel preferences. These preferences are bound to the frontend
origin and profile, not the local data directory. A different browser profile or
runtime origin may therefore have different preferences. If browser storage is
unavailable, changes remain usable in the current window but may be lost on
reload. Project ZIP exports do not include these preferences.

The **App-Oberfläche** host status identifies the current Web or Desktop surface.
It is informational; it does not switch between applications.

The application's light/dark switch changes Varynth's frame and controls. Choosing
a managed context in **Tokens** or **Themes** changes that project's resolution
and previews independently.

## Move the macOS desktop window

The macOS Desktop frame places the native close, minimize and zoom/fullscreen
controls in a reserved row at the top left, above the sidebar brand. Move the
window using the empty row, the brand area or blank space in the header. Header
actions and breadcrumb labels remain interactive; use the two pane dividers to
resize panels. Window controls and application shutdown retain their native
behavior. Browser and Windows/Linux frames keep their existing layout.

See the [verification ledger](../../development/verification.md) for the scope and
status of native frame acceptance, separately from the earlier Desktop checks.

## Understand the informational pages

**Konto & Workspace** offers access to local projects and assistant connections.
It does not create an account or offer email login. Cloud workspaces and team
collaboration are unavailable. Local backend access uses a technical session;
provider sign-in is a separate explicit action under
[Verbindungen](../assistance/README.md).

After a local backend restart, an old technical session can expire. When the
Desktop application next loads a page and receives that specific session denial,
it requests fresh local admission and opens the workspace again. Saved projects
remain on disk. A failed renewal reports a native error and allows another
explicit reload or application restart. An API failure in a still-open page does
not automatically reload the window or discard its drafts; deliberately reloading
can discard unsaved window-local inputs.

The settings page's **Verhalten bei Änderungen** describes existing import,
proposal, permission and source-preservation rules. These rows are not switches
that can disable review or permission checks.

**Varynth Design-System** demonstrates the application's foundation with real
control specimens. Editing its sample field or selecting an example action
changes that specimen only; it does not edit an active project's design system.
The **Lizenzhinweise herunterladen** action downloads the bundled dependency
notices. A failed download offers an error and can be retried explicitly.

The [verification ledger](../../development/verification.md) distinguishes source
implementation, controlled checks and completed browser/Desktop acceptance. The
historical prototype's account and cloud demonstrations are not product services.

Browser acceptance confirmed that a typed workspace name survives an explicit
save and reload, a later name draft does not retain the previous success message,
and an empty name blocks saving. The initial `Workspace` label was restored after
the check. Both visible splitters were dragged and reloaded successfully: the
sidebar retained 192 CSS pixels and the inspector 313 CSS pixels. These are
observed preferences, not new defaults. All 16 application screens were inspected
in light and dark at 1280 × 720; that visual pass does not establish every keyboard
path, native platform or external integration.
