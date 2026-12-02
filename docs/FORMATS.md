# Format matrix

[简体中文](FORMATS.zh-CN.md)

| Input | Preview | Edit | Current conversion targets |
| --- | --- | --- | --- |
| DOCX | ONLYOFFICE editor | ONLYOFFICE | PDF, DOC, ODT, TXT via LibreOffice. Markdown and HTML via Pandoc. |
| DOC, ODT, RTF | Download | | DOC or ODT to DOCX via LibreOffice. RTF is stored and downloaded. |
| XLSX | ONLYOFFICE editor | ONLYOFFICE | CSV from the first sheet via Excelize. PDF, XLS, ODS via LibreOffice. |
| XLS, ODS | Download | | XLSX via LibreOffice |
| CSV, TSV | Text | | XLSX via Excelize |
| PPTX | ONLYOFFICE editor | ONLYOFFICE | PDF, PPT, ODP via LibreOffice. PNG/JPG ZIP via LibreOffice and Poppler. |
| PPT, ODP | Download | | PPTX via LibreOffice |
| PDF | PDF.js | ONLYOFFICE PDF editor | PDF pages and document tools via pdfcpu. DOCX, TXT, Markdown, PNG/JPG via Poppler. OCR via Tesseract and Poppler. |
| MD | Live Markdown | CodeMirror | Safe HTML via Goldmark, PDF via LibreOffice, DOCX and EPUB via Pandoc. |
| TXT | Text | CodeMirror | DOCX via LibreOffice |
| HTML, HTM | Source text | | PDF via LibreOffice. HTML to DOCX via Pandoc. |
| EPUB | Download | | Markdown via Pandoc |
| PNG, JPG, JPEG, TIFF, TIF | PNG and JPEG in browser | | PDF via pdfcpu. TXT and DOCX via Tesseract. |
| WEBP | Browser image | | TXT and DOCX via Tesseract |

The UI reads the live registry for engine availability. Use its output options, page selection and OCR language list when the adapter supports them. Batches run the same transformation on each source and return a ZIP. PDF merge and image import consume the selection in order and output one PDF.

**PDF to DOCX** uses Poppler’s layout-style text extraction and generates editable Word paragraphs. Blank PDF text pages can use Tesseract when the rasterizer and OCR engine are configured. Scanned and mixed documents depend on OCR quality. Complex tables, graphics, styling and multicolumn reading order can be lost. Use the original PDF for layout-sensitive work.

**Office, HTML and Markdown export** depends on installed fonts and the destination’s expressiveness. The HTML sanitizer removes executable elements, attributes and external resources. Markdown preview handles GFM, math, syntax highlighting and Mermaid. The native export renders GFM with Goldmark. Math and Mermaid in the browser have a wider rendering scope than the native HTML/PDF export. Browser preview accepts workspace image references of the form `/api/v1/documents/<id>/preview`.

**Spreadsheets** import delimited fields as literal strings. XLSX-to-CSV exports cached values from the first sheet. Formula-like strings are quoted to prevent spreadsheet formula injection.

**PDF tools** include merge, split, optimization, page extraction/deletion/rotation/reorder, stamps, page numbers, AES-256 password protection, known-password decryption, custom property listing and title-setting. Optimization can leave a file the same size or make it larger. Rewrites can invalidate digital signatures. Editing PDF content and annotations depends on the configured ONLYOFFICE edition and version.

Lightweight includes built-in operations, Full adds CLI engines and the Office profile adds editing independently. OCR quality depends on scan and model, and font availability affects layout-sensitive exports. [Docker](DOCKER.md) · [Editors](EDITORS.md)
