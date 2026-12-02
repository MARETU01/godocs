# Editor integration

[简体中文](EDITORS.zh-CN.md)

The local text editor checks the current ETag on save, reuses a matching result after a lost response, and retains interrupted drafts in browser storage. A stale draft can be downloaded and compared with the current document. Use the toolbar or Ctrl/Cmd+S to save.

ONLYOFFICE Docs runs as a separately deployed service. Set these three origins and a shared JWT secret.

| Setting | Purpose |
| --- | --- |
| `GODOCS_ONLYOFFICE_URL` | Browser-facing Docs origin used for the API script and editor |
| `GODOCS_ONLYOFFICE_INTERNAL_URL` | Fixed server-to-server Docs origin used for health and result fetch |
| `GODOCS_ONLYOFFICE_CALLBACK_BASE` | GoDocs origin reachable directly from Docs |
| `GODOCS_ONLYOFFICE_SECRET` | Shared secret for HS256 editor configuration and outbox JWT validation |

The document key maps to one edit session and its starting blob. File and callback capabilities have separate scopes and an eight-hour expiration. Configure Docs to sign outgoing callbacks using the agreed secret and `Authorization: Bearer` or the token body form. The callback compares the signed key, status, and URL to the request. Saved content is fetched from Docs’ allowed cache path over the fixed internal origin without redirects. Final and force-save callbacks can commit revisions, and duplicate receipts are checked per session. Conflicting and late callbacks are rejected. Always use the editor’s save command before leaving.

On a remote deployment, the same TLS scheme must be compatible with browser loading and frame origin policies. Docs must allow the specific address that hosts its GoDocs callback. The Compose profile enables private IP access on an isolated office network. Edition terms and the number of supported editor connections are upstream constraints. [ONLYOFFICE callback API](https://api.onlyoffice.com/docs/docs-api/usage-api/callback-handler) · [JWT header format](https://api.onlyoffice.com/docs/docs-api/additional-api/signature/request/token-in-header)

To repeat the live Word test, start the office profile in a disposable workspace without a site password. Install Playwright Chromium and Python 3, then run `GODOCS_E2E_BASE_URL=http://127.0.0.1:9816 npm --prefix frontend run test:e2e -- --project=chromium office.spec.ts --trace=off`. The test uploads, edits and downloads a synthetic DOCX.

Compose uses the separate `.env.office.example`. Set a unique shared secret of at least 32 bytes. The live integration job pins Docs 10.0.0 and uses a synthetic Word file. Check edition terms and image architecture availability independently. [Docker profile](DOCKER.md#office-profile) · [Licenses](LICENSES.md)
