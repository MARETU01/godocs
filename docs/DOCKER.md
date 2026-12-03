# Docker deployment

[简体中文](DOCKER.zh-CN.md)

## Start GoDocs

Run from the repository root with Docker, Buildx and Compose v2.24.4 or later.

~~~sh
docker compose up -d --build --wait
~~~

Open [http://localhost:9816](http://localhost:9816). The first boot waits for the pinned official ONLYOFFICE Docs service to initialize. Browser assets, editing traffic and WebSockets go through `/office/` on the GoDocs port. The Office container joins an internal network. The app also contains LibreOffice, Pandoc, Poppler, Tesseract, CJK fonts and browser processing assets.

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

For a bind mount, set `GODOCS_DATA_MOUNT=/srv/godocs/data`. Prepare the directory for UID/GID 10001 with read, write and search permissions. A named volume initially uses the image directory permissions. Start with at least 6 GiB of memory available to Docker and 40 GB of disk for the stack and workspace. For regular use, allow 8 GiB or more and four CPU cores. These are planning estimates based on the [upstream Docs requirements](https://helpcenter.onlyoffice.com/docs/installation/community/docker/sys-reqs) and Compose limits. Resource limits can be changed with the memory and CPU variables in [.env.example](../.env.example). The official pinned Docs image includes linux/amd64 and linux/arm64. CLI sandboxing requires seccomp and Landlock ABI 3 or newer on the Docker host.

## Use HTTPS

Set the full browser origin and terminate TLS at a reverse proxy. Keep the container mapping on loopback if the proxy runs on the same host. For a containerized proxy, restrict what can reach the GoDocs listener. Example Caddy configuration on the Docker host:

~~~caddyfile
docs.example.net {
    reverse_proxy 127.0.0.1:9816
}
~~~

The proxy must preserve the browser Host and support WebSocket upgrades. A trusted proxy CIDR is optional if you configure the public origin. If you rely on forwarded host and scheme, configure only the directly connected proxy addresses and ensure the proxy overwrites the headers. Direct application TLS is available with mounted certificates. For direct HTTP/3, add a UDP mapping via a Compose override. [Configuration](CONFIGURATION.md) · [Security](SECURITY.md)

## Backup, upgrade and restore

Use the same Compose project name during upgrade to retain `godocs-data` and `office-data`. Run `docker compose ls` and `docker volume ls` to identify the current project and volumes. Close active editors and wait until GoDocs shows the new saved versions. Stop the stack before making a consistent backup of the app data, the protected `office-key` volume and the Docs volumes `office-data`, `office-runtime` and `office-database`. Back up config, mount definitions and external secrets separately. Protect backup files and their keys.

For instance, from a POSIX shell, back up a stopped named data volume by replacing the source name with the one from inspection and using a private backup directory.

~~~sh
docker run --rm --mount type=volume,src=godocs_godocs-data,dst=/data,readonly \
  --mount "type=bind,src=$PWD/backup,dst=/backup" alpine:3.22 \
  tar -czf /backup/godocs-data.tar.gz -C /data .
~~~

To restore, unpack each archive into its own empty volume while services are stopped, preserving ownership and permissions. Keep app data and its key from the same backup. Validate downloads, history and editor access before changing production traffic. For rollback, use the old Compose files and image tags with a pre-upgrade backup if the restored service expects an older data format. Use `docker compose down` without volume deletion during an upgrade.

### Migrate an existing deployment

1. Keep the project name and existing app volume or bind mount. The document catalog, IDs, versions, folders and tasks use their current paths.
2. Remove the old target selector, Office profile flag and second host port. Remove the old browser, internal and callback origins for a Compose-managed Office service. Keep port, password, TLS, upload, worker and storage settings that still apply. Consolidate the settings you need from the previous Office environment file.
3. If the old deployment used a JWT key, supply that key to GoDocs for the first managed start via `GODOCS_ONLYOFFICE_SECRET_FILE` or the existing `GODOCS_ONLYOFFICE_SECRET` variable. The managed service stores the existing value and uses it across recreation. Later starts can omit the supplied key. For an external Office operator keep the existing external origins and JWT sharing in that deployment's configuration.
4. Start the new stack and verify all services, then remove the obsolete Office proxy container with `docker compose up -d --wait --remove-orphans` after confirming the project name. Backups and named volumes stay separate from orphaned containers.

If a key file is damaged or permissions become too broad, restore the known-good key and its private permissions. To rotate intentionally, close active editors, stop both services, back up the present Office key, replace the shared file with a newly generated key owned by UID/GID 10001 and mode `0600`, update any external copy, then recreate both services. Existing session tokens expire or must be reopened after rotation. [Editor integration](EDITORS.md) · [Troubleshooting](TROUBLESHOOTING.md)
