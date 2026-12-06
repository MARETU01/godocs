# Document Editors

English | [简体中文](EDITORS.zh-CN.md)

[Documentation index](README.md) · [Project README](../README.md)

## Open and Save an Office Document

Open a DOCX, XLSX, or PPTX in the workbench and choose **Edit**. The default executable and image serve the bundled ZetaOffice WebAssembly editor from the GoDocs origin. Use **Save** above the editor, its Save command, or **Ctrl+S** (**⌘S** on macOS). GoDocs validates the exported OOXML and adds a revision to the document's version history.

Each editor starts from the revision it opened. If another tab saves or restores a different revision first, the submitted edit can conflict. GoDocs retains the committed revision and offers **Download unsaved copy**. Review the revisions before applying the pending changes. [Conditional writes](API.md#versions-and-conditional-writes)

## Browser and Document Requirements

Use loopback HTTP locally or HTTPS remotely. Preserve the COOP and COEP headers through a proxy. The editor requires WebAssembly threads and OffscreenCanvas transfer to a worker. The live editor suite runs in Chromium. In Writer, click inside a DOCX before using a system input method. The editor inserts the confirmed text at the current selection.

Editor input and output are each limited to 64 MiB or the configured upload limit, whichever is lower. The renderer includes a Simplified Chinese fallback font. OOXML fidelity depends on the LibreOffice import/export filters and fonts. If the editor cannot run, PNG and PDF previews of other formats remain available according to the [format matrix](FORMATS.md). Office PDF preview needs an available conversion provider.

The bundled LibreOffice browser converter loads Noto Sans CJK SC before laying out PPTX previews. The configured CLI uses fonts in its own installation environment. An existing browser PDF preview may be reused in the same tab while its result is available. Each preview corresponds to the revision used to create it. [Docker HTTPS setup](DOCKER.md#use-https)

## Tabs and Recovery

Switching or docking tabs preserves an existing Office session. A clean instance in the background for 30 seconds can be released when it has had no editor input since opening or its last successful save. Unsaved Office changes stay in the current browser session. Save or download a recovery copy when offered before a refresh or close. A reopened Office tab starts from the latest committed revision. Text and CSV editors can recover local drafts. [Workbench](WORKBENCH.md)

## CSV Editing

Open a UTF-8 comma-separated CSV to preview it as a table. Use arrows to move between cells. Click or press **Enter** to edit a cell, press **Enter** again to finish, or use **Shift+Enter** to insert a line break. Every record, including the first, is editable.

Table editing preserves the BOM, record endings, and untouched fields. Switch to **Source** to edit raw CSV or repair invalid quoting. CSV uses the text editor's 4 MiB limit, draft recovery, auto-save, and version history.

## Verify Office Saves

The Chromium suite opens synthetic DOCX, XLSX, and PPTX files, saves edits, inspects the resulting OOXML, and reopens the committed versions. Run against a built executable or set `GODOCS_E2E_BASE_URL` for a running disposable deployment.

```sh
npm --prefix frontend run test:e2e -- --project=chromium office.spec.ts --trace=off
```

[Browser test setup](../frontend/README.md#browser-workflow-tests)
