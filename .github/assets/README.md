# Repository artwork

The README follows the product-first presentation used by Resonanz and Wortlaut:
an application icon and product view introduce the workflow before development
instructions. The images use Varynth's existing nested-V identity.

| Asset                                                         | Purpose                                                                 |
| ------------------------------------------------------------- | ----------------------------------------------------------------------- |
| [varynth-hero-v2.png](varynth-hero-v2.png)                    | 2172 × 724 current README product composition                           |
| [project-card.webp](project-card.webp)                        | 960 × 540 project card in the sibling applications' white studio series |
| [site/assets/hero.webp](../../site/assets/hero.webp)          | WebP encoding of the current hero for the project site                  |
| [Application icon](../../apps/desktop/assets/icons/README.md) | Editable source and native exports                                      |

The hero is an **illustrated composition**, not a literal screenshot or evidence
of additional functionality. Its simplified token table and inspector reference
the implemented light-mode interface and controlled Orbit example. It contains
synthetic design-system data and no account or personal project information.
The updated window follows the current desktop interface: native macOS traffic
lights are integrated into the application header, with no separate title-bar
strip above it. Orbit remains a fictional example, not a customer project.

The project card uses ceramic color tokens, reference panels, typography and
light/dark tiles as a physical design-system metaphor. It is not a proposed UI.
Its [metadata](project-card.json) contains a portable description, image dimensions,
alternative text and the complete generation prompt. Its website and repository
URLs point to the public [project site](../../site/index.html) and repository.

Both illustrations were originally created with the **built-in Imagegen tool**
on 2026-11-05. The [hero metadata](varynth-hero.json) records the composition and
input roles: the Wortlaut banner supplied family layout, the new Varynth icon
supplied identity, and a controlled Varynth capture supplied interface context.
The hero was subsequently edited with the same tool using a current native
desktop capture to update the integrated window controls and remove the extra
title-bar strip. The card used the Resonanz project card as a family-style
reference and the Varynth icon as its identity reference. No sibling application's
image or icon is shipped here.

The updated hero is retained as returned by Imagegen. The card output was
mechanically resized and encoded as WebP; its composition was not edited after
generation. The icon is an original editable vector derived from Varynth's
existing mark, rather than a generated bitmap. It has a reproducible local export
command on macOS using Sharp and Apple's `iconutil`:

```sh
yarn icons:generate
```

The complete prompt set is in [varynth-hero.json](varynth-hero.json) and
[project-card.json](project-card.json). Varynth is MIT-licensed; third-party
distribution terms are documented separately in the repository notices.
