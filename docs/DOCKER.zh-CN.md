# Docker 部署

[English](DOCKER.md) | 简体中文

[文档索引](README.zh-CN.md) · [项目 README](../README.zh-CN.md)

使用 Docker Engine 和 Compose v2.24.4 或更新版本，本地构建还需 Buildx。镜像运行一个 GoDocs 进程，提供与独立构建相同的内嵌前端、Office 编辑器和浏览器引擎。

## 使用 Compose

在源码目录构建镜像并启动工作区。

```sh
docker compose up -d --build --wait
```

使用发布版时，解压 Compose 部署包并在该目录执行 `docker compose up -d --wait`。部署包固定镜像版本。从源码目录也可通过镜像覆盖文件启动指定的 Docker Hub 版本。

```sh
GODOCS_IMAGE=maretu01/godocs:vX.Y.Z docker compose -f compose.yaml -f compose.image.yaml up -d --wait
```

将 `vX.Y.Z` 换为实际发布标签。在 PowerShell 中先设置 `$env:GODOCS_IMAGE = 'maretu01/godocs:vX.Y.Z'` 再运行 Compose。使用镜像覆盖文件而未指定镜像时，Compose 使用 `maretu01/godocs:latest`。

打开 <http://localhost:9816>。通过 `docker compose ps` 查看状态，通过 `docker compose logs --tail 100 godocs` 查看启动日志。 [日志](LOGGING.zh-CN.md)

## 持久化数据

Compose 将 `godocs-data` 卷挂载到 `/app/data`。若用目录绑定挂载，设置 `GODOCS_DATA_MOUNT=/srv/godocs/data`，并为 UID/GID `10001:10001` 授予读、写和遍历目录的权限。命名卷的初始权限来自镜像目录。请整体挂载数据目录，版本、临时文件和固定的任务输入需要在同一个文件系统上使用硬链接。 [数据目录](CONFIGURATION.zh-CN.md#数据目录)

## 配置端口、存储及资源

| Compose 设置 | 默认值 | 用途 |
| --- | --- | --- |
| `GODOCS_BIND_ADDRESS` | `127.0.0.1` | Docker 宿主机的绑定地址 |
| `GODOCS_HOST_PORT` | `9816` | 宿主机发布的 TCP 端口 |
| `GODOCS_HOST`、`GODOCS_PORT` | `0.0.0.0`、`9816` | 容器内监听地址和端口。Compose 将流量转发到同一个内部 TCP 端口。 |
| `GODOCS_DATA_MOUNT` | `godocs-data` | 映射到 `/app/data` 的目录或卷 |
| `GODOCS_MEMORY_LIMIT`、`GODOCS_CPU_LIMIT` | `3g`、`2` | 容器资源限制。浏览器引擎使用客户端资源。 |
| `TZ` | `UTC` | 容器时区 |

可以在 Shell 环境或 `.env` 中设置覆盖值，示例见 [`.env.example`](../.env.example)。Compose 通过环境变量提供容器监听地址和端口，因此这两个值优先于 YAML。挂载自定义配置时，将 `GODOCS_CONFIG_PATH` 指向已存在的 YAML 文件，然后执行下面的命令。镜像与配置覆盖文件可同时使用。

```sh
docker compose -f compose.yaml -f compose.config.yaml up -d --build --wait
```

### 使用 HTTPS

反向代理在 Docker 宿主机运行时，可继续绑定回环地址。设置 `GODOCS_PUBLIC_ORIGIN=https://docs.example.net` 和强 `GODOCS_PASSWORD`。宿主机上的 Caddy 配置示例如下。

```caddyfile
docs.example.net {
    reverse_proxy 127.0.0.1:9816
}
```

保留浏览器 Host、工作台及编辑器资源的跨源隔离响应头。代理也在容器中时，应限制内部网络上可访问 GoDocs 监听器的服务。依赖转发主机与协议时，只信任直连代理，并让它覆盖入站转发头。 [安全](SECURITY.zh-CN.md)

### 直接使用 TLS 和 HTTP/3

使用应用自身的 TLS 时，挂载可读的 PEM 证书和私钥，并填写容器内的路径。启用 HTTP/3 时，通过 Compose 覆盖文件为同一个内部端口增加 UDP 映射，并在防火墙按需开放 TCP 和 UDP。 [HTTPS 与 HTTP/3 配置](CONFIGURATION.zh-CN.md#https-与-http3)

## 构建镜像

```sh
docker build -t godocs:local .
```

BuildKit 分阶段安装 npm 依赖、准备浏览器资源并构建内嵌 Go 可执行文件。最终的 Debian 镜像包含 CA 证书、时区数据和发行许可声明。需额外 CLI 引擎时，例如用服务器 LibreOffice 转换旧 Office 格式，应在自定义镜像中安装并配置相应程序。 [格式与引擎](FORMATS.zh-CN.md)

## 启动容器

使用发布镜像时，将 `vX.Y.Z` 替换为实际版本标签。运行上述本地构建时，使用 `godocs:local`。

```sh
docker run -d --name godocs --stop-timeout 40 -p 127.0.0.1:9816:9816 --mount type=volume,source=godocs-data,target=/app/data maretu01/godocs:vX.Y.Z
```

镜像使用 UID/GID `10001:10001` 并运行 `godocs -healthcheck` 检查容器是否健康。通过 `docker run` 启动时，用 `docker logs --tail 100 godocs` 查看日志。Compose 进一步配置只读根文件系统、能力限制、临时挂载、资源限制和日志轮转。

## 多架构构建

Dockerfile 根据 Buildx 的目标平台交叉编译 Go。构建本地 arm64 镜像可执行以下命令。

```sh
docker buildx build --platform linux/arm64 -t godocs:arm64 --load .
```

运行镜像需要兼容的宿主机或模拟环境。发布清单和 Docker Hub 审批见[发布与验证](RELEASE.zh-CN.md)。

## 备份、升级与恢复

备份前保存正在编辑的文档并停止容器。升级时保留同一 Compose 项目和数据卷或绑定目录，并私下备份自定义配置与挂载设置。下面是 POSIX Shell 的命名卷备份示例，先创建本地 `backup/` 目录，并将示例中的卷名替换为实际名称。

```sh
docker run --rm --mount type=volume,src=godocs_godocs-data,dst=/data,readonly \
  --mount "type=bind,src=$PWD/backup,dst=/backup" alpine:3.22 \
  tar -czf /backup/godocs-data.tar.gz -C /data .
```

停服后将备份还原到空卷，并保留所有权和权限。切换流量前核对下载、版本历史和编辑器访问。回退时使用旧镜像与 Compose 文件，必要时恢复升级前的备份。升级期间执行 `docker compose down` 时请保留数据卷。

### 迁移旧版 Office 部署

1. 保留原 GoDocs 项目名称和数据挂载。
2. 移除已废弃的 `onlyoffice_*` 和 `office_timeout_seconds` YAML 字段及旧 Office 相关环境变量。当前内嵌编辑器使用同一个 GoDocs 入口。
3. 使用原项目运行 `docker compose up -d --wait --remove-orphans`。被移除容器的命名卷仍可用于回退。核对已有版本，并分别打开三种 Office 文件。 [Office 编辑](EDITORS.zh-CN.md)
