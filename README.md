# GoDocs

[简体中文](README.zh-CN.md) · [Documentation](docs/README.md)

[![CI](https://github.com/MARETU01/godocs/actions/workflows/ci.yml/badge.svg)](https://github.com/MARETU01/godocs/actions/workflows/ci.yml) [![MIT](https://img.shields.io/badge/license-MIT-blue)](LICENSE)

GoDocs is a self-hosted workbench for storing, previewing, editing and converting documents. One Compose deployment provides the workspace, online Office editors, background conversions and offline browser tools through one web address.

![GoDocs document workspace with synthetic files](docs/images/workspace.en.png)

## Quick start

From the repository root, run the following command with Docker Engine and Compose v2.24.4 or newer.

~~~sh
docker compose up -d --build --wait
~~~

Open [http://localhost:9816](http://localhost:9816). GoDocs starts in one container and creates persistent storage. On a desktop, starting the standalone executable opens GoDocs in the default browser. [Native build](docs/DEVELOPMENT.md) · [Browser launch settings](docs/CONFIGURATION.md#opening-the-browser-on-startup)

For a published deployment, unpack the Compose archive from [GitHub Releases](https://github.com/MARETU01/godocs/releases) and run `docker compose up -d --wait`. The [Docker guide](docs/DOCKER.md) also covers deploying a pinned Docker Hub image from a checkout.

For a standalone installation, use the Windows, Linux or macOS archive for your processor architecture. [Native release packages](docs/RELEASE.md)

## Features

- Create, preview, edit and save DOCX, XLSX and PPTX with the bundled browser editor. Read PDFs with PDF.js and edit Markdown and plain text in the workspace.
- Organize folders in the file tree, work in tabbed and split editors, and restore earlier versions. [Workbench controls](frontend/README.md)
- Convert with the same built-in engines in Docker and `make build`. Use LibreOffice and Pandoc WebAssembly, PDF tools, and English and Simplified Chinese OCR in the browser where supported.
- Convert PDF to Word in editable layout, page image or plain text mode.

Change the host port, bind address and storage mount in optional deployment settings. For remote access, set a workspace password and use HTTPS. [Docker deployment](docs/DOCKER.md) · [Configuration](docs/CONFIGURATION.md) · [Format matrix](docs/FORMATS.md) · [Security](docs/SECURITY.md)

GoDocs source uses the [MIT license](LICENSE). External engines retain their own terms. [Third-party licenses](docs/LICENSES.md) · [Development](docs/DEVELOPMENT.md)
