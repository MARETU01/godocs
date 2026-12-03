# Roadmap and verification / 路线图与验收

[简体中文](ROADMAP.zh-CN.md) · [Engineering upgrade](adr/0002-build-and-release.md) · [Release verification](RELEASE.md)

| Stage | Repository state |
| --- | --- |
| 0 · Reference and verification | Reviewed GoThrough at `d6344dcfb4646dafd86c237ac5adb2f525f6bd4c`, matched toolchains, checked package sources and recorded [ADR 0001](adr/0001-local-store-and-engines.md). |
| 1 · Foundation | Go/Gin backend, React/TypeScript frontend, local and embedded build, YAML configuration, Docker and CI workflows. |
| 2 · Workspace | Document operations, text and Markdown editing, conditional saves, versions, drafts, browser previews and workspace authentication. |
| 3 · Conversion | Persistent bounded tasks, exact input revision pins, SSE and polling, PDF tools, native transformations, optional LibreOffice/Pandoc/Poppler adapters. |
| 4 · Office | Signed session setup, confined fetch, callback signature verification, version publication and duplicate protection. A live DOCX editing and save round trip passed. |
| 5 · PDF and OCR | PDF.js reading, pdfcpu page and password tools, Poppler raster/text and Tesseract adapters. OCR depends on the configured models. |
| 6 · Verification | Real fixtures, Windows/macOS/Linux backend checks, race and dependency scans, embedded browser tests, lightweight and full Docker smoke, and a live DOCX editor test. |

## Actual external-engine checks / 外部引擎实测

Windows amd64, Go 1.27.4 and Node 26.14.0. LibreOffice 26.8.3.1 validated DOCX/XLSX/PPTX/Markdown/HTML to real PDF by parsing outputs and checking page counts. Poppler 26.09.0 validated PDF image output and editable PDF-to-DOCX text. Pandoc 3.14 validated Markdown/DOCX and Markdown/EPUB round trips. Tesseract 5.5.3.20260724 recovered English text from an image-only PDF and produced editable Word content through the scan fallback. Eight Chromium and WebKit browser tests passed against the embedded application.

Windows amd64 实测 LibreOffice 的五种 PDF 路径、Poppler 的图片及可编辑 Word 输出和 Pandoc 的 DOCX、EPUB 往返。Tesseract 成功识别扫描页的英文，并生成包含可编辑文字的 Word 文档。Chromium 和 WebKit 对嵌入式应用执行的 8 项测试均通过。

GitHub Actions ran the lightweight and full Compose deployments, including actual LibreOffice PDF and Pandoc DOCX output in the Linux sandbox. The live ONLYOFFICE 10.0.0 job typed into a Word document in Chromium, received and published its save callback, and checked the inserted text in the downloaded Word XML. [CI run](https://github.com/MARETU01/godocs/actions/runs/46920623649) · [Live Office run](https://github.com/MARETU01/godocs/actions/runs/46920623890)

GitHub Actions 的轻量与完整 Compose 冒烟均通过。完整模式验证了受限 Linux 进程的真实 PDF 和 DOCX 输出。ONLYOFFICE 10.0.0 测试通过 Chromium 输入文本、等待保存回调，并在下载的 Word XML 中核对新增文字。

## Measured save workload / 保存基准测试

`go test ./internal/service -run '^$' -bench TextSaveParallel -cpu 1,2,4 -benchtime 250ms -benchmem` on Windows amd64, Go 1.27.4, Intel Core i5-1240P and the local Windows temporary filesystem. The test uses a 55,296-byte text payload plus its base version and counts save attempts, including conflicts and admission limits. 统计包含冲突和准入限制的保存尝试。

| Parallel workers | Attempts | Mean attempt time |
| ---: | ---: | ---: |
| 1 | 13 | 22.44 ms |
| 2 | 24 | 12.48 ms |
| 4 | 42 | 7.43 ms |

## Follow-up scope / 后续范围

- Extend live ONLYOFFICE save tests to XLSX, PPTX and PDF and cover edition-specific features and recovery cases.
- Improve PDF-to-Word reconstruction for image-rich content, complex tables and multicolumn documents. Evaluate PDF-to-XLSX and PDF-to-PPTX separately.
- Exercise OCR accuracy, multilingual scans and font fidelity on a larger corpus. Add searchable PDF export when a verified implementation is integrated.
- Expand engine options to validated PDF/A, page layout and selected sheet controls, and improve Office preview and workbench thumbnails.
- Evaluate resumable uploads, aggregate file quotas, proactive corruption checks, import/export of workspace metadata and optional multi-user isolation.
- Validate the versioned Compose bundle and complete the owner's third-party distribution review before image publication.

## Browser document engines

Default embedded builds include on-device PDF extraction and export, image and PDF OCR, text-to-DOCX, six Pandoc conversions, and LibreOffice PDF export from DOCX, XLSX and PPTX. Chromium and WebKit verified the default Pandoc and LibreOffice builds with third-party requests blocked. [Provider decisions and measurements](adr/0003-browser-processing.md)

PDF to Word has editable layout, page appearance and plain-text modes. The synthetic regression fixture covers a paper cover, body text, a ruled table, columns, landscape geometry and OCR on the same page as digital text. Browser acceptance checks Word structure and compares the original pages with the independent LibreOffice rendering. [Development](DEVELOPMENT.md)
