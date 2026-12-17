# Varynth Design-System

**Document status: Implemented current state — saved Varynth project projection.**

This repository keeps its design-system project in Varynth and a Git-trackable
copy of its saved definition in [`design-system/`](design-system/):

- [Project manifest](design-system/varynth.project.json): saved tokens, theme
  contexts, component records, documentation and relative preserved-file references.
- [Folder and restoration instructions](design-system/VARYNTH-README.md).
- [Resolver](design-system/varynth.resolver.json) and token-set JSON referenced by
  the manifest. Original sources and assets remain byte-preserved data.

Open **Varynth Design-System** in Varynth's project catalog. Its Desktop **Projekt-Einstellungen
→ Projektordner** card shows the repository binding and last written revision.
Saved revisions request an automatic folder update; **Ordner aktualisieren**
retries explicitly. Unsaved inputs are not projected. The binding itself belongs
to the local Varynth workspace and is not recreated just by cloning this repository.

The repository's application/design authority remains [theme configuration](tools/design-md.config.json), [generated DESIGN.md](DESIGN.md), [COMPONENTS.md](COMPONENTS.md) and [design rules](docs/design/design-system.md).
This is an independent design-system project in the project catalog. The Foundations screen continues to describe the application foundations.

This directory is a one-way output of a saved project, not an automatic runtime
theme import. PGlite remains Varynth's authoritative project store. External file
edits are not imported automatically and cause a conflict when they differ from
managed files. Keep application changes in their canonical owners and review any
design-system changes through Varynth. To restore elsewhere, ZIP the contents of
`design-system/` and use Varynth's **Varynth Projekt-ZIP** import with preview and
explicit confirmation. The ZIP carries one saved definition, not full history.

Detaching the binding or deleting its Varynth project preserves this repository
copy. Varynth does not commit or push these files automatically.
