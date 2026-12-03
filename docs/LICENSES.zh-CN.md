# 许可证与再分发

[English](LICENSES.md)

GoDocs 源码保留现有 [MIT 许可证](../LICENSE)。第三方依赖和独立部署的引擎适用各自条款。

| 组件 | 许可和分发边界 |
| --- | --- |
| Go、Gin、goccy/go-yaml、Goldmark、Excelize | BSD/MIT 系列，以锁定的模块许可证文件为准 |
| pdfcpu、PDF.js | Apache-2.0，再分发保留上游许可证与声明 |
| React、Vite、CodeMirror、Tailwind、Radix、i18next、Mermaid | 随锁定 npm 软件包的清单、条款和声明 |
| KaTeX 与字体 | KaTeX 的 MIT 条款及随包字体声明 |
| ONLYOFFICE Docs Community | AGPL-3.0，商业版本单独授权，官方镜像及商标归上游 |
| LibreOffice | 上游 MPL-2.0，部分组件单独授权，Full 使用 Debian 二进制 |
| Pandoc、Poppler | GPL 系列，保留各组件声明并审查对应源代码义务 |
| Tesseract 与识别模型 | 上游 Apache-2.0 及模型声明 |
| GoDocs 空白 PPTX 模板 | 基于 MIT 授权的 python-pptx 模板。[上游许可证](https://github.com/scanny/python-pptx/blob/master/LICENSE) |

Full 汇集 Debian 包，其声明位于 `/usr/share/doc`。Office 单独部署。公开分发 Full 或变更品牌前，由所有者审查组件声明、源代码提供、商标及编辑器商业条款。制品提供 Go 依赖信息和前端 SBOM 以支持审查。[发布](RELEASE.zh-CN.md) · [架构决策](adr/0001-local-store-and-engines.zh-CN.md)

归档包含 Go 工具链、锁定的 Go 模块和已安装的生产 npm 依赖随附的许可证和声明。容器将收集的原文放在 `/usr/share/doc/godocs` 中，Full 还包含固定版本的 Pandoc 许可证。

浏览器发行包含 Apache-2.0 的 Tesseract.js 和 Core。npm 模型封装声明 MIT，随包提供来自 Tesseract 上游的 Apache-2.0 模型声明。PDF.js 为 Apache-2.0，并提供随包解码器、字符映射与字体声明。项目源码继续采用 MIT。[Tesseract 模型许可证](https://github.com/tesseract-ocr/tessdata_best/blob/4.1.0/LICENSE) · [PDF.js 许可证](https://github.com/mozilla/pdf.js/blob/master/LICENSE)

可选 Pandoc npm 包内含 GPL-2.0-or-later 的 WASM 二进制，默认发行不包含该二进制。Worker 和独立资源文件不免除对应源代码义务。LibreOffice 及运行时需独立于 MIT 授权的 ZetaJS 粘合层进行审查。项目未引入 PDFium 或 MuPDF。[Pandoc 包许可](https://github.com/pandoc/pandoc-wasm#license) · [ZetaJS 许可证](https://github.com/allotropia/zetajs/blob/main/LICENSE)

[ONLYOFFICE 许可证](https://github.com/ONLYOFFICE/DocumentServer/blob/master/LICENSE) · [LibreOffice 许可证](https://www.libreoffice.org/about-us/licenses/) · [Pandoc 分发](https://pandoc.org/installing.html) · [Tesseract 项目](https://github.com/tesseract-ocr/tesseract)
