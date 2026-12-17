# Optional assistance

**Document status: Implemented current state.** Backend integration. Real account calls,
native sign-in and UI acceptance remain separate verification obligations.

## Intent and trust boundary

An explicit user request can explain the complete current **unsaved** design
document or return a proposed replacement. Assistance receives the supplied
document rather than reading a persisted project. It has no project repository,
save command or revision mutation dependency. A proposal remains transient and
carries the caller's `expectedRevision`; applying it later uses the same generic
validated revision command as manual changes, with compare-and-swap conflict
handling. Receiving an AI answer never establishes that a change was saved.

The local API host supplies an absolute, private `dataDirectory` to
`AssistanceModule.forRoot`. Browser and Electron clients use the same backend
instance. The host's local admission/session boundary protects every route;
connection IDs, request UUIDs and sign-in operation UUIDs do not replace that
authorization. There is one local account scope and four fixed connections:

| Connection      | Current execution path                                      | Availability                                                                 |
| --------------- | ----------------------------------------------------------- | ---------------------------------------------------------------------------- |
| `openai-api`    | Synapse metadata verification; Archipel language generation | Explicit session-memory API key and explicit model ID                        |
| `anthropic-api` | Synapse metadata verification; Archipel language generation | Explicit session-memory API key and explicit model ID                        |
| `claude-native` | Installed Claude CLI through Synapse                        | Explicit isolated-profile sign-in or status check; all tools disabled        |
| `codex-native`  | Synapse isolated-profile authentication/status              | Inference unavailable: the current adapter cannot enforce an empty tool list |

These are adapters for real optional providers. Missing credentials, a missing
CLI or unsupported policy produces a safe failure; there is no fixture answer,
automatic fallback, CLI installation or automatic authentication.

## Credentials and native profiles

API keys live only in the backend process's memory. The Synapse `ApiKeyStoreBase`
implementation scopes reads, atomic replacements and removal by application,
account, provider, instance and profile. Synapse's API-key authentication driver
and authentication manager own the input, verification and credential-change
lifecycle. An in-memory profile-generation store prevents API authentication
from writing files. Keys are not copied into Archipel's configuration registry,
projects, exports, plugin inputs or public connection state.

The official Synapse provider verifiers perform bounded, non-inference HTTPS
metadata checks against the fixed OpenAI and Anthropic model endpoints. Rejected
verification leaves a previous key intact before the replacement commit.
Verification proves access to that endpoint, not access to a requested model or
available budget. A restricted key without model-list permission may be unusable
with this verification procedure. Disconnecting removes local access; it does
not revoke the provider's original key. Backend shutdown removes session keys.

Archipel's public OpenAI/Anthropic adapters are composed behind feature-owned
language-only adapters. Each load requires the selected session key and fixed
provider URL. Ambient API keys and base-URL configuration are overridden rather
than silently used. There are no registered inference tools or retries.

Native profiles are created lazily under the supplied private data directory,
with separate configuration, credentials, HOME, execution and temporary paths.
Synapse supplies an allowlisted environment and coordinates native execution with
authentication. No user-global CLI credentials are imported. Listing connections
only reads process-local state; an explicit status command may inspect an
installed CLI and prepare its isolated profile without initiating sign-in.

For an explicit Codex operation on macOS, host-owned discovery checks the native
`ChatGPT.app/Contents/Resources/codex-cli/CodexCLI.app/Contents/MacOS/codex` binary
under `/Applications`, then the host user's `~/Applications`. The candidate must
be a regular file with execution permission. It is passed through Synapse's
public `IAiInstance.executable`; no shell wrapper, shell invocation, PATH edit
or application-bundle modification is used. This makes a recognized bundle
usable independently of the GUI process's PATH. If neither candidate is usable,
or on another platform, leave the executable unspecified and retain ordinary
Synapse discovery. Lookup only inspects these paths; it does not execute a CLI,
read account credentials or authenticate. Construction, host startup and
connection listing do not perform this lookup. Authentication still belongs
to the isolated Varynth profile, not the ChatGPT application's signed-in account.

Only an explicit login command starts authentication. Codex exposes device-code
sign-in; Claude exposes subscription/console procedures. The API returns the
correlated interaction for the user to complete. It never opens a URL itself.
Only recognized HTTPS provider authentication hosts are returned. Input is bound
to the current operation and interaction and kept out of logs. Cancellation
awaits Synapse's owned teardown. Native credentials may persist in the isolated
native profile until explicit disconnect; this differs from volatile API keys.

