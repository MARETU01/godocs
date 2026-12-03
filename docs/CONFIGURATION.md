# Configuration

[简体中文](CONFIGURATION.zh-CN.md)

GoDocs loads `config/config.yaml` in the current working directory. Built-in defaults apply when that file is absent. Set `-config /path/to/settings.yaml` to require another file. Environment variables override YAML, including empty string overrides. Run with the same working directory and data location after upgrades.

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
| `tls_cert`, `tls_key`, `http3` | `TLS_CERT`, `TLS_KEY`, `HTTP3` | Pair of PEM paths. HTTP/3 also binds the same UDP port. |
| `open_browser` | `OPEN_BROWSER` | False. Applies to embedded builds. |
| `auto_engines` | `AUTO_ENGINES` | False. When enabled, finds unconfigured CLI engines on `PATH`. |
| `libreoffice`, `pandoc` | `LIBREOFFICE`, `PANDOC` | Executable name or absolute path |
| `pdftotext`, `pdftoppm`, `tesseract` | `PDFTOTEXT`, `PDFTOPPM`, `TESSERACT` | Executable name or absolute path |
| `ocr_languages` | `OCR_LANGUAGES` | `eng`. Separate installed codes with `+` to offer a list. |
| `onlyoffice_url`, `onlyoffice_internal_url` | `ONLYOFFICE_URL`, `ONLYOFFICE_INTERNAL_URL` | Browser and server-facing engine origins |
| `onlyoffice_callback_base`, `onlyoffice_secret` | `ONLYOFFICE_CALLBACK_BASE`, `ONLYOFFICE_SECRET` | GoDocs origin reachable by Docs and a unique secret of at least 32 bytes |

The file system must support hard links and exclusive locking. Temporary files live under `data/temp` so result publication stays on the same volume. Additional limits include 4 MiB text editing, 16 sources per job and 256 MiB per job output or combined input. Install fonts in the engine environment for CJK PDF export. Set `TESSDATA_PREFIX` to an absolute, trusted model directory if Tesseract needs it.

On Linux, CLI processing requires amd64 or arm64 with Landlock ABI 3 or newer and seccomp. Windows uses configured executable paths, including `soffice.com` for a console conversion runner, and applies Job Object process and memory limits. Native Windows and macOS execution relies on the deployment for filesystem and network isolation.

## Deployment precedence

Start native archives from the unpacked directory. An explicit `-config` must exist. Compose interpolation selects images and port mappings, and only passed-through settings affect the app. Use the read-only YAML override for other settings. When TLS terminates at a reverse proxy, set `public_origin` to the browser-visible HTTPS origin and keep the upstream private. Direct HTTP/3 requires TLS and the same UDP and TCP port. [Docker](DOCKER.md) · [Logging](LOGGING.md)

## Browser engines

Device processing needs no additional application YAML. Engine preference is stored in the browser and can be overridden per conversion. Pandoc and LibreOffice WebAssembly are included in the standalone build and both container targets. The two bundled OCR models are independent of the server’s `OCR_LANGUAGES` and `TESSDATA_PREFIX`. [Formats](FORMATS.md)
