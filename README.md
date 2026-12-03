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

Open [http://localhost:9816](http://localhost:9816). Compose starts the Office service, generates and shares its signing key, and creates persistent storage. You can start with the repository as it is.

For a published deployment, unpack the Compose archive from [GitHub Releases](https://github.com/MARETU01/godocs/releases) and run `docker compose up -d --wait`. The [Docker guide](docs/DOCKER.md) also covers deploying a pinned Docker Hub image from a checkout.

## Features

- Create, preview, edit and save DOCX, XLSX and PPTX. Read PDFs with PDF.js and open the PDF editor when needed. Edit Markdown and plain text in the workspace.
- Organize folders, upload and download documents, and restore earlier versions.
- Convert with bundled LibreOffice, Pandoc, Poppler and other engines. Run supported workloads locally in the browser, including PDF tools and English and Simplified Chinese OCR.
- Convert PDF to Word in editable layout, page image or plain text mode.

Change the host port, bind address and storage mount in optional deployment settings. For remote access, set a workspace password and use HTTPS. [Docker deployment](docs/DOCKER.md) · [Configuration](docs/CONFIGURATION.md) · [Format matrix](docs/FORMATS.md) · [Security](docs/SECURITY.md)

GoDocs source uses the [MIT license](LICENSE). External engines retain their own terms. [Third-party licenses](docs/LICENSES.md) · [Development](docs/DEVELOPMENT.md)
