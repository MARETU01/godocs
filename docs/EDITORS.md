# Editor integration

[简体中文](EDITORS.zh-CN.md)

A document click opens a read-only ONLYOFFICE viewer for DOCX, XLSX and PPTX. Choose **Edit** to start a writable session. PDF opens in PDF.js and offers the Office PDF editor separately. Markdown and plain text use CodeMirror. DOCX, XLSX, PPTX, Markdown and text can be created blank. [Format matrix](FORMATS.md)

The default stack starts Docs automatically and serves its browser routes through `/office/`. A signed edit session opens a specific GoDocs revision. The callback URL and the source file URL have separate scoped capabilities. The editor configuration has an expiring JWT. The internal listener accepts only the source and callback routes. Docs' outbound configuration authorizes their specific path prefixes. [ONLYOFFICE proxy guidance](https://helpcenter.onlyoffice.com/docs/configuration/community/docker/proxy) · [Callback API](https://api.onlyoffice.com/docs/docs-api/usage-api/callback-handler)

Use **Save** in the Office toolbar to request a force save. The editor can also send a final save when you leave. An editor-sync message indicates Docs has received changes. GoDocs shows a separate confirmation when its callback has validated the file and published a revision. The workspace's download serves the latest committed revision. If a save conflicts with another tab or with a restored version, the newer committed revision wins. Keep the editor open and download a copy from Office before retrying a conflict. Earlier revisions are available in history.

If Docs is unavailable, GoDocs attempts a read-only PDF preview when a LibreOffice provider is available. You can retry the Office editor from the same page. Preview conversion uses a separate result and preserves the source. Text, PDF.js and unrelated conversion tools keep their own availability.

## Run the live save tests

Use a disposable default Compose project without a site password and install Playwright Chromium. The tests upload synthetic Word, spreadsheet and slide files, open them read-only, edit and download them, then inspect the OOXML and reopen the latest revision.

~~~sh
GODOCS_E2E_BASE_URL=http://localhost:9816 npm --prefix frontend run test:e2e -- --project=chromium office.spec.ts --trace=off
~~~

An advanced integration can use an external Docs operator. Configure its browser origin, server origin and trusted callback origin and share a strongly generated JWT key. Retain the fixed callback fetch origin. The published stack pulls the original Community image. White labeling, concurrent usage and commercial terms follow the upstream license and edition. [Configuration](CONFIGURATION.md) · [Licenses](LICENSES.md)
