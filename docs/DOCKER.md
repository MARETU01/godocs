# Docker Deployment

English | [简体中文](DOCKER.zh-CN.md)

[Documentation index](README.md) · [Project README](../README.md)

Use Docker Engine, Buildx for local builds, and Compose v2.24.4 or later. The image runs one GoDocs process with the same embedded frontend, Office editor, and browser engines as the standalone build.

## Use Compose

From the repository root, build the image and start the workspace.

```sh
docker compose up -d --build --wait
```

For a released version, extract the Compose archive and run `docker compose up -d --wait` from that directory. The archive supplies a version-pinned image. A source checkout can start a specific Docker Hub version with the image override.

```sh
GODOCS_IMAGE=maretu01/godocs:vX.Y.Z docker compose -f compose.yaml -f compose.image.yaml up -d --wait
```

Replace `vX.Y.Z` with the release tag. In PowerShell set `$env:GODOCS_IMAGE = 'maretu01/godocs:vX.Y.Z'` before running Compose. With the image override and no tag override, Compose uses `maretu01/godocs:latest`.

Open <http://localhost:9816>. Run `docker compose ps` to inspect state and `docker compose logs --tail 100 godocs` to inspect startup. [Logging](LOGGING.md)

## Persistent Data

Compose mounts the `godocs-data` volume at `/app/data`. To use a bind mount, set `GODOCS_DATA_MOUNT=/srv/godocs/data` and grant UID/GID `10001:10001` read, write, and directory traversal access. A named volume takes its initial permissions from the image. Use the complete data root as a single mount. Versions, temporary files, and pinned job inputs require hard links on one filesystem. [Data directory](CONFIGURATION.md#data-directory)

## Configure Ports, Storage, and Resources

| Compose setting | Default | Purpose |
| --- | --- | --- |
| `GODOCS_BIND_ADDRESS` | `127.0.0.1` | IP address on the Docker host |
| `GODOCS_HOST_PORT` | `9816` | TCP port published on the host |
| `GODOCS_HOST`, `GODOCS_PORT` | `0.0.0.0`, `9816` | Listener in the container. Compose uses the same internal TCP port for port forwarding. |
| `GODOCS_DATA_MOUNT` | `godocs-data` | Bind mount or volume mapped to `/app/data` |
| `GODOCS_MEMORY_LIMIT`, `GODOCS_CPU_LIMIT` | `3g`, `2` | Container limits. Browser engines use client resources. |
| `TZ` | `UTC` | Container time zone |

Set overrides in your shell or `.env`. See [`.env.example`](../.env.example) for supported examples. Compose supplies the container host and port as environment variables, so they override YAML. To mount a different configuration set `GODOCS_CONFIG_PATH` to an existing local YAML file and run the following. The image and config overrides can be combined.

```sh
docker compose -f compose.yaml -f compose.config.yaml up -d --build --wait
```

### Use HTTPS

For a reverse proxy on the Docker host, keep the loopback mapping. Set `GODOCS_PUBLIC_ORIGIN=https://docs.example.net` and a strong `GODOCS_PASSWORD`. Example Caddy configuration on the host:

```caddyfile
docs.example.net {
    reverse_proxy 127.0.0.1:9816
}
```

Preserve the browser Host and isolation headers on the workbench and editor resources. For a containerized proxy, control access to the GoDocs listener on the internal network. If relying on forwarded host and scheme, only trust the directly connected proxies and configure them to overwrite incoming headers. [Security](SECURITY.md)

### Use Direct TLS and HTTP/3

For direct TLS, mount readable PEM files and set the certificate and key paths inside the container. With HTTP/3 enabled, add a UDP port mapping in a Compose override for the same internal port. Open TCP and UDP at the firewall where needed. [HTTPS and HTTP/3 settings](CONFIGURATION.md#https-and-http3)

## Build the Image

```sh
docker build -t godocs:local .
```

BuildKit prepares npm dependencies, browser assets, and the embedded Go executable in separate stages. The final Debian image includes CA certificates, time-zone data, and release notices. Extra CLI converters such as a server LibreOffice for legacy Office conversion require a custom image plus executable configuration. [Formats and engines](FORMATS.md)

## Start a Container

With a published image, replace `vX.Y.Z` with its version tag. Use `godocs:local` for the local build above.

```sh
docker run -d --name godocs --stop-timeout 40 -p 127.0.0.1:9816:9816 --mount type=volume,source=godocs-data,target=/app/data maretu01/godocs:vX.Y.Z
```

The image uses UID/GID `10001:10001` and runs `godocs -healthcheck` for container health. Use `docker logs --tail 100 godocs` for logs when using `docker run`. The Compose file adds a read-only root filesystem, capability drops, a temporary mount, resource limits, and log rotation.

## Multi-Architecture Builds

The Dockerfile cross-compiles Go for Buildx's target platform. To build a local arm64 image, run:

```sh
docker buildx build --platform linux/arm64 -t godocs:arm64 --load .
```

Running the target requires a compatible host or emulation. Published manifests and Docker Hub approval are described in [Release and verification](RELEASE.md).

## Backup, Upgrade, and Restore

Save active documents and stop the container before taking a consistent backup. Keep the same Compose project and data volume or bind mount when upgrading. Keep a private copy of custom configuration and mount settings. To back up a named volume from a POSIX shell, create the local `backup/` directory and replace the source below with the actual volume name.

```sh
docker run --rm --mount type=volume,src=godocs_godocs-data,dst=/data,readonly \
  --mount "type=bind,src=$PWD/backup,dst=/backup" alpine:3.22 \
  tar -czf /backup/godocs-data.tar.gz -C /data .
```

Restore a backup into an empty volume with services stopped and preserve ownership and permissions. Check downloads, revision history, and editor access before switching traffic. For rollback use the old image and Compose files with a pre-upgrade backup if necessary. Use `docker compose down` without volume deletion during upgrades.

### Migrate an Older Office Deployment

1. Keep the original GoDocs project name and data mount.
2. Remove retired `onlyoffice_*` and `office_timeout_seconds` YAML fields and old Office-related environment settings. The current embedded editor uses the same GoDocs endpoint.
3. Run `docker compose up -d --wait --remove-orphans` with the same project. Named volumes of removed containers remain available for rollback. Verify the existing revisions and open each Office format. [Office editing](EDITORS.md)
