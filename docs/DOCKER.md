# Docker deployment

[简体中文](DOCKER.zh-CN.md)

## Lightweight

```sh
docker compose up -d --build --wait
docker compose logs godocs
```

The workspace is available at [127.0.0.1:9816](http://127.0.0.1:9816). The application runs as UID 10001. The named volume `godocs-data` contains all workspace files. Preserve the volume during upgrades and take backups while GoDocs is stopped. Plain `docker compose down` preserves volumes.

## Native format engines

On a Linux host with seccomp and Landlock ABI 3 or newer, build the full target. It adds Debian-packaged LibreOffice, Poppler, Tesseract, English and Simplified Chinese OCR models, CJK fonts and the upstream Pandoc 3.14 binary with embedded templates.

```sh
GODOCS_IMAGE_TARGET=full docker compose up -d --build --wait
```

In PowerShell, set `$env:GODOCS_IMAGE_TARGET = 'full'` first. The container limits processes, application memory, CPU and temporary data. The Linux converter wrapper permits writes in each job’s working directory and blocks Internet sockets. The data volume should live on a dedicated filesystem with an operator-managed disk quota.

## Office editor profile

Copy `.env.example` to `.env` and set a unique `GODOCS_ONLYOFFICE_SECRET` of at least 32 bytes. The example uses `full`, loopback binds and three local origins. To enable the office container and browser proxy, run:

```sh
docker compose --profile office up -d --build --wait
```

GoDocs connects to Docs on the internal `office` network. Nginx serves the browser-facing Office endpoint on loopback port 9817. The Docs container has no directly published port. For shared HTTPS deployments, use trusted TLS proxies, set the browser-facing origins explicitly and keep the Office service reachable only through the controlled proxy. This Compose profile targets the official Linux image. Check editor image availability for your architecture independently of GoDocs.

Use [Office integration](EDITORS.md) for the three origins, callback security and licensing. Use [configuration](CONFIGURATION.md) for local overrides.
