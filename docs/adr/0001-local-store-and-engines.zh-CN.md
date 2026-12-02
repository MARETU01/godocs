# ADR 0001 — 本地存储与进程边界

[English](0001-local-store-and-engines.md)

GoDocs 沿用 GoThrough 默认分支 `d6344dcfb4646dafd86c237ac5adb2f525f6bd4c` 的 Go/Gin 组装、React/Vite、YAML 覆盖层级和嵌入方式。业务使用文档目录、不可变版本、限定编辑会话和持久任务。

本地 JSON 目录支持轻量读取，并将文件夹操作一并发布。文档内容与任务结果存放在独立的受限路径中。操作系统锁保证同一数据目录只有一个运行实例。若大型文档库需要更高的独立写入吞吐，再考虑事务型嵌入索引及兼容迁移。

Goldmark、Excelize 和 pdfcpu 提供内置转换。LibreOffice、Pandoc、Poppler、Tesseract 通过 CLI 适配器在 Linux 隔离环境运行。ONLYOFFICE 保留独立健康状态和认证保存边界。当前 PDF 转 Word 聚焦可编辑文字与逐页 OCR 恢复。复杂阅读顺序及版式复原需要专门引擎与保真度验收。

项目保留 MIT 授权及上游依赖声明。公开分发 Full 前由所有者确认适用的二进制对应源代码和声明要求。对外提供 Office 前确认版本和许可，并遵守上游商标条款。[许可与分发](../LICENSES.zh-CN.md)
