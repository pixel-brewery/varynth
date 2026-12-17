# Local runtime and client admission

**Document status: Implemented current state.** Coordinated runtime/API checks,
browser admission and macOS desktop acceptance have recorded evidence in the
[verification ledger](../../development/verification.md). Other platforms and
external integrations retain their separate acceptance obligations.

## Scope and responsibility

One local process owns the database engine, managed Prisma client and HTTP API for
one private data directory. Browser and Electron clients share that process and
the same Angular renderer. Opening another client first authenticates the existing
runtime; it must not open another engine. Technical client admission introduces no
product account, cloud identity or collaboration service.

The host supplies absolute data, migration and built-renderer paths. The runtime
admits storage, opens the engine, composes the API and binds IPv4 loopback. Only
after successful initialization does it publish its private rendezvous descriptor.
The runtime library owns reusable Nest/Archipel application assembly: AppModule,
actual platform validation/serialization configuration, OpenAPI, renderer mounting
and event transport. The executable API entry supplies process/IPC and packaged
paths only. Feature services retain transactions and endpoints; runtime transport
forwards already committed invalidations through an explicit event-source port.

## Host and persisted contracts

The host start operation returns the bound origin, canonical data directory,
runtime instance identifier, ownership flag, shutdown completion and operations to
request a new one-use launch link or stop its owned runtime. An attached handle's
stop operation detaches without terminating another process's runtime.

A version-1 descriptor identifies application `varynth`, instance UUID, positive
process identifier, a canonical HTTP IPv4 loopback origin and a random 256-bit
host control capability. No path, user information, redirect or remote destination
is accepted as the origin. The descriptor is bounded to 4 KiB, opened without
following a symlink and written exclusively with mode `0600`. POSIX reads also
check owner and private permissions. Windows relies on the host user's directory
ACLs; Windows behavior needs its own acceptance evidence.

A separate exclusive startup claim covers engine creation and the entire runtime
lifetime. The engine retains its independent database claim. Authentication failure
never triggers database repair, and database contents are never deleted.

An unreachable descriptor or an existing startup claim is recovered only when every
present claim (database claim, startup claim and descriptor) is a recognized private
file whose recorded process no longer exists on this host. Varynth then removes them,
the database claim first and the descriptor last, re-reading each file immediately
before removal, and starts as a new owner on the preserved database. A running or
inaccessible process, this process's own identifier, an unknown or changed file, or
a lone database claim preserves every claim and reports the failure. A reused process
identifier therefore errs toward preservation; recovery in that case still requires
the operator to establish that the former owner has stopped.

## Admission and launch sequence

1. Bind only `127.0.0.1`; resolve port zero before advertising the actual origin.
2. Reject missing/duplicate or foreign Host headers, foreign Origin values and
   `Sec-Fetch-Site` values other than `same-origin` or `none`. Native requests may
   omit Origin and Fetch Metadata. CORS is disabled.
3. The private host control capability authenticates status and launch-link minting.
   These requests reject browser Origin headers. Status must confirm the expected
   application, protocol version, instance identifier and readiness.
4. A launch link contains a distinct random capability, valid once for two minutes.
   Consuming it creates a random HttpOnly, SameSite=Strict, path `/` cookie for that
   runtime instance and redirects to `/` with a no-referrer policy. The host secret
   never enters the browser URL. Plain HTTP is restricted to loopback.
5. API, OpenAPI and renderer requests require that technical session. The only
   public renderer exceptions are the two constant `plugin-host.html`/`.js`
   bootstrap assets after the same strict Host check. They expose no project or
   session data, accept opaque-frame fetch metadata and receive their own restrictive
   CSP. Every other opaque-origin request is denied. Session
   expiry, explicit logout or host shutdown cancels that session's event streams.
   Logging out one client leaves other sessions available.

