# Varynth design-system projection

This directory contains an exact saved Varynth project projection for version control.
The native snapshot is varynth.project.json; preserved originals and assets are referenced there.
Token JSON and the resolver are readable projections of that snapshot. Components and Markdown
documents are stored in its document field. Editing these projected files does not edit Varynth.
External changes are preserved and block synchronization until reconciled. Detaching or deleting
the Varynth project preserves this directory. Old unreferenced files are not garbage-collected.
Zip the contents of this directory to import the native snapshot as a Varynth project.
