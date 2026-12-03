# Docker 部署

[English](DOCKER.md)

## 本地构建

在仓库根目录使用 Docker、Buildx 和 Compose v2.24.4 或以上版本，以支持覆盖文件合并。默认构建 `godocs-local:lightweight`，访问 [127.0.0.1:9816](http://127.0.0.1:9816)。

```sh
docker compose up -d --build --wait
docker compose logs --tail 100 godocs
```

需要外部 CLI 转换时，运行 `GODOCS_IMAGE_TARGET=full docker compose up -d --build --wait`。PowerShell 先设置 `$env:GODOCS_IMAGE_TARGET = 'full'`。Full 包含 LibreOffice、Pandoc、Poppler、Tesseract、CJK 字体和英文及简体中文识别模型。Linux 主机内核需要 seccomp 和 Landlock ABI 3+ 才能使用 CLI 转换。GoDocs 两个镜像目标均支持构建 linux/amd64 和 linux/arm64。

## 配置和预构建镜像

将[应用环境示例](../.env.example)复制为 `.env` 后按需修改。`GODOCS_HOST_PORT` 是宿主机发布端口，`GODOCS_PORT` 同时修改容器映射端口和 GoDocs 监听端口。即使 YAML 中有自定义端口，也要在 Compose 中设置此变量。挂载自定义 YAML 时，复制[配置模板](../config/config.yaml)，设置 `GODOCS_CONFIG_PATH` 指向该文件并运行：

```sh
docker compose -f compose.yaml -f compose.config.yaml up -d --build --wait
```

Compose 将文件只读挂载到 `/app/config/config.yaml`，源文件不存在时会失败。部署时保留 `host: 0.0.0.0` 和 `data_dir: /app/data`。若 GoDocs 自身终止 TLS，单独挂载可读的证书和私钥，配置容器内的路径。内置探针按实际监听地址发起请求，使用配置证书及其 SAN 验证 TLS。基础 Compose 仅发布 TCP。需要应用直接提供 HTTP/3 时，另行映射同端口的 UDP，也可在代理终止 HTTP/3。[配置](CONFIGURATION.zh-CN.md)

使用 Docker Hub 上已发布的 GoDocs 镜像时，将 `GODOCS_IMAGE` 设置为已确认的标签或摘要，再启动 Compose。默认镜像名为 `docker.io/<Docker Hub 用户名>/godocs:<版本>`。

```sh
docker compose -f compose.yaml -f compose.image.yaml up -d --wait
```

镜像覆盖文件移除源码构建并拉取指定镜像。同时使用两种覆盖文件时，将它们都放在 `compose.yaml` 之后。工作流仅允许发布 Lightweight 镜像。[发布指南](RELEASE.zh-CN.md)

## Office profile

将 [.env.office.example](../.env.office.example) 复制为 `.env.office`，填写唯一、足够强且至少 32 字节的密钥。如果通用设置单独保存，可传入两个环境文件。

```sh
docker compose --env-file .env.office --profile office up -d --build --wait
```

该配置在内部网络运行 ONLYOFFICE Docs 10.0.0。Nginx 在 Docs 健康后启动，并在回环端口 9817 提供浏览器入口。GoDocs 通过 `http://onlyoffice` 访问 Docs，Docs 通过 `http://godocs:9816` 回调。修改端口或公网入口时同步更新相关 Origin，并检查编辑器镜像是否支持部署架构。远程访问请配置可信 HTTPS 代理。[编辑器集成](EDITORS.zh-CN.md)

## 升级、备份和恢复

保持 Compose 项目名不变以复用命名卷。GoDocs 默认以 UID 10001 运行，启用根文件系统只读、临时目录容量及 CPU、内存和 PID 限制。Compose 为 GoDocs 留出 40 秒停止时间并轮转日志。单独监控持久数据卷或设置文件系统配额。[日志](LOGGING.zh-CN.md)

停止工作台和 Office 服务后，按文件系统一致性要求备份各数据卷。保留 `godocs-data`、部署所需的 `office-data`、部署配置与单独保存的密钥。升级前记录当前构建或标签和已验证的配置。恢复时先保持服务停止，将数据按原有权限写入对应空卷，再恢复配置并启动。确认文档下载与历史版本后再开放访问。`docker compose down` 保留卷，`down -v` 会删除卷。CI 仅对一次性项目执行 `down -v`。[故障排查](TROUBLESHOOTING.zh-CN.md)

## 离线处理

Lightweight 和 Full 都包含浏览器版 Pandoc、LibreOffice、OCR 模型与 PDF 资源。客户端能连到自己的 GoDocs 服务即可在断开互联网时转换。需要服务器后台任务或更多 CLI 转换格式时选用 Full。Office profile 连接独立的编辑服务。[格式和引擎](FORMATS.zh-CN.md)
