# GoDocs

[简体中文](README.zh-CN.md) · [Documentation](docs/README.md)

[![CI](https://github.com/MARETU01/godocs/actions/workflows/ci.yml/badge.svg)](https://github.com/MARETU01/godocs/actions/workflows/ci.yml) [![Go 1.27.4](https://img.shields.io/badge/Go-1.27.4-00ADD8)](.go-version) [![MIT](https://img.shields.io/badge/license-MIT-blue)](LICENSE)

GoDocs is a self-hosted workbench for organizing, editing and converting documents. The embedded distribution runs the React interface and Go API from one executable and stores documents and their history locally.

![GoDocs document workspace with synthetic files](docs/images/workspace.en.png)

| Deployment | Capabilities |
| --- | --- |
| Lightweight | Folders, uploads, downloads, version history, Markdown and text editing, PDF tools, and built-in browser conversion and OCR. Pandoc converts Markdown, DOCX, EPUB and HTML. LibreOffice exports DOCX, XLSX and PPTX to PDF on compatible browsers. |
| Full | Lightweight plus server-side LibreOffice, Pandoc, Poppler and Tesseract for background jobs and additional formats. |

PDF to Word defaults to editable layout reconstruction. Preserve page appearance for an image-based DOCX, or choose plain text for a lightweight editable export. [Formats and fidelity](docs/FORMATS.md)
| Office profile | A separate ONLYOFFICE Docs service and proxy attached to either image. Enables browser editing of supported DOCX, XLSX, PPTX and PDF files |

See the [format matrix](docs/FORMATS.md) for fidelity and availability and the [editor guide](docs/EDITORS.md) for the Office boundary.

## Quick start

Check [GitHub Releases](https://github.com/MARETU01/godocs/releases) for versioned downloads. There are currently no published releases. To build from source, use Go 1.27.4, Node.js 26.14.0, npm 11.21.3 and the checked-in lockfiles.

Linux and macOS with GNU Make, from the repository root:

```sh
make
cd release
./godocs
```

Windows in PowerShell:

```powershell
node scripts/build.mjs build
Set-Location release
.\godocs.exe
```

Open [127.0.0.1:9816](http://127.0.0.1:9816). Keep the working directory and data location consistent across restarts. Windows Git Bash with GNU Make also supports `make`.

## Docker

```sh
docker compose up -d --build --wait
```

The default command builds the working tree’s Lightweight image and uses a named data volume. See [Docker deployment](docs/DOCKER.md) for Full, Office, prebuilt image deployment, updates and backups. The release workflow defines versioned Lightweight images on GHCR. Use a tag whose publication you have confirmed, or build locally from this repository.

Before sharing the workspace beyond loopback, configure a strong site password, TLS and the public browser origin. The password grants access to the whole workspace. Back up the data directory or volume before upgrading. [Security and privacy](docs/SECURITY.md) · [Configuration](docs/CONFIGURATION.md)

[Documentation index](docs/README.md) · [Development](docs/DEVELOPMENT.md) · [Releases and verification](docs/RELEASE.md) · [Troubleshooting](docs/TROUBLESHOOTING.md)

GoDocs is distributed under the [MIT license](LICENSE). Dependencies and external engines retain their own terms. [Third-party licenses](docs/LICENSES.md)

## Process documents on this device

The embedded release serves its own PDF.js resources, Tesseract.js 7 worker and English and Simplified Chinese OCR models. The browser can export PDF text, page images and editable DOCX, and recognize images or scanned PDFs while the local GoDocs server is reachable. Settings and Tools show where a conversion runs and let you select an available engine. [Format matrix](docs/FORMATS.md)
