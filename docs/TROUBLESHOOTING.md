# Troubleshooting

[简体中文](TROUBLESHOOTING.zh-CN.md)

| Symptom | Check |
| --- | --- |
| API health responds and the UI returns 404 | Build with `embedweb` after preparing assets, or use the Vite dev server. |
| An engine is unavailable | Verify the executable with `--version`, configure its path and restart. On Linux verify Landlock ABI and seccomp. |
| Workspace lock is held | Stop the other instance or configure a separate data directory. Keep the lock file in place. |
| Login fails through HTTPS proxy | Match the externally visible scheme and host in `GODOCS_PUBLIC_ORIGIN`. |
| Office appears unavailable | Resolve the internal engine origin from GoDocs and test `/healthcheck`. |
| Editor opens but save fails | Check the three origins, the proxy WebSocket handling, Docs’ access to the callback and the shared outbox JWT secret. Inspect callbacks by request ID without printing tokens. |
| PDF-to-Word finds no text | Configure Tesseract and Poppler rendering for a scan or run the dedicated OCR tool. |
| CJK glyphs are missing | The default image includes CJK fonts. If using a custom engine, install the necessary fonts and the selected OCR language model on the conversion host. |
| PDF has a password | Use the known-password unlock tool before previewing the resulting file. |
| Upload folder appears partly populated | Uploads are independent requests. Check the upload queue for failed items and retry them. |

## Container diagnostics

Start with `docker compose ps` and `docker compose logs --tail 100 godocs`. Match `GODOCS_PORT` to the container mapping. For direct TLS confirm the SAN and readable files. Verify the config mount source and the protected shared key volume. If Docs refuses a connection behind TLS, confirm the proxy preserves Host and forwards WebSocket upgrades. [Docker](DOCKER.md) · [Logging](LOGGING.md)

## Device processing

If Settings reports a missing resource, check the same-origin `/assets/` HEAD responses and WASM MIME type, and confirm the reverse proxy serves the current binary’s assets. Device jobs set limits on size, pages and pixels. Split a large file or select an available server provider. Refreshing or closing the tab interrupts the job. Retry while the exact revision remains in the workspace, and download the result before the local URL expires.
