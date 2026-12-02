# GoDocs

[English](README.md) · [文档索引](docs/README.zh-CN.md)

GoDocs 是自托管的文档管理、编辑与转换工作台。嵌入式构建将 React 前端打包进 Go 可执行文件，文档保存在配置的数据目录中。

| 能力 | 内置 | 可选引擎 |
| --- | --- | --- |
| 文档工作台 | 文件与文件夹管理、版本历史、批量转换 ZIP | |
| 编辑 | Markdown、UTF-8 文本、本地草稿及版本冲突检测 | ONLYOFFICE Docs 编辑 DOCX、XLSX、PPTX、PDF |
| 预览 | PDF、Markdown、纯文本、CSV、HTML 源码和常用图片 | |
| 格式转换 | Markdown 转安全 HTML、CSV/TSV 转 XLSX、XLSX 首表转 CSV | LibreOffice、Pandoc、Poppler |
| PDF 工具 | 合并、拆分、优化、页操作、水印、页码、密码保护和已知密码解密 | Poppler 用于渲染和文本提取 |
| OCR | | Tesseract，扫描 PDF 需要 Poppler |

## 本地启动

安装 Go **1.27.4**、Node.js **26.14.0** 和 npm，在仓库根目录运行。

```powershell
npm --prefix frontend ci
npm --prefix frontend run build
node scripts/assets.mjs
go build -trimpath -tags embedweb -o release/godocs.exe ./cmd
.\release\godocs.exe
```

macOS 和 Linux 将输出改为 `release/godocs` 并运行 `./release/godocs`。浏览器访问 [本地工作台](http://127.0.0.1:9816)。

## Docker 部署

```sh
docker compose up -d --build --wait
```

默认部署使用轻量镜像和持久化卷。完整镜像和 Office profile 的配置见 [Docker 部署](docs/DOCKER.zh-CN.md)。[格式矩阵](docs/FORMATS.zh-CN.md)记录当前支持范围，[路线图](docs/ROADMAP.md)记录验证状态。
