# GoDocs

[![CI](https://img.shields.io/github/actions/workflow/status/MARETU01/godocs/ci.yml?branch=main&logo=github&style=flat-square)](https://github.com/MARETU01/godocs/actions/workflows/ci.yml)
[![GitHub tag](https://img.shields.io/github/v/tag/MARETU01/godocs?logo=github&style=flat-square)](https://github.com/MARETU01/godocs/tags)
[![Docker Pulls](https://img.shields.io/docker/pulls/maretu01/godocs?logo=docker&style=flat-square)](https://hub.docker.com/r/maretu01/godocs)
[![License: MIT](https://img.shields.io/badge/License-MIT-blue.svg?style=flat-square)](LICENSE)

**在浏览器中整理、编辑和转换文档。**

GoDocs 是可自托管的文档工作台。运行独立程序或一个 Docker 容器，即可浏览共享工作区、编辑 Office 文件，以及用服务器或浏览器引擎处理文档。

[下载 Windows、macOS 或 Linux 版](https://github.com/MARETU01/godocs/releases/latest) · [用 Docker 启动](#用-docker-启动) · [参赛材料](competition/README.md) · [English](README.md)

<img src="docs/images/workspace.zh-CN.png" alt="GoDocs 分屏工作台，显示示例文件树、Markdown 预览和启动器" width="680">

## 快速开始

### 下载后直接运行

1. 从[最新版本](https://github.com/MARETU01/godocs/releases/latest)下载适合操作系统和处理器的压缩包。
2. 解压并保留程序旁的 `config/` 目录。在解压目录中，Windows PowerShell 运行 `.\godocs.exe`，macOS 或 Linux 运行 `./godocs`。
3. 打开 <http://localhost:9816>。支持自动打开的版本也可在适用的桌面环境启动浏览器。 [浏览器启动设置](docs/CONFIGURATION.zh-CN.md#启动时打开浏览器)

### 用 Docker 启动

从最新版本下载并解压 Compose 部署包。安装 Docker Engine 和 Compose v2.24.4 或更新版本，在解压目录中运行以下命令。

```sh
docker compose up -d --wait
```

打开 <http://localhost:9816>。Compose 项目将文档和版本保存在 `godocs-data` 卷中。若要从源码构建镜像或直接运行发布镜像，参阅 [Docker 部署指南](docs/DOCKER.zh-CN.md)。

### 试用一份文档

将文档或文件夹拖入工作台。打开 Markdown 文件即可编辑和实时预览。在支持的浏览器中，也可打开 DOCX、XLSX 或 PPTX，选择**编辑**。保存后会生成新版本。通过 **+** 打开启动器，可找到格式转换、PDF 和 OCR 工具。

## 能做什么

- **整理工作区。** 浏览目录、搜索文件、使用多标签与分屏，或恢复历史版本。 [工作台指南](docs/WORKBENCH.zh-CN.md)
- **阅读和编辑文档。** 编辑 DOCX、XLSX、PPTX、Markdown、纯文本和 CSV，预览 PDF、图片及支持的 Office 文件。 [Office 编辑](docs/EDITORS.zh-CN.md) · [格式矩阵](docs/FORMATS.zh-CN.md)
- **转换格式和提取文字。** 使用服务器或浏览器支持的处理引擎。拆分或合并 PDF，从扫描件识别文字，或将 PDF 转为可编辑版式、整页图片、纯文本三种 Word 输出。 [格式与限制](docs/FORMATS.zh-CN.md)
- **使用简体中文或英文界面。** 可选择浅色或深色主题，在窄屏上切换已保存的分屏。

## 部署前须知

- 默认只在宿主机回环地址开放。远程访问请设置强工作区密码并使用 HTTPS。解锁后共享同一套文档和权限。 [网络与访问配置](docs/CONFIGURATION.zh-CN.md#局域网与公网访问)
- 每个数据目录只运行一个 GoDocs 进程，文件系统需支持硬链接和排他锁。停服后备份完整的数据目录。 [持久化数据](docs/DOCKER.zh-CN.md#持久化数据)
- 浏览器编辑和处理能力取决于浏览器与所选引擎。部分转换需要配置可选的服务器程序。参阅[编辑器要求](docs/EDITORS.zh-CN.md#浏览器与文档要求)和[转换限制](docs/FORMATS.zh-CN.md)。

## 文档

按任务查找指南，包括编辑文档、部署 GoDocs、从源码构建和验证发布版本。 [文档索引](docs/README.zh-CN.md)

## 许可证

GoDocs 源码采用 [MIT 许可证](LICENSE)。随包引擎和资源各自适用独立条款。 [第三方许可证与分发](docs/LICENSES.zh-CN.md)
