# Desktop host

**Document status: Implemented current state.** The host,
build and packaging composition are present. The macOS arm64 unpacked artifact,
reproducible packaged-runtime probe and an attached native GUI run passed their
recorded checks. See the [verification ledger](../../development/verification.md)
for their distinct scopes and remaining platform acceptance.

## Responsibilities and trust

The desktop application hosts the same built Angular portal as the browser. It
owns window lifetime, a private browser session, native permission decisions and
the lifecycle of its exact local-runtime bootstrap process. The renderer owns no
Node, filesystem, shell, process, profile or credential interface. It uses the same
locally admitted HTTP API as a browser client. One narrow native picker intent
can request a project-folder choice; it exposes no path-writing or general
filesystem methods to renderer code.

There is no separate desktop design or product account. The renderer retains the
existing Mosaik Soho foundations and its own locale catalogs. Native error and
save dialogs use the desktop's German copy catalog.

## Startup and backend ownership

The host runs the compiled backend through Electron's Node mode with an IPC channel,
requesting its explicit one-line startup protocol. Startup output is bounded to
4 KiB and two minutes; it must contain application `varynth`, a canonical IPv4
loopback HTTP origin, a one-use launch URL at that origin and a boolean reuse flag.
The launch capability is kept in Main until initial navigation and is never logged
or persisted. Provider stderr/stdout is not forwarded to the page or host logs.

The [runtime contract](../runtime/README.md) authenticates any existing owner before
opening a database. Both browser and desktop use the same platform-standard data
directory; an absolute `VARYNTH_DATA_DIR` selects controlled verification storage.
The desktop places its browser profile under that override during verification.
Without an override, its browser profile uses a separate `Varynth Desktop` folder
in platform application configuration storage.

If startup reports reuse, the bootstrap exits and the desktop never signals the
existing backend process. The desktop retains every exact child handle it creates;
short-lived attach bootstraps do not become owners of the reused process.
Closing its final window or quitting logs out the desktop
session, requests orderly shutdown through private parent IPC and waits for the
runtime to close its application, Prisma client and engine. Browser clients using
that desktop-owned process lose their connection when its owner quits; their stored
projects remain intact. A browser-owned process survives closing an attached desktop.

The shutdown IPC message is exactly `{ "type": "varynth:shutdown", "version": 1 }`.
It is accepted only on the private parent channel and never exposed as a renderer
or HTTP command. Parent disconnect also requests shutdown for its owned backend.
The backend installs stop/disconnect/signal listeners before loading runtime
composition or starting migrations. A private `{ "type": "varynth:booting", "version": 1 }`
acknowledgement lets the host redeliver a pending stop that arrived during ESM
loading. A stop before readiness waits for initialization to settle, then closes
an owned runtime without issuing a launch URL; it never shuts down a reused owner.
An intentional application quit does not display a startup-failure dialog.

For a ready backend, the host waits 28 seconds for orderly exit. Before readiness,
it first retains the remainder of the original two-minute startup budget, then
allows the same 28-second cleanup budget. It next signals only its own child with
SIGTERM and, after three more seconds, SIGKILL. A final three-second deadline reports
unconfirmed termination; force termination also reports unconfirmed cleanup.
The outer launcher allows 158 seconds for desktop exit so it does not cut across
this startup/cleanup window. Force termination can leave preserved runtime claims; the
next start recovers them as defined by the runtime contract once their recorded process
has exited. It never deletes user data or adopts a running engine.

### Renew a rejected local session

A backend restart invalidates its former technical sessions. If an actual
main-frame navigation for this window receives HTTP 403 at the admitted runtime
origin, Main cancels that response in the session's headers callback before
Chromium commits the denied document. On the next event-loop turn, it probes
that origin's ordinary root using the same browser session. The probe has a
three-second deadline and reads at most 4 KiB of Problem Details. Only
`LOCAL_SESSION_REQUIRED` permits recovery; origin denials, foreign destinations,
successful pages and other failures do not mint a new admission.

Recovery obtains a fresh one-use launch through the existing authenticated
`BackendProcess` bootstrap. Concurrent attempts share one renewal. The fresh
authenticated origin also replaces the origin used by navigation, download and
logout guards. A rejected renewal stops after one attempt and reports a native
error; a later explicit reload can retry. Quit/disposal prevents subsequent
navigation. Every newly owned child remains included in graceful shutdown.
If the bounded probe cannot confirm a stale session, the canceled page reports
the same static error without requesting admission or scheduling a retry.

