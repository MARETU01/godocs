# Development

English | [简体中文](DEVELOPMENT.zh-CN.md)

[Documentation index](README.md) · [Project README](../README.md)

## Requirements

| Tool | Version or use |
| --- | --- |
| Go | 1.27.4, pinned in [`.go-version`](../.go-version) and [`go.mod`](../go.mod) |
| Node.js | 26.14.0, pinned in [`.nvmrc`](../.nvmrc) and the frontend manifest |
| npm | 11.21.3, pinned in [`frontend/package.json`](../frontend/package.json) |
| GNU Make and POSIX shell | Run recipes in a POSIX shell, such as Git Bash on Windows |
| Additional tools | A C compiler for the race detector, Playwright browsers for E2E, Docker for container verification, and Python 3 for release packaging |

Run commands from the repository root unless stated otherwise. The checked-in npm lockfile controls dependency versions.

## Build and Run

```sh
make install
make build
cd release
./godocs
```

Run `.\godocs.exe` in PowerShell on Windows. The executable serves the embedded UI at <http://127.0.0.1:9816> by default. Run it from its output directory to use its sibling `config/config.yaml` and separate runtime data. [Configuration](CONFIGURATION.md)

Use `make dev` to build and supervise the Go backend and Vite together. Alternatively, run `make backend` and `make frontend` in separate terminals. Open the URL printed by Vite. The development backend serves the API, and Vite proxies `/api` to `http://127.0.0.1:9816`. Set `GODOCS_DEV_API_TARGET` to point Vite at another backend.

Without Make, use the Node entry points from PowerShell or another shell.

```powershell
node scripts/build.mjs build
node scripts/dev.mjs
```

When starting development on a fresh checkout without building first, run `node scripts/build.mjs deps` before `node scripts/dev.mjs`.

## Dependencies and Embedded Assets

`make build` prepares dependencies, builds Vite, stages assets for `embedweb`, and produces a binary under `release/`. The first Vite start or production build stages hash-verified browser engines under `frontend/.engines/`. The dependency marker under `frontend/node_modules/` tracks the manifest, lockfile, npm settings, platform, and toolchain. A frontend-only build updates `frontend/dist/`; use the embedded build to refresh the executable.

Set `GO`, `NODE`, `NPM`, `OUT_DIR`, or `OUTPUT` in Make as needed. `OUTPUT` also supplies the binary for Make-driven E2E. The default suffix follows target `GOOS`. The build copies the default config next to the executable when the local config is absent. Run `make clean` separately from builds and tests. It removes known generated files and retains local data, config, dependencies, and custom outputs.

## Checks and Continuous Integration

| Command | Coverage |
| --- | --- |
| `make test` | Frontend build, Oxlint, TypeScript, Vitest, and Go test and vet in ordinary and `embedweb` modes |
| `make check` | `make test`, documentation checks, and Node tooling tests |
| `make test-race` | Go race suites in both modes with CGO and a compatible C compiler |
| `make lint` / `make fmt` | Lint and typecheck, or format Go sources |
| `make test-e2e` | Playwright in Chromium and WebKit with a disposable embedded workspace |
| `make test-office` | Live Chromium Office edits and saves |

CI runs ordinary Go formatting, tests, vet, and build on Linux, Windows, and macOS. The embedded and browser jobs run on Linux. The embedded job checks docs, tooling, race behavior, image tag rules, the Compose archive, and workflows. CI also scans Go and npm dependencies. PR, tag, and manually dispatched runs exercise Compose on Linux amd64 and arm64. See [CI workflow](../.github/workflows/ci.yml) for the exact selection.

### Targeted Checks

For a documentation change, install the locked frontend dependencies with `node scripts/build.mjs deps`. Run `node scripts/check-docs.mjs`, `node --test scripts/*.test.mjs`, and `git diff --check`. The checker reuses the frontend's Markdown and HTML parsers. Check command examples and deployment claims against the affected source. Run native or browser tests where they verify a documented behavior. [Repository checks by task](../AGENTS.md#read-and-verify-by-task)

For browser setup and filtered runs, see [Frontend development](../frontend/README.md#browser-workflow-tests). To reproduce the dependency checks, use `go run golang.org/x/vuln/cmd/govulncheck@v1.10.0 ./...` and `npm --prefix frontend audit --audit-level=moderate`.

## Test Document Engines

### External CLI Engines

Configure the executable paths, then enable the optional conversion test in a POSIX shell.

```sh
GODOCS_TEST_EXTERNAL=1 go test ./internal/router -run TestExternalConversions -v -count=1
```

PowerShell uses `$env:GODOCS_TEST_EXTERNAL = '1'` before the Go command. Tests use synthetic DOCX, XLSX, PPTX, and scanned PDF files. Regenerate base fixtures with `uv run testdata/generate.py`. For fidelity work compare pages, OOXML parts, formulas, extracted text, and rendered output with matched fonts and engine versions. [Configuration](CONFIGURATION.md#processing-engines)

### Browser Engines and Office

Build the embedded app, then select the processing suite with `npm --prefix frontend run test:e2e -- processing.spec.ts`. The suite uses real synthetic documents and verifies same-origin operation with requests to other origins blocked where applicable. For a live edit and save, run `make test-office`. The ZetaOffice asset preparation pins the rolling-download snapshot by hash. When replacing it, update the recorded upstream source and verify DOCX, XLSX, and PPTX round trips. [License inputs](LICENSES.md)

Regenerate the PDF-to-Word fixture with `node testdata/generate-pdf-word.mjs`. Run `npm --prefix frontend run test:e2e -- processing.spec.ts --grep 'PDF layout|PDF Word modes'` against the embedded build. Browser tests check editable OOXML and mixed-page OCR. On browsers with JSPI, the fidelity test also opens the result in the bundled LibreOffice converter and compares pagination and positions. [Format matrix](FORMATS.md)

## GitHub Releases

Build-only runs produce archives for inspection. Publishing a version requires the release gates and owner approval. See [Release and verification](RELEASE.md) for the artifact matrix, checksums, Docker Hub settings, and draft review.
