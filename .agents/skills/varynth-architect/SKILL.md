---
name: varynth-architect
description: Implement, test and review Varynth's local design-system manager using the agreed Strivio architecture and its existing screen designs.
metadata:
  inherits: architect
---

# Varynth architect

Read the three pinned foundations at task start through [Varynth-Designer](../varynth-designer/SKILL.md), [Technical Writer](../technical-writer/SKILL.md) and [Architekt](../architect/SKILL.md), its [workflow](../architect/references/common/workflow.md), root [AGENTS.md](../../../AGENTS.md) and [the agreed implementation plan](../../../docs/plans/implementation.md). Select the base's production and testing modules for the boundary being changed. Apply Designer to UI work and Technical Writer to each implementation documentation-impact check. Read [the local documentation contract](references/documentation.md). The base is installed through Skills CLI and pinned by commit and hash in skills-lock.json; never edit it locally.

## Project decisions

- Varynth is the target repository. Other local repositories are read-only references. No personal paths, peer-checkout aliases, copied projects, credentials or runtime data in tracked source.
- Strivio is the binding architecture: Nx/Yarn; Angular/Mosaik; empty Views extending View<Presenter>, read-only presenter signals/Command getters/Signal Forms; NestJS/Archipel; thin controllers and mapping profiles, domain-valued services, repository.execute(query) and typed query factories. No global libs/shared.
- Database lifecycle is apps/database; runtime database connections are libs/backend/database. Prisma owns the schema and immutable ordered migrations; PGlite is the embedded production engine. One shared local backend owns one engine per data directory.
- Apps are thin executable composition roots: apps/backend/api supplies process/IPC and packaged paths; libs/backend/runtime owns reusable AppModule, Nest/Archipel transport, OpenAPI, renderer and event assembly, following the accepted Weasel reference. The lightweight runtime host entry must precede lazy application imports. apps/web/portal and apps/desktop compose their hosts, and Electron consumes the existing Angular renderer. Product behavior stays in matching backend/frontend feature owners.
- Backend Zod4 Standard Schema requests/responses live with their feature. OpenAPI generates the frontend feature clients; frontend imports no backend source. Fix generation at its owner and regenerate; never hand-edit generated API files.
- Revisioned snapshots preserve DTCG token sets/resolver and original extensions. Edits, imports, AI and plugins use one validated compare-and-swap mutation path. Read operations do not repair or alter business data.
- Follow the existing 16-view design and Mosaik Soho baseline in docs/design. Use real Mosaik controls and tokens, with Tailwind layout; keep view .ts/.html/.scss separate. German visible copy lives in loc. catalogs.
- Every dialog or drawer is its own View (.ts/.html/.scss) with its own presenter under views/dialogs and presenters/dialogs, opened only through Mosaik's DialogService/DrawerService (via a feature service such as services/ImportHelpDialog). Its template uses the public dialog/drawer slot directives; routed Views never embed mosaik-dialog/mosaik-drawer roots, open-state signals or hand-written focus traps.
- The first implementation is local without a product account. Cloud collaboration and the public plugin store are later milestones. Unavailable native/AI/import capabilities must say so; fixtures never replace real provider execution.
- Synapse owns installed native assistants/authentication. API inference composes Archipel Intelligence. No automatic login or CLI installation. Keys remain in backend memory and out of projects, ZIPs and plugin inputs.
- External plugin code belongs in an isolated Worker in a sandboxed frame, with selected data, resource budgets and validated result proposals. Never execute imported source or plugin code in Node.
- Use strict TypeScript, I-prefixed interfaces, underscore private fields and focused constructor injection. Backend relative imports end in .js. Public exports are explicit. Source/comments and new product/technical documentation are English; historical design/plan evidence is preserved.
- Tests are colocated with actual production owners and exercise meaningful behavior. Use task-owned temporary PGlite data beneath .codex-work, never a peer or shared database. One heavy job at a time; root owns dependency jobs, staging and Git refs.
- Keep feature documentation honest about implemented behavior, target and evidence. Run focused gates, then configured typecheck/test/build and generated-contract checks.

Use the [workspace contract](../../../docs/architecture/workspace/README.md) for ownership and the base [repository structure](../architect/references/common/repository-structure.md), [backend](../architect/references/common/backend.md), [contracts](../architect/references/common/backend-contracts.md), [frontend](../architect/references/common/frontend.md), [frontend patterns](../architect/references/common/frontend-patterns.md), [testing](../architect/references/common/testing.md) and [E2E](../architect/references/common/e2e.md) for the relevant work.
