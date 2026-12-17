# Varynth architecture

**Document status: Implemented current state.**

The implementation follows the agreed Strivio architecture. The [verification ledger](../development/verification.md) distinguishes passed checks from remaining Browser/Desktop and external acceptance. The historical prototype remains a design reference, separate from persisted application behavior.

## Foundation and boundaries

Varynth follows the Strivio architecture: an Nx/Yarn TypeScript workspace, thin
application roots, feature-owned NestJS services and repositories, Angular Views
with presenters, and OpenAPI-generated frontend contracts. The concrete owner map
is in [Workspace and source owners](workspace/README.md). Strivio's ports, development
database, product accounts and business policies do not become Varynth requirements.

The [workspace presentation contract](workspace-presentation/README.md) owns the
shared frame, profile preferences and pane lifecycle.

```mermaid
flowchart LR
    Browser[Browser] --> Portal[Angular portal / Mosaik]
    Desktop[Electron host] --> Portal
    Portal --> API[Local NestJS / Archipel API]
    API --> Projects[Projects feature / repositories]
    Projects --> Database[Prisma / Archipel database]
    Database --> PGlite[PGlite / local data directory]
    Runtime[Single local runtime owner] -. supervises .-> API
    Runtime -. owns lifecycle .-> PGlite
```

- Browser and Electron consume the same portal and backend. UI code owns no
  database, filesystem, provider credentials or assistant process.
- One runtime owns a data directory and its backend/PGlite lifecycle. Additional
  clients attach to it; they do not create another database owner.
- Backend features own runtime-validated requests, responses and events. Their
  OpenAPI projection generates the owning frontend feature's clients; backend and
  frontend import no application source from each other. There is no `libs/shared`.
- Reads preserve business state. Writes validate an expected revision and commit
  atomically; stale writes return a visible conflict. Publish change events only
  after commit through one multiplexed client transport, without polling.
- Loopback binding, allowed origins and technical local sessions protect the API.
  Local use has no product account. Cloud identity, collaboration and a public
  plugin store belong to later implementation.

## Data and integration ownership

PGlite sits behind Prisma and Archipel's database/repository composition. Schema,
migrations and controlled seeds have one [database lifecycle owner](workspace/README.md).
Original imports, assets and project revisions remain backend-owned. Versioned
project archives must retain original sources and report unsupported content.
Importing a package never executes its supplied code.

Optional [assistance](assistance/README.md) composes Synapse for native assistants and API-key authentication
with Archipel Intelligence for API inference. One backend owner coordinates
credentials, cancellation and complete results. API keys remain in backend-session
memory initially. Manual, AI and plugin changes use the same validated,
revision-bound application path; streamed partial results never save a project.
Fixture responses must remain explicitly identified as fixtures.

## Implementation gates

1. **Database:** verify schema generation, migrations, repository round-trips and
   reopening the same PGlite data after restart.
2. **Backend:** verify the Projects API, validation/OpenAPI/client generation,
   revision conflicts, local admission and single-runtime startup/shutdown.
3. **Frontend:** replace fixture paths with generated clients through the required
   presentation patterns; verify the project workflow in Browser and Electron.

Actual importer compatibility, provider inference, plugin execution and native
packaging each need their own evidence. Update the [feature catalog](../features/index.md)
only when the corresponding user path works. Preserve the [design contract](../design/design-system.md)
and [implementation plan](../plans/implementation.md) as separate sources of intent.

## Feature and host contracts

- [Projects](projects/README.md): canonical design documents, imports, revision CAS and archives.
- [Embedded database](../../apps/database/README.md): schema, migrations and lifecycle commands.
- [Local runtime](runtime/README.md): admission, one engine, attachment, events and shutdown.
- [Desktop](desktop/README.md): sandboxed Electron host and native artifact boundary.
- [Assistance](assistance/README.md): Synapse authentication, Archipel inference and transient results.
- [Local plugins](plugins/README.md): package consent, isolated execution and result validation.
- [Figma transfer](figma-transfer/README.md): external transfer format and development plugin.
