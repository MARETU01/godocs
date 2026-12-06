# Architecture

English | [简体中文](ARCHITECTURE.zh-CN.md)

[Documentation index](README.md) · [Project README](../README.md)

GoDocs pairs a Go/Gin API with a React and TypeScript workbench. The same embedded web app is served by the standalone executable and the Docker image.

## Responsibilities

| Location | Responsibility |
| --- | --- |
| [`cmd/`](../cmd/) and [`internal/config/`](../internal/config/) | Read and validate startup settings, bind listeners, assemble services, and shut them down |
| [`internal/router/`](../internal/router/) and [`internal/handler/`](../internal/handler/) | Browser origin and password checks, request admission, streaming responses, and transport errors |
| [`internal/model/`](../internal/model/) and [`internal/format/`](../internal/format/) | Wire types, format identification, validation, and blank documents |
| [`internal/storage/`](../internal/storage/) and [`internal/service/`](../internal/service/) | Confined storage, document catalog, version publication, and persistent tasks |
| [`internal/engine/`](../internal/engine/) | Capability registry, Go conversions, PDF tools, and optional executable adapters |
| [`internal/webassets/`](../internal/webassets/) and [`frontend/`](../frontend/) | Build-tagged SPA embedding, browser workbench, localization, and browser engines |

## Startup and Storage

Startup validates configuration and loads any PEM certificate and key. It binds TCP and the optional HTTP/3 UDP listener before opening storage. The process opens the data directory as an `os.Root` and holds an exclusive OS lock. The document and task services share that root. HTTP and HTTP/3 share the router and authentication state. Shutdown closes both listeners within the shared HTTP shutdown deadline, then closes tasks and storage. Automatic browser launch is available in embedded builds after the listener is ready. [Configuration](CONFIGURATION.md)

## Revisions and Recovery

Document bytes live in immutable version blobs. A replacement of `documents/catalog.json` publishes metadata, the current version, and history together. One document coordinator serializes mutations. ETag checks prevent a stale write from replacing newer content. Restoring a revision publishes a new current version, and document IDs survive path changes. Startup checks catalog references and sizes and removes unreferenced version blobs and interrupted staging files. [HTTP API](API.md)

## Tasks and Resource Release

The server pins each exact input version with a hard link under `jobs/<id>/`. A task can still read its sources after a document is edited or removed. A bounded worker pool uses per-task contexts and validates output before publication in `results/`. JSON task records store parameters and state. PDF passwords remain in memory. Persisted queued tasks can resume with their pins after restart. Interrupted work and work requiring lost credentials need retry or resubmission. Expiration releases task data, results, and pins. SSE sends task snapshots, and the frontend can poll after a disconnect.

External adapters use private working directories, time limits, and a restricted environment. Linux adds Landlock and seccomp. The capability registry describes which server engines are available and which formats and options they support. [Formats and limits](FORMATS.md) · [Security](SECURITY.md)

## Frontend State

The application keeps uploads and tasks above routes. The workbench saves panes, active and pinned tabs, sidebar preferences, and expanded folders in browser storage. Each open document has one view keyed by its ID. Pane changes reposition stable DOM views, preserving edit state and Office iframes. Routes support direct links and browser history. Text editing uses conditional writes and local drafts. [Frontend development](../frontend/README.md)

The browser loads the selected immutable Office revision and starts the same-origin ZetaOffice editor on demand. It sends exported OOXML back with the version ETag. The server validates the package and publishes it through the document store. Workbench routes and editor resources carry the isolation headers needed by the embedded engine. [Office editing](EDITORS.md)

## Browser Processing

Operation descriptors list browser providers alongside server capability. The frontend checks browser APIs and local assets and selects an available provider based on the user's preference. A browser queue processes one job at a time per tab. Device jobs read immutable revision downloads and expose results as temporary local URLs. [Browser processing decision](adr/0003-browser-processing.md)

The default build serves Pandoc WASI, a cooperative LibreOffice WASM converter, PDF.js, and Tesseract resources. Pandoc runs in a worker. LibreOffice PDF conversion starts a short-lived same-origin frame after input validation. PDF-to-Word layout reconstruction uses PDF.js text and graphics, OCR word boxes, and a cancellable worker to produce editable OOXML. Page appearance mode embeds rendered pages using the PDF geometry. [Conversion behavior and limits](FORMATS.md)
