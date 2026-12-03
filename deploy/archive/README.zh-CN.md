# GoDocs

[English](README.md)

将归档解包到单独目录，在该目录启动终端，运行 `./godocs`（Linux 或 macOS）或 `.\godocs.exe`（Windows PowerShell），打开 [127.0.0.1:9816](http://127.0.0.1:9816)。修改 `config/config.yaml` 可自定义设置。保持工作目录与数据位置一致，停止 GoDocs 后备份整个数据目录。共享访问时配置强站点密码、TLS 和公网浏览器 Origin。

此包包含网页界面、内置 PDF 工具和设备端 OCR、Pandoc 与 LibreOffice 转换。兼容浏览器可直接将 DOCX、XLSX 和 PPTX 导出为 PDF。更多转换格式和 Office 编辑可通过 CLI 引擎或独立部署的 ONLYOFFICE Docs 启用。[项目文档](https://github.com/MARETU01/godocs/tree/main/docs)

许可信息见 `LICENSE`、`LICENSES.md` 与 `THIRD-PARTY-NOTICES.txt`，依赖清单见 `go-dependencies.txt` 和 `frontend.cdx.json`。安装前对照发布的 `SHA256SUMS` 验证归档的 SHA-256。
