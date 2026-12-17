# Local plugins

Local plugins import selected JSON, export a project, report checks or transform
an explicitly selected design-system snapshot. This is a local package manager,
with no public store, package download service or automatic updates. The
[verification ledger](../../development/verification.md) records completed checks
and remaining browser/desktop acceptance separately from source implementation.

The controlled documentation-note transformation has completed the real browser
path from an explicitly selected, activated package and project through isolated
execution, validated output, version comparison and saving a new revision. The
accepted result was revision 4 and remained visible after reload. Importer,
exporter and checker roles have source and controlled-fixture coverage; their
real-browser acceptance is still separate.

## Inspect and install

Open **Lokale Plugins** to see installed package cards and their actual activation
state. Choose **Paket prüfen** and select one `.varynth-plugin.json` file. The
application shows its name, description, version, source size, fingerprint and requested rights.
Each supported role declares its exact two rights. Unsupported rights and package
versions are rejected.

| Role      | Input and rights                                           | Result                                                                    |
| --------- | ---------------------------------------------------------- | ------------------------------------------------------------------------- |
| Transform | Read the selected snapshot; return a proposal              | A reviewable design document                                              |
| Importer  | Read one explicitly selected JSON input; return a proposal | A design document, with original JSON text/hash preserved in the proposal |
| Exporter  | Read the selected snapshot; return a file                  | A bounded text file, downloaded only on a separate click                  |
| Check     | Read the selected snapshot; return findings                | Structured information, warnings or errors; no project changes            |

Confirm that exact fingerprint and both rights, then choose **Geprüftes Paket
installieren**. Inspection does not install or execute anything. Installation
retains immutable content and starts disabled; activate the installed package
explicitly before running it. An already installed identical package is reused.
Different content cannot replace the same plugin ID/version: its author must supply
a new version, which occupies a separate installation slot.

The examples provide a documentation-note transform, JSON snapshot importer,
JSON snapshot exporter and documentation check. They use no external dependency
and follow the same inspection, consent and activation steps as any package.

## Run and review

1. Open **Details** on a package card to inspect its identity, fingerprint and
   rights. **Für Ausführung wählen** selects an enabled package without running
   it. In **Auf ein Projekt anwenden**, choose that package and an active project,
   then explicitly run it.
2. For an importer, additionally choose its JSON input. It receives that JSON rather
   than the target project's contents. Other roles receive the selected snapshot.
   If that project is currently open, valid local token/document drafts are included.
   Stale context, invalid drafts and pending imports block that working copy.
3. The plugin receives no authentication data, other projects or original file
   contents. It cannot access the application interface, network or native functions.
4. A complete result is checked for its selected role. Document proposals also
   undergo current-project and design-system validation. Unknown file references
   and invalid results are rejected. Checks display bounded findings; exporters
   show a file result for a separate explicit download.
5. For an importer or transform, review the displayed differences, then choose **Änderungen im Projekt prüfen**.
   This opens the project's Versions view. Inspect the comparison, then select
   **Vorschlag als neue Revision speichern** to create a project revision.

Running, cancelling, inspecting, checking and reviewing never save a project. If the project
or relevant working copy changes, reload and run again; a stale proposal cannot
overwrite the newer revision. The comparison displays at most 200 changed paths.

## Manage packages and recover

Deactivate a package to prevent another run. Removing it deactivates it and keeps
its immutable content for restoration. Restoring it leaves it disabled until an
explicit activation. Catalog changes propagate to other attached browser/desktop
clients. An interrupted connection is refreshed on reconnection.

A timeout, cancellation, invalid output or execution failure leaves the saved
project unchanged. An explicit cancellation appears as an informational notice.
If the package or project list cannot load, refresh it before starting a run.
Correct the package under a new version when necessary, inspect it again and
retry. A browser without the required secure isolation can still
inspect and manage packages; execution is visibly unavailable.

| Limit                                   | Version 1                                                          |
| --------------------------------------- | ------------------------------------------------------------------ |
| Package file                            | One JSON file, at most 2 MiB                                       |
| Source                                  | At most 256 KiB of UTF-8 JavaScript                                |
| Local installations                     | 64, including removed packages and older versions                  |
| Selected snapshot and serialized result | At most 8 MiB each                                                 |
| Importer input                          | One UTF-8 JSON file, at most 2 MiB                                 |
| Exporter formats                        | UTF-8 JSON, plain text, CSS or Markdown; no automatic file opening |
| Checker findings                        | At most 500, with bounded text and paths                           |
| Isolated execution                      | One run per window, terminated after 3 seconds                     |

Removed packages retain their installation slot. There is no automatic erasure,
upgrade, package installation through npm or execution of an imported package by
the backend. Local plugin packages are independent of project ZIP exports.
