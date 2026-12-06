# Configuration

[简体中文](CONFIGURATION.zh-CN.md)

The order is built-in defaults, YAML, then `GODOCS_*` environment variables. GoDocs loads [`config/config.yaml`](../config/config.yaml) from the working directory if it exists. `-config /path/to/settings.yaml` selects a different required file. Relative data and TLS paths are resolved from the process working directory. Restart the process for YAML changes and recreate the affected Compose services for environment or mount changes.

The template groups settings under `server`, `auth`, `storage`, `tasks`, `logging` and `engines`. Existing flat YAML files continue to load. When both forms specify the same setting, the grouped value takes precedence. For example, `server.open_browser` takes precedence over a top-level `open_browser`.

The browser's **Settings** page saves the theme, interface language and default conversion engine preference on the current browser. Expand **Engine status** to check engine availability and versions when available.

| YAML | Environment suffix after `GODOCS_` | Default or range |
| --- | --- | --- |
| `server.host`, `server.port` | `HOST`, `PORT` | The executable defaults to `127.0.0.1:9816`. The image sets `GODOCS_HOST=0.0.0.0`. |
| `server.open_browser` | `OPEN_BROWSER` | True for embedded builds. The Docker image sets `GODOCS_OPEN_BROWSER=false`. |
| `server.public_origin` | `PUBLIC_ORIGIN` | Full browser origin without a path. Set it for reverse-proxied HTTPS. |
| `server.tls.cert_file`, `server.tls.key_file` | `TLS_CERT`, `TLS_KEY` | Supply both PEM paths to enable HTTPS. |
| `server.http3.enabled` | `HTTP3` | False. Requires TLS and listens on the same UDP port. |
| `auth.password` | `PASSWORD` | Off by default. Set a strong site password for shared deployments. |
| `auth.trusted_proxies` | `TRUSTED_PROXIES` | An empty YAML list (`[]`) by default. Use one directly connected trusted IP or CIDR per item. The environment variable accepts comma-separated values. |
| `storage.data_dir` | `DATA_DIR` | `data`. The container stores persistent data at `/app/data`. |
| `storage.max_upload_mib` | `MAX_UPLOAD_MIB` | 64, range 1–256 |
| `storage.keep_versions` | `KEEP_VERSIONS` | 30 per document, range 2–500 |
| `tasks.workers`, `tasks.queue_size` | `WORKERS`, `QUEUE_SIZE` | 2 and 50, ranges 1–8 and 1–200 |
| `tasks.task_timeout_seconds`, `tasks.result_hours` | `TASK_TIMEOUT_SECONDS`, `RESULT_HOURS` | 180 seconds and 48 hours |
| `logging.level` | `LOG_LEVEL` | `info` |
| `engines.auto_discover` | `AUTO_ENGINES` | False. Discovers unconfigured CLI engines on `PATH` when enabled. |
| `engines.libreoffice`, `engines.pandoc` | `LIBREOFFICE`, `PANDOC` | Executable name or absolute path |
| `engines.pdftotext`, `engines.pdftoppm`, `engines.tesseract` | `PDFTOTEXT`, `PDFTOPPM`, `TESSERACT` | Executable name or absolute path |
| `engines.ocr_languages` | `OCR_LANGUAGES` | `eng` for configured server OCR. Separate language codes with `+`. |

The file system must support hard links and exclusive locking. Temporary files live under `data/temp` so result publication stays on the same volume. Additional limits include 4 MiB text editing, 16 sources per job and 256 MiB per job output or combined input. Install fonts in the engine environment for CJK PDF export. Set `TESSDATA_PREFIX` to an absolute, trusted model directory if Tesseract needs it.

On Linux, CLI processing requires amd64 or arm64 with Landlock ABI 3 or newer and seccomp. Windows uses configured executable paths, including `soffice.com` for a console conversion runner, and applies Job Object process and memory limits. Native Windows and macOS execution relies on the deployment for filesystem and network isolation.

## Opening the browser on startup

The standalone executable opens the default browser once the HTTP or HTTPS listener is ready. It uses `server.public_origin` when set. Otherwise it uses the configured scheme, host and port, with a loopback address for a wildcard host. Linux opens the browser when an X11 or Wayland session is available.

Set `server.open_browser` to `false` to disable automatic launch. Use `-open` to enable the launch for one run or `-open=false` to disable it. Both override YAML and `GODOCS_OPEN_BROWSER`.

## Deployment precedence

Compose uses `GODOCS_BIND_ADDRESS` (127.0.0.1) and `GODOCS_HOST_PORT` (9816) for host publishing. `GODOCS_HOST` (0.0.0.0) and `GODOCS_PORT` (9816) configure the container listener and take precedence over mounted YAML. `GODOCS_DATA_MOUNT` maps persistent storage to `/app/data`. `TZ` defaults to `UTC`. Compose sets resource limits and rotates container logs at 10 MiB with three files. For CLI operations, extend the image with the required executables and configure their paths or enable discovery. [Docker](DOCKER.md) · [Logging](LOGGING.md)

The browser editor uses same-origin assets and the configured upload limit. For remote use, configure `server.public_origin` to match the HTTPS browser address, or configure the directly connected trusted proxies under `auth.trusted_proxies`. [Editor guide](EDITORS.md)

## Browser engines

Device processing needs no additional application YAML. Engine preference is stored in the browser and can be overridden per conversion. Pandoc and LibreOffice WebAssembly are included in the image and embedded developer builds. The two bundled OCR models are independent of the server’s `OCR_LANGUAGES` and `TESSDATA_PREFIX`. [Formats](FORMATS.md)
