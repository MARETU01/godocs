# AGENTS.md

## Project and sources of truth

GoDocs is a self-hosted document workbench. Start with the [documentation index](docs/README.md) and [architecture](docs/ARCHITECTURE.md). Treat schemas, lockfiles, core tests and the running application as the source of truth. Confirm external engine and deployment behavior with real synthetic documents.

| Work | Read first | Verify |
| --- | --- | --- |
| API, config, authentication | `cmd/`, `internal/config/`, `internal/router/`, `internal/model/`, [API](docs/API.md), [security](docs/SECURITY.md) | `make test`, route integration and TLS tests |
| Storage, revisions, tasks | `internal/storage/`, `internal/service/`, their tests, [architecture](docs/ARCHITECTURE.md) | `make test`, `make test-race`, restart/retry and exact revision checks |
| Conversion and PDF | `internal/engine/`, `internal/format/`, `testdata/`, [formats](docs/FORMATS.md) | `make test`, real external conversion, output structure checks |
| Office | `frontend/office-editor/`, editor handlers, `compose.yaml`, [editors](docs/EDITORS.md) | Service/router tests and live Office saves in the embedded executable and disposable Compose workspace |
| Frontend | [frontend guide](frontend/README.md), `frontend/src/services/`, route and state modules | `make check`, relevant Chromium/WebKit E2E and keyboard/narrow-screen flows |
| Build, Compose, CI, release | `Makefile`, `scripts/`, `.github/`, [development](docs/DEVELOPMENT.md), [Docker](docs/DOCKER.md), [release](docs/RELEASE.md) | `make -j2 build check`, actionlint, Compose validation and smoke, build-only release artifacts where applicable |

## Environment and architecture

Use Go 1.27.4, Node.js 26.14.0 and npm 11.21.3 with the checked-in lockfiles. Keep the app assembly in `cmd`, settings in `internal/config`, routes in `internal/router`, wire types in `internal/model`, engine integrations in `internal/engine`, and lifecycle coordination in `internal/service`. Keep changes within the requested scope.

## Storage and processing

Preserve cross-platform exclusive storage locking, `os.Root` confinement, immutable version blobs, atomic metadata publication and ETag conditional writes with conflict detection. Pin exact task input revisions until their release. Keep cancellation, timeout, asynchronous context propagation, recovery and shutdown behavior working.

Use the capability registry to gate accepted formats, options and availability. Check actual output structure before publication and surface conversion limitations to users. Preserve CLI process isolation and resource budgets. Verify formats with actual fixtures.

Keep Office editor assets and requests same-origin. Preserve authentication, format validation, replay/conflict checks and immutable revision downloads. Keep documents, passwords, credentials and private URLs out of logs and traces. Use only synthetic documents in published reports. [Logging](docs/LOGGING.md)

## UI and documentation

Keep API calls in `frontend/src/services` and app-wide transfer/task state above routes. Maintain aligned English and Simplified Chinese locale keys, responsive layouts and keyboard access. Update both documentation languages alongside changed behavior. Keep command examples, paths and ports in sync.

## Git and release

Use a task branch and focused commits. Keep `data/`, local config, logs, generated frontend assets, temporary files, secrets and binaries outside commits. Preserve the MIT license and third-party notices. Verify local results before opening a PR. Use disposable Compose projects for volume cleanup. Version tags, public releases, image publication and merge require explicit owner authorization. Image distribution also requires third-party license review.
