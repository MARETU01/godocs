# Licenses and redistribution / 许可证与分发

[简体中文](LICENSES.zh-CN.md) · [Release SBOM and dependency information](RELEASE.md)

The repository retains its existing [MIT license](../LICENSE) for GoDocs source. GoDocs 自有代码保留仓库已有 MIT 许可证。Third-party dependencies and separate engine deployments retain their own terms.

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

The full image aggregates Debian packages, with license notices under `/usr/share/doc`. The Office service is independently installed. The repository owner should review bundled notices, source availability, trademark use and commercial editor terms before public distribution or branding changes. See [ADR 0001](adr/0001-local-store-and-engines.md).

[ONLYOFFICE upstream license](https://github.com/ONLYOFFICE/DocumentServer/blob/master/LICENSE) · [LibreOffice licenses](https://www.libreoffice.org/about-us/licenses/) · [Pandoc distribution](https://pandoc.org/installing.html) · [Tesseract project](https://github.com/tesseract-ocr/tesseract)
