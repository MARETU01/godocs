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
| LibreOffice | LibreOffice uses MPL-2.0 and contains separately licensed components. Browser builds include the MIT cooperative thread adapter. Full also uses Debian CLI binaries. |
| Pandoc | The embedded Pandoc 3.10 WASM binary and the Full CLI retain their GPL terms. The browser adapter has its own MIT license. |
| Poppler | GPL-family terms and per-component notices. |
| Tesseract and language models | Apache-2.0 upstream and individual model notices. |
| GoDocs PPTX blank template | Generated with the MIT-licensed python-pptx distribution’s base template. See [upstream license](https://github.com/scanny/python-pptx/blob/master/LICENSE). |

The full image aggregates Debian packages, with license notices under `/usr/share/doc`. The Office service is independently installed. The repository owner should review bundled notices, source availability, trademark use and commercial editor terms before public distribution or branding changes. [Local storage and engine boundaries](https://github.com/MARETU01/godocs/blob/main/docs/adr/0001-local-store-and-engines.md)

Archives include available license and notice files shipped with the Go toolchain, locked Go modules and installed production npm dependencies. Container images place the collected texts under `/usr/share/doc/godocs` and Full adds the pinned Pandoc release’s license there.

Browser distribution adds Tesseract.js and its Core under Apache-2.0. The npm model wrappers declare MIT, and the trained model notice is bundled from Tesseract's Apache-2.0 model source. PDF.js is Apache-2.0 and its shipped decoder, character map and font notices are included. The project source retains MIT. [Tesseract model license](https://github.com/tesseract-ocr/tessdata_best/blob/4.1.0/LICENSE) · [PDF.js license](https://github.com/mozilla/pdf.js/blob/master/LICENSE)

GoDocs verifies that the Pandoc binary in the npm package matches the upstream 3.10 WASM release and ships that release's copying terms and copyright notice. The source tag contains the WASM implementation and build files. [Pandoc 3.10 source](https://github.com/jgm/pandoc/tree/3.10) · [Pandoc WASM release](https://github.com/jgm/pandoc/releases/tag/3.10) · [Adapter license](https://github.com/pandoc/pandoc-wasm#license)

The browser LibreOffice distribution uses the v0.2.0 assets. Its corresponding upstream inputs include LibreOffice core revision `7528c0d406012e10c6ce34c3f24bf277302ec695` and the packager patches and build recipe at revision `f01a1827a39d4d9edede31a3512b9c9151ca31b9`. GoDocs applies the same-origin worker loading and static Emscripten bindings in `frontend/prepare-engines.mjs`. [LibreOffice core](https://github.com/LibreOffice/core/tree/7528c0d406012e10c6ce34c3f24bf277302ec695) · [LibreOffice WASM patches and recipe](https://github.com/eze-paz/libreoffice-wasm/tree/f01a1827a39d4d9edede31a3512b9c9151ca31b9/build)

Before public distribution, provide equivalent access to complete corresponding source for the GPL binary, including relevant dependencies and build scripts, and make MPL-covered source available with the notices. Confirm access for both the GitHub archives and the container image. [GPL version 2, section 3](https://www.gnu.org/licenses/old-licenses/gpl-2.0.en.html) · [Mozilla MPL FAQ](https://www.mozilla.org/en-US/MPL/2.0/FAQ/)

[ONLYOFFICE upstream license](https://github.com/ONLYOFFICE/DocumentServer/blob/master/LICENSE) · [LibreOffice licenses](https://www.libreoffice.org/about-us/licenses/) · [Pandoc distribution](https://pandoc.org/installing.html) · [Tesseract project](https://github.com/tesseract-ocr/tesseract)