This observes main-page navigation, not API responses from a still-live renderer.
An API 403 therefore cannot silently reload and discard that window's drafts.
Connection-refused and changed-port recovery are outside this narrow correction.

## Window and session policy

The single-instance host reuses and focuses its window. The minimum window width
is 980 pixels, matching the portal's supported layout. SIGINT/SIGTERM enter the same
awaited application-quit/backend-shutdown path. It enables sandbox,
context isolation and web security; it disables Node integration, webviews, mixed
content and drag-and-drop navigation. Navigation and redirects stay at the exact
authenticated runtime origin. Popups are denied. All browser permission checks,
permission requests and screen capture requests are denied in this milestone.

On macOS only, Main integrates the native window controls with the existing
56-pixel application header using `titleBarStyle: 'hiddenInset'`
and `trafficLightPosition: { x: 20, y: 20 }`. Close,
minimize and zoom/fullscreen remain native controls; resize and the existing
awaited quit/backend-shutdown path retain their owners. This configuration adds
no transparency, vibrancy, theme override or window-management IPC. Browser,
Windows and Linux retain their existing frame/layout behavior.

The shared shell reserves a macOS-only empty header row above its sidebar brand
for those native controls. That row, the brand region and the main header are
window-drag regions. Header actions and direct breadcrumb children are explicitly
non-draggable, and pane splitters remain outside the drag regions. The
[workspace presentation contract](../workspace-presentation/README.md) owns that
layout. Native acceptance for this titlebar configuration is separate from the
earlier GUI checks; their results do not establish its control or dragging behavior.

