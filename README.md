# GoDocs

[简体中文](README.zh-CN.md) · [Documentation](docs/README.md)

GoDocs is a self-hosted workspace for managing, editing, and converting documents. The embedded build ships the React interface inside a Go executable and keeps documents under the configured local data directory.

| Capability | Included in the embedded build | Optional engine |
| --- | --- | --- |
| Workspace | Document and folder management, ZIP conversion batches, downloads and version history | |
| Editing | Markdown and UTF-8 text, local drafts and conditional saves | ONLYOFFICE Docs for DOCX, XLSX, PPTX and PDF |
| Preview | PDF, Markdown, text, CSV, HTML source and browser-supported images | |
| Conversion | Markdown to sanitized HTML, CSV/TSV to XLSX and first-sheet XLSX to CSV | LibreOffice, Pandoc and Poppler |
| PDF | Merge, split, optimize, extract, delete, rotate, reorder, stamp, encrypt and decrypt pages and documents | Poppler for rendering and text extraction |
| OCR | | Tesseract, plus Poppler for scanned PDFs |

## Run locally

Install Go **1.27.4**, Node.js **26.14.0** and npm. Run these commands in the repository root.

```sh
npm --prefix frontend ci
npm --prefix frontend run build
node scripts/assets.mjs
go build -trimpath -tags embedweb -o release/godocs ./cmd
./release/godocs
```

On Windows, use `release/godocs.exe` as the output and run `.\release\godocs.exe`. Open [the local workbench](http://127.0.0.1:9816).

## Run with Docker

```sh
docker compose up -d --build --wait
```

The default Compose deployment uses the lightweight image and a persistent named volume. The [Docker guide](docs/DOCKER.md) covers the full image and the optional Office profile. See the [format matrix](docs/FORMATS.md) for scope and fidelity, and the [roadmap](docs/ROADMAP.md) for verification status.
