# 格式、PDF 与 OCR

[English](FORMATS.md) | 简体中文

[文档索引](README.zh-CN.md) · [项目 README](../README.zh-CN.md)

## 格式矩阵

| 输入 | 预览 | 编辑并保存原格式 | 转换或 OCR |
| --- | --- | --- | --- |
| DOCX | LibreOffice 生成的 PDF 预览 | 内置 ZetaOffice WASM | LibreOffice 转 PDF、DOC、ODT、TXT。Pandoc 转 Markdown、HTML。 |
| DOC、ODT、RTF | 下载打开 | | DOC 或 ODT 可用 LibreOffice 转 DOCX。RTF 支持存储和下载。 |
| XLSX | LibreOffice 生成的 PDF 预览 | 内置 ZetaOffice WASM | Excelize 导出首表 CSV。LibreOffice 转 PDF、XLS、ODS。 |
| XLS、ODS | 下载打开 | | LibreOffice 转 XLSX |
| CSV | 表格和源码 | 编辑单元格或源码 | Excelize 转 XLSX |
| TSV | 纯文本 | | Excelize 转 XLSX |
| PPTX | LibreOffice 生成的 PDF 预览 | 内置 ZetaOffice WASM | LibreOffice 转 PDF、PPT、ODP。LibreOffice 与 Poppler 转 PNG/JPG ZIP。 |
| PPT、ODP | 下载打开 | | LibreOffice 转 PPTX |
| PDF | PDF.js | PDF 工具的页面操作 | pdfcpu 提供服务器 PDF 工具。浏览器通过 PDF.js 导出 TXT、Markdown、DOCX 和 PNG/JPG ZIP，扫描件使用 Tesseract.js。服务器也提供 Poppler 和 Tesseract CLI。 |
| MD | 实时 Markdown | CodeMirror | Goldmark 转安全 HTML，LibreOffice 转 PDF，Pandoc 转 DOCX、EPUB。 |
| TXT | 纯文本 | CodeMirror | 浏览器或 LibreOffice 导出可编辑 DOCX |
| HTML、HTM | 源码 | | LibreOffice 转 PDF，HTML 可用 Pandoc 转 DOCX。 |
| EPUB | 下载打开 | | Pandoc 转 Markdown |
| PNG、JPG、JPEG、TIFF、TIF | 浏览器预览 PNG 和 JPEG | | pdfcpu 转 PDF。PNG 和 JPEG 支持浏览器 OCR，CLI OCR 支持 PNG、JPEG 和 TIFF。 |
| WEBP | 浏览器图片 | | 浏览器 OCR 或 Tesseract CLI 导出 TXT、DOCX |

前端通过实际注册表展示可用引擎和参数。批量转换逐个处理文档，返回一个 ZIP。合并 PDF 和图片转 PDF 按所选顺序生成一个文件。

PPTX 上传支持含内嵌 XLSX 图表数据的 Transitional 和 Strict 演示文稿。GoDocs 会校验嵌入的工作簿，并将其计入演示文稿的归档体积与部件数量限制。

## PDF 转 Word

内置浏览器引擎提供三种 PDF 转 DOCX 模式。

- **智能版式还原**是默认模式。它重建可编辑的文字、段落、标题、简单表格和可识别的分栏，恢复检测到的字体、字号、对齐、缩进和间距，并插入图片和局部图形。原始换行保留在可编辑段落内。相邻的单栏页面版心相近、文字明显续接时，Word 会合并段落并在段落内保留原分页。扫描区域使用词级 OCR，并过滤与原文字层重叠的识别结果。低置信度文字需要对照原件。
- **原版式保留**默认以最高 200 DPI 渲染各页，实际分辨率受像素上限约束。页面图像按原纸张方向与比例放入 Word。图片中文字无法直接编辑。
- **纯文本**按文字坐标恢复片段间距并保留分页，省略版式和图片。独立的服务器选项继续提供 Poppler 文本提取及配置后的 OCR。

Word 使用目标环境安装的字体，DOCX 不复制 PDF 字体子集。复杂表格、混合分栏、特殊方向文字、数学公式和复杂图形可能与原件不同，跨页段落可能保留分段。替换字体后应重新核对分页和版式。

## PDF 工具与 OCR

PDF 工具包括合并、拆分、优化、提取、删除、旋转、重排、文字水印、页码、AES-256 密码保护、已知密码解密、查看自定义属性和设置标题。优化后的体积可能持平或增加。重写可能使已有数字签名失效。

本地 OCR 可选英文、简体中文或混合。PDF 图片导出支持页面范围和 72–250 DPI。设备任务最多 8 个文件，每个 32 MiB，总输入和输出各最多 64 MiB，PDF 最多选 50 页，单画布最多 1600 万像素。

## 转换引擎与保真度

**内置 Pandoc** 支持 Markdown ↔ DOCX、Markdown ↔ EPUB、DOCX ↔ HTML。转换可能改变结构和媒体，HTML 转换会移除活动标记、属性和图片引用。

**内置 LibreOffice** 使用随包字体将 DOCX、XLSX 和 PPTX 导出为 PDF。浏览器须支持 WebAssembly JavaScript Promise Integration（JSPI）及共享 WebAssembly 内存。在**设置**中展开**引擎状态**可查看兼容性。浏览器无法运行内置转换时，可使用已配置的服务器 LibreOffice 引擎。[开发指南](DEVELOPMENT.zh-CN.md)

**Office、HTML 与 Markdown 导出**受已安装字体和目标格式影响。HTML 清理器省略活动元素、属性和外部资源。浏览器 Markdown 预览支持 GFM、数学公式、代码高亮和 Mermaid。原生导出由 Goldmark 渲染 GFM，数学与 Mermaid 的显示效果以浏览器预览为准。可以通过 `/api/v1/documents/<id>/preview` 引用工作区内的图片。

**电子表格**按字面量导入 CSV/TSV，导出 XLSX 首个工作表的缓存值。导出中的类公式字符串会转义。

Docker 与 `make build` 包含相同的 Go 原生工具、浏览器引擎和 Office 编辑器。表中也列出了独立安装并配置 CLI 引擎后可用的操作。表中格式均可上传和下载，可新建空白 DOCX、XLSX、PPTX、Markdown 和 TXT。格式支持与引擎当前是否健康分别展示。OCR 质量取决于扫描件与模型，字体可用性影响需要保留版式的导出。[Docker](DOCKER.zh-CN.md) · [编辑器](EDITORS.zh-CN.md)

服务器任务最多使用 16 个输入，合计输入和输出分别最多 256 MiB。单个上传受 `storage.max_upload_mib` 限制。 [配置](CONFIGURATION.zh-CN.md#环境变量)