A sandboxed preload exposes frozen `window.varynthHost` metadata:
`{ kind: 'desktop', platform: <OS identifier>, version: <application version> }`,
the bounded project-folder intent described below and the validated update intents
of [desktop updates](updates.md). It exposes no general native API. It observes trusted user clicks on the Mosaik
destination and explicitly marked native-login links, prevents page navigation and
sends the typed destination privately to Main. Main checks the exact window and
main-frame sender. Mosaik links allow only `https://beta.mosaik.breadstone.de`.
Marked import-guide links additionally allow three exact HTTPS document URLs:
the two linked Claude Design support articles and the Tokens Studio migration
guide used in the [import help](../../product/projects/README.md#import-an-existing-system).
Both preload and Main reject other document paths, query/fragment additions,
credentials and foreign destinations. These links require a trusted click and
do not grant general external navigation.

Native login links additionally require a valid operation UUID and exact official
driver host/path: Claude's five pinned driver hosts on `/oauth/authorize`, or
`auth.openai.com` on the OAuth/device routes allowed by the host policy. Main reads
the correlated backend login state with a three-second/32-KiB bound and requires
that operation to be waiting, unexpired and advertising that exact URL. Only then
does the explicit click open the OS browser. It never starts login automatically.
Foreign hosts, URL credentials, nondefault ports, arbitrary schemes and stale or
unrelated login URLs are rejected. Neither destinations nor interaction credentials
are logged.

Downloads must originate from the runtime or its own Blob URLs and belong to the
main window. The host requests a native save dialog with a bounded, sanitized
basename. Import file selection remains the shared browser workflow; the host adds
no arbitrary path or filesystem bridge. The technical session partition is in
memory. Quit attempts only its own session logout with a three-second deadline.

### Native project-folder selection

Project settings can invoke the preload's
`chooseProjectFolder({projectId, expectedRevision})` intent. Main accepts only
the current window's main frame at the admitted runtime origin and the matching
`/projects/:id/settings` page. It validates the bounded identity/revision,
serializes directory dialogs and checks the active window and route again after
selection. Cancellation or leaving that context before selection completes
grants no directory. The renderer cannot supply a destination path.

The native dialog selects a repository parent. Main sends that selected absolute
directory to the authenticated existing runtime through its private host client;
the runtime resolves the managed `design-system` child. The host-only binding
route requires descriptor-based host admission and is excluded from public
OpenAPI; successful binding acknowledges with a bodyless `204`. A normal
renderer/browser session cannot use it to grant a path. Main
keeps the control token private, rejects descriptor-origin changes and bounds
this request to 60 seconds, with at most 16 KiB of safe error input.

The picker returns only cancellation and a safe optional error code. The normal
project API supplies binding state for display, synchronization and detachment;
Browser can use these operations for an existing grant. The
[project-folder contract](../projects/README.md#repository-folder-projection)
owns persistence, journal recovery, conflict handling and file contents.
This adds no Git operations, imported-code execution or arbitrary filesystem
bridge. Actual native selection and repository-write acceptance are separate
from the earlier host/package checks in the verification ledger.

## Build and unpacked artifact

The desktop build emits its Main entry, sandboxed CommonJS preload, application
icons and an executable manifest. The editable SVG and reproducible native exports
live in [the icon assets](../../../apps/desktop/assets/icons/README.md).
`yarn icons:generate` rasterizes that source with pinned development tooling and
encodes standard/retina ICNS representations with Apple's macOS `iconutil`;
normal builds copy the committed exports without regenerating artwork. Main uses
the PNG for the macOS development Dock and window, or ICO for the Windows window.
The packager selects ICNS on macOS and ICO on Windows; Linux uses the window PNG.
Generating those formats does not establish acceptance on another platform.

Packaging consumes that output, the built backend with canonical copied
migrations and the built portal. It stages only those runtime files and the installed
production dependency closure. The generated default Prisma client is included
alongside its public package. Distribution licenses/notices are retained; source
checkouts, development projects, user profiles and runtime data are not staged.

The backend compiler emits its external import inventory. Packaging resolves their
installed distributions, required dependencies and available optional/peer packages
without installing or executing them. Dependencies resolving outside the installed
distribution tree fail packaging. A sorted dependency inventory records names,
versions and relative artifact paths.
Type-only distributions that export neither a JavaScript entry nor `package.json`
are located through exact installed package metadata in Node's resolution paths;
their package code is never imported to discover their location.

`varynth-desktop:package:unpacked` builds the three applications and invokes pinned
Electron Packager for the host platform and architecture. Staging, packager temporary
files, Electron download cache, output and the final artifact manifest stay under
`.codex-work/native`. On macOS the packager applies an ad-hoc bundle seal without
Hardened Runtime; there is no certificate signature or notarization, and packaging
alone creates no installer, publication or cross-platform claim.
[Desktop releases](releases.md) define the ARM64 installers, the release workflow
and the download site built from this artifact. A successful packager result must contain
the desktop entries, backend, migration manifest, portal and both Prisma client
distributions before it is recorded as an artifact.

## Headless packaged-runtime verification

Run the existing artifact through the host's packaged Electron executable in Node
mode, without opening a window:

```sh
node apps/desktop/tools/verify-runtime.mjs
```

The tool accepts no existing data directory or runtime arguments. It reads
`.codex-work/native/artifact.json`, requires the current host platform/architecture
and admits only artifact/resource paths within the unpacked output. It creates a
fresh private `.codex-work/native/verification/<uuid>/data` directory and forces
port zero. Inherited runtime-directory/port settings are replaced only in this
owned verification process. The running default application is never contacted or
stopped.

A small harness bundles the existing `BackendProcess` owner and runs under the
actual packaged executable. That owner launches the packaged backend with its
packaged renderer and migration directory. The probe does not compose a backend
from workspace source. A fixed task-local backend entry loads the guard and then
imports only the packaged backend entry. Both processes use Node's public
synchronous module hooks to allow only built-ins, the fixed harness/guard/entry
files and modules inside the artifact.
The probe verifies that this guard is installed; unsupported packaged Node versions
fail. This prevents an incomplete artifact from passing through ancestor
`node_modules` fallback to the checkout.
The guard is imported explicitly. It does not depend on `NODE_OPTIONS`, which
[Electron removes on macOS for external parent processes](https://raw.githubusercontent.com/electron/electron/v44.4.5/shell/app/node_main.cc).

The probe consumes a normal one-use launch link, retains its HttpOnly/Strict cookie
in memory and verifies denied API access without that session. It compares served
renderer, bootstrap and Orbit sample bytes with the packaged files and reads the
empty plugin catalog to exercise its migration. It then performs this sequence:

1. Create a real project at revision 1 and preview the packaged Orbit archive.
   Preview must leave revision 1 unchanged.
2. Explicitly import the archive at the expected revision, producing revision 2.
   Resolve Light and Dark: each has 24 tokens and six aliases. Check returned
   `setId`, `sourcePath`, raw alias and resolved value against the chosen context.
3. Explicitly change `space.2` from 8 px to 10 px through the revision API, producing
   revision 3. Verify both contexts and their different brand-color origins.
4. Download every preserved original/asset and verify its SHA-256. Export revision
   3, preview that ZIP again, compare the document with only newly assigned file
   identities excluded, and verify that preview did not create another revision.
5. Log out, stop the owned process and require the runtime descriptor, runtime claim
   and database claim to be absent while the persistent database remains.
6. Start a new process on the same verification directory. Read the same project at
   revision 3, require the exact persisted document and token provenance, then log
   out and require released claims again.

Orbit remains controlled example input. These checks exercise its actual packaged
HTTP, Prisma/PGlite, resolver, migration, archive and persistence path. The harness
does not execute imported plugin source or invoke assistants, authentication,
accounts, speech or cloud services.

Each request has a deadline; response buffers are bounded. The whole probe has a
five-minute work budget, followed by at most 158 seconds for orderly owned-process
shutdown/escalation. Signals and parent disconnect cancel requests and call the
existing process owner. Child output is suppressed: launch URLs, cookies, request
bodies and raw upstream errors are never logged. A sanitized JSON report retains
completed checks, static failure codes, runtime versions and SHA-256 identifiers for
the tested artifact/transport. The task directory also retains the controlled
database and exported ZIP. Failure preserves those files and any unconfirmed
claims; the tool never removes or recovers user data.

This tool verifies packaged backend execution and served renderer bytes. It does
not run the packaged desktop Main window, preload, renderer interactions or Worker;
native GUI/isolation and design acceptance remain separate checks. An artifact
must be repackaged after source/build changes before this probe can establish
evidence for that newer artifact. The report identifies the bytes it actually ran.

## Local implementation map

| Responsibility                                       | Owner                                                         |
| ---------------------------------------------------- | ------------------------------------------------------------- |
| Window, permissions, exact-sender mediation          | `apps/desktop/src/main/main.ts`                               |
| Exact-child startup, reuse and shutdown              | `apps/desktop/src/main/BackendProcess.ts`                     |
| Bounded recovery of rejected main-page sessions      | `apps/desktop/src/main/LocalSessionRecovery.ts`               |
| Early stop admission and launch publication          | `libs/backend/runtime/src/host/runRuntimeHost.ts`             |
| Navigation, download and external destination policy | `apps/desktop/src/main/NavigationPolicy.ts`                   |
| Trusted link click mediation                         | `apps/desktop/src/preload/main.ts`                            |
| Build and package staging                            | `apps/desktop/tools/build.mjs` and `package.mjs`              |
| Update checks, verified installer and installation   | `apps/desktop/src/main/updates`, see [updates](updates.md)    |
| Installers and release publication                   | `apps/desktop/tools/installer.mjs`, [releases](releases.md)   |
| Reproducible packaged-runtime probe                  | `apps/desktop/tools/verify-runtime.mjs`                       |
| Shared application/runtime                           | `apps/backend/api`, `libs/backend/runtime`, `apps/web/portal` |

## Verification obligations

Colocated tests exercise destination restrictions, trusted runtime/download origins,
controlled child startup, pre-readiness cancellation/redelivery, graceful IPC shutdown,
launch suppression during cancellation and attach-only ownership. Those
fixtures establish no personal-account or provider execution. Native acceptance
must launch the actual unpacked executable, open the shared project state, verify
renderer isolation and external-link behavior, close an attached desktop while a
browser owner survives, and confirm owned process/storage cleanup. Artifact assembly,
actual launch, visual behavior, AI inference and other operating systems require
separate evidence.

For the macOS titlebar change, additionally inspect the rebuilt native application
in light/dark and normal/fullscreen states: native controls must remain usable,
the reserved row must avoid overlap, blank header/brand areas must move the
window, and actions, breadcrumb tooltips and both pane dividers must remain
operable. Recheck resize and attached-window quit behavior. Record these results
separately from source/type checks and the earlier native GUI acceptance.
