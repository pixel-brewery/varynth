# Varynth application icon

`varynth.svg` is the editable source. It retains the nested V from the existing
portal mark, with a graphite macOS-style tile, a small edge highlight and a pearl
glyph. Its 1024-pixel canvas includes transparent margins and a soft shadow.
The neutral palette belongs to Varynth's application identity; the blue and mint
tokens in the repository illustrations belong to the synthetic Orbit example.

Regenerate the committed native exports on macOS from the repository root:

```sh
yarn icons:generate
```

The pinned development-only Sharp distribution rasterizes the source. Apple's
built-in `iconutil` encodes the full five-size, standard/retina ICNS iconset;
PNG-only small ICNS chunks do not render correctly in Finder. Temporary files
stay in ignored `.codex-work/icons`. Other hosts consume the committed exports.
No sibling checkout or network service is used by this command.

The size pairs and file names follow Apple's
[high-resolution icon guidance](https://developer.apple.com/library/archive/documentation/GraphicsAnimation/Conceptual/HighResolutionOSX/Optimizing/Optimizing.html).

| File           | Consumer                                                        |
| -------------- | --------------------------------------------------------------- |
| `varynth.svg`  | Editable vector master                                          |
| `varynth.png`  | 1024 × 1024 RGBA image for the development Dock and window icon |
| `varynth.icns` | macOS bundle, with five point sizes at 1×/2× (16–1024 pixels)   |
| `varynth.ico`  | Windows bundle/window, with 16–256 pixel representations        |

The desktop build copies these files to its own output. Packaging stages that
output and selects the host platform's native format. The portal keeps its
existing flat SVG favicon, which uses the same mark and remains legible at small
browser sizes. Native bundle verification is recorded separately from generating
these assets; the existence of Windows/Linux formats does not establish platform
acceptance.
