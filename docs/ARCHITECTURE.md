# Architecture

[简体中文](ARCHITECTURE.zh-CN.md)

GoDocs follows the GoThrough architecture reviewed at [commit d6344dc](https://github.com/MARETU01/gothrough/tree/d6344dcfb4646dafd86c237ac5adb2f525f6bd4c). The projects share Go and Gin, React and Vite, YAML plus environment settings, an application-level upload queue, revision checks, platform storage locking and build-tagged SPA embedding.

| Path | Responsibility |
| --- | --- |
| `cmd/`, `internal/config/` | Startup, TLS and optional QUIC, validated configuration and shutdown |
| `internal/router/`, `internal/handler/` | Gin routes, access gate, same-origin admission, streaming and transport errors |
| `internal/model/`, `internal/format/` | Wire types, file-type admission and blank documents |
| `internal/storage/`, `internal/service/` | Confined file access, document index, versions and task scheduling |
| `internal/engine/` | Conversion registry, PDF and external adapters, ONLYOFFICE provider |
| `internal/webassets/` | `embedweb` filesystem |
| `frontend/src/` | Routes, views, editor modules, localization, API client and upload/task state |
| `testdata/`, `scripts/`, `.github/` | Synthetic documents, build/smoke commands and workflows |

Startup validates configuration and certificates before preparing storage. The process holds an exclusive OS lock on the data directory. Document bytes live in `versions/` as immutable blobs. The version and SHA-256 are assigned during staging. A replacement of `documents/catalog.json` publishes document metadata, the active version and its history together. Mutations use one coordinator. Restoring a revision creates a current revision with a conditional check. Startup checks catalog references and sizes, then removes orphaned blobs and interrupted staging files.

A conversion holds hard links to its exact input revisions under `jobs/<id>/`, so later edits or deletion leave queued work readable. Its JSON record stores options and status. PDF passwords stay in memory. A fixed pool runs tasks under per-task contexts. Output is validated before a result is published in `results/`. Interrupted work is exposed for retry. Queued work with persisted parameters can resume and expired jobs and pins are removed. Job events carry status and stages through SSE with current-state replay. The frontend also polls when streams disconnect.

The browser keeps the upload queue above its routes. Text editing uses ETags and local draft recovery. The iframe-based Office engine receives a signed editor configuration and publishes versions through a signed callback. PDF rendering and Markdown/Office editors load on demand. The standard Compose stack starts GoDocs and official ONLYOFFICE Docs together. GoDocs exposes one browser endpoint and forwards a limited set of Office routes to the internal container. A separate narrow listener handles signed source and callback requests. An atomically initialized key on a persistent volume is shared read-only with Docs. Format capabilities and current engine health are described independently.

## Recovery and engine selection

Persisted queued jobs can resume with their original input pins and options. Interrupted jobs or jobs requiring lost in-memory credentials need retry or resubmission. The capability registry combines built-in operations with configured or discovered CLI adapters. Each external job uses a private working directory, bounded context and minimal environment. Linux adds Landlock and seccomp. GoDocs inspects the output before publication. [Formats](FORMATS.md)

## Hybrid processing

Each operation exposes provider descriptors alongside the original server capability. The frontend checks browser APIs and locally served resources, then selects an available provider under the user’s preference. Provider choices never route a browser engine into a Go task. Browser work runs in an application-level single active queue, streams immutable revision downloads by ID and produces local object URLs, which expire during the session. [Architecture decision](adr/0003-browser-processing.md)

The default build embeds Pandoc's WASI module and LibreOffice's cooperative WebAssembly runtime. Pandoc runs in a worker. LibreOffice uses a short-lived same-origin headless frame with resource-specific security headers.

PDF to Word uses PDF.js viewport coordinates, text items, font objects, tagged structure and drawing operators to build positioned spans and graphic regions. Tesseract TSV contributes word boxes for scanned areas. A cancellable layout worker groups spans by baseline, recovers word boundaries, splits column lanes and table cells, and writes editable paragraphs and OOXML relationships. The writer positions Word line boxes using the source baselines and can place page breaks inside recognized paragraph continuations. The appearance mode uses the same page geometry and embeds one raster per page. [Formats](FORMATS.md)
