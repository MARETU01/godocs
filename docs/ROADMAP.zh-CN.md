# 路线图与验收

[English](ROADMAP.md)

当前范围覆盖本地文档管理、条件文本保存、历史版本、固定输入的可恢复任务、PDF 工具、可选 OCR 和外部转换、独立 ONLYOFFICE 集成，以及嵌入式构建和容器部署。[架构](ARCHITECTURE.zh-CN.md) · [工程升级记录](adr/0002-build-and-release.zh-CN.md)

## 历史验收

Windows amd64（Go 1.27.4、Node 26.14.0）曾以 LibreOffice 26.8.3.1 验证 DOCX、XLSX、PPTX、Markdown、HTML 的真实 PDF 输出与页数。Poppler 26.09.0 验证 PDF 图像输出与可编辑 Word 文字。Pandoc 3.14 验证 Markdown 与 DOCX、EPUB 往返。Tesseract 5.5.3.20260724 验证扫描 PDF 中的英文提取并生成可编辑的 Word 内容。Chromium、WebKit 共通过八项嵌入式浏览器测试。

历史 Actions 在 Linux 验证轻量与完整 Compose、沙箱内 LibreOffice PDF 和 Pandoc DOCX。ONLYOFFICE 10.0.0 在 Chromium 编辑 Word，处理保存回调，并在所下载的 Word XML 中核对文字。[容器 CI](https://github.com/MARETU01/godocs/actions/runs/46920623649) · [Office 集成](https://github.com/MARETU01/godocs/actions/runs/46920623890)

历史保存测试在 Windows amd64、Go 1.27.4、Intel Core i5-1240P 和本地临时文件系统运行。使用 55,296 字节的正文及其基础版本。统计包含冲突和准入限制的尝试。命令为 `go test ./internal/service -run '^$' -bench TextSaveParallel -cpu 1,2,4 -benchtime 250ms -benchmem`。

| 并发数 | 尝试数 | 平均耗时 |
| ---: | ---: | ---: |
| 1 | 13 | 22.44 ms |
| 2 | 24 | 12.48 ms |
| 4 | 42 | 7.43 ms |

## 后续范围

- 扩展真实 Office 保存验证至 XLSX、PPTX 与 PDF，并覆盖版本特性和恢复情形。
- 改进图片、复杂表格和多栏 PDF 的 Word 重建，单独评估 PDF 转 XLSX 与 PPTX。
- 扩大 OCR、多语言扫描和字体保真语料，验证可搜索 PDF 导出、PDF/A、版式、工作表选择及文档缩略图。
- 评估可续传上传、汇总配额、主动完整性检查、工作区元数据导入导出以及多用户隔离。
- 按发布工作流验证 Linux 与 macOS 原生归档，公开分发 Full 前完成所有者授权和许可审查。[发布](RELEASE.zh-CN.md)

## 浏览器文档引擎

默认嵌入构建提供设备内 PDF 提取与导出、图片和 PDF OCR、文本转 DOCX、Pandoc 六项转换和 LibreOffice 的 DOCX、XLSX、PPTX 转 PDF。Chromium 和 WebKit 在阻断第三方请求后验证了默认的 Pandoc 与 LibreOffice 引擎。[引擎决策与实测](adr/0003-browser-processing.zh-CN.md)

PDF 转 Word 提供智能版式还原、原版式保留和纯文本。合成回归样例覆盖论文封面、正文、带边框表格、分栏、横向页面及同页文字与扫描件。浏览器验收检查生成的 Word 结构，并对比原页与独立 LibreOffice 渲染结果。[开发指南](DEVELOPMENT.zh-CN.md)
