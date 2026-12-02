# Development

[简体中文](DEVELOPMENT.zh-CN.md)

Use Go 1.27.4 and Node.js 26.14.0. Use Git Bash with GNU Make on Windows or run the commands separately in PowerShell.

```sh
make install
make dev
```

Alternatively run `go run ./cmd` and `npm --prefix frontend run dev` in separate terminals. Vite proxies API requests to port 9816. Override it with `GODOCS_DEV_API_TARGET`. Production builds use `make build` or the commands in the project README. Build outputs are ignored. `make clean` removes generated assets and compiled executables.

```sh
make test
make test-race
npm --prefix frontend exec -- playwright install chromium webkit
make test-e2e
go run golang.org/x/vuln/cmd/govulncheck@v1.10.0 ./...
npm --prefix frontend audit
```

Race detection needs CGO and a host compiler. External conversion tests are opt-in. Configure the executable paths from [Configuration](CONFIGURATION.md) and run `GODOCS_TEST_EXTERNAL=1 go test ./internal/router -run TestExternalConversions -v -count=1`. The tests use synthetic DOCX with table, image and Chinese content, an XLSX workbook with formulas, a multi-slide PPTX, Markdown and an image-only PDF. `uv run testdata/generate.py` regenerates the binary samples.

For conversion regressions compare the output page count and extracted text first. Inspect `word/document.xml` for editable content and Excelize sheet names and formulas for workbook fidelity. Render pages with the same Poppler version and installed fonts before comparing visuals. Capture exact tool versions with the result.

To reproduce the concurrent text-save workload, run `go test ./internal/service -run '^$' -bench TextSaveParallel -cpu 1,2,4 -benchmem`. It uses a roughly 54 KiB revision body and counts attempts, including detected conflicts and admission limits. Record storage type, CPU, OS, Go version and benchmark parallelism with any numbers. Markdown/PDF processing and browser performance are separate workloads.

The release workflow defaults to artifact builds. Its publish input is gated by a version tag on `main` and creates a draft GitHub release plus an attested lightweight image. Use explicit owner authorization for version tags and publishing.
