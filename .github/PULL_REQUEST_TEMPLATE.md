## What changed

<!-- Describe the change and why it is needed. Link the issue it closes. -->

## Verification

<!-- Which gates did you run, and what did they report? -->

- [ ] `yarn verify:source`
- [ ] `yarn package:smoke` (or: not applicable to this change)
- [ ] Browser or desktop check of the changed screens (or: no user-visible change)

## Checklist

- [ ] Work follows the database → backend → frontend order and the boundaries in [docs/architecture/README.md](../blob/main/docs/architecture/README.md)
- [ ] Changed backend contracts were regenerated with `yarn api:generate`, and `yarn api:check` passes
- [ ] Database changes include a migration under `apps/database`
- [ ] Affected product and architecture documentation is updated
- [ ] Imported content stays data; nothing from an import, plugin or assistant result runs as product code
- [ ] Third-party notices and provenance are intact (`yarn notices:generate` after dependency changes)

## Screenshots

<!-- User-visible changes only. Before and after, light and dark where relevant. -->
