# Roadmap and verification / 路线图与验收

| Stage | Repository state |
| --- | --- |
| 0 · Reference and verification | Reviewed GoThrough at `d6344dcfb4646dafd86c237ac5adb2f525f6bd4c`, matched toolchains, checked package sources and recorded [ADR 0001](adr/0001-local-store-and-engines.md). |
| 1 · Foundation | Go/Gin backend, React/TypeScript frontend, local and embedded build, YAML configuration, Docker and CI workflows. |
| 2 · Workspace | Document operations, text and Markdown editing, conditional saves, versions, drafts, browser previews and workspace authentication. |
| 3 · Conversion | Persistent bounded tasks, exact input revision pins, SSE and polling, PDF tools, native transformations, optional LibreOffice/Pandoc/Poppler adapters. |
| 4 · Office | Signed session setup, confined fetch, callback signature verification, version publication and duplicate protection. Live Doc Server acceptance remains pending. |
| 5 · PDF and OCR | PDF.js reading, pdfcpu page and password tools, Poppler raster/text and Tesseract adapters. OCR depends on the configured models. |
| 6 · Verification | Real fixtures, native backend and race checks, embedded browser tests, dependency scanning and an opt-in external engine suite. Docker execution and native macOS/Linux acceptance remain pending. |

## Actual external-engine checks / 外部引擎实测

Windows amd64, Go 1.27.4 and Node 26.14.0. LibreOffice 26.8.3.1 validated DOCX/XLSX/PPTX/Markdown/HTML to real PDF by parsing outputs and checking page counts. Poppler 26.09.0 validated PDF image output and editable PDF-to-DOCX text. Pandoc 3.14 validated Markdown/DOCX and Markdown/EPUB round trips. Tesseract 5.5.3.20260724 recovered English text from an image-only PDF and produced editable Word content through the scan fallback. Eight Chromium and WebKit browser tests passed against the embedded application. Docker Compose runtime and the live ONLYOFFICE editor were unavailable on the local host.

Windows amd64 实测 LibreOffice 的五种 PDF 路径、Poppler 的图片及可编辑 Word 输出和 Pandoc 的 DOCX、EPUB 往返。Tesseract 成功识别扫描页的英文，并生成包含可编辑文字的 Word 文档。Chromium 和 WebKit 对嵌入式应用执行的 8 项测试均通过。Docker Compose 运行和真实 ONLYOFFICE 会话待验收。

## Measured save workload / 保存基准测试

`go test ./internal/service -run '^$' -bench TextSaveParallel -cpu 1,2,4 -benchtime 250ms -benchmem` on Windows amd64, Go 1.27.4, Intel Core i5-1240P and the local Windows temporary filesystem. The test uses a 55,296-byte text payload plus its base version and counts save attempts, including conflicts and admission limits. 统计包含冲突和准入限制的保存尝试。

| Parallel workers | Attempts | Mean attempt time |
| ---: | ---: | ---: |
| 1 | 13 | 22.44 ms |
| 2 | 24 | 12.48 ms |
| 4 | 42 | 7.43 ms |

## Follow-up scope / 后续范围

- Run production Linux sandbox, full Compose, and live ONLYOFFICE format-by-format save and recovery tests.
- Improve PDF-to-Word reconstruction for image-rich content, complex tables and multicolumn documents. Evaluate PDF-to-XLSX and PDF-to-PPTX separately.
- Exercise OCR accuracy, multilingual scans and font fidelity on a larger corpus. Add searchable PDF export when a verified implementation is integrated.
- Expand engine options to validated PDF/A, page layout and selected sheet controls, and improve Office preview and workbench thumbnails.
- Evaluate resumable uploads, aggregate file quotas, proactive corruption checks, import/export of workspace metadata and optional multi-user isolation.
- Validate release archives on native macOS and Linux, and complete owner-approved third-party distribution review.