Claude inference receives the selected document as stdin text in a disposable
non-Git workspace. Synapse applies safe mode, read-only policy, an empty tools
list and an empty strict MCP configuration. No application directory, imported
code, executable asset or plugin is exposed as a tool. This is a native CLI
policy boundary, not a claim of an operating-system sandbox. The pinned Synapse
0.0.6 Codex adapter rejects every explicit tool list; enabling its read-only mode alone
would permit shell/host reads, so this feature deliberately rejects inference
before creating a profile or starting that driver. Executable discovery and
successful native authentication do not lift this restriction or enable the
Codex explanation/proposal capabilities.

## HTTP and result contracts

All routes are beneath `/assistance` (plus the host's configured API prefix).
Zod4 owns strict input and response schemas. Runtime JSON success uses the full
`ResponseReturn2` envelope; OpenAPI exposes the established inner payload for the
generated client. Mapping profiles project safe domain results.

| Trigger              | Route                                     | Outcome                                                                                                                                                            |
| -------------------- | ----------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| List local state     | `GET /connections`                        | Four connection summaries, capabilities, advertised sign-in methods and limitations; no provider/native I/O                                                        |
| Connect key          | `POST /connections/:connectionId/api-key` | Verify candidate key, retain in session memory, return safe connection state                                                                                       |
| Check connection     | `POST /connections/:connectionId/status`  | Explicit metadata/native status inspection                                                                                                                         |
| Disconnect           | `DELETE /connections/:connectionId`       | Cancel/drain related inference, then remove this connection's local credentials                                                                                    |
| Start native sign-in | `POST /connections/:connectionId/login`   | `202` with operation state for an advertised method                                                                                                                |
| Observe sign-in      | `GET /auth/:operationId`                  | Current bounded interaction/state; no new native work                                                                                                              |
| Answer sign-in       | `POST /auth/:operationId/respond`         | Supply only current interaction input                                                                                                                              |
| Cancel sign-in       | `DELETE /auth/:operationId`               | Await teardown and return final state                                                                                                                              |
| Request assistance   | `POST /requests`                          | Await a real final explanation or validated transient proposal                                                                                                     |
| Cancel inference     | `DELETE /requests/:requestId`             | Await active request cleanup; absent IDs retain a bounded cancellation intent and report `cancelled: false`; known finished IDs report false without starting work |

An assistance request contains a fresh caller UUID `requestId`, fixed
`connectionId`, `kind` (`explain` or `proposal`), positive `expectedRevision`,
`prompt`, full `document` and optional `model`. API connections require an explicit
provider model ID; native Claude can use its own installed default. There is no
server model-name guess or hidden provider failover. A caller already knows its
request UUID and can issue cancellation while the request is pending. V1 returns
a final response; it does not advertise an SSE stream.

Both model inputs and imported descriptions/extensions are untrusted data.
Prompts instruct the provider to treat document content as data, and tool
execution is independently disabled. Explanations are bounded text; consumers
must render them as escaped text or sanitized Markdown. A proposal must pass the
canonical `SnapshotSchema`, safe-JSON validation and token/context semantic
resolution. It must preserve source references, asset references and top-level
extensions. Invalid aliases, invented files and malformed output fail instead
of becoming applyable data. Exact retained credential values are redacted from
explanations; proposals containing such values are rejected. OpenAI strict schema
mode is disabled for proposals because DTCG extension objects are open JSON;
canonical local validation remains mandatory.

## Budgets, concurrency and failure

- Document: 512 KiB of serialized UTF-8 JSON; prompt: 6,000 characters.
- Provider output: 1 MiB serialized; explanation: 24,000 characters; API output:
  at most 12,000 model tokens.
- Two simultaneous requests across the backend, at most one per connection;
  saturation rejects immediately without queuing.
- Inference deadline: 90 seconds; API provider operation: 60 seconds; zero
  automatic retries. Native work is bounded by Synapse's process/output limits.
- Verification transport: eight seconds and 1 MiB, at most two probes.
- Native sign-in: five minutes; two active authentication procedures; at most
  eight retained operation handles. Completed handles are removed on a later
  explicit login, so an old operation may subsequently return `404`.
- Recent request identifiers: a bounded 128-entry session history; active IDs
  remain unique. This prevents immediate replay, not durable exactly-once billing.
- Cancellation before admission: up to 128 request-ID intents retained for
  120 seconds. A later POST with that ID rejects before any provider call. Full
  capacity rejects new intents with `429`, preserves their minimum lifetime and
  still allows active work to be cancelled. Expired intents are pruned on request/
  cancel; shutdown clears the registry. This is a finite admission-race guard,
  not durable request history.

Credential transitions cancel/drain affected inference through the shared
Synapse gate. Cancellation, timeout, disconnect and shutdown propagate abort and
await owned completion. API session keys are cleared in `finally` even if
authentication shutdown fails.
No API or native provider call is retried automatically
after an ambiguous response; a user-initiated new request can incur another
provider charge. There is no project mutation or persisted conversation history.

Failures use stable safe codes and problem details: `404` for absent auth state,
`409` for cancellation/replay/connection transitions, `413` for selected-input
limits, `422` for invalid operations or model selection, `429` for capacity,
`502` for invalid provider output, `503` for unavailable connections/policy and
`504` for the outer assistance deadline. Provider error bodies, native output,
prompts, document content, paths and keys are excluded from public errors and
feature logs. Logs retain only correlation ID, connection, operation, safe code
and duration. No project events, exports, email, notification or background work
are triggered by assistance.

Native status/login failures use action-specific safe codes. A Synapse
`configuration` error maps to `native-cli-not-found`; other status failures map
to `native-status-failed`, and other login failures to `native-login-failed`.
Immediate operation failures return `503`. A terminal failed authentication
handle exposes the corresponding safe `failureCode` through its existing state
response rather than leaking its underlying error. Status failure marks the
connection unavailable; a reachable but unauthenticated profile is instead a
successful check with disconnected state. Neither state changes the advertised
inference capabilities.

Synchronous native login admission is covered by the same normalization boundary;
Synapse `auth-busy` maps to `auth-capacity` with `429` and starts no process.

The frontend maps these codes to localized installation, retry or sign-in
guidance without rendering raw provider details. It also retains a visible
failure when authentication reports success but the subsequent connection-list
refresh fails; it does not imply that this refresh succeeded. Recovery is an
explicit display refresh, status check or new offered sign-in operation, with
no automatic authentication or inference.

A page-scoped `ConnectionsSession` owns the selection, the transient key and
response fields, the active sign-in operation and page feedback. The connections
page composes list, detail, API-key and native sign-in views, each with its own
Presenter. Leaving the page clears both fields, cancels an unfinished sign-in and
ignores late sign-in replies.

## Project deletion in the assistant

The frontend consumes the project's post-commit `deleted` invalidation even
when it carries the context's last saved revision. The assistant removes that
project choice, marks a matching context stale, clears its result and requests
cancellation of an active operation. Deleted identities held by the page-scoped
`AssistantSession` exclude late catalog, head, context and inference replies.
Review cannot stage a proposal for that identity; the project workspace also rejects late working copies and
proposals after observing deletion. Normal revision invalidation retains its
greater-revision comparison. Cancellation is requested through the existing
transport and cannot retract provider computation already performed.

## Implementation and verification map

- `libs/backend/features/assistance/src/lib/connections`: volatile key scope,
  official verification and memory-only Synapse authentication.
- `providers`: Archipel adapter composition and isolated Synapse native runtime;
  `NativeExecutable` owns lazy, read-only macOS bundle lookup through the public
  executable override.
- `services/AssistanceService`: admission, unsaved request, semantic proposal
  checks, cancellation and lifecycle.
- `controllers`, `models`, `mappers`: transport contracts and safe projections.

Colocated tests cover full-scope secret isolation, pre-commit abort, failed key
replacement, missing credentials with no provider/file effects, no-I/O listing,
unsaved input, valid and invalid proposals, redaction, bounded input, concurrent
admission, cancellation and safe provider failure. Native protocol tests use a
fake process boundary with the actual Synapse driver/runtime; they assert isolated
environment/workspace, empty tools, no prompt in argv and workspace cleanup.
Executable-discovery fixtures cover system/user bundle order, regular-file and
execution-permission checks, absent bundles, other platforms and no startup
lookup. Native status/login contract cases cover safe configuration versus
operation-failure mapping. These fixtures do not inspect a personal account or
establish real CLI discovery/authentication.
HTTP tests cover actual validation/envelopes, missing-key failure and OpenAPI.

The coordinating repository runner owns executing these checks. Passing contract
replays does not prove an installed CLI, personal-account authentication, real
provider inference, model entitlement, packaging or another OS. Those checks need
their own explicit user-triggered acceptance evidence.
