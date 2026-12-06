# AGENTS.md

English | [简体中文](AGENTS.zh-CN.md)

[Documentation index](docs/README.md) · [Project README](README.md)

## Project and Scope

GoDocs is a self-hosted document workbench with a Go/Gin server and a React/TypeScript browser client. The embedded executable and single-container deployment serve the same workspace, document editors, processing engines, and job interface. Read the relevant guide and implementation before changing a subsystem. [Architecture](docs/ARCHITECTURE.md)

## Sources of Truth

| Subject | Authority |
| --- | --- |
| Build, toolchains, dependency locks | [Makefile](Makefile), [Go module](go.mod), [Node pin](.nvmrc), [frontend manifest](frontend/package.json), [npm lockfile](frontend/package-lock.json) |
| Startup, configuration, and ports | [`cmd/`](cmd/), [`internal/config/`](internal/config/), [template](config/config.yaml), [Compose](compose.yaml) |
| API, origin checks, and format admission | [router](internal/router/), [handlers](internal/handler/), [wire models](internal/model/), [formats](internal/format/) |
| Storage, revisions, job lifecycle, and engine options | [storage](internal/storage/), [services](internal/service/), [engines](internal/engine/), [synthetic fixtures](testdata/) |
| Browser routes, locales, and Office assets | [frontend guide](frontend/README.md), [frontend source](frontend/src/), [Office bridge](frontend/office-editor/) |
| CI, packaging, and release rules | [workflows](.github/workflows/), [scripts](scripts/), [release guide](docs/RELEASE.md) |

Treat schemas, locks, tests, and observed behavior as authorities. Check actual outputs with synthetic documents when changing engine behavior. Verify the implementation before resolving discrepancies in docs.

## Read and Verify by Task

Run commands from the repository root unless stated otherwise.

| Task | Read first | Relevant verification |
| --- | --- | --- |
| API, configuration, or authentication | [HTTP API](docs/API.md), [Configuration](docs/CONFIGURATION.md), [Security](docs/SECURITY.md) | `make test`, route integration, TLS, same-origin and configuration checks |
| Storage, revisions, or jobs | [Architecture](docs/ARCHITECTURE.md), service and storage tests | `make test`, `make test-race`, restart and exact-version retry checks |
| Conversion, PDF, or OCR | [Formats](docs/FORMATS.md), engine registry and fixtures | `make test`, real conversions with synthetic fixtures, output structure checks |
| Office | [Editors](docs/EDITORS.md), the editor bridge and save handlers | Service and router tests, `make test-office`, live saves in a disposable Compose workspace |
| Frontend | [Frontend guide](frontend/README.md), relevant service and route modules | `make check`, targeted Chromium and WebKit E2E, keyboard and narrow layouts |
| Build, Compose, or release | [Development](docs/DEVELOPMENT.md), [Docker](docs/DOCKER.md), [Release](docs/RELEASE.md) | `make -j2 build check`, actionlint, Compose validation and smoke, build-only native archives where applicable |
| Documentation | The owning source files and both languages | `node scripts/check-docs.mjs`, tooling tests, command and fact checks, `git diff --check` |

Report the checks that ran and environments still unverified. Cross-compilation and browser simulation cover different behavior from native runtime tests.

## Environment, Development, and Generated Files

- Use Go 1.27.4, Node.js 26.14.0, and npm 11.21.3 with the checked-in locks. See [development setup](docs/DEVELOPMENT.md#requirements) for POSIX and PowerShell commands.
- Build with `make build` or `node scripts/build.mjs build`. Prepare assets before Go checks with `embedweb`. Use `make dev` for the supervised Go/Vite development pair.
- Treat `config/config.yaml` as the tracked template and `release/config/config.yaml` as local runtime configuration. Preserve existing local settings. Keep user data, generated assets, local config, logs, certificates, and binaries out of commits.

## Backend, Paths, and Data Rules

- Keep startup assembly in `cmd/`, configuration in `internal/config/`, routes in `internal/router/`, wire types in `internal/model/`, processing adapters in `internal/engine/`, and lifecycle state in `internal/service/`.
- Preserve exclusive platform storage locks, `os.Root` confinement, immutable version blobs, atomic metadata updates, and conditional writes with ETag conflict detection.
- Pin exact task input revisions until release. Maintain cancellation, timeouts, asynchronous context propagation, retry, recovery, and orderly shutdown.
- Gate formats, options, and availability through the capability registry. Inspect outputs before publication, describe fidelity limits, and preserve CLI process isolation and resource budgets.
- Keep Office editor resources and requests same-origin. Preserve access checks, package validation, replay and conflict handling, and immutable revision downloads. Keep documents, credentials, and private URLs out of logs and traces. [Logging](docs/LOGGING.md)

## Frontend and UI Rules

- Keep API requests in `frontend/src/services/`, with transfer and task state above routes. Maintain stable editor sessions and accurate save feedback across tab switches. Keep dirty Office state alive.
- Maintain matching locale keys and interpolation in English and Simplified Chinese. Preserve keyboard operation, accessible names, visible focus, and responsive layouts.
- Keep untrusted document content in approved preview and sanitization paths. Preserve same-origin iframe assets and isolation headers. Use synthetic content in public screenshots.

## Git, PRs, and Releases

- Check the branch and worktree before editing. Use a task branch and focused commits. Open a PR into `main` after local verification. Preserve unrelated user changes.
- Explain the actual changes, compatibility, and verification in the PR. Only report CI jobs as passed once their results are available. Use disposable Compose projects for verification that removes volumes.
- Version tags, public releases, image publication, and merges require explicit owner authorization. Image distribution also requires a third-party license review. Preserve the MIT license and shipped notices. [Release and verification](docs/RELEASE.md)

## Documentation and Scope

Update the owning guide and its English and Simplified Chinese counterpart together. Use relative links for repository files, consistent language and index navigation, parallel heading structure, and fenced examples with a language identifier. Keep command examples, file paths, ports, and limits in sync with the code. Use the task index as the entry point and label dated validation as historical. Preserve the project's architecture and dependencies for documentation-only work.
