# Docker 部署

[English](DOCKER.md)

## 启动 GoDocs

从仓库根目录运行，需要 Docker、Buildx 和 Compose v2.24.4 或更新版本。

~~~sh
docker compose up -d --build --wait
~~~

打开 [http://localhost:9816](http://localhost:9816)。GoDocs 镜像打包与 `make build` 相同的内嵌可执行文件和配置模板。可执行文件包含 Go 原生工具、ZetaOffice 编辑器、LibreOffice 与 Pandoc WebAssembly，以及中英文浏览器 OCR。Debian 运行环境提供系统证书和时区数据。

旧版 Office 格式转换、Markdown 转 PDF 等依赖 CLI 的操作，需要在自定义镜像中安装并配置对应引擎。[格式矩阵](FORMATS.zh-CN.md)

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

设置 `GODOCS_DATA_MOUNT=/srv/godocs/data` 可挂载自定义目录，使 UID/GID 10001 对其具有读、写和搜索权限。命名卷首次创建时沿用镜像中的目录权限。编辑和浏览器转换使用浏览器设备的内存和 CPU。容器的 CPU 和内存限制见 [.env.example](../.env.example)。

## 配置 HTTPS

设置浏览器访问的完整 Origin，在反向代理终止 TLS。代理在宿主机运行时可保持 GoDocs 绑定回环地址，代理在容器中运行时应限制能访问 GoDocs 的网络。宿主机 Caddy 示例：

~~~caddyfile
docs.example.net {
    reverse_proxy 127.0.0.1:9816
}
~~~

反向代理须保留浏览器 Host，转发 Office 编辑页面和资源时也须保留 GoDocs 的跨源隔离响应头。配置了公开 Origin 后无需再配可信代理 CIDR。若使用转发头确定浏览器 Origin，只信任直接相连的代理地址，并让代理覆盖这些头。也可挂载证书由 GoDocs 终止 TLS。应用直连 HTTP/3 需要通过 Compose 覆盖文件同时映射 UDP 端口。[配置](CONFIGURATION.zh-CN.md) · [安全](SECURITY.zh-CN.md)

## 备份、升级和恢复

升级时沿用 Compose 项目名与 `godocs-data` 卷或绑定目录。先保存并关闭编辑器，停服后备份工作区数据、自定义配置和挂载定义。

下面是 POSIX shell 中备份已停止应用命名卷的示例，替换实际卷名并事先创建受保护的备份目录。

~~~sh
docker run --rm --mount type=volume,src=godocs_godocs-data,dst=/data,readonly \
  --mount "type=bind,src=$PWD/backup,dst=/backup" alpine:3.22 \
  tar -czf /backup/godocs-data.tar.gz -C /data .
~~~

恢复时先停服务，将各归档解包到对应的空卷，保留属主和权限。在切回正式入口前验证下载、历史版本和编辑器。如需回滚，重新使用旧 Compose 和镜像，遇到格式不兼容时恢复升级前的备份。升级时运行普通的 `docker compose down` 可保留数据卷。

### 迁移旧部署

1. 沿用 GoDocs 项目名和工作区挂载，保留文档 ID、历史版本、文件夹与任务。
2. 从挂载的 YAML 删除旧的 `onlyoffice_*` 和 `office_timeout_seconds` 字段，并清理旧 Office 环境变量。GoDocs 会在启动时校验配置字段。
3. 启动新的 GoDocs 容器，使用同一项目运行 `docker compose up -d --wait --remove-orphans` 清理退役容器。Compose 保留原命名卷供回滚使用。确认最新版本可下载，并打开三种 Office 格式验证编辑器。[Office 编辑](EDITORS.zh-CN.md)
