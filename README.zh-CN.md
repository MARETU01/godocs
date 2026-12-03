# GoDocs

[English](README.md) · [文档索引](docs/README.zh-CN.md)

[![CI](https://github.com/MARETU01/godocs/actions/workflows/ci.yml/badge.svg)](https://github.com/MARETU01/godocs/actions/workflows/ci.yml) [![Go 1.27.4](https://img.shields.io/badge/Go-1.27.4-00ADD8)](.go-version) [![MIT](https://img.shields.io/badge/license-MIT-blue)](LICENSE)

GoDocs 是自托管的文档整理、编辑和转换工作台。单个可执行文件内置 React 界面与 Go API，文档和历史版本保存在本地。

![使用合成文档的 GoDocs 工作台](docs/images/workspace.zh-CN.png)

| 部署方式 | 功能 |
| --- | --- |
| Lightweight | 文件夹、上传、下载、版本历史、Markdown 和文本编辑、PDF 工具，以及内置浏览器转换和 OCR。Pandoc 转换 Markdown、DOCX、EPUB 和 HTML。LibreOffice 在兼容浏览器中将 DOCX、XLSX 和 PPTX 转为 PDF。 |
| Full | 轻量版功能，另含服务器端 LibreOffice、Pandoc、Poppler 和 Tesseract，可运行后台任务并支持更多格式。 |

PDF 转 Word 默认重建可编辑版式，也可选择将原版式作为页面图片嵌入 Word，或轻量导出纯文本。[格式与保真度](docs/FORMATS.zh-CN.md)
| Office profile | 为任一镜像接入独立的 ONLYOFFICE Docs 和代理，在浏览器编辑受支持的 DOCX、XLSX、PPTX 和 PDF |

格式范围和保真度见[格式矩阵](docs/FORMATS.zh-CN.md)，Office 接入边界见[编辑器指南](docs/EDITORS.zh-CN.md)。

## 快速启动

版本下载入口见 [GitHub Releases](https://github.com/MARETU01/godocs/releases)，目前没有已发布的 Release。从源码构建需要 Go 1.27.4、Node.js 26.14.0、npm 11.21.3，并使用仓库内的锁文件。

在 Linux 或 macOS 上，从仓库根目录运行 GNU Make：

```sh
make
cd release
./godocs
```

Windows PowerShell：

```powershell
node scripts/build.mjs build
Set-Location release
.\godocs.exe
```

打开 [127.0.0.1:9816](http://127.0.0.1:9816)。每次启动时保持工作目录和数据位置一致。Windows Git Bash 配合 GNU Make 也可以使用 `make`。

## Docker

```sh
docker compose up -d --build --wait
```

默认从工作树构建 Lightweight 镜像，并通过命名卷持久化数据。Full、Office、预构建镜像、升级与备份见 [Docker 部署](docs/DOCKER.zh-CN.md)。发布工作流将 Lightweight 版本镜像推送到 Docker Hub。可选用已发布的版本，或从本仓库本地构建。

需要跨主机共享时，配置强站点密码、TLS 与实际浏览器 Origin。站点密码授予整个工作区的访问权限。升级前备份数据目录或数据卷。[安全与隐私](docs/SECURITY.zh-CN.md) · [配置](docs/CONFIGURATION.zh-CN.md)

[文档索引](docs/README.zh-CN.md) · [开发](docs/DEVELOPMENT.zh-CN.md) · [发布与验证](docs/RELEASE.zh-CN.md) · [故障排查](docs/TROUBLESHOOTING.zh-CN.md)

GoDocs 采用 [MIT 许可证](LICENSE)。依赖和外部引擎适用各自的条款。[第三方许可证](docs/LICENSES.zh-CN.md)

## 在当前设备处理文档

嵌入式发行包提供本地 PDF.js 资源、Tesseract.js 7 Worker 和英文、简体中文模型。只要浏览器能访问本地 GoDocs，即可导出 PDF 文本、页面图片及可编辑 DOCX，并识别图片和扫描 PDF。设置和工具页面显示执行位置，并可选择可用引擎。[格式矩阵](docs/FORMATS.zh-CN.md)
