# Workspace presentation and profile preferences

**Document status: Implemented current state.** This contract describes the local
presentation owner and its implemented controls. The
[verification ledger](../../development/verification.md) owns actual visual,
keyboard and native-host acceptance; this page does not assert those gates passed.

## Scope and responsibility

One frontend application instance owns its workspace label, application appearance
and the visible sidebar and inspector widths. These values customize the application frame. They are
independent of project documents, selected resolution contexts, revisions,
credentials and the backend data-directory lifecycle.

The shell consumes read-only preference signals and exposes explicit navigation
and appearance commands. The global settings presenter owns its name form and
save command. A split-layout directive adapts the actual rendered pane geometry
to the preference owner. Project features continue to own editable design-system
data; the shell consumes only their navigation metadata.

Browser and Electron use the same presentation implementation. Their profile
storage and origin determine preference scope, even when they attach to the same
backend and saved project workspace. There is no backend preference endpoint,
project revision, cross-window preference event or cloud synchronization.

## macOS native frame integration

The presentation host derives read-only `isMacDesktop` from the existing frozen
metadata: `kind === 'desktop'` and `platform === 'darwin'`. This is a layout
decision, with no new native authority or bridge fields. The shell presenter
exposes the flag and the outer split receives `macos-desktop` only for that host.
Main owns the native frame and control position under the
[desktop contract](../desktop/README.md#window-and-session-policy).

The macOS sidebar has an empty, `aria-hidden` drag region above the brand. Its
height matches the existing header: seven base spacing units, currently 56
pixels. Native traffic lights occupy this reserved area; the empty DOM region
does not draw or replace them. The reserved row, `.sidebar-brand` and `.topbar`
use `app-region: drag` with its WebKit alias. `.topbar-end` and direct children of
`.breadcrumb` use `no-drag`, preserving pointer access to header actions and label
tooltips. The Sidebar and Inspector splitters remain outside drag regions.

The ordinary browser, including a browser on macOS, and the Windows/Linux desktop
retain their existing frame/layout. This integration adds no persisted
preference, transparency, vibrancy or theme change. The header remains outside
the scrolling workspace. Native control, drag, fullscreen and resize behavior
require fresh host acceptance; source composition alone does not establish it.

## Local storage contract

Preferences use NGPEL Core's raw string storage helpers with unversioned
`localStorage` entries. Reads and writes catch storage exceptions. Missing or
invalid stored values fall back as below;
failed writes leave the current window's signal value usable. Current settings
feedback does not distinguish that fallback from a successful storage write, so
it does not establish persistence when storage is blocked.

| Entry                   | Stored meaning                      | Read/default behavior                                                                               |
| ----------------------- | ----------------------------------- | --------------------------------------------------------------------------------------------------- |
| `varynth.workspaceName` | Display label                       | Trim, keep at most 80 characters; empty/missing becomes `Workspace`                                 |
| `varynth.mode`          | Application appearance              | Exact `dark` selects dark; every other value selects light                                          |
| `varynth.sidebar`       | Navigation width in CSS pixels      | Finite numbers clamp to 192–320; default 192 for a viewport at most 1300 pixels wide, otherwise 216 |
| `varynth.inspector`     | Token inspector width in CSS pixels | Finite numbers clamp to 280–480; default 280 for a viewport at most 1300 pixels wide, otherwise 312 |

Pane updates round and clamp measured widths before writing. Existing windows
consume their own signal state; there is no `storage` listener to merge another
window's edits. A later application instance reads the available stored values.
Changing the backend directory does not select another preference namespace;
changing the frontend origin can select another browser-storage namespace.
Clearing these entries must not delete or repair project persistence. They are
excluded from project archives.

The current token view places collection filters in the outer sidebar. An older
`varynth.collections` entry, if present, is ignored; the implementation neither
reads it nor adds a cleanup/deletion operation. Only the sidebar and inspector
have active pane preferences.

## Commands and state transitions

The settings name uses Angular Signal Forms with a required field, NGPEL's
trimmed minimum length of one and a maximum raw length of 80. Save is enabled
only when the form is valid and its trimmed nonempty value differs from the
current workspace label.
The command applies the normalized label through the preference owner, replaces
the form value with that result and shows local feedback. That confirmation is
visible only while the trimmed field still matches the applied label. It sends
no project mutation and creates no revision.

Workspace and project breadcrumb labels truncate visually within the header and
retain their full value in the `title` attribute. This does not alter stored
names or project navigation metadata.

The appearance command toggles light/dark, attempts the local preference write
and applies the existing Soho theme and document `theme-mode`. It acts immediately
without using the name-save action. Startup applies the stored mode before the
component modules load, then initializes the injected preference owner. Imported
palettes and managed resolution contexts never become the application theme.

Tailwind supplies the theme and utility layers without Preflight. Its universal
outer-host margin and border reset would override Mosaik's shadow-host defaults,
removing field-label spacing and component contours. The application resets only
its ordinary layout/content elements; public Mosaik properties and component
tokens retain the approved reference's card, icon and badge density.

The pane directive waits for its ancestor pane initialization and the real Mosaik
component's layout before restoring size. The active navigation pane locks at
the start and the inspector at the end, accounting for the divider when
converting between stored width and component position. Initial restoration and
bubbled events from another split do not overwrite the stored width. Only the
owning split's subsequent reposition event updates its preference.

Disposal cancels the owned animation frame, removes the reposition listener and
releases initialization waiters. A layout initialization failure is forwarded to
the application's error handler. It does not reset saved project data.

## Informational surfaces and external effects

The account/workspace surface offers local-project navigation and a link to the
separate assistance workflow. It does not start product registration, native
login or provider inference. The settings behavior rows describe fixed project
review/import rules; they are not writable security configuration. The settings
host status reports the actual Web/Desktop surface as static information, rather
than offering a simulated host selector.

Foundations specimens use separate in-memory form/sample state. Their actions do
not target project services or preferences, apart from the shared application's
appearance switch. The notices action explicitly requests the bundled local
`THIRD_PARTY_NOTICES.md` and returns a user-triggered file download; failure is
reported without automatic retry. No preference operation starts a plugin,
provider, background job, email, system notification or synchronization.

## Implementation map

| Responsibility                                              | Current owner                                                                                                                               |
| ----------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------- |
| Preference signals, normalized values and storage fallback  | [`ThemePreferences`](../../../libs/frontend/core/src/theme/ThemePreferences.ts)                                                             |
| Parent-first pane restoration and listener disposal         | [`PaneSizeDirective`](../../../libs/frontend/core/src/layout/PaneSizeDirective.ts)                                                          |
| Informational page choice from route data                   | [`WorkspaceInfoViewPresenter`](../../../libs/frontend/shell/src/WorkspaceInfoViewPresenter.ts)                                              |
| Global name form and explicit save/mode commands            | [`WorkspaceSettingsPresenter`](../../../libs/frontend/shell/src/presenters/info/WorkspaceSettingsPresenter.ts)                              |
| Informational foundation specimens                          | [`WorkspaceFoundationsPresenter`](../../../libs/frontend/shell/src/presenters/info/WorkspaceFoundationsPresenter.ts)                        |
| Local account explanation                                   | [`WorkspaceAccountPresenter`](../../../libs/frontend/shell/src/presenters/info/WorkspaceAccountPresenter.ts)                                |
| Third-party notice download                                 | [`ThirdPartyNoticesPresenter`](../../../libs/frontend/shell/src/presenters/info/ThirdPartyNoticesPresenter.ts)                              |
| Shell navigation metadata, breadcrumb and appearance action | [`ShellViewPresenter`](../../../libs/frontend/shell/src/ShellViewPresenter.ts)                                                              |
| Read-only macOS host detection                              | [`HostInfo`](../../../libs/frontend/core/src/browser/HostInfo.ts)                                                                           |
| Native-control reserve and drag/no-drag layout              | [`ShellView.html`](../../../libs/frontend/shell/src/ShellView.html) and [`ShellView.scss`](../../../libs/frontend/shell/src/ShellView.scss) |
| Theme-before-component bootstrap                            | [`main.ts`](../../../apps/web/portal/src/main.ts) and [`bootstrap.ts`](../../../apps/web/portal/src/bootstrap.ts)                           |

The [workspace/source-owner contract](../workspace/README.md) remains canonical for
repository boundaries. The [product workflow](../../product/workspace/README.md)
explains visible controls; this page owns the preference and lifecycle contract.

## Acceptance boundary

Reverify a nonblank changed name, unchanged/blank/overlong input, trim behavior,
reload with available storage, blocked-storage fallback and independence from
project name/namespace. Reverify immediate appearance changes without the name
save, correct initial mode and unchanged managed token values. Exercise each
split, nested restoration, route disposal and constrained widths. A browser
preference check does not establish the same profile behavior in Electron or a
successful full native-platform acceptance run.

The macOS frame additionally needs native checks for control clearance and
actions, dragging only the intended regions, preserved breadcrumb interaction,
both splitters, resize and fullscreen round-trip in both appearances. Browser
layout must retain its existing header and sidebar without the native-control
reserve. The [verification ledger](../../development/verification.md) records
completed results; the new frame is not covered by the historical GUI check.
