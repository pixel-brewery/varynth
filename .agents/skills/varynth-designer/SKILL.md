---
name: varynth-designer
description: Design, implement and review Varynth interfaces with the pinned Designer foundation, the project's foundations and mandatory Mosaik MCP catalog evidence. Use for UI questions, new ideas, screens, prototypes, themes, layout and usability work.
metadata:
  inherits: designer
---

# Varynth-Designer

Read [Designer](../designer/SKILL.md), its [mandatory project integration](../designer/references/project-integration.md), the current [project contract](../../../AGENTS.md), [DESIGN.md](../../../DESIGN.md), [COMPONENTS.md](../../../COMPONENTS.md) and the affected [design rules](../../../docs/design/design-system.md) first. This role explicitly composes that pinned foundation and shared mandatory workflow with Varynth's local decisions below. `metadata.inherits` records the relationship; these explicit reads load it. Keep the requested mode and product scope. Engineering ownership remains with [Architekt](../varynth-architect/SKILL.md).

## Project foundations

- Keep Mosaik Soho, Inter, the unmodified neutral app palette, both app appearances and the theme's spacing/shape. [Theme configuration](../../../tools/design-md.config.json) owns the generated design documents. [ThemePreferences](../../../libs/frontend/core/src/theme/ThemePreferences.ts) owns app appearance and panel preferences. Do not hand-edit generated regions or introduce local component skins to imitate a screenshot.
- Recheck installed `@pixel-brewery/mosaik-*` versions against `package.json` and public APIs. The current baseline is 0.1.185. The selected catalog snapshot may describe a newer component or property; that does not authorize a package upgrade or an API guessed from memory.
- [The screen ledger](../../../docs/design/screens.md) and prototype retain visual intent; their fixtures are not production behavior. Inspect a current equivalent view and its real owners. Existing handmade surfaces are defects to assess, not patterns to copy. Keep Angular Views, presenters, Commands and Signal Forms, with separate TypeScript/HTML/SCSS owners.
- App appearance and the managed design system's theme are independent. Imported or edited token values are domain data, scoped to documented Mosaik specimen/preview components. They must not recolor app chrome, status states or controls. An arbitrary color specimen does not justify an app-wide styling exception.
- UI copy is German. Preserve the selected project, token, context, filters and drafts across appearance or layout changes. A demo, unavailable native/AI capability or unverified import must remain identifiable; this role does not authorize external inference, publication or new product behavior.

## Mandatory catalog connection

Apply the complete mandatory consumer workflow in [project integration](../designer/references/project-integration.md) to every design question, new idea and UI/design decision. Its catalog sequence, failure boundary, version compatibility, component/compliance, format-specific validation and evidence requirements are binding; this role does not maintain a second procedure.

The canonical [.vscode/mcp.json](../../../.vscode/mcp.json) and matching project client configurations declare one connection named `mosaik`: local stdio using `command: "yarn"` and `args: ["exec", "mosaik-mcp"]` from the trusted project root. It executes the installed, exactly pinned `@pixel-brewery/mosaik-mcp@0.1.192` public catalog without credentials or runtime downloads. There is no active HTTP catalog connection or second offline alias. State the MCP package version in the evidence, resolve the installed component/theme versions and compare their public APIs with this snapshot before using a component or property. The MCP version does not establish component compatibility or authorize an upgrade.

Apply the inherited mandatory workflow through this local server for every design decision. Follow its retry/pause boundary on failure; never substitute remembered APIs or an HTTP fallback. The bundled catalog is a fixed release snapshot and does not establish the current deployed Web/Cloud state. Hosted services remain separate product capabilities, outside this project's catalog connection; this role adds no account access or model inference. Keep credentials and global client settings outside this role.

## Component and layout boundary

Apply the inherited [component and layout boundary](../designer/references/compliance.md), using the Angular wrappers and documented composition. The following local data boundaries narrow its illustration/preview use; they do not waive component compliance.

Use the documented Split composition for resizable panes, real Card parts/slots for surfaces and documented Mosaik components for token values and specimens. Managed domain colors stay inside their explicit component preview boundary; they never restyle the app theme.

## Verification

Run `python3 .agents/skills/designer/scripts/check_design.py --app <changed-UI-owner>` on templates and their owning styles, then the focused existing UI checks. Run `yarn verify:skills` after guidance changes and `yarn design:md-check` for visual changes. Regenerate the design documents with `yarn design:md` only when their maintained inputs changed. Do not edit imported foundations or `skills-lock.json` by hand; install a reviewed immutable source through Skills CLI.

Inspect the affected flow, keyboard paths, applicable widths and both appearances in the in-app browser. Report the foundation sources, catalog IDs/API version, component-to-role mapping, checker findings and actual browser results. Record runtime evidence in the [implementation ledger](../../../docs/development/verification.md); historical [design evidence](../../../docs/design/verification.md) is separate. A zero-error source scan does not establish working UI or validate a skipped/dynamic surface.
