# Licenses and redistribution / 许可证与分发

[简体中文](https://github.com/MARETU01/godocs/blob/main/docs/LICENSES.zh-CN.md) · [Release SBOM and dependency information](https://github.com/MARETU01/godocs/blob/main/docs/RELEASE.md)

The repository and release archives include the MIT terms for GoDocs in `LICENSE`. Third-party dependencies and separate engine deployments retain their own terms.

| Component | License or distribution boundary |
| --- | --- |
| Go, Gin, goccy/go-yaml, Goldmark, Excelize | BSD/MIT-family project terms. Use the license files of locked modules for notices. |
| pdfcpu and PDF.js | Apache-2.0. Retain upstream notices and license texts when redistributing. |
| React, Vite, CodeMirror, Tailwind, Radix, i18next, Mermaid | Versioned npm package licenses. Use the locked package manifests and license texts for the shipped assets. |
| KaTeX and bundled fonts | KaTeX MIT terms and font notices supplied by the package. |
| Noto CJK and Liberation fonts | The image retains the Debian copyright files under `/usr/share/doc`. The Docs container also reads the GoDocs Noto CJK fonts from a read-only volume. [Noto CJK OFL 1.1](https://github.com/notofonts/noto-cjk/blob/main/Sans/LICENSE) · [Liberation package](https://packages.debian.org/trixie/fonts-liberation) |
| ZetaOffice WebAssembly and ZetaJS | LibreOffice core is MPL-2.0 with third-party terms. ZetaJS is MIT. |
| Noto Sans CJK SC | SIL Open Font License 1.1. |
| LibreOffice | LibreOffice uses MPL-2.0 and contains separately licensed components. Browser builds include the MIT cooperative thread adapter. The image also uses Debian CLI binaries. |
| Pandoc | The embedded Pandoc 3.10 WASM binary and the image CLI retain their GPL terms. The browser adapter has its own MIT license. |
| Poppler | GPL-family terms and per-component notices. |
| Tesseract and language models | Apache-2.0 upstream and individual model notices. |
| GoDocs PPTX blank template | Generated with the MIT-licensed python-pptx distribution’s base template. See [upstream license](https://github.com/scanny/python-pptx/blob/master/LICENSE). |

The GoDocs image aggregates Debian packages, with license notices under `/usr/share/doc`. The repository owner reviews bundled notices, source availability, trademark use and commercial editor terms before public distribution or branding changes. [Local storage and engine boundaries](https://github.com/MARETU01/godocs/blob/main/docs/adr/0001-local-store-and-engines.md)

The GoDocs image includes the available license and notice files shipped with the Go toolchain, locked Go modules and installed production npm dependencies. The image places the collected texts, the Debian source package inventory and the pinned Pandoc CLI release’s license under `/usr/share/doc/godocs`.

Browser distribution adds Tesseract.js and its Core under Apache-2.0. The npm model wrappers declare MIT, and the trained model notice is bundled from Tesseract's Apache-2.0 model source. PDF.js is Apache-2.0 and its shipped decoder, character map and font notices are included. The project source retains MIT. [Tesseract model license](https://github.com/tesseract-ocr/tessdata_best/blob/4.1.0/LICENSE) · [PDF.js license](https://github.com/mozilla/pdf.js/blob/master/LICENSE)

GoDocs verifies that the Pandoc binary in the npm package matches the upstream 3.10 WASM release and ships that release's copying terms and copyright notice. The source tag contains the WASM implementation and build files. [Pandoc 3.10 source](https://github.com/jgm/pandoc/tree/3.10) · [Pandoc WASM release](https://github.com/jgm/pandoc/releases/tag/3.10) · [Adapter license](https://github.com/pandoc/pandoc-wasm#license)

The browser LibreOffice distribution uses the v0.2.0 assets. Its corresponding upstream inputs include LibreOffice core revision `7528c0d406012e10c6ce34c3f24bf277302ec695` and the packager patches and build recipe at revision `f01a1827a39d4d9edede31a3512b9c9151ca31b9`. GoDocs applies the same-origin worker loading and static Emscripten bindings in `frontend/prepare-engines.mjs`. [LibreOffice core](https://github.com/LibreOffice/core/tree/7528c0d406012e10c6ce34c3f24bf277302ec695) · [LibreOffice WASM patches and recipe](https://github.com/eze-paz/libreoffice-wasm/tree/f01a1827a39d4d9edede31a3512b9c9151ca31b9/build)

Before public distribution, record the installed Debian package versions and make complete corresponding source available for the distributed GPL, LGPL and MPL binaries, including required dependencies and build inputs. Audit the pinned Pandoc CLI source and the browser WASM builds against the distributed image. Confirm source access and notices before enabling distribution approval. [GPL version 2, section 3](https://www.gnu.org/licenses/old-licenses/gpl-2.0.en.html) · [Mozilla MPL FAQ](https://www.mozilla.org/en-US/MPL/2.0/FAQ/)

The interactive ZetaOffice runtime reports LibreOffice revision `efaf0670b4d055f838a2849becb10f08aa06a257`. GoDocs ships upstream license texts alongside the editor, applies a CSP-compatible JavaScript binding adapter at build time and includes the Noto Sans CJK SC fallback font. [Exact LibreOffice source](https://github.com/LibreOffice/core/tree/efaf0670b4d055f838a2849becb10f08aa06a257) · [ZetaOffice build inputs](https://github.com/allotropia/zetajs#building-zetaoffice) · [Noto source](https://github.com/notofonts/noto-cjk/tree/523d033d6cb47f4a80c58a35753646f5c3608a78)

[LibreOffice licenses](https://www.libreoffice.org/about-us/licenses/) · [Pandoc distribution](https://pandoc.org/installing.html) · [Tesseract project](https://github.com/tesseract-ocr/tesseract)
