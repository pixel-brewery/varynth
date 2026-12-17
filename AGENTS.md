# Varynth agent guide

Varynth manages design-system projects for web and desktop. Apply [.agents/skills/varynth-architect/SKILL.md](.agents/skills/varynth-architect/SKILL.md) and all three pinned foundations: [Architect](.agents/skills/architect/SKILL.md), [Varynth-Designer](.agents/skills/varynth-designer/SKILL.md) and [Technical Writer](.agents/skills/technical-writer/SKILL.md). Read their entrypoints at task start; apply architecture throughout, design guidance to UI work and documentation impact checks to every implementation step. The local Designer owns the complete design/MCP contract through the pinned foundation and its mandatory project-integration workflow. Apply that role to every design question and UI decision. Read README.md, docs/README.md, the agreed plan and affected feature documentation.

## Authority and delivery

Work only in this designated checkout. Reference checkouts are read-only. Scratch work and verification artifacts belong in ignored .codex-work. Preserve concurrent work; use disjoint file ownership and one Git owner.

The owner authorized the public pixel-brewery/varynth repository and implementation in database → backend → frontend order. `main` is protected: work on a task branch, commit finished task-scoped steps, push it and open a pull request; changes merge only after the required Repository Quality checks pass. Before creating a PR, run the local Ship-it review if available and resolve blocking findings. Do not deploy, publish packages, create releases, change visibility or rewrite protected history without specific instruction.

At handoff synchronize with the branch's own upstream and report actual cleanliness, integration, tests and remaining blockers. Do not discard unrelated work to obtain a clean status.

## Product and engineering contract

[The agreed plan](docs/plans/implementation.md) is binding; [the screen ledger](docs/design/screens.md) is the visual reference. Strivio architecture means Nx/Yarn, Angular/Mosaik, Presenters/Commands/Signal Forms, NestJS/Archipel and Prisma/PGlite. It does not mean Python/Flask.

Database schema/migrations: apps/database. The reusable backend assembly and local runtime belong to libs/backend/runtime: AppModule, actual Nest/Archipel transport configuration, OpenAPI, renderer hosting and event transport. The API entry owns only executable process/IPC and packaged-path composition, following the accepted Weasel pattern. Its lightweight runtime host entry installs stop admission before the lazy application graph loads. Backend/frontend feature libraries remain separate; OpenAPI generates feature clients, with no global shared layer.

Local operation has no product account. Cloud collaboration and the public store are later milestones. Never label a demo as real import/provider/native behavior. Keep explicit user actions for native authentication, external AI and plugin activation. Imported code is data, not executable product code.

Use package public APIs and pinned package distribution versions. Do not modify Mosaik, Archipel or Synapse source here or point runtime dependencies to peer checkouts. Keep third-party notices and provenance intact.

## Verification

Use Yarn and configured Nx targets. Serialize heavy jobs and coordinate task-owned server lifecycle. Keep persistence fixtures separate from user data. Never use reference repositories' databases or ports as Varynth test infrastructure.

Run yarn verify:skills after guidance changes. Run relevant focused tests, generated OpenAPI/client checks, typecheck and builds. UI checks use the available in-app browser; runtime startup, persistence, native execution and packaging each require their own evidence.
