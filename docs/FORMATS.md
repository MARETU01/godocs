# Formats, PDF, and OCR

English | [简体中文](FORMATS.zh-CN.md)

[Documentation index](README.md) · [Project README](../README.md)

## Format Matrix

| Input | Preview | Edit or save in place | Current conversion or OCR targets |
| --- | --- | --- | --- |
| DOCX | PDF preview via LibreOffice | Bundled ZetaOffice WASM | PDF, DOC, ODT, TXT via LibreOffice. Markdown and HTML via Pandoc. |
| DOC, ODT, RTF | Download | | DOC or ODT to DOCX via LibreOffice. RTF is stored and downloaded. |
| XLSX | PDF preview via LibreOffice | Bundled ZetaOffice WASM | CSV from the first sheet via Excelize. PDF, XLS, ODS via LibreOffice. |
| XLS, ODS | Download | | XLSX via LibreOffice |
| CSV | Table and source | Edit cells or source | XLSX via Excelize |
| TSV | Text | | XLSX via Excelize |
| PPTX | PDF preview via LibreOffice | Bundled ZetaOffice WASM | PDF, PPT, ODP via LibreOffice. PNG/JPG ZIP via LibreOffice and Poppler. |
| PPT, ODP | Download | | PPTX via LibreOffice |
| PDF | PDF.js | Page operations in PDF tools | Server PDF tools via pdfcpu. Browser TXT, Markdown, DOCX and PNG/JPG ZIP via PDF.js, with Tesseract.js for scans. CLI options via Poppler and Tesseract. |
| MD | Live Markdown | CodeMirror | Safe HTML via Goldmark, PDF via LibreOffice, DOCX and EPUB via Pandoc. |
| TXT | Text | CodeMirror | Editable DOCX in the browser or via LibreOffice |
| HTML, HTM | Source text | | PDF via LibreOffice. Files with the HTML extension also convert to DOCX via Pandoc. |
| EPUB | Download | | Markdown via Pandoc |
| PNG, JPG, JPEG, TIFF, TIF | PNG and JPEG in browser | | PDF via pdfcpu. PNG and JPEG OCR in the browser, with PNG, JPEG and TIFF OCR via Tesseract CLI. |
| WEBP | Browser image | | TXT and DOCX via browser OCR or Tesseract CLI |

The UI reads the live registry for engine availability. Use its output options, page selection and OCR language list when the adapter supports them. Batches run the same transformation on each source and return a ZIP. PDF merge and image import consume the selection in order and output one PDF.

PPTX uploads support Transitional and Strict presentations with XLSX chart data embedded in the package. GoDocs validates the embedded workbook and applies the presentation's archive limits to it.

## PDF to Word

The bundled browser provider offers three PDF-to-DOCX modes.

- **Smart layout** is the default. It rebuilds editable runs, paragraphs, headings, simple tables and supported columns. It restores detected font names, sizes, alignment, indents and spacing and places pictures and localized graphics in the document. Original line breaks stay within editable paragraphs. When adjacent pages have compatible single-column geometry and the text shows clear continuity, a Word page break preserves the pagination inside the joined paragraph. Scanned regions use word-level OCR with duplicate suppression against the existing text layer. Check low-confidence OCR against the source.
- **Preserve page appearance** renders each PDF page at up to 200 DPI by default, subject to the pixel budget. Word contains a page-sized image with the source orientation and proportions. The text in those images cannot be edited directly.
- **Plain text** recovers text with geometry-aware spacing and page breaks. It omits layout and embedded pictures. The separate server provider continues to offer Poppler text extraction with configured OCR.

Word uses fonts installed in the destination environment. PDF font subsets are not copied into the DOCX. Complex tables, mixed column sections, irregular or rotated text, mathematical notation and heavily styled graphics can vary. Paragraphs crossing page boundaries can remain split. Retest page layout after font substitution.

## PDF Tools and OCR

PDF tools include merge, split, optimization, page extraction/deletion/rotation/reorder, stamps, page numbers, AES-256 password protection, known-password decryption, custom property listing and title-setting. Optimization can leave a file the same size or make it larger. Rewrites can invalidate digital signatures.

Local OCR offers English, Simplified Chinese or both. PDF raster export accepts page ranges and 72–250 DPI. Device jobs accept up to 8 files, 32 MiB each, 64 MiB total input and 64 MiB output, 50 selected PDF pages and 16 million pixels per canvas.

## Conversion Engines and Fidelity

**Built-in Pandoc** converts Markdown ↔ DOCX, Markdown ↔ EPUB and DOCX ↔ HTML. Structure and media can change. HTML conversion strips active markup, attributes and image references.

**Built-in LibreOffice** exports DOCX, XLSX and PPTX to PDF using bundled fonts. It requires browser support for WebAssembly JavaScript Promise Integration (JSPI) and shared WebAssembly memory. Expand **Engine status** in **Settings** to check compatibility. GoDocs can use a configured server LibreOffice engine if the browser cannot run the built-in conversion. [Development](DEVELOPMENT.md)

**Office, HTML and Markdown export** depends on installed fonts and the destination’s expressiveness. The HTML sanitizer removes executable elements, attributes and external resources. Markdown preview handles GFM, math, syntax highlighting and Mermaid. The native export renders GFM with Goldmark. Math and Mermaid in the browser have a wider rendering scope than the native HTML/PDF export. Browser preview accepts workspace image references of the form `/api/v1/documents/<id>/preview`.

**Spreadsheets** import delimited fields as literal strings. XLSX-to-CSV exports cached values from the first sheet. Formula-like strings are quoted to prevent spreadsheet formula injection.

Docker and `make build` include the same native Go tools, browser engines and Office editor. The table also lists operations available when an operator installs and configures a separate CLI engine. All listed formats support upload and download. Blank creation is available for DOCX, XLSX, PPTX, Markdown and TXT. The format registry describes preview and edit support independently of engine health. OCR quality depends on scan and model, and font availability affects layout-sensitive exports. [Docker](DOCKER.md) · [Editors](EDITORS.md)

Server tasks accept up to 16 inputs, with a 256 MiB limit each for combined input and output. Individual uploads are subject to `storage.max_upload_mib`. [Configuration](CONFIGURATION.md#environment-variables)
