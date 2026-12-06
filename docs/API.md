# HTTP API

English | [简体中文](API.zh-CN.md)

[Documentation index](README.md) · [Project README](../README.md)

Business routes use `/api/v1`. JSON errors carry `code`, `message`, and `requestId`. Regular responses include `X-Request-ID`. With the site password enabled, sign in first and retain the HTTP-only session cookie. Browser mutations enforce same-origin checks. Collection routes accept `offset` and `limit` (1–100).

## Endpoints

| Method and path | Input or result |
| --- | --- |
| `GET /health`, `GET /auth` | Liveness, password requirement and session state |
| `POST /auth/login`, `POST /auth/logout` | `{"password":"…"}` for sign-in |
| `GET /capabilities`, `GET /settings` | Format capabilities, live engine status, operations, OCR languages, limits and public runtime settings |
| `GET /documents` | `folder`, `q`, `format`, `sort`, `recent`, `recursive`, `offset`, `limit`. Returns `{items,total}`. |
| `POST /documents` | `{name,folder,kind}` where kind is `file` or `folder`. Returns 201. With `kind: "folder"` and `parents: true`, ensure the directory and its parents exist and return 204. |
| `POST /uploads?name=…&folder=…&parents=true` | Raw file body. Parent creation is optional. Returns 201. |
| `GET /documents/:id` | Metadata and current version |
| `PATCH /documents/:id`, `POST /documents/:id/copy` | `{name,folder}`. Copy creates fresh document IDs and one initial version per copied file, including descendants of a copied folder. |
| `DELETE /documents/:id` | Delete a file or an empty folder. Pass `recursive=true` to delete a folder, its descendants and their version references together. |
| `POST /documents/:id/opened` | Track recent documents |
| `GET /documents/:id/content`, `PUT /documents/:id/content` | UTF-8 text and ETag. PUT accepts `text/plain` for Markdown, TXT and CSV, and requires `If-Match`. CSV writes are checked for valid quoting. |
| `GET /documents/:id/preview`, `GET /documents/:id/download` | Inline safe preview or attachment. Supports Range and ETags. |
| `GET /documents/:id/versions` | Version history, newest first |
| `GET /documents/:id/versions/:version/download` | Historical attachment |
| `POST /documents/:id/versions/:version/restore` | Publish historical bytes using current `If-Match` |
| `PUT /documents/:id/office` | Raw DOCX, XLSX or PPTX bytes matching the document's MIME type. Requires `If-Match` and returns the updated document with its new ETag. |
| `POST /conversions`, `POST /pdf`, `POST /ocr` | `{operation,documents,...options}`, where documents is an ordered ID array. Returns 202. |
| `GET /tasks`, `GET /tasks/:id` | Paged task history or one task snapshot |
| `GET /tasks/:id/events` | SSE `task` events holding current snapshots. Reconnect to receive current state. |
| `GET /tasks/:id/result` | Download validated result (Range supported) |
| `POST /tasks/:id/cancel`, `POST /tasks/:id/retry` | Cancel or retry pinned input. Retry accepts `{}` or `{password}` for password tasks. |

## Versions and Conditional Writes

Document identity remains stable after a move. `If-Match` must contain the quoted version ID returned by the API. Missing versions return 428, invalid values return 400, and a stale distinct write returns 409. Repeating the same published content without intervening changes returns the current version. Deleting a non-empty folder requires `recursive=true`.

## Conversions and Tasks

Operations enumerate supported fields in `GET /capabilities`. Available options include `filename`, `pages`, `rotation`, `dpi`, `language`, `text`, and `password` where relevant. For image conversion specify one page or a contiguous range. For other page operations specify a comma-separated list of page numbers and ranges. Upload and result bodies are streamed.

Task states include `queued`, `running`, `succeeded`, `failed`, `cancelled`, and `interrupted`. An SSE connection ends on a terminal state or an idle connection deadline. On reconnect the server sends the latest snapshot. The HTTP task resource is the polling fallback. The queue exposes stages when percentages cannot be obtained.

Use the response’s `X-Request-ID` to correlate failures with the route template in debug logs. A successful `/api/v1/health` response verifies readiness. Run upload, save, download and conversion smoke checks separately. [Logging](LOGGING.md)

## Processing Providers

The operation’s top-level `available` and `engine` still describe its server converter. Each `providers` item carries `id`, `executionTarget`, engine and status plus optional versions, constraints and alternate options. `editorProvider` describes the bundled ZetaOffice editor for DOCX, XLSX and PPTX. Browser descriptors report `available:false` and `browserCheck` until the frontend checks its environment. Server task submissions may include `providerId` for the selected server converter. Browser IDs are rejected by the server registry.

The default build includes `pandoc-wasm` and `libreoffice-wasm` with `builtin: true` and `executionTarget: "browser-wasm"` in their supported operations. The frontend checks the embedded assets and the browser's WebAssembly features before enabling conversions with either provider.

For `pdf-docx`, the browser `pdfjs-ocr` provider advertises `pdfWordMode` alongside `pages` and `language`. The device request accepts `layout` (default), `image` or `text`. The server conversion route rejects this browser-only option. [Formats](FORMATS.md)

Device jobs read the authenticated historical download route and check its version ETag. The browser checks SHA-256 where SubtleCrypto is available. Browser outputs are downloadable in the device task list. GoDocs has no browser result-submission route. Use the existing validated upload path to keep a local result in the workspace.
