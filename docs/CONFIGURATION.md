# Server and Data Directory Configuration

English | [简体中文](CONFIGURATION.zh-CN.md)

[Documentation index](README.md) · [Project README](../README.md)

The standalone executable listens at <http://127.0.0.1:9816> by default. Docker listens inside the container and Compose publishes the port on host loopback. [Docker deployment](DOCKER.md)

## LAN and Internet Access

To accept LAN traffic, bind the executable to a LAN address with `server.host`, or change the host mapping in Compose with `GODOCS_BIND_ADDRESS`. Set a strong workspace password. Serve remote traffic over HTTPS. Set `server.public_origin` to the externally visible browser origin, including a non-default port if needed and omitting paths or credentials. [HTTPS setup](DOCKER.md#use-https) · [Security](SECURITY.md)

## Opening the Browser on Startup

Embedded builds can open the default browser after the listener accepts connections. The launcher uses `server.public_origin` when configured. Otherwise it uses the listener's scheme, host, and port, replacing a wildcard host with a loopback address. Linux requires a usable desktop environment such as X11 or Wayland. The Docker image turns launch off through `GODOCS_OPEN_BROWSER=false`.

Set `server.open_browser` to `false` to disable automatic launch. Use `-open` or `-open=false` to override YAML and `GODOCS_OPEN_BROWSER` for one run.

## Access Password

Set `auth.password` or `GODOCS_PASSWORD` to require sign-in for the workspace. Sessions are held in memory and users sign in again after restart. Unlocked users share access to documents and processing results. Keep proxy headers and cookies protected in transit with HTTPS.

For a deployment relying on forwarded headers, list only directly connected proxy IPs or CIDRs under `auth.trusted_proxies`. Use one YAML list item per address or CIDR. The proxy must overwrite incoming forwarded host and scheme headers. [Origin and cookies](SECURITY.md)

## Configuration File

GoDocs reads [`config/config.yaml`](../config/config.yaml) from the current working directory. If the default file is absent, it uses built-in defaults. Use `-config /path/to/settings.yaml` to select another required file. Unknown fields and malformed YAML are rejected. The process reads environment variables from its own environment. Compose can separately read `.env` for interpolation.

Field precedence is **environment variables > YAML > built-in defaults**. The grouped YAML keys take precedence over equivalent flat keys when both are specified. For example, `server.open_browser` takes precedence over top-level `open_browser`. Relative data and TLS paths are resolved from the process working directory. Restart GoDocs after a YAML or environment change and recreate Compose containers after changing their mounts or environment.

## Data Directory

`storage.data_dir` defaults to `data`. In the image the working directory is `/app` and Compose mounts the data volume at `/app/data`. Keep the entire data root on one filesystem with hard-link and exclusive-lock support. It contains `.lock`, the catalog under `documents/`, immutable blobs in `versions/`, task records and pinned inputs in `jobs/`, task results in `results/`, and temporary files in `temp/`.

Stop GoDocs before backing up or moving the data directory. Keep the lock file in place while the service is running. A second GoDocs process against the same data directory fails at the storage lock. [Backup, upgrade, and restore](DOCKER.md#backup-upgrade-and-restore)

## Environment Variables

Prefix each suffix below with `GODOCS_`. The same setting can be supplied through its YAML key.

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

Compose's host binding, published port, storage mount, and resource variables are listed in the [Docker guide](DOCKER.md#configure-ports-storage-and-resources). Log messages and container log retention are described in [Logging](LOGGING.md).

## Startup Examples

Run from the directory that contains the executable. This POSIX-shell example selects a config file outside the default location and overrides the port.

```sh
GODOCS_PORT=9820 ./godocs -config ./config/local.yaml -open=false
```

PowerShell equivalent:

```powershell
$env:GODOCS_PORT = '9820'
.\godocs.exe -config ./config/local.yaml -open=false
```

## HTTPS and HTTP/3

Provide both `server.tls.cert_file` and `server.tls.key_file` as PEM files readable by the process. Enable `server.http3.enabled` to use HTTP/3 on the same configured port over UDP. Direct HTTP/3 needs both TCP and UDP access, including firewall and Docker mappings. Behind a TLS-terminating proxy, configure HTTPS and any HTTP/3 listeners at the proxy. [Docker HTTPS setup](DOCKER.md#use-https)

## Processing Engines

`engines.auto_discover` allows GoDocs to look for unconfigured CLI engines on `PATH`. Set an executable name or absolute path to use an explicit runner. Linux CLI processing requires amd64 or arm64, Landlock ABI 3 or later, and seccomp. Windows can use `soffice.com` and applies Job Object process and memory limits. Windows and macOS rely on the deployment for filesystem and network isolation. Install fonts in the conversion environment for CJK export. Set `TESSDATA_PREFIX` to an absolute trusted model directory if the server Tesseract needs it.

Browser engines use bundled assets and need no additional YAML. **Settings** stores the theme, interface language, and default conversion provider preference in the current browser. Expand **Engine status** to see availability and known versions. A conversion can override the preferred provider. Bundled OCR models are independent of `GODOCS_OCR_LANGUAGES` and `TESSDATA_PREFIX`. [Formats and processing limits](FORMATS.md)
