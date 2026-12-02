# AGENTS.md

GoDocs is a self-hosted document workbench. See the [documentation index](docs/README.md) and the [architecture](docs/ARCHITECTURE.md) before editing a subsystem.

- Use Go 1.27.4, Node 26.14.0, npm and the checked-in lockfiles. Run Go tests and vet for backend changes and typecheck, Oxlint and relevant browser tests for frontend changes. Use genuine documents for conversion and save tests.
- Keep assemblies in `cmd`, settings in `internal/config`, routes in `internal/router`, wire types in `internal/model`, engine integrations in `internal/engine`, and document lifecycle and task coordination in `internal/service`.
- Preserve the storage lock, `os.Root` confinement, immutable version blobs, conditional saves and task input pins. Background work participates in cancellation and shutdown. Keep secret values and URLs containing editor capabilities out of logs.
- The capability registry defines processing availability, accepted formats and options. Check the actual output structure before publishing a result. Keep unavailable features and conversion limitations visible.
- Keep API calls in `frontend/src/services` and app-wide transfer state above routes. Maintain aligned English and Chinese locale keys and keyboard-accessible responsive layouts.
- Ignore `data/`, generated frontend assets, temporary files, secrets and binaries. Keep local config out of commits and preserve the repository MIT license and third-party notices.
- Use a task branch and focused commits. Verify local results before opening a PR. Version tags, publication and merge require explicit authorization.
