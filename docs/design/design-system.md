# Varynth design system

This is the visual contract shared by the original HTML/Web Component click dummy
and the Angular application. The prototype's screen compositions are the visual
reference; its fixture behavior is not a production implementation. UI copy is
German; design documentation is English. Runtime evidence belongs in the
[implementation verification ledger](../development/verification.md).

## Foundations

| Decision                     | Value                                   | Source                                            |
| ---------------------------- | --------------------------------------- | ------------------------------------------------- |
| Component system and anatomy | Mosaik Soho                             | Selected for a precise, content-heavy design tool |
| Appearance                   | Light and dark                          | Both belong to the prototype                      |
| Palette                      | Unmodified Soho palette; neutral chrome | No custom brand ramp                              |
| Typography                   | Inter, explicitly loaded                | Soho foundation                                   |
| Shape                        | 10 px base radius; 1 px stroke          | Soho theme values                                 |
| Layout                       | 8 px base spacing unit                  | Soho theme value                                  |

Read values through Mosaik's public `--mosaik-*` properties and documented component
props. These numbers describe the selected baseline; they are not copied control
styles. Use real Mosaik controls, with native CSS grid/flex only for layout and
ordinary semantic content. Do not recreate controls or invent another theme.

Varynth's app appearance and a managed design system's theme are independent.
The app appearance switch changes navigation, panels and controls. Orbit Demo's
Light/Dark selector changes only its token resolution and explicitly scoped
previews. An imported palette must never recolor Varynth's shell or status states.
The Foundations view documents the fixed app baseline and demonstrates real
control states; it does not offer arbitrary app-theme editing.

## Typography and layout

- Use `headline3` for ordinary view titles and `headline5` for card headings,
  matching the executable click dummy. Use `headline1` for the two-line Projects
  and Foundations heroes, `body2` for working content and `caption` for supporting
  metadata. Use the complete Soho typography roles for the application hierarchy.
  The original click dummy remains evidence of the screen composition.
- Reserve the largest specimen type for the Foundations board. Token paths and values
  must remain selectable and readable; never hide their only complete form in a
  tooltip. Supporting text remains legible in both appearances.
- Keep a stable application rail and a sticky workspace header that remains visible
  while the page scrolls. Put the current project,
  context and primary task together; keep counts and actions near their content.
- Build spacing from the base unit: one unit within a group, two between related
  regions and three around a workspace. Favor borders and space over nested cards
  and strong shadows. Content regions may scroll without moving their actions.
- The token workspace has three regions: collection/type navigation in the outer
  sidebar directly beneath Tokens, a central list, and one continuous selected-token
  inspector. Do not introduce an extra collections column. Sidebar and inspector
  use public Mosaik Split components and retain profile-local widths. Support a
  desktop viewport from 980 px; scope necessary horizontal scrolling to data and
  adapt supporting card grids to their available workspace width.

## Interaction patterns

- One solid primary action per view or active overlay step. Supporting actions are neutral/plain;
  danger, warning, success and info communicate state, not decoration.
- A selected item, field error or import warning has a text or structural cue in
  addition to color. Keep visible focus and meaningful names for icon actions.
- Keep drafts distinct from applied session values. Show validation beside the
  owning field, retain input after errors, and make the recovery action explicit.
- An appearance change must retain the current route, selected token, filters and
  draft. A managed context change must not mutate stored definitions.
- Prototype AI suggestions and imports are marked as demonstrations. Production
  routes use real validated previews and explicit saved revisions. Preserve the
  composition while replacing the fixture behavior; never simulate account access,
  successful inference or file persistence without saying so.

## Shared specimen data

The initial managed project is **Orbit Demo**: **24 tokens in total, including six
aliases**, two contexts (Light and Dark), and three component records (Button,
Link, Badge). Counts in cards, lists and detail summaries must describe the same
session data. Aliases count as tokens, not additional records.

Preview original definitions and resolved values separately. A literal color can
produce a swatch; an alias also shows its target. A generic number must not acquire
an invented visual meaning. Component specimens are illustrative, explicitly
bound examples, not proof that a library or framework integration was imported.

All prototype changes live in memory for the current page session. Reloading
restores the fixture. Use concise German cues such as `Demo`, `Nur für diese
Sitzung` and `KI-Vorschlag · Demo`; do not imply that data was saved to disk.

## References and review

- [OpenDesign](https://open-design.ai/): project-centered agent workspace and the
  relationship between a selected design system and its preview.
- [Supernova](https://www.supernova.io/): connected token/component information and
  explicit source/context presentation.
- [Tokens Studio](https://tokens.studio/studio-platform): token collections,
  references and theme-aware inspection.

These are design inspirations, not implemented integrations or copied product UI.
The Strivio-based application's real data and unavailable external capabilities
must remain distinguishable from this standalone prototype. Review every view and relevant state in both app appearances,
including keyboard operation, text wrapping and a narrower desktop viewport.
Record actual runtime checks separately; this document does not establish them.

## Expanded screen vocabulary

The screen ledger now covers sixteen routes and selected end-to-end demo states.
Project overview, theme comparison, component specimens, assets, documentation,
versions/review, plugins, connections, AI, settings and account/workspace entry
share the same shell and foundations. See [screens.md](screens.md) for the exact
coverage and state images.

Rich navigation and selection surfaces use real Mosaik Button label slots, so
the component supplies keyboard activation. Card, Menu, Table, TextBox, SearchBox,
Segment, Badge, Message, Anchor and Split keep their public component anatomy.
Managed color values are domain data scoped to specimens; app chrome and status
colors continue to read the Soho theme.

The sidebar recommendation is a local Mosaik component card, marked as an
advertisement. It opens the corresponding public component page, can be dismissed,
and returns with a different component after a randomized two-to-five-minute
delay. Its lifecycle is independent of route, drafts, panel widths and app mode.
It does not run an ad network or move focus on return.
