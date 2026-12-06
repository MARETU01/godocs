# Troubleshooting

English | [简体中文](TROUBLESHOOTING.zh-CN.md)

[Documentation index](README.md) · [Project README](../README.md)

## Common Symptoms

| Symptom | Check |
| --- | --- |
| API health responds and the UI returns 404 | Build with `embedweb` after preparing assets, or use the Vite dev server. |
| An engine is unavailable | Verify the executable with `--version`, configure its path and restart. On Linux verify Landlock ABI and seccomp. |
| Workspace lock is held | Stop the other instance or configure a separate data directory. Keep the lock file in place. |
| Login fails through HTTPS proxy | Match the externally visible scheme and host in `GODOCS_PUBLIC_ORIGIN`. |
| Office appears unavailable | Open the site on localhost or HTTPS. Check that the editor page and its assets return COOP and COEP and that the browser supports shared WebAssembly memory. |
| Editor opens but save fails | If the revision has changed, download the unsaved copy before reopening. For other failures, check the upload limit and browser network response. |
| PDF-to-Word finds no text | Use PDF-to-Word OCR or the dedicated OCR tool in a supported browser. Server scan conversion requires configured Poppler and Tesseract. |
| CJK glyphs are missing | Browser Office editing and browser PPTX export use the bundled CJK fallback font. For a custom CLI engine, install the required fonts and OCR models in that engine's runtime environment. |
| PDF has a password | Use the known-password unlock tool before previewing the resulting file. |
| Upload folder appears partly populated | Uploads are independent requests. Check the upload queue for failed items and retry them. |

## Container Diagnostics

Start with `docker compose ps` and `docker compose logs --tail 100 godocs`. Match `GODOCS_PORT` to the container mapping. For direct TLS confirm the SAN and readable files. Verify the config mount and confirm your proxy preserves Host and the editor isolation headers. [Docker](DOCKER.md) · [Logging](LOGGING.md)

## Device Processing

If Settings reports a missing resource, check the same-origin `/assets/` HEAD responses and WASM MIME type, and confirm the reverse proxy serves the current binary’s assets. Device jobs set limits on size, pages and pixels. Split a large file or select an available server provider. Refreshing or closing the tab interrupts the job. Retry while the exact revision remains in the workspace, and download the result before the local URL expires.
