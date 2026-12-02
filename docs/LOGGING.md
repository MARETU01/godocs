# Logging

[简体中文](LOGGING.zh-CN.md)

GoDocs writes structured JSON to stderr. Set `log_level` or `GODOCS_LOG_LEVEL` to `debug`, `info`, `warn` or `error`. The default is `info`. `debug` records method, route template, status, duration and request ID. Match the response `X-Request-ID` to `request_id` when reporting an API error. Startup and lifecycle events are useful when debugging an unhealthy container.

In Compose, use `docker compose logs --tail 100 godocs`. The services use Docker's `json-file` driver with three files of at most 10 MiB per container. The bundled Office proxy disables access logs and only emits critical Nginx errors. Review custom proxy logging and collection rules to avoid recording signed paths or query strings. Keep document content, passwords, cookies, JWTs, signed URLs, personal information and raw engine output out of public logs, traces and issue reports. [Security and privacy](SECURITY.md)
