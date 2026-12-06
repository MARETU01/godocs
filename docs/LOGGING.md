# Logging

English | [简体中文](LOGGING.zh-CN.md)

[Documentation index](README.md) · [Project README](../README.md)

## Configuration

GoDocs writes structured runtime logs to stderr with Go's JSON handler. Early startup failures may appear as plain text before the runtime logger is available. Configure `logging.level` or `GODOCS_LOG_LEVEL`. Accepted levels are `debug`, `info`, `warn`, and `error`. The default is `info`. Fixing startup configuration requires restarting the process.

At debug level, request records include `method`, `route`, `status`, `duration`, and `request_id`. The route is a pattern such as `/api/v1/documents/:id`. Request failure logs include the error type and request ID. Startup logs report the listening address, embedded frontend status, and HTTP/3 status. A browser launcher failure is a warning and leaves the server running.

## Troubleshooting

1. Record the response status, public error code, and `X-Request-ID` for a failing API request.
2. Find that value in `request_id` for the same instance. Enable debug temporarily if you need the request record.
3. For a startup failure, inspect the configuration, listener, certificates, or storage lock before looking for a request ID. For browser-engine failures, use the in-app engine status and browser network panel.
4. Before sharing logs or traces, remove document content, private paths and URLs, passwords, cookies, JWTs, and signed values. Use synthetic documents in public reports. Raw engine output can include filenames and document text.

See [Troubleshooting](TROUBLESHOOTING.md) for common symptoms and [Security](SECURITY.md) for the browser and server data boundaries.

## Docker and Direct Execution

```sh
docker compose logs -f --tail 100 godocs
docker logs -f --tail 100 godocs
```

Use the first command in the Compose project or the second for a container named `godocs` started with `docker run`. Compose uses Docker's `json-file` driver with three files of at most 10 MiB per container. On a standalone deployment, configure retention in the service supervisor or log collector. Restrict access to any captured stderr or browser traces.
