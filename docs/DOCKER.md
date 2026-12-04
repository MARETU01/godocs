# Docker deployment

[简体中文](DOCKER.zh-CN.md)

## Start GoDocs

Run from the repository root with Docker, Buildx and Compose v2.24.4 or later.

~~~sh
docker compose up -d --build --wait
~~~

Open [http://localhost:9816](http://localhost:9816). The GoDocs image packages the embedded executable and configuration template used by `make build`. The executable includes native Go tools, ZetaOffice editing, LibreOffice and Pandoc WebAssembly, and English and Simplified Chinese browser OCR. The Debian runtime supplies system certificates and time-zone data.

Operations that require CLI engines, such as legacy Office conversion or Markdown to PDF, require a custom image with those engines installed and configured. [Format matrix](FORMATS.md)

An unpacked GitHub Release Compose archive uses its versioned image and can be started with `docker compose up -d --wait`. From a repository checkout use the prebuilt override. Choose a version that includes this stack.

~~~sh
GODOCS_IMAGE=maretu01/godocs:vX.Y.Z docker compose -f compose.yaml -f compose.image.yaml up -d --wait
~~~

For PowerShell, set `$env:GODOCS_IMAGE = 'maretu01/godocs:vX.Y.Z'` before running Compose. Omitting the image in the override uses the Docker Hub stable alias.

## Configure ports, storage and resources

The default host binding is IPv4 loopback. For a different local port, or to publish on a specific LAN address, set these optional Compose variables in your environment or `.env`. The example expects the host to own the specified IP and assumes HTTPS terminates upstream for remote use.

~~~dotenv
GODOCS_BIND_ADDRESS=192.168.1.20
GODOCS_HOST_PORT=9826
GODOCS_PASSWORD=replace-with-a-unique-password
GODOCS_PUBLIC_ORIGIN=https://docs.example.net
~~~

Keep `GODOCS_PORT=9816` and `GODOCS_HOST=0.0.0.0` for the container listener unless internal routing requires a change. Use `::1` for a host with IPv6 loopback enabled. The YAML override accepts a mounted configuration file via `GODOCS_CONFIG_PATH`. Its Compose invocation is `docker compose -f compose.yaml -f compose.config.yaml up -d --build --wait`. The image and config overrides can be used together.

For a bind mount, set `GODOCS_DATA_MOUNT=/srv/godocs/data`. Prepare the directory for UID/GID 10001 with read, write and search permissions. A named volume initially uses the image directory permissions. The browser supplies the memory and CPU used for editing and browser conversions. Adjust container resource limits using the memory and CPU variables in [.env.example](../.env.example).

## Use HTTPS

Set the full browser origin and terminate TLS at a reverse proxy. Keep the container mapping on loopback if the proxy runs on the same host. For a containerized proxy, restrict what can reach the GoDocs listener. Example Caddy configuration on the Docker host:

~~~caddyfile
docs.example.net {
    reverse_proxy 127.0.0.1:9816
}
~~~

The proxy must preserve the browser Host and GoDocs' cross-origin isolation response headers on the office editor page and assets. A trusted proxy CIDR is optional if you configure the public origin. If you rely on forwarded host and scheme, configure only the directly connected proxy addresses and ensure the proxy overwrites the headers. Direct application TLS is available with mounted certificates. For direct HTTP/3, add a UDP mapping via a Compose override. [Configuration](CONFIGURATION.md) · [Security](SECURITY.md)

## Backup, upgrade and restore

Keep the same Compose project name and `godocs-data` volume or bind mount. Save active documents before closing editors. Stop the app to make a consistent backup of the data and keep a copy of any custom configuration and mounts.

For instance, from a POSIX shell, back up a stopped named data volume by replacing the source name with the one from inspection and using a private backup directory.

~~~sh
docker run --rm --mount type=volume,src=godocs_godocs-data,dst=/data,readonly \
  --mount "type=bind,src=$PWD/backup,dst=/backup" alpine:3.22 \
  tar -czf /backup/godocs-data.tar.gz -C /data .
~~~

To restore, unpack each archive into its own empty volume while services are stopped, preserving ownership and permissions. Validate downloads, history and editor access before changing production traffic. For rollback, use the old Compose files and image tags with a pre-upgrade backup if the restored service expects an older data format. Use `docker compose down` without volume deletion during an upgrade.

### Migrate an existing deployment

1. Keep the GoDocs project name and data mount so that document IDs, revisions, folders, and tasks keep their existing paths.
2. Remove legacy `onlyoffice_*` and `office_timeout_seconds` fields from mounted YAML and clear the old Office-related environment variables. GoDocs validates configuration keys on startup.
3. Start the updated GoDocs container and use `docker compose up -d --wait --remove-orphans` with the same project to remove retired containers. Compose keeps their named volumes for possible rollback. Verify the latest revisions and open each Office format. [Office editing](EDITORS.md)
