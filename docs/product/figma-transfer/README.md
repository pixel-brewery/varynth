# Transfer a design system from Figma

Varynth includes a prepared local development-transfer plugin and an importer for
its versioned package. The workflow below describes an explicitly selected Figma
export, followed by review in Varynth before saving a project revision. It uses
files, without a product-cloud connection or REST/API credential setup.

**Current availability:** the owner has deliberately deferred installation and
acceptance in Figma because no Figma-issued development plugin ID is available.
No published plugin or successful real-file transfer is claimed. The prepared
implementation and controlled sample remain available for local development;
this decision does not require an invented ID.

## Prepare the development plugin

When native-host acceptance is resumed, use an actual development plugin ID
issued by Figma and the locally built manifest/code/UI. A manifest template
without that ID is preparation only; it is not a published or verified installed
plugin. The target host is Figma Design. The steps below are the intended
development workflow, not a record of a completed run with a user file.

## Choose the data deliberately

1. In Figma, select the components or component sets whose metadata/previews you
   want. Instances and entire-file component scans are excluded.
2. Open the development plugin and select **Datei und Auswahl lesen**. This reads
   local collection/mode names and the current component selection. It does not
   yet export variable values.
3. Choose up to four local base collections. In each **Modus-Profil**, explicitly
   choose one mode for every selected collection. Add at most four profiles;
   their combinations are never guessed automatically. Extended collections
   are unsupported in transfer v1.
4. Optionally include local styles and the selected component metadata. PNG
   previews are optional and bounded to eight images of at most 256 × 256 pixels.
   They show the current canvas appearance, not a rendering for every profile.
5. Select **Transfer-ZIP erstellen**, inspect any export warnings, then
   **Transfer-ZIP speichern**. Changing the chosen collections, modes or export
   options clears the prepared download and its warnings. Changes to the Figma
   selection during the operation may require reading it again.

The UI uses Mosaik Soho with a light/dark switch. It does not ask for a Varynth
backend token, provider key or login and has no network access. Names and metadata
are treated as text; imported component code is not executed.

## Import and inspect

Choose the **Figma** import profile in a Varynth project and select the exported
ZIP. A standalone `varynth.figma.json` can also be imported when it does not
reference absent preview files. The package is Varynth's versioned transfer
format; arbitrary `.fig` files, team-library URLs or another plugin's JSON are
not interchangeable with it.

The preview maps color variables, unitless numeric variables, supported aliases
and single solid color styles. It creates actual DTCG contexts from your explicit
mode profiles. Component metadata, original bindings and bounded PNG assets are
preserved. Missing aliases and unsupported values/styles are reported.

Generic strings/booleans, gradients, typography, effects and grids remain original
data with a warning rather than becoming guessed token values. Numeric variables
do not automatically become pixel dimensions. The original manifest, unknown
fields and asset bytes are retained and can be backed up in the project ZIP.

Review the diagnostics and token/component content. Errors, such as alias cycles
or invalid selected values, block the normal import commit. Warnings describe a
partial mapping and must not be read as complete Figma synchronization. Saving
uses the project's usual expected revision; a concurrent project change requires
another review.

The transfer is bounded to 2,048 variables, 256 styles, 24 component records and
4 MiB of expanded data. An excessive selection fails visibly instead of silently
claiming success. A read/export timeout does not mean Figma's internal rendering
was forcibly aborted; wait for completion or close the plugin before retrying.

This workflow does not modify the Figma document, publish a plugin, import remote
libraries or synchronize changes back to Figma. See the
[technical transfer contract](../../architecture/figma-transfer/README.md) for
package shape, exact limits and the deliberately deferred real-file acceptance.
