# Docker deployment

[简体中文](DOCKER.zh-CN.md)

## Build locally

From the repository root, use Docker with Buildx and Compose v2.24.4 or later for the merge overrides. The default deployment builds `godocs-local:lightweight` and listens on [127.0.0.1:9816](http://127.0.0.1:9816).

```sh
docker compose up -d --build --wait
docker compose logs --tail 100 godocs
```

For native CLI processing, build Full with `GODOCS_IMAGE_TARGET=full docker compose up -d --build --wait`. In PowerShell set `$env:GODOCS_IMAGE_TARGET = 'full'` first. Full adds LibreOffice, Pandoc, Poppler, Tesseract, CJK fonts and English and Simplified Chinese models. The Linux host kernel must support seccomp and Landlock ABI 3+ for CLI processing. Both GoDocs image targets build for linux/amd64 and linux/arm64.

## Configuration and existing images

Copy [the app environment example](../.env.example) to `.env` for local settings. `GODOCS_HOST_PORT` is the published port. `GODOCS_PORT` changes both the container's mapped port and the GoDocs listener. Set the port through Compose even if a mounted YAML file sets it. For custom YAML, copy [the template](../config/config.yaml), set `GODOCS_CONFIG_PATH` to the file and run:

```sh
docker compose -f compose.yaml -f compose.config.yaml up -d --build --wait
```

Compose mounts it read-only at `/app/config/config.yaml` and fails if the source path is absent. Keep `host: 0.0.0.0` and `data_dir: /app/data` for this deployment. If TLS terminates at GoDocs, mount readable certificate/key files separately and configure their container paths. The binary health probe follows the configured listener and verifies TLS against the configured certificate and its SAN. The base Compose file publishes TCP only. Explicitly map UDP on the same port to expose application HTTP/3, or terminate HTTP/3 at the proxy. [Configuration](CONFIGURATION.md)

For a published GoDocs image on Docker Hub, set `GODOCS_IMAGE` to its confirmed tag or digest, then start Compose. The default image name is `docker.io/<Docker Hub username>/godocs:<version>`.

```sh
docker compose -f compose.yaml -f compose.image.yaml up -d --wait
```

The image override removes the source build and pulls the selected image. If you use both overrides, supply both files after `compose.yaml`. Only Lightweight is eligible for release workflow publication. [Release guide](RELEASE.md)

## Office profile

Copy [.env.office.example](../.env.office.example) to `.env.office`; replace the blank secret with a strong, unique secret of at least 32 bytes. Supply both environment files if you keep common settings separately.

```sh
docker compose --env-file .env.office --profile office up -d --build --wait
```

The profile uses ONLYOFFICE Docs 10.0.0 on an internal network. Nginx publishes the browser endpoint at loopback port 9817 and starts after Docs is healthy. GoDocs reaches Docs at `http://onlyoffice`. Docs calls `http://godocs:9816`. If the ports or public endpoints change, update the relevant origins too and check image availability for the deployment architecture. Use trusted HTTPS proxies for remote access. [Editor integration](EDITORS.md)

## Upgrade, backup and restore

Keep the Compose project name stable to reuse the named volumes. The default app runs as UID 10001, with a read-only root, bounded tmpfs and CPU, memory and PID limits. Compose grants GoDocs 40 seconds to stop and rotates logs. Monitor the persistent volume separately or enforce a filesystem quota. [Logging](LOGGING.md)

Stop the workspace and Office services before taking a filesystem-consistent copy of the volumes. Preserve `godocs-data`, any `office-data` required by your deployment, deployment config and the secret separately. Back up the current build/tag and tested config before upgrading. For a restore, keep the services stopped, restore into the matching empty volumes with the original ownership, restore config and start. Check document downloads and history before admitting users. `docker compose down` preserves volumes, while `down -v` removes them. CI uses `down -v` only for its disposable project. [Troubleshooting](TROUBLESHOOTING.md)

## Offline processing

Lightweight and Full both include the browser builds of Pandoc and LibreOffice, OCR models and PDF assets. A client can convert without internet access when it can reach its GoDocs origin. Choose Full for background server jobs and additional CLI formats. The Office profile connects the independent editor service. [Formats and engines](FORMATS.md)