Capabilities stay out of project data, archives, OpenAPI, errors and ordinary logs.
The explicit host launcher protocol may carry a one-use launch URL through private
stdout IPC; its consumer must consume it without printing or recording it.
The API bootstrap calls the lightweight public runtime host entry, which installs
private stop/disconnect and process-signal listeners before importing application
composition. A pending early stop is redelivered after
the private booting acknowledgement, retained through initialization and followed
by owned cleanup without launch publication. Attached owners are never stopped.
The [desktop host contract](../desktop/README.md#startup-and-backend-ownership)
defines the separate startup and cleanup deadlines used by both launchers.
The desktop host can use that same authenticated bootstrap to renew a confirmed
main-page `LOCAL_SESSION_REQUIRED` denial. It does not replay an old launch link,
weaken runtime admission or reload a live page because of an API failure; see
[desktop session recovery](../desktop/README.md#renew-a-rejected-local-session).

## API and event contracts

The API prefix is `/api`. New feature contracts use Zod Standard Schema request
validation and response serialization. The legacy validation pipe remains enabled;
both paths use the consumed platform's `422` validation behavior. Unknown request
properties fail before service execution. Domain failures retain the feature's
safe Problem Details mapping. JSON bodies are bounded to 48 MiB, accommodating the
base64 representation of up to 32 MiB raw import data and its JSON metadata. The
feature still validates raw/expanded bytes, individual files and entry counts;
raising the transport ceiling does not raise those domain limits.

`GET /api/projects.json` and `/api/openapi.json` expose the same generated
controller/schema document under ordinary local admission. Generation tools can
use the document factory on a composed application; there is no public auth bypass.
Feature OpenAPI remains the source for generated frontend clients.

The shared SWC-before-esbuild compiler retains Nest's parameter metadata in both
the production backend and contract capture. With Swagger `12.0.3`, whole-object
path/query schemas remain inline: named root references are not expanded into
individual parameters by that consumed version. These inputs therefore omit
component IDs while retaining the same single Zod contract and constraints.
Body and response schemas retain their stable component identities.

`GET /api/events` is the single SSE connection. Its default message data is
`{ "action": "projects:invalidated", "payload": <feature invalidation> }`.
The payload identifies `projects.invalidated`, project UUID, committed revision and
the feature's change reason. A `runtime:ready` frame with protocol version `1`
establishes each connection. No project snapshot, capability or credential is sent.

The stream forwards the feature's post-commit observable through the platform hub.
Local package/state changes use the same stream with action `plugins:invalidated`
and payload `{type:'plugins.invalidated',pluginId,reason}`. Role result previews and
checker/exporter outputs produce no persistence invalidation.
It does not poll, replay missed events or promise durable delivery. On connection
and reconnection, clients reread authoritative project heads. A connection finishes
after at most 512 invalidations, bounding the pending transport queue; reconnect
uses the same reread rule. Session logout/expiry, client disconnect and application
shutdown dispose subscriptions. Failed validation and rolled-back writes produce
no feature invalidation.

## Limits, configuration and lifecycle

| Boundary              | Contract                                                                                                                                                                    |
| --------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Data directory        | `VARYNTH_DATA_DIR`, absolute and private; startup rejects an unsafe existing directory                                                                                      |
| Default storage       | macOS Application Support/Varynth; Windows LOCALAPPDATA/Varynth; Linux XDG_DATA_HOME/varynth or ~/.local/share/varynth                                                      |
| Listener              | `VARYNTH_PORT`, default `4180`; `0` selects an available verification port                                                                                                  |
| Native paths          | Migrations ship beside the built backend; renderer defaults to the sibling built portal. `VARYNTH_MIGRATIONS_DIR` and `VARYNTH_RENDERER_DIR` accept absolute host overrides |
| Control request       | 3-second deadline, 4-KiB response, redirects rejected                                                                                                                       |
| Launches and sessions | At most 64 unconsumed launches, 128 sessions; sessions last 12 hours                                                                                                        |
| Event streams         | At most 128 connections and 512 invalidations per connection                                                                                                                |
| HTTP                  | 256 connections; 1,000 requests/socket; 15-second headers, 30-second request, 5-second keepalive limits                                                                     |
| Admitted request rate | 600 requests/minute per loopback client address                                                                                                                             |

Configuration takes effect at startup. The embedded composition forces the managed
client's lifecycle flag to boolean false through the public configuration strategy.
In Archipel `0.1.31`, `DB_AUTO_CONNECTION=true` disables its connection hooks and
`ConfigService.tryGet` returns configured strings without parsing; a string static
`"false"` would therefore disable the actual client lifecycle.

Shutdown first closes admission and session streams, then Nest and its Prisma
connection, then the embedded engine. Only confirmed cleanup removes this instance's
descriptor and claims. Failures preserve claims and report a safe host error.
Each close stage has a ten-second deadline. An unconfirmed application/client close
preserves the engine rather than disposing storage underneath a potentially active
client. Both the stop operation and its terminal completion reject on failure, so a
launcher never waits indefinitely for a success-only completion signal.

The same ownership rule applies before the factory returns its application. When
configuration or initialization fails, the factory first attempts bounded
application cleanup. If that cleanup rejects or times out,
`ApplicationStartupCleanupError` retains the partial application and both failures
as internal recovery evidence. The runtime preserves its engine and startup claim;
it does not silently retry cleanup or publish a ready descriptor. Direct factory
consumers, including contract capture, preserve their dependent engine and temporary
storage until application cleanup can be confirmed. The retained application graph
is non-enumerable and must never enter host messages, HTTP responses or ordinary
logs. A cleanup deadline reports unconfirmed disposal; it does not cancel the
underlying close operation.

The production build uses an actual dynamic ESM runtime chunk. The main entry's
static external imports are restricted to Node built-ins, so loading Nest/features
cannot precede lightweight process admission. The canonical build validates that
metafile boundary; desktop packaging copies the complete backend directory,
including current runtime chunks. Contract capture imports the public runtime
factory/document seams instead of executable-app internals.

The renderer serves built Angular output only. Missing output returns a clear
unavailable response; the historical design prototype is never substituted.

## Local implementation map

| Responsibility                                         | Owner                                                                                                                        |
| ------------------------------------------------------ | ---------------------------------------------------------------------------------------------------------------------------- |
| Single runtime, reuse, ordered cleanup                 | `libs/backend/runtime/src/startLocalRuntime.ts`                                                                              |
| Partial-startup ownership and bounded resource cleanup | `libs/backend/runtime/src/ApplicationStartupCleanupError.ts` and `closeWithinDeadline.ts`                                    |
| Private rendezvous file                                | `libs/backend/runtime/src/RuntimeDescriptor.ts`                                                                              |
| Loopback admission, capabilities, cookies              | `libs/backend/core/src/LocalHostAccess.ts`                                                                                   |
| Embedded configuration policy                          | `libs/backend/core/src/LocalRuntimeConfigStrategy.ts`                                                                        |
| Reusable Nest/platform/feature assembly                | `libs/backend/runtime/src/createBackendApplication.ts`, `AppModule.ts` and `configureApplication.ts`                         |
| Commit-to-SSE transport and producer adaptation        | `libs/backend/runtime/src/RuntimeEventsService.ts`, `src/events/RuntimeEventSource.ts` and `FeatureRuntimeEventSource.ts`    |
| Runtime configuration and packaged defaults            | `libs/backend/runtime/src/configuration/resolveRuntimeOptions.ts`; packaged paths supplied by `apps/backend/api/src/main.ts` |
| Early stop admission and launch suppression            | `libs/backend/runtime/src/host/runRuntimeHost.ts` through `@varynth/backend-runtime/host`                                    |
| Database engine and managed client                     | `libs/backend/database`                                                                                                      |

## Verification obligations

Colocated specs cover denied requests without mutations, one-use launch/session
isolation, actual configuration, real engine reuse, preserved live or unknown claims, recovery of exited owners, startup
failure cleanup, early stop/launch suppression, strict API validation, protected generated OpenAPI and commit-to-SSE
delivery/logout. Source tests do not establish packaged Electron, Windows ACLs,
cross-process launcher integration or a working browser project workflow. Those
remain coordinated acceptance gates. No AI provider or external importer execution
is claimed by this runtime work.
