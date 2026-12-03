# Security and privacy / 安全与隐私

[简体中文](SECURITY.zh-CN.md) · [Logging and redaction](LOGGING.md)

The default Compose deployment publishes one loopback port. GoDocs proxies a limited set of browser routes to the official Docs container, rejects unknown browser hostnames and only trusts forwarding headers from configured peers. Office source and callback routes are served by an unpublished listener and require scoped signatures. The pinned Docs service can make outbound requests to the GoDocs file and callback prefixes, with private-network allowances otherwise disabled. The shared signing key lives in a protected volume and is mounted read-only for Docs. [Deployment](DOCKER.md) · [Editor integration](EDITORS.md)

GoDocs targets one trusted workspace. A configured site password shares access to all documents and results within that workspace. Public multi-tenant hosting requires an identity and isolation design beyond the current workspace model. Use TLS and a strong password when exposing the service beyond loopback. Configure the real public origin when using an HTTPS reverse proxy.

GoDocs 面向一个可信工作区。站点密码授予整个工作区权限。公网多租户部署需要额外的身份与隔离设计。跨主机访问应配置 TLS、强密码及实际浏览器源。

- The data volume is private to the GoDocs service user. It holds document bytes, versions, metadata, job inputs and results. Use `os.Root` confinement and a filesystem supporting hard links. Back up data while stopped. File content and secrets stay out of application logs.
- Upload admission checks type signatures, image dimensions, archive entry paths, expansion limits, OOXML parts, macro-bearing members, unsafe external relationships and XML directives. Active HTML is served as text preview and converted through an allowlist. PDF preview uses PDF.js rendering and a text layer.
- HTTP cookies are `HttpOnly` and `SameSite=Strict`, and are Secure on TLS. Authenticated APIs cover downloads and task results. ONLYOFFICE file and callback endpoints use scoped tokens and outbound JWT validation.
- GoDocs supplies no default cloud conversion, telemetry or analytics. Linux CLI processes use a separate workspace, a restricted environment, Landlock, seccomp, time and process limits. Use an isolated host or container when enabling local CLI engines for untrusted files. Native Windows/macOS CLI execution depends on host isolation for filesystem and network restrictions.
- Keep the process and engine images updated. Configure external volume quotas and monitor disk availability. Document format checks and parser limits reduce exposure to malformed documents. Format validation has separate policies for legacy binary files, XML packages and PDF parsing.
- A browser draft can contain unpublished text on the device that created it. Do not rely on a shared workstation to retain private draft text.

Office Docs receives the document for the duration of the editing session and may keep its own engine cache. Its disk, service network, reverse proxy logs, and upstream security updates are part of the operator’s trust boundary.

## Browser processing boundaries

Embedded workers receive a same-origin script, worker and connection policy with `wasm-unsafe-eval` for WebAssembly. Pandoc uses a WASI virtual file map, fixed options and HTML allowlisting. LibreOffice runs a fixed headless PDF export in a same-origin frame with its own CSP, a temporary file system and a restrictive macro policy. OCR models, PDF decoders and both browser converters load from GoDocs. Browser tasks read authenticated immutable versions and keep results in the client. The normal upload gate applies if users upload results for storage.

Local jobs limit inputs, text, archive contents, raster dimensions, pages, total output and execution time. Cancellation terminates compute workers or removes the LibreOffice frame. A synchronous LibreOffice call can delay cancellation until the browser UI thread becomes available. Browser canvas and native decoders have no hard per-job memory quota. Device history is stored in the tab session. An orderly tab close may leave a bounded interruption record without document identifiers or results.
