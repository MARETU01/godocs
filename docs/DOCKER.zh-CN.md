# Docker 部署

[English](DOCKER.md)

## 启动 GoDocs

从仓库根目录运行，需要 Docker、Buildx 和 Compose v2.24.4 或更新版本。

~~~sh
docker compose up -d --build --wait
~~~

打开 [http://localhost:9816](http://localhost:9816)。首次启动会等待指定版本的官方 ONLYOFFICE Docs 完成初始化。编辑器资源、编辑请求和 WebSocket 使用同一端口下的 `/office/`，Office 容器在内部网络运行。应用镜像同时提供 LibreOffice、Pandoc、Poppler、Tesseract、中英文字体和浏览器引擎。

从 GitHub Releases 解压 Compose 发布包后运行 `docker compose up -d --wait`，会使用该发布版本的 Docker Hub 镜像。在源码目录也可以使用镜像覆盖文件，应选择已采用此架构的版本。

~~~sh
GODOCS_IMAGE=maretu01/godocs:vX.Y.Z docker compose -f compose.yaml -f compose.image.yaml up -d --wait
~~~

PowerShell 先执行 `$env:GODOCS_IMAGE = 'maretu01/godocs:vX.Y.Z'`。未指定镜像时覆盖文件使用 Docker Hub 的稳定标签。

## 配置端口、存储和资源

默认只绑定 IPv4 回环地址。下面展示如何使用可选环境变量或 `.env` 更改访问端口和指定网卡地址。宿主机应持有所填地址，远程传输通过 HTTPS 反向代理保护。

~~~dotenv
GODOCS_BIND_ADDRESS=192.168.1.20
GODOCS_HOST_PORT=9826
GODOCS_PASSWORD=replace-with-a-unique-password
GODOCS_PUBLIC_ORIGIN=https://docs.example.net
~~~

容器监听默认使用 `GODOCS_PORT=9816` 和 `GODOCS_HOST=0.0.0.0`。支持 IPv6 回环的宿主机可绑定 `::1`。需挂载自定义配置时，设置 `GODOCS_CONFIG_PATH` 并运行 `docker compose -f compose.yaml -f compose.config.yaml up -d --build --wait`。镜像覆盖与配置覆盖可以一起使用。

设置 `GODOCS_DATA_MOUNT=/srv/godocs/data` 可挂载自定义目录，使 UID/GID 10001 对其具有读、写和搜索权限。命名卷首次创建时沿用镜像中的目录权限。建议为 Docker 至少留出 6 GiB 内存和 40 GB 磁盘空间，常用环境推荐 8 GiB 或更多内存及 4 核 CPU。这些是依据[上游 Docs 要求](https://helpcenter.onlyoffice.com/docs/installation/community/docker/sys-reqs)和 Compose 限额给出的容量估算。可用 [.env.example](../.env.example) 中的 CPU 和内存参数调整资源限制。固定版本的官方 Docs 镜像提供 linux/amd64、linux/arm64。宿主机需支持 seccomp 和 Landlock ABI 3 或更新版本才能运行 CLI 转换隔离。

## 配置 HTTPS

设置浏览器访问的完整 Origin，在反向代理终止 TLS。代理在宿主机运行时可保持 GoDocs 绑定回环地址，代理在容器中运行时应限制能访问 GoDocs 的网络。宿主机 Caddy 示例：

~~~caddyfile
docs.example.net {
    reverse_proxy 127.0.0.1:9816
}
~~~

反向代理应保留浏览器 Host 并转发 WebSocket 升级。配置了公开 Origin 后无需再配可信代理 CIDR。若使用转发头确定浏览器 Origin，只信任直接相连的代理地址，并让代理覆盖这些头。也可挂载证书由 GoDocs 终止 TLS。应用直连 HTTP/3 需要通过 Compose 覆盖文件同时映射 UDP 端口。[配置](CONFIGURATION.zh-CN.md) · [安全](SECURITY.zh-CN.md)

## 备份、升级和恢复

升级时沿用 Compose 项目名，通过 `docker compose ls` 和 `docker volume ls` 确认项目、数据卷。关闭编辑器前确认 GoDocs 已保存所需版本。停止应用栈，备份应用数据、受保护的 `office-key` 和 `office-data`、`office-runtime`、`office-database`。另行备份自定义配置、挂载定义及外部密钥，并限制对备份的访问。

下面是 POSIX shell 中备份已停止应用命名卷的示例，替换实际卷名并事先创建受保护的备份目录。

~~~sh
docker run --rm --mount type=volume,src=godocs_godocs-data,dst=/data,readonly \
  --mount "type=bind,src=$PWD/backup,dst=/backup" alpine:3.22 \
  tar -czf /backup/godocs-data.tar.gz -C /data .
~~~

恢复时先停服务，将各归档解包到对应的空卷，保留属主和权限。应用数据与密钥应取自同一次备份。在切回正式入口前验证下载、历史版本和编辑器。如需回滚，重新使用旧 Compose 和镜像，遇到格式不兼容时恢复升级前的备份。升级时运行普通的 `docker compose down` 可保留数据卷。

### 迁移旧部署

1. 沿用原项目名和数据卷或绑定路径。文档 ID、历史版本、文件夹和任务继续使用现有数据。
2. 移除旧镜像目标选择、Office profile 参数和第二个宿主机端口。改由 Compose 管理 Office 时移除旧浏览器、内部和回调 Origin，保留仍适用的端口、认证、存储、TLS、上传及并发配置。将原 Office 环境文件中的有效设置合并到新的部署配置。
3. 如已在使用 JWT，通过 `GODOCS_ONLYOFFICE_SECRET_FILE` 或原有 `GODOCS_ONLYOFFICE_SECRET` 在首次托管启动时提供原密钥。GoDocs 会持久化该值，此后可移除该输入。自管外部 Office 的部署仍可沿用外部 Origin 与共享密钥。
4. 启动新应用栈并确认服务健康，再核对项目名并运行 `docker compose up -d --wait --remove-orphans` 清理已废弃的 Office 代理容器。备份和命名卷独立保留。

密钥文件损坏或权限错误时，恢复有效的密钥和私有权限。主动轮换时，先结清编辑会话并停止两个服务，备份旧密钥，再用安全随机数生成新密钥，文件属主为 UID/GID 10001，权限设为 `0600`。同步任何外部密钥副本并重新创建两个服务，已有会话需要重新打开。[编辑器](EDITORS.zh-CN.md) · [故障排查](TROUBLESHOOTING.zh-CN.md)
