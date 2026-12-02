# 格式矩阵

[English](FORMATS.md)

| 输入 | 预览 | 编辑 | 当前转换目标 |
| --- | --- | --- | --- |
| DOCX | Office 编辑器 | ONLYOFFICE | LibreOffice 转 PDF、DOC、ODT、TXT。Pandoc 转 Markdown、HTML。 |
| DOC、ODT、RTF | 下载打开 | | DOC 或 ODT 可用 LibreOffice 转 DOCX。RTF 支持存储和下载。 |
| XLSX | Office 编辑器 | ONLYOFFICE | Excelize 导出首表 CSV。LibreOffice 转 PDF、XLS、ODS。 |
| XLS、ODS | 下载打开 | | LibreOffice 转 XLSX |
| CSV、TSV | 纯文本 | | Excelize 转 XLSX |
| PPTX | Office 编辑器 | ONLYOFFICE | LibreOffice 转 PDF、PPT、ODP。LibreOffice 与 Poppler 转 PNG/JPG ZIP。 |
| PPT、ODP | 下载打开 | | LibreOffice 转 PPTX |
| PDF | PDF.js | ONLYOFFICE PDF 编辑器 | pdfcpu 页面与文档工具。Poppler 转 DOCX、TXT、Markdown 或图片。Tesseract 与 Poppler 提供 OCR。 |
| MD | 实时 Markdown | CodeMirror | Goldmark 转安全 HTML，LibreOffice 转 PDF，Pandoc 转 DOCX、EPUB。 |
| TXT | 纯文本 | CodeMirror | LibreOffice 转 DOCX |
| HTML、HTM | 源码 | | LibreOffice 转 PDF，HTML 可用 Pandoc 转 DOCX。 |
| EPUB | 下载打开 | | Pandoc 转 Markdown |
| PNG、JPG、JPEG、TIFF、TIF | 浏览器预览 PNG 和 JPEG | | pdfcpu 转 PDF，Tesseract 转 TXT、DOCX。 |
| WEBP | 浏览器图片 | | Tesseract 转 TXT、DOCX |

前端通过实际注册表展示可用引擎和参数。批量转换逐个处理文档，返回一个 ZIP。合并 PDF 和图片转 PDF 按所选顺序生成一个文件。

**PDF 转 DOCX** 使用 Poppler 的布局文本提取，生成可编辑的 Word 段落。没有文本层的页面可由已配置的 Tesseract 识别。扫描和混合文档的结果取决于识别质量。复杂表格、图片、样式和多栏阅读顺序可能丢失。

**Office、HTML 与 Markdown 导出**受已安装字体和目标格式影响。HTML 清理器省略活动元素、属性和外部资源。浏览器 Markdown 预览支持 GFM、数学公式、代码高亮和 Mermaid。原生导出由 Goldmark 渲染 GFM，数学与 Mermaid 的显示效果以浏览器预览为准。可以通过 `/api/v1/documents/<id>/preview` 引用工作区内的图片。

**电子表格**按字面量导入 CSV/TSV，导出 XLSX 首个工作表的缓存值。导出中的类公式字符串会转义。

**PDF 工具**包括合并、拆分、优化、提取、删除、旋转、重排、文字水印、页码、AES-256 密码保护、已知密码解密、查看自定义属性和设置标题。优化后的体积可能持平或增加。重写可能使已有数字签名失效。PDF 原始内容和注释编辑能力取决于 ONLYOFFICE 版本与授权。

Lightweight 提供内置处理，Full 增加 CLI 引擎，Office profile 独立提供编辑能力。OCR 质量取决于扫描件与模型，字体可用性影响需要保留版式的导出。[Docker](DOCKER.zh-CN.md) · [编辑器](EDITORS.zh-CN.md)
