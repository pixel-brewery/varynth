# Application and click-dummy comparison

The original [screen ledger](../design/screens.md), its 32 reference images and
the executable prototype remain the visual reference. The Angular application
was compared screen by screen in both appearance modes using actual local data.
This is a visual and interaction review, not a claim of pixel-identical content
or completed cloud integrations.

## Shared corrections

The application again uses the Soho/Inter foundations and the reference's
large two-line catalog hero, 30-pixel ordinary titles, 20-pixel card headings,
neutral surfaces, 10-pixel card corners and compact metadata.

Tailwind Preflight had removed Mosaik host borders and field-label margins.
The portal now imports Tailwind theme/utilities without that universal reset.
Ordinary layout/content resets live in the base layer, so utility spacing works
and Mosaik keeps its own component anatomy. Public component tokens establish
the reference density; no substitute native controls were introduced.

The outer sidebar and Inspector are the two resizable regions. Token types and
source-set filters sit directly beneath Tokens in the outer sidebar. The extra
collections column is removed. Reposition persistence reads the rendered slotted
pane after the component updates, and both token panels fill the available height.
The 56-pixel header remains outside the scrolling workspace content.

## Screen comparison

| Screen        | Restored composition and material differences                                                                                                                                                         |
| ------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Projects      | Two-line hero, compact search/filter toolbar, preview/body/footer cards, import tile and principle strip. Covers use actual name/namespace rather than invented project statistics or sample artwork. |
| New project   | Identity form and initial-context information with a supporting explanation. Only fields supported by the real creation contract are editable.                                                        |
| Overview      | Project identity, four clickable metrics, relationship diagram, next actions and actual revision activity. Counts come from the selected project/context.                                             |
| Tokens        | Outer navigation, wide compact table and continuous Inspector. Actual definitions, aliases, resolved values and context specimens replace fixture-only content.                                       |
| Themes        | Two large context specimens followed by the actual resolution comparison. Managed Light/Dark remains independent of application appearance.                                                           |
| Components    | Inner catalog navigation, selected specimen and token-binding details. Imported component code remains inert; the bounded Mosaik specimen is identified.                                              |
| Assets        | File grid and selected-file details. The actual Orbit asset is SVG, so it is downloadable rather than executed as a preview.                                                                          |
| Documentation | Inner document navigation and a reading surface, with a separate explicit editor. The bounded reader renders text/headings/lists/code without interpreting imported HTML or URLs.                     |
| Versions      | Revision navigation and a comparison/review surface. Actions create real immutable revisions; simulated approval/release controls are absent.                                                         |
| Import        | Large two-line introduction, three visible stages and source cards, followed by real file selection, diagnostics and explicit confirmation. Six recognized file profiles replace fixed demo choices.  |
| Connections   | Complete source cards, status and a calm property/configuration panel. Four actual assistant connections replace simulated cloud/Figma/Git online states.                                             |
| Assistant     | Prompt/proposal as the main surface and project/provider context alongside it. Real context selection and unavailable states replace fabricated inference.                                            |
| Plugins       | Two-column installed-package cards; package inspection, consent and details open on demand. Local activation and reviewed results replace a simulated public store.                                   |
| Settings      | Workspace and appearance cards with a supporting local-access column. The real host is informational; there is no fake Desktop/Web switch or active team-role system.                                 |
| Account       | Original editorial panel and a local-workspace entry card. Cloud unavailability replaces the prototype's simulated email login.                                                                       |
| Foundations   | Two-line hero, principle strip, typography/palette board, real control specimens and shape/spacing examples.                                                                                          |

## Review scope

All 16 screens were opened and visually inspected in Light and Dark at
1280 × 720. Their horizontal bounds were also measured at 980 pixels; the Token
and Assistant layouts were visually inspected at that minimum. The actual
macOS Desktop catalog was inspected in Light; its token workspace was inspected
in both modes.

Manual screenshots remain in the task's ignored verification storage. The
[verification ledger](verification.md) owns completed interactions, automated
gates and remaining acceptance, including real external providers and Figma.
