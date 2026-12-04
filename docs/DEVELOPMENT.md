# Development

[简体中文](DEVELOPMENT.zh-CN.md)

Install Go 1.27.4, Node.js 26.14.0 and npm 11.21.3, pinned by the repository version files and frontend manifest. Use GNU Make on Linux, macOS or Windows Git Bash. In PowerShell use `node scripts/build.mjs build` and `node scripts/dev.mjs` (after `node scripts/build.mjs deps`) when Make is unavailable.

```sh
make install
make dev
make -j2 build check
```

`make backend` runs Go in development mode; `make frontend` runs Vite separately. Vite proxies the API to `http://127.0.0.1:9816` by default; override with `GODOCS_DEV_API_TARGET`. `make` stages the frontend and writes the embedded binary under `release/` with its configuration template beside it. It preserves an existing template. Override `GO`, `NODE`, `NPM`, `OUT_DIR` or `OUTPUT` as needed. `OUTPUT` also selects the E2E binary. Default executable suffix follows target `GOOS`. The npm dependency marker lives under `frontend/node_modules` and changes with lockfile, manifest, npm settings and toolchain. Run `make clean` separately. It removes known generated paths and keeps user data, configuration, dependencies and custom outputs.

| Command | Coverage |
| --- | --- |
| `make test` | Oxlint, TypeScript, Vitest, and Go test/vet in ordinary and embedweb modes |
| `make check` | Test, Markdown relative links/anchors, toolchain pin checks and build-tool regression tests |
| `make test-race` | Go race suites in both modes; requires CGO and a compatible C compiler |
| `make lint`, `make fmt` | Lint and typecheck or format Go files |
| `make test-e2e` | Chromium and WebKit against a temporary embedded workspace |

Install browser dependencies with `npm --prefix frontend exec -- playwright install chromium webkit`; on Linux use `playwright install --with-deps chromium webkit` through the same npm entry point. For screenshots run the Chromium `screenshots.spec.ts` with `GODOCS_CAPTURE_DOCS=1`; it creates synthetic documents.

Set the executable paths from [Configuration](CONFIGURATION.md), then run `GODOCS_TEST_EXTERNAL=1 go test ./internal/router -run TestExternalConversions -v -count=1`. Fixtures include a DOCX with a table, image and Chinese text, XLSX formulas, a multi-slide PPTX and a scanned PDF. Regenerate with `uv run testdata/generate.py`. For fidelity regressions compare page counts, extracted text, OOXML parts, formulas and rendered pages with matched fonts and engine versions.

Run `go run golang.org/x/vuln/cmd/govulncheck@v1.10.0 ./...` and `npm --prefix frontend audit` for dependency checks. PowerShell sets environment variables with `$env:NAME = 'value'`. [Frontend guide](../frontend/README.md) · [Release guide](RELEASE.md)

## Test browser processing

After the default build, run `npm --prefix frontend run test:e2e -- processing.spec.ts`. It uses real synthetic PDF, PNG and DOCX content. Tests can deny off-origin browser requests while allowing the GoDocs origin. To regenerate the mixed image, set `GODOCS_TEST_CJK_FONT` to an installed CJK font and run the fixture generator.

The first frontend build or Vite startup stages the pinned browser engine assets in `frontend/.engines`. The preparation script checks SHA-256 on both refreshed and cached files. End-to-end tests use the normal embedded executable and block requests to third-party origins when verifying Pandoc, LibreOffice conversion, and browser Office edits. Run `make test-office` for a live Chromium edit and save against the embedded executable. [Licenses](LICENSES.md)

The interactive Office build uses a hash-pinned snapshot from ZetaOffice's rolling download endpoint. When refreshing that snapshot, update the asset digests and the recorded source revision together, then verify DOCX, XLSX, and PPTX round trips before updating the bundled version.

Regenerate the synthetic PDF-to-Word fixture with `node testdata/generate-pdf-word.mjs`. Run `npm --prefix frontend run test:e2e -- processing.spec.ts --grep 'PDF layout|PDF Word modes'` against the default build. The layout test checks editable OOXML, mixed-page OCR and selected reference text. The visual test opens each generated DOCX in LibreOffice, checks the page count and compares measured positions with the original PDF. Playwright attaches the DOCX, page comparison and measurements. [Formats](FORMATS.md)
