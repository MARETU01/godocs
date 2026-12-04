# 许可证与再分发

[English](LICENSES.md)

GoDocs 源码保留现有 [MIT 许可证](../LICENSE)。第三方依赖和独立部署的引擎适用各自条款。

| 组件 | 许可和分发边界 |
| --- | --- |
| Go、Gin、goccy/go-yaml、Goldmark、Excelize | BSD/MIT 系列，以锁定的模块许可证文件为准 |
| pdfcpu、PDF.js | Apache-2.0，再分发保留上游许可证与声明 |
| React、Vite、CodeMirror、Tailwind、Radix、i18next、Mermaid | 随锁定 npm 软件包的清单、条款和声明 |
| KaTeX 与字体 | KaTeX 的 MIT 条款及随包字体声明 |
| ZetaOffice WebAssembly 与 ZetaJS | LibreOffice 核心为 MPL-2.0，包含其他上游组件许可。ZetaJS 为 MIT。 |
| Noto Sans CJK SC | SIL Open Font License 1.1。 |
| LibreOffice | 上游 MPL-2.0，部分组件单独授权，浏览器版协作线程适配器使用 MIT，镜像另含 Debian CLI 二进制 |
| Noto CJK 与 Liberation 字体 | 镜像在 `/usr/share/doc` 保留 Debian 随附的版权文件。Docs 通过只读卷使用 GoDocs 的 Noto CJK 字体。[Noto CJK OFL 1.1](https://github.com/notofonts/noto-cjk/blob/main/Sans/LICENSE) · [Liberation 软件包](https://packages.debian.org/trixie/fonts-liberation) |
| Pandoc、Poppler | GPL 系列，保留各组件声明并审查对应源代码义务 |
| Tesseract 与识别模型 | 上游 Apache-2.0 及模型声明 |
| GoDocs 空白 PPTX 模板 | 基于 MIT 授权的 python-pptx 模板。[上游许可证](https://github.com/scanny/python-pptx/blob/master/LICENSE) |

GoDocs 镜像汇集 Debian 包，其声明位于 `/usr/share/doc`。公开分发镜像或变更品牌前，由所有者审查内部组件声明、源码提供、商标及编辑器商业条款。[发布](RELEASE.zh-CN.md) · [架构决策](adr/0001-local-store-and-engines.zh-CN.md)

镜像将 Go 工具链、锁定的 Go 模块、生产 npm 依赖以及固定版本的 Pandoc CLI 许可证和声明放在 `/usr/share/doc/godocs`。

浏览器发行包含 Apache-2.0 的 Tesseract.js 和 Core。npm 模型封装声明 MIT，随包提供来自 Tesseract 上游的 Apache-2.0 模型声明。PDF.js 为 Apache-2.0，并提供随包解码器、字符映射与字体声明。项目源码继续采用 MIT。[Tesseract 模型许可证](https://github.com/tesseract-ocr/tessdata_best/blob/4.1.0/LICENSE) · [PDF.js 许可证](https://github.com/mozilla/pdf.js/blob/master/LICENSE)

GoDocs 核验 npm 包中的 Pandoc 二进制与 3.10 官方 WASM 发行件一致，随包提供官方许可条款和版权声明。源码标签包含 WASM 实现和构建文件。[Pandoc 3.10 源码](https://github.com/jgm/pandoc/tree/3.10) · [Pandoc WASM 发行件](https://github.com/jgm/pandoc/releases/tag/3.10) · [适配器许可](https://github.com/pandoc/pandoc-wasm#license)

LibreOffice 浏览器版使用 v0.2.0 资源。上游构建输入包括 LibreOffice core 的 `7528c0d406012e10c6ce34c3f24bf277302ec695` 版本，以及封装项目 `f01a1827a39d4d9edede31a3512b9c9151ca31b9` 的补丁和构建脚本。GoDocs 在 `frontend/prepare-engines.mjs` 中实现同源 Worker 脚本加载和静态 Emscripten 绑定。[LibreOffice core](https://github.com/LibreOffice/core/tree/7528c0d406012e10c6ce34c3f24bf277302ec695) · [LibreOffice WASM 补丁和构建脚本](https://github.com/eze-paz/libreoffice-wasm/tree/f01a1827a39d4d9edede31a3512b9c9151ca31b9/build)

公开分发前，记录已安装的 Debian 包版本，提供镜像中 GPL、LGPL、MPL 二进制的完整对应源码以及必要依赖和构建脚本。对照镜像核验 Pandoc CLI 和浏览器 WASM 对应的源码和声明，再启用分发变量。[GPL v2 第 3 节](https://www.gnu.org/licenses/old-licenses/gpl-2.0.en.html) · [Mozilla MPL 常见问题](https://www.mozilla.org/en-US/MPL/2.0/FAQ/)

交互式 ZetaOffice 运行时报告的 LibreOffice 版本为 `efaf0670b4d055f838a2849becb10f08aa06a257`。GoDocs 随编辑器提供上游许可证原文，在构建时适配 CSP 所需的 JavaScript 绑定，并包含 Noto Sans CJK SC 回退字体。[对应的 LibreOffice 源码](https://github.com/LibreOffice/core/tree/efaf0670b4d055f838a2849becb10f08aa06a257) · [ZetaOffice 构建输入](https://github.com/allotropia/zetajs#building-zetaoffice) · [Noto 源码](https://github.com/notofonts/noto-cjk/tree/523d033d6cb47f4a80c58a35753646f5c3608a78)

[LibreOffice 许可证](https://www.libreoffice.org/about-us/licenses/) · [Pandoc 分发](https://pandoc.org/installing.html) · [Tesseract 项目](https://github.com/tesseract-ocr/tesseract)
