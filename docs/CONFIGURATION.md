# Configuration

[简体中文](CONFIGURATION.zh-CN.md)

The order is built-in defaults, YAML, then `GODOCS_*` environment variables. GoDocs loads `config/config.yaml` from the working directory if it exists. `-config /path/to/settings.yaml` selects a different required file. Restart the process for YAML changes and recreate the affected Compose services for environment or mount changes. Settings shows the internal port, resource limits and authentication state without secrets or internal origins.

| YAML | Environment suffix after `GODOCS_` | Default or range |
| --- | --- | --- |
| `host`, `port` | `HOST`, `PORT` | `127.0.0.1`, `9816` |
| `data_dir`, `log_level` | `DATA_DIR`, `LOG_LEVEL` | `data`, `info` |
| `max_upload_mib` | `MAX_UPLOAD_MIB` | 64, range 1–256 |
| `workers`, `queue_size` | `WORKERS`, `QUEUE_SIZE` | 2 and 50, ranges 1–8 and 1–200 |
| `task_timeout_seconds`, `result_hours` | `TASK_TIMEOUT_SECONDS`, `RESULT_HOURS` | 180 seconds and 48 hours |
| `keep_versions` | `KEEP_VERSIONS` | 30 per document, range 2–500 |
| `password` | `PASSWORD` | Off by default. Set a strong site password for shared deployments. |
| `public_origin` | `PUBLIC_ORIGIN` | Full browser origin without a path. Set it for reverse-proxied HTTPS. |
| `trusted_proxies` | `TRUSTED_PROXIES` | Empty by default. A comma-separated list of directly connected trusted IP addresses or CIDRs. |
| `tls_cert`, `tls_key`, `http3` | `TLS_CERT`, `TLS_KEY`, `HTTP3` | Pair of PEM paths. HTTP/3 also binds the same UDP port. |
| `open_browser` | `OPEN_BROWSER` | False. Applies to embedded builds. |
| `auto_engines` | `AUTO_ENGINES` | False for a native developer build and enabled in the image template. Discovers unconfigured CLI engines on `PATH`. |
| `libreoffice`, `pandoc` | `LIBREOFFICE`, `PANDOC` | Executable name or absolute path |
| `pdftotext`, `pdftoppm`, `tesseract` | `PDFTOTEXT`, `PDFTOPPM`, `TESSERACT` | Executable name or absolute path |
| `ocr_languages` | `OCR_LANGUAGES` | `eng` for the native developer executable and `eng+chi_sim` in the image. Separate language codes with `+`. |
| `office_timeout_seconds` | `OFFICE_TIMEOUT_SECONDS` | 40 seconds for Office callback result downloads, range 5–180. |
| `onlyoffice_secret_file`, `onlyoffice_secret` | `ONLYOFFICE_SECRET_FILE`, `ONLYOFFICE_SECRET` | Optional protected secret file or legacy secret. Supply one source. The managed stack imports it on first start and checks continuity on later starts. |
| `onlyoffice_internal_url`, `onlyoffice_callback_base` | `ONLYOFFICE_INTERNAL_URL`, `ONLYOFFICE_CALLBACK_BASE` | Managed defaults use the internal Compose service names. Changes involve the corresponding Office egress restriction. |
| `onlyoffice_url` | `ONLYOFFICE_URL` | Browser-facing origin for an externally configured unmanaged Office provider. |

The file system must support hard links and exclusive locking. Temporary files live under `data/temp` so result publication stays on the same volume. Additional limits include 4 MiB text editing, 16 sources per job and 256 MiB per job output or combined input. Install fonts in the engine environment for CJK PDF export. Set `TESSDATA_PREFIX` to an absolute, trusted model directory if Tesseract needs it.

On Linux, CLI processing requires amd64 or arm64 with Landlock ABI 3 or newer and seccomp. Windows uses configured executable paths, including `soffice.com` for a console conversion runner, and applies Job Object process and memory limits. Native Windows and macOS execution relies on the deployment for filesystem and network isolation.

## Deployment precedence

Compose uses `GODOCS_BIND_ADDRESS` (127.0.0.1) and `GODOCS_HOST_PORT` (9816) for host publishing. `GODOCS_HOST` (0.0.0.0) and `GODOCS_PORT` (9816) configure the container listener and take precedence over mounted YAML. `GODOCS_DATA_MOUNT` maps persistent storage to `/app/data`. `TZ` defaults to `UTC`. The image supplies default resource limits and rotates container logs at 10 MiB with three files. Keep `auto_engines: true` and `ocr_languages: eng+chi_sim` in a mounted template if you use the bundled CLI engines. [Docker](DOCKER.md) · [Logging](LOGGING.md)

The stack owns the internal callback listener, key path and proxy prefix. A managed secret file uses mode `0600` and must contain 32–1024 printable ASCII bytes without whitespace, quotes used by shell substitution or backslashes. Reference a mounted secret path or import the old key through the environment during migration. For HTTP behind a TLS-terminating proxy, configure `public_origin` or a narrow trusted proxy list. The security settings continue to apply when Office is down.

## Browser engines

Device processing needs no additional application YAML. Engine preference is stored in the browser and can be overridden per conversion. Pandoc and LibreOffice WebAssembly are included in the image and embedded developer builds. The two bundled OCR models are independent of the server’s `OCR_LANGUAGES` and `TESSDATA_PREFIX`. [Formats](FORMATS.md)
