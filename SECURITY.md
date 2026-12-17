# Security policy

## Reporting a vulnerability

Report suspected vulnerabilities privately through GitHub's
[private vulnerability reporting](https://github.com/pixel-brewery/varynth/security/advisories/new).
Do not open a public issue for a security problem.

Include the source revision, your operating system, whether you used the browser
or the desktop app, the reproduction steps and the impact you observed. Remove API
keys, private design-system content and other credentials from any log excerpt,
export or screenshot you attach.

Expect an acknowledgement within seven days and a status update at least every
two weeks until the report is resolved. Varynth has no published releases yet;
fixes land on `main`, and the supported revision is always the latest one there.

## Supported versions

| Version        | Supported                      |
| -------------- | ------------------------------ |
| Latest `main`  | Yes                            |
| Anything older | No — update first, then report |

## Security model

Varynth is a local-first application without a product account. The trust
boundaries that matter for a report are described in the
[architecture overview](docs/architecture/README.md) and its
[runtime](docs/architecture/runtime/README.md),
[plugin](docs/architecture/plugins/README.md) and
[assistance](docs/architecture/assistance/README.md) pages. In short:

- One local runtime owns the data directory and the embedded database. Its API
  binds to loopback and admits only allowed origins with a technical local
  session that starts from a one-use launch link.
- The browser portal and the Electron window own no database, filesystem,
  provider credentials or assistant process.
- Imported packages, component sources and plugin results are data. Importing
  never executes supplied code.
- Plugins run only after explicit activation, in a credential-free opaque
  sandbox frame, and their results pass the same validated review as manual
  changes.
- API keys stay in backend session memory. Native assistant sign-in uses
  isolated profiles and does not import user-global CLI credentials.

Findings that let a web page or another local process reach the API without a
local session, let imported or plugin content execute with product privileges,
or leak credentials into storage, logs, exports or the renderer are in scope and
treated as high severity.

## Out of scope

- Vulnerabilities in AI providers, assistant CLIs, Figma or Electron themselves.
  Report those to their maintainers.
- Findings that require an attacker who already has local code execution as the
  user running Varynth.
- Missing hardening of unsigned local development and package builds.
