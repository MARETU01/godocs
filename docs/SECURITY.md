# Security and Privacy

English | [简体中文](SECURITY.zh-CN.md)

[Documentation index](README.md) · [Project README](../README.md)

## Deployment and Access

The default Compose deployment publishes one loopback port. GoDocs rejects unknown browser hostnames and trusts forwarding headers from configured peers. The Office editor loads same-origin assets and requires a cross-origin isolated page. [Deployment](DOCKER.md) · [Office editing](EDITORS.md)

GoDocs targets one trusted workspace. A configured site password shares access to all documents and results within that workspace. Public multi-tenant hosting requires an identity and isolation design beyond the current workspace model. Use TLS and a strong password when exposing the service beyond loopback. Configure the real public origin when using an HTTPS reverse proxy.

## Storage and Format Admission

- The data volume is private to the GoDocs service user. It holds document bytes, versions, metadata, job inputs and results. Use `os.Root` confinement and a filesystem supporting hard links. Back up data while stopped. File content and secrets stay out of application logs.
- Upload admission checks type signatures, image dimensions, archive entry paths, expansion limits, OOXML parts, macro-bearing members, unsafe external relationships and XML directives. Active HTML is served as text preview and converted through an allowlist. PDF preview uses PDF.js rendering and a text layer.
- HTTP cookies are `HttpOnly` and `SameSite=Strict`, and are Secure on TLS. Authenticated APIs cover downloads and task results. Office saves check the browser origin and exact revision, then apply the upload format and size validation.
- GoDocs supplies no default cloud conversion, telemetry or analytics. Linux CLI processes use a separate workspace, a restricted environment, Landlock, seccomp, time and process limits. Use an isolated host or container when enabling local CLI engines for untrusted files. Native Windows/macOS CLI execution depends on host isolation for filesystem and network restrictions.
- Keep the process and engine images updated. Configure external volume quotas and monitor disk availability. Document format checks and parser limits reduce exposure to malformed documents. Format validation has separate policies for legacy binary files, XML packages and PDF parsing.
- Browser storage retains the workbench layout, open document names and folder identifiers. Local text drafts can contain unpublished content. Clear site data after using a shared workstation.

The editor uses a temporary WebAssembly filesystem, forbids document macro execution and automatic document updates, and allows network requests only to the GoDocs origin through CSP. Keep the browser and embedded engine up to date.

## Browser Processing Boundaries

Embedded workers receive a same-origin script, worker and connection policy with `wasm-unsafe-eval` for WebAssembly. Pandoc uses a WASI virtual file map, fixed options and HTML allowlisting. LibreOffice runs a fixed headless PDF export in a same-origin frame with its own CSP, a temporary file system and a restrictive macro policy. OCR models, PDF decoders and both browser converters load from GoDocs. Browser tasks read authenticated immutable versions and keep results in the client. The normal upload gate applies if users upload results for storage.

Local jobs limit inputs, text, archive contents, raster dimensions, pages, total output and execution time. Cancellation terminates compute workers or removes the LibreOffice frame. A synchronous LibreOffice call can delay cancellation until the browser UI thread becomes available. Browser canvas and native decoders have no hard per-job memory quota. Device history is stored in the tab session. An orderly tab close may leave a bounded interruption record without document identifiers or results.
