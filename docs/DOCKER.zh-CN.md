# Docker 部署

[English](DOCKER.md)

## 轻量部署

```sh
docker compose up -d --build --wait
docker compose logs godocs
```

打开 [127.0.0.1:9816](http://127.0.0.1:9816)。GoDocs 以 UID 10001 运行。工作区数据存放在 `godocs-data` 命名卷。升级时保留卷，备份前停止 GoDocs。普通 `docker compose down` 保留数据卷。

## 完整转换引擎

在支持 seccomp 和 Landlock ABI 3 或更新版本的 Linux 上，使用 `full` 镜像。它包含 Debian 打包的 LibreOffice、Poppler、Tesseract、中英文 OCR 模型、CJK 字体，以及含内置模板的官方 Pandoc 3.14。

```sh
GODOCS_IMAGE_TARGET=full docker compose up -d --build --wait
```

PowerShell 先执行 `$env:GODOCS_IMAGE_TARGET = 'full'`。容器限制进程、内存、CPU 和临时空间。Linux 转换进程只能在任务工作目录写入，并禁止使用 Internet 套接字。部署方可为持久卷单独设置磁盘配额。

## 可选 Office 编辑器

复制 `.env.example` 为 `.env`，设置至少 32 字节的独立 `GODOCS_ONLYOFFICE_SECRET`。示例使用完整镜像、本地回环地址和三个服务源。启动：

```sh
docker compose --profile office up -d --build --wait
```

GoDocs 通过 `office` 内部网络访问 Docs。Nginx 仅将浏览器需要的服务发布到回环端口 9817。Doc Server 的内部端口由 Compose 网络管理。共享 HTTPS 部署请配置受信任的反向代理和浏览器使用的源。GoDocs 自身的架构支持和 ONLYOFFICE 镜像的平台支持分别查证。

参见 [Office 集成](EDITORS.zh-CN.md) 和 [配置](CONFIGURATION.zh-CN.md)。
