# Office editing

[简体中文](EDITORS.zh-CN.md)

Start GoDocs, open `http://localhost:9816`, select a DOCX, XLSX or PPTX file, and choose **Edit**. The default GoDocs executable and container include the ZetaOffice WebAssembly editor. The browser loads all editor assets from GoDocs. Local HTTP works on loopback. Remote access requires HTTPS and the proxy must preserve the editor's cross-origin isolation headers. [Docker deployment](DOCKER.md)

Use **Save** above the editor, the editor's Save command, or **Ctrl+S** (**⌘S** on macOS). GoDocs validates the result and adds a revision to the document's version history. Each tab edits the revision it opened. If another tab saves or restores a different revision first, GoDocs retains that revision and offers **Download unsaved copy**. Review the two copies before applying the pending changes.

The editor requires WebAssembly threads and OffscreenCanvas transfer to a worker. Chromium is covered by the live edit tests. Click in a DOCX document to use the system input method. Writer inserts the confirmed text at the current selection. The editor limits inputs and outputs to 64 MiB or the configured upload limit, whichever is lower. The renderer uses a bundled Simplified Chinese fallback font. OOXML layout and feature round trips depend on LibreOffice's format filters and available fonts. A browser that cannot run the editor can still use the document's PDF preview when a conversion provider is available. PDF files open in PDF.js, with page operations available in **PDF tools**. [Format matrix](FORMATS.md)

Before laying out a PPTX for PDF preview, the bundled LibreOffice browser engine loads GoDocs' Noto Sans CJK SC font. This provides a fallback for Chinese fonts missing from the engine. A configured server-side LibreOffice uses the fonts installed on its host.

The Office editor loads the selected revision while its browser engine starts. A completed browser PDF preview can be reopened in the same tab while its result remains available. Each preview is tied to the version that produced it.

Switching or docking tabs keeps an existing Office session alive. After 30 seconds in the background, GoDocs can release a clean session if it has seen no editor input since opening or since a successful save. Unsaved Office edits live in the browser session. Save or download a recovery copy when offered before closing the page. Reopening a tab after refresh starts from the latest committed revision. Text and CSV editors can also recover local drafts.

The live tests launch an embedded GoDocs executable by default, edit three synthetic files, check the saved OOXML, and reopen the committed revisions. To test a running disposable deployment, set `GODOCS_E2E_BASE_URL` to its origin.

~~~sh
npm --prefix frontend run test:e2e -- --project=chromium office.spec.ts --trace=off
~~~

## CSV editing

Open a UTF-8 comma-delimited CSV from the workspace to preview it as a table. Use the arrow keys to move between cells, then click a cell or press **Enter** to edit it. Press **Enter** again to finish, or **Shift+Enter** to insert a line break inside the cell. Every record, including the first, is editable.

Table edits preserve the BOM, record endings and untouched fields. Switch to **Source** to edit the raw CSV or repair invalid quoting. CSV uses the text editor’s 4 MiB limit, local drafts, auto-save and version history.
