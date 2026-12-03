# Licenses and redistribution / 许可证与分发

[简体中文](https://github.com/MARETU01/godocs/blob/main/docs/LICENSES.zh-CN.md) · [Release SBOM and dependency information](https://github.com/MARETU01/godocs/blob/main/docs/RELEASE.md)

The repository and release archives include the MIT terms for GoDocs in `LICENSE`. Third-party dependencies and separate engine deployments retain their own terms.

| Component | License or distribution boundary |
| --- | --- |
| Go, Gin, goccy/go-yaml, Goldmark, Excelize | BSD/MIT-family project terms. Use the license files of locked modules for notices. |
| pdfcpu and PDF.js | Apache-2.0. Retain upstream notices and license texts when redistributing. |
| React, Vite, CodeMirror, Tailwind, Radix, i18next, Mermaid | Versioned npm package licenses. Use the locked package manifests and license texts for the shipped assets. |
| KaTeX and bundled fonts | KaTeX MIT terms and font notices supplied by the package. |
| ONLYOFFICE Docs Community | AGPL-3.0 upstream service and separate commercial editions. Official image and trademarks remain upstream. |
| LibreOffice | LibreOffice upstream uses MPL-2.0 and contains separately licensed components. The full image uses Debian binaries. |
| Pandoc | GPL-licensed CLI in the full image. |
| Poppler | GPL-family terms and per-component notices. |
| Tesseract and language models | Apache-2.0 upstream and individual model notices. |
| GoDocs PPTX blank template | Generated with the MIT-licensed python-pptx distribution’s base template. See [upstream license](https://github.com/scanny/python-pptx/blob/master/LICENSE). |

The full image aggregates Debian packages, with license notices under `/usr/share/doc`. The Office service is independently installed. The repository owner should review bundled notices, source availability, trademark use and commercial editor terms before public distribution or branding changes. [Local storage and engine boundaries](https://github.com/MARETU01/godocs/blob/main/docs/adr/0001-local-store-and-engines.md)

Archives include available license and notice files shipped with the Go toolchain, locked Go modules and installed production npm dependencies. Container images place the collected texts under `/usr/share/doc/godocs` and Full adds the pinned Pandoc release’s license there.

Browser distribution adds Tesseract.js and its Core under Apache-2.0. The npm model wrappers declare MIT, and the trained model notice is bundled from Tesseract's Apache-2.0 model source. PDF.js is Apache-2.0 and its shipped decoder, character map and font notices are included. The project source retains MIT. [Tesseract model license](https://github.com/tesseract-ocr/tessdata_best/blob/4.1.0/LICENSE) · [PDF.js license](https://github.com/mozilla/pdf.js/blob/master/LICENSE)

The optional Pandoc npm package contains a GPL-2.0-or-later WASM binary and stays outside default releases. A Web Worker or a separate asset does not discharge corresponding-source obligations. LibreOffice and its runtime require a separate review from the MIT ZetaJS glue. PDFium and MuPDF are outside the dependency tree. [Pandoc package licensing](https://github.com/pandoc/pandoc-wasm#license) · [ZetaJS license](https://github.com/allotropia/zetajs/blob/main/LICENSE)

[ONLYOFFICE upstream license](https://github.com/ONLYOFFICE/DocumentServer/blob/master/LICENSE) · [LibreOffice licenses](https://www.libreoffice.org/about-us/licenses/) · [Pandoc distribution](https://pandoc.org/installing.html) · [Tesseract project](https://github.com/tesseract-ocr/tesseract)
