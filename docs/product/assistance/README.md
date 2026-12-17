# Optional AI assistance

Use **Verbindungen** to connect an assistant, then **KI-Arbeitsbereich** to explain
or propose changes to a visible design-system document. Assistance is optional;
ordinary project editing and imports do not require an AI account.

## Choose a connection

Opening the connection page lists local configuration only. Selecting a provider
card opens its status, scope and connection setup. It does not check credentials,
open a login or send a prompt.

| Connection    | What is available                                  | Prerequisite                                                                                  |
| ------------- | -------------------------------------------------- | --------------------------------------------------------------------------------------------- |
| OpenAI API    | Explanations and proposals                         | A provider API key and an explicit accessible model ID                                        |
| Anthropic API | Explanations and proposals                         | A provider API key and an explicit accessible model ID                                        |
| Claude Code   | Explanations and proposals with all tools disabled | An installed CLI and sign-in to Varynth's isolated profile                                    |
| Codex         | Explicit native sign-in and status inspection      | An installed CLI; inference remains unavailable because this adapter cannot disable all tools |

For an API connection, enter a key and select **Schlüssel prüfen und verbinden**.
The provider metadata check does not generate a model response. It does not prove
access to every model or available budget. Restricted keys without metadata
permission may fail verification. The input field is cleared after the attempt,
including failure; enter the key again to retry.

A verified API key stays only in the local backend's memory until disconnect or
shutdown. It is excluded from projects and ZIPs. **Verbindung trennen** removes
Varynth's access to the key; it does not revoke the key at the provider.

For a native connection, **Verbindung ausdrücklich prüfen** inspects the installed
CLI and Varynth's own profile. **Nicht angemeldet** means the CLI is reachable
but this profile is not signed in; it is not the same as **Status nicht verfügbar**,
which means the check failed. **Angemeldet** describes profile authentication,
not permission to run every kind of request. Codex inference remains unavailable.
An offered sign-in button starts the selected
procedure. Complete the displayed HTTPS link/device-code interaction and select
**Anmeldestatus aktualisieren**. A requested confirmation code is submitted only
to its current interaction. **Anmeldung abbrechen** cancels the owned procedure.
Leaving this page also cancels an unfinished sign-in and clears its input fields.

On macOS, an explicit Codex operation can use the native Codex binary inside a
recognized `ChatGPT.app` installation in `/Applications` or the host user's
`~/Applications`, even when the Desktop application's PATH does not expose it.
If neither supported bundle location supplies an executable, ordinary Synapse
CLI discovery remains in use. Finding that application does not reuse its
account: Varynth still requires explicit sign-in to its own isolated profile.

Varynth does not install CLIs, import global CLI credentials or automatically sign
in. Native credentials can remain in the isolated native profile after backend
restart; API keys do not. Native verification and inference can fail when the CLI
is missing or its current version cannot complete the requested operation.

## Select the exact document to send

The project selector uses the real project list. When entering from an open,
valid project workspace, the assistant starts with that workspace's current
document, including parseable unsaved token and Markdown changes. The displayed
source and **Ausgangsrevision** identify the context.

**Aktuellen Projektentwurf übernehmen** explicitly copies that working document
again. **Gespeicherte Revision als Kontext laden** explicitly loads a persisted
revision instead. The saved-context notice states that other local project
drafts are excluded and preserved. Varynth never silently replaces an existing
assistant JSON edit with a newly loaded server document. Replacement actions say
that they replace the context JSON.

The context card beside the task shows the selected project, source and revision.
Choose **Kontext ansehen und bearbeiten** to open the complete **Aktueller Kontext
als JSON** editor below the task and response. It allows additional changes without
saving the project. Collapsing it preserves the current context. The prompt and
that complete document are the selected AI input;
arbitrary application files and original asset bytes are not added. The context
editor, prompt and answer stay in this window's memory while moving between
connections, assistant and project review. They do not survive closing the app.

Malformed JSON, an invalid document structure or a context exceeding 512 KiB
blocks a request. A stale/invalid project working copy or a pending import must
be resolved before that copy can become a new context. An explicitly selected
saved revision can still be analyzed without overwriting those local drafts.

## Request and review

1. Select a connected assistant. API requests require an explicit provider model
   ID; Claude Code can use its installed default when the model field is empty.
2. Enter an instruction, inspect the selected context, and choose **Erklären** or
   **Änderung vorschlagen**. This explicit action sends the input to that connection.
3. While it runs, the selected context is read-only. **Anfrage abbrechen** requests
   cancellation and awaits active cleanup. Leaving the assistant page sends the
   same cancellation command. If it arrives before the original request, a
   two-minute bounded intent prevents that delayed request from starting a
   provider. This protection is session-local; connection failure still leaves
   the backend's fixed request deadline as its bound. No project is changed by
   either completion or cancellation.
4. An explanation appears as text. A proposal additionally shows a bounded diff
   against the exact document sent, with at most 200 changed values.
5. **Zur Versionsprüfung und zum Speichern** stages the proposal for the project's
   existing version review. Inspect its differences and use **Vorschlag speichern**
   there to create a revision. The expected revision is checked again; receiving
   or staging a proposal never saves it automatically.

Proposals must pass backend document validation and token/context resolution and
must preserve original file references and top-level extensions. Invalid output
is rejected rather than presented as an applyable document. Imported code and
AI text are never executed as application code. Claude requests use no tools,
shell or MCP servers; Codex inference is explicitly disabled rather than given
broader access.

## Changes, failures and recovery

If the project revision, working copy or visible JSON changes after a request,
the result is marked as belonging to an earlier context and cannot be staged.
Load the intended context again, inspect it and start a new request. Unrelated
project drafts remain under the project workspace's ownership.

If that project is permanently deleted, its current assistant result is cleared
and its context cannot be used for another request or review. An active request
is asked to cancel; a late response cannot restore the deleted project. This
does not retract computation a provider has already started.

A missing connection, unavailable CLI, invalid model, rejected output, capacity
limit or deadline produces an error instead of a demo answer. The editor remains
available. Requests are not automatically retried or switched to another
provider. After an ambiguous provider failure, starting a new request can incur a
new provider charge. The backend permits two simultaneous requests, at most one
per connection; its inference deadline is 90 seconds.

A missing or unresolved native CLI has an installation-specific message: check
the installation, restart Varynth and explicitly check the connection again.
Other native status failures and failed sign-in procedures have separate safe
messages; raw CLI output and private paths are not displayed. If sign-in reports
success but refreshing the connection list fails, that refresh failure remains
visible. Use **Anzeige aktualisieren** or **Verbindung ausdrücklich prüfen**
before relying on the displayed state. No failure automatically starts another
sign-in or changes the unavailable Codex inference capability.

Optional AI does not create notifications, publish a design system or start a
background synchronization. Successful provider/account operation depends on
the configured real provider and installed native tools. Contract tests and UI
checks are separate from real-account verification; no personal provider login
or inference is implied by this implementation.

See [project workflows](../projects/README.md) for persistence and revision review,
and [the assistance architecture](../../architecture/assistance/README.md) for the
exact backend limits and connection lifecycle.
