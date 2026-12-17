# Keep Varynth up to date

The Varynth desktop app for macOS and Windows on ARM64 (Apple silicon and ARM64
Windows devices) finds, downloads and installs new versions itself. You decide
when an update is downloaded and when Varynth restarts. The browser surface has no
update function; it always uses the runtime that a desktop or `yarn start` provides.

No Varynth release has been published yet. The workflow below describes the
installed application's behavior; its first real run on macOS and Windows is still
outstanding. The [technical contract](../../architecture/desktop/updates.md)
records the trust and verification rules.

## How Varynth checks

Varynth reads the selected release channel shortly after start, then every hour,
after your device wakes or is unlocked, and shortly after you change the channel.
Checks do not download installers.

Open **Einstellungen**. The **Updates** card shows the status, the installed
version and the last check. Choose **Nach Updates suchen** to check immediately.
**Varynth ist aktuell** means the channel has no newer version.

## Choose a release channel

Under **Release-Kanal** choose:

- **Stabil** (default): tested releases.
- **Canary**: every successful build. It can contain unfinished changes.

The channel is stored in this desktop profile and remains selected after a restart.
It cannot change while Varynth is checking or downloading. Changing it discards an
update that was offered or downloaded for the previous channel.

## Download and install

When a newer version exists, the header shows **Update <Version>** and the settings
card shows **Version <Version> laden**. Choose either action to download the
installer. The header button fills with the progress. Varynth checks the size and
checksum of the download before it offers the installation.

Choose **Jetzt aktualisieren** in the header or **Neu starten und aktualisieren** in
the card. Varynth asks for confirmation because it
cannot detect unsaved input in the window:

- **Später** keeps the downloaded update ready and changes nothing.
- **Beenden und aktualisieren** stops Varynth's own local service, opens the
  installer and closes Varynth. Saved projects remain. Unsaved input in the window
  is lost, and browser tabs using this desktop's service lose their connection.

On macOS a disk image opens: drag Varynth into **Programme**, replacing the old
version, then start it. On Windows the setup program installs the new version.
A downloaded update is not kept across restarts; if you quit Varynth before
installing, the next check offers it again.

## When updates are unavailable

The **Updates** card explains why updates are switched off. Checks and the channel
choice are then unavailable:

- **Linux:** your system's package manager installs new versions.
- **Intel/x64 devices:** only ARM64 installers are published; install new versions
  manually.
- **Development builds** and builds without an update source do not check.

## Recovery

- **Update-Prüfung fehlgeschlagen:** Varynth retries automatically; you can also
  choose **Nach Updates suchen**.
- **Download failed or did not verify:** the incomplete file is deleted. Check
  again to offer the update again.
- **Installer could not be opened** or **the local service could not be stopped
  cleanly:** Varynth shows a message and closes. Start Varynth again; it offers the
  update again. Your saved data and any preserved runtime claims remain.

If a new version causes problems, there is no automatic rollback. Install an older
or newer version manually from the project's GitHub Releases page.
