# GoDocs

[English](README.md) · [文档索引](docs/README.zh-CN.md)

[![CI](https://github.com/MARETU01/godocs/actions/workflows/ci.yml/badge.svg)](https://github.com/MARETU01/godocs/actions/workflows/ci.yml) [![MIT](https://img.shields.io/badge/license-MIT-blue)](LICENSE)

GoDocs 是开箱即用的自托管文档管理、预览、编辑和转换工作台。一套 Compose 部署提供工作台、Office 在线编辑、后台转换和浏览器离线处理，所有功能使用同一个访问地址。

![使用合成文档的 GoDocs 工作台](docs/images/workspace.zh-CN.png)

## 快速开始

安装 Docker Engine 和 Compose v2.24.4 或更新版本，在仓库根目录运行：

~~~sh
docker compose up -d --build --wait
~~~

打开 [http://localhost:9816](http://localhost:9816)。GoDocs 在一个容器中启动并创建持久化存储。在桌面环境中，启动独立可执行文件后会自动打开默认浏览器。[原生构建](docs/DEVELOPMENT.zh-CN.md) · [浏览器启动设置](docs/CONFIGURATION.zh-CN.md#启动时打开浏览器)

使用发布镜像时，从 [GitHub Releases](https://github.com/MARETU01/godocs/releases) 下载并解压 Compose 部署包，运行 `docker compose up -d --wait`。[Docker 部署指南](docs/DOCKER.zh-CN.md)也介绍了如何从源码目录运行指定版本的 Docker Hub 镜像。

独立运行时，可以下载与系统和芯片架构匹配的 Windows、Linux 或 macOS 压缩包。[独立发布包](docs/RELEASE.zh-CN.md)

## 功能

- 使用内置浏览器编辑器创建、预览、编辑和保存 DOCX、XLSX、PPTX。用 PDF.js 阅读 PDF，直接编辑 Markdown 和纯文本。
- 在文件树中整理目录，使用多标签和分屏编辑，并查看或恢复历史版本。[工作台操作](frontend/README.zh-CN.md)
- Docker 与 `make build` 提供相同的内置引擎。浏览器支持时可在本机使用 LibreOffice 和 Pandoc WebAssembly、PDF 工具和中英文 OCR。
- PDF 转 Word 支持可编辑版式、整页图片和纯文本三种模式。

可以通过部署配置修改对外端口、绑定地址、数据挂载。远程访问请配置工作区密码和 HTTPS。[Docker 部署](docs/DOCKER.zh-CN.md) · [配置](docs/CONFIGURATION.zh-CN.md) · [格式支持](docs/FORMATS.zh-CN.md) · [安全](docs/SECURITY.zh-CN.md)

GoDocs 源码采用 [MIT 许可证](LICENSE)。第三方处理引擎保留各自的许可条款。[第三方许可证](docs/LICENSES.zh-CN.md) · [开发指南](docs/DEVELOPMENT.zh-CN.md)
