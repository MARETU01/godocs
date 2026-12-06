# 路线图与历史验收

[English](ROADMAP.md) | 简体中文

[文档索引](README.zh-CN.md) · [项目 README](../README.zh-CN.md)

## 当前范围

GoDocs 提供文档工作台、条件保存与历史版本、固定输入的服务器任务、PDF 和 OCR 工具，以及浏览器 Office 编辑和转换。当前行为、要求与验证方法见[架构](ARCHITECTURE.zh-CN.md)、[格式](FORMATS.zh-CN.md)和[开发指南](DEVELOPMENT.zh-CN.md)。

## 后续工作

- 扩展复杂 Office 版式往返、大型工作簿及冲突恢复的测试。
- 改进多图片、复杂表格和混合分栏 PDF 的 Word 重建，单独评估 PDF 转 XLSX 和 PPTX。
- 使用多语言扫描件扩展 OCR 和字体保真度覆盖，评估可搜索 PDF 输出、PDF/A、版式与工作表选择及文档缩略图。
- 评估可续传上传、汇总配额、主动完整性检查、工作区元数据导入导出和多用户隔离。

## 历史引擎与部署验证

以下结果对应早期构建和环境。本版本的验证方法见[开发指南](DEVELOPMENT.zh-CN.md#检查与持续集成)。

此前在 Windows amd64 上用 Go 1.27.4 和 Node.js 26.14.0 运行了外部引擎检查。LibreOffice 26.8.3.1 验证 DOCX、XLSX、PPTX、Markdown 和 HTML 的真实 PDF 输出及页数。Poppler 26.09.0 验证 PDF 图像导出及可编辑 Word 文字。Pandoc 3.14 验证 Markdown 与 DOCX、EPUB 往返。Tesseract 5.5.3.20260724 从纯图像 PDF 中识别英文。当时的内嵌应用通过八项 Chromium 和 WebKit 测试。

早期 Actions 验证了已退役的轻量版和完整版 Compose 配置，包括在 Linux 沙箱中运行 LibreOffice 和 Pandoc。ONLYOFFICE 10.0.0 测试在 Chromium 检查旧版保存回调，并核对保存后的 Word XML。当前编辑器使用内嵌 ZetaOffice。 [历史容器运行](https://github.com/MARETU01/godocs/actions/runs/46920623649) · [历史 Office 运行](https://github.com/MARETU01/godocs/actions/runs/46920623890)

早期浏览器引擎实验使用合成样例记录了 Pandoc、LibreOffice 和 OCR 的结果。 [历史引擎测量](adr/0003-browser-processing.zh-CN.md#windows-amd64-历史测量)

## 历史保存基准

基准在 Windows amd64、Go 1.27.4、Intel Core i5-1240P 和本地临时文件系统上运行，使用 55,296 字节正文及其基础版本。尝试次数包含冲突和准入限制。

```sh
go test ./internal/service -run '^$' -bench TextSaveParallel -cpu 1,2,4 -benchtime 250ms -benchmem
```

| 并发数 | 尝试数 | 平均耗时 |
| ---: | ---: | ---: |
| 1 | 13 | 22.44 ms |
| 2 | 24 | 12.48 ms |
| 4 | 42 | 7.43 ms |
