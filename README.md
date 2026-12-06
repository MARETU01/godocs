# GoDocs

[![CI](https://img.shields.io/github/actions/workflow/status/MARETU01/godocs/ci.yml?branch=main&logo=github&style=flat-square)](https://github.com/MARETU01/godocs/actions/workflows/ci.yml)
[![GitHub tag](https://img.shields.io/github/v/tag/MARETU01/godocs?logo=github&style=flat-square)](https://github.com/MARETU01/godocs/tags)
[![Docker Pulls](https://img.shields.io/docker/pulls/maretu01/godocs?logo=docker&style=flat-square)](https://hub.docker.com/r/maretu01/godocs)
[![License: MIT](https://img.shields.io/badge/License-MIT-blue.svg?style=flat-square)](LICENSE)

**Organize, edit, and convert documents in your browser.**

GoDocs is a self-hosted document workbench. Run the standalone executable or one Docker container to browse a shared workspace, edit Office files, and process documents with server or browser engines.

[Download for Windows, macOS, or Linux](https://github.com/MARETU01/godocs/releases/latest) · [Run with Docker](#run-with-docker) · [Competition entry](competition/README.md) · [简体中文](README.zh-CN.md)

<img src="docs/images/workspace.en.png" alt="GoDocs file tree, Markdown preview, and launcher in a split workspace with synthetic documents" width="680">

## Quick start

### Download a release

1. Download the archive for your OS and processor from the [latest release](https://github.com/MARETU01/godocs/releases/latest).
2. Extract it with the `config/` directory beside the executable. From that directory, run `.\godocs.exe` in PowerShell or `./godocs` on macOS or Linux.
3. Open <http://localhost:9816>. Builds that support automatic browser launch can open it for you on a supported desktop. [Browser launch settings](docs/CONFIGURATION.md#opening-the-browser-on-startup)

### Run with Docker

Download and extract the Compose archive from the latest release. With Docker Engine and Compose v2.24.4 or later, run this in the extracted directory.

```sh
docker compose up -d --wait
```

Open <http://localhost:9816>. The Compose project stores documents and versions in `godocs-data`. To build an image from a checkout or run the published image directly, see the [Docker guide](docs/DOCKER.md).

### Try a document

Drop a document or folder into the workspace. Open a Markdown file to edit it with live preview, or choose **Edit** on a DOCX, XLSX, or PPTX in a supported browser. Save to create a revision. Open the launcher with **+** to find conversion, PDF, and OCR tools.

## What you can do

- **Organize a workspace.** Browse folders, search files, open multiple tabs and split panes, and restore earlier revisions. [Workbench guide](docs/WORKBENCH.md)
- **Read and edit documents.** Edit DOCX, XLSX, PPTX, Markdown, plain text, and CSV. Preview PDFs, images, and supported Office documents. [Office editing](docs/EDITORS.md) · [Format matrix](docs/FORMATS.md)
- **Convert and extract.** Run server conversions or browser processing where supported. Split or merge PDFs, recover text from scans, and export PDF to Word as editable layout, page images, or plain text. [Formats and limits](docs/FORMATS.md)
- **Use the browser in English or Simplified Chinese.** Choose a light or dark theme and switch between saved panes on narrow screens.

## Before you deploy

- The defaults expose GoDocs only on the host loopback interface. For remote access, configure a strong workspace password and HTTPS. Everyone who unlocks the workspace shares its documents and permissions. [Network and access configuration](docs/CONFIGURATION.md#lan-and-internet-access)
- Use one GoDocs process per data directory on a filesystem that supports hard links and exclusive locking. Back up the complete data directory with the process stopped. [Persistent data](docs/DOCKER.md#persistent-data)
- Browser editing and processing depend on the browser and the selected provider. Some conversions require optional server executables. Review the relevant [editor requirements](docs/EDITORS.md#browser-and-document-requirements) and [conversion limits](docs/FORMATS.md).

## Documentation

Find guides by task, from editing a document or deploying GoDocs to building from source and verifying a release. [Documentation index](docs/README.md)

## License

GoDocs source is [MIT](LICENSE). Bundled engines and assets retain their own terms. [Third-party licenses and redistribution](docs/LICENSES.md)
